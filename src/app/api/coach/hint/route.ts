import { NextResponse } from "next/server";
import { z } from "zod";
import { getMissionBySlug } from "@/data/curriculum";
import { validateAntiSpoilerHint } from "@/lib/engine/grader";
import { canonicalToLocalized } from "@/lib/engine/regional-lexer";

const coachRequestSchema = z.object({
  missionSlug: z.string(),
  stepIndex: z.number().int().min(0).default(0),
  stage: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  argSeparator: z.enum([",", ";"]).default(";"),
  userFormula: z.string().optional(),
  diagnosticCodes: z.array(z.string()).default([]),
  isMockExam: z.boolean().default(false),
});

function buildDeterministicAstSocraticHint(args: {
  baseHint: string;
  stage: 1 | 2 | 3;
  diagnosticCodes: string[];
  argSeparator: "," | ";";
}): string {
  const { baseHint, stage, diagnosticCodes, argSeparator } = args;
  const localized = baseHint.includes("=")
    ? canonicalToLocalized(baseHint, argSeparator)
    : baseHint;

  if (stage === 1 && diagnosticCodes.includes("UNANCHORED_AUTOFILL")) {
    return "Coba perhatikan sel mana yang ikut bergeser saat rumus disalin ke baris berikutnya. Referensi sel tetap mana yang seharusnya tidak berubah? (Petunjuk: tekan F4).";
  }
  if (stage === 1 && diagnosticCodes.includes("HARDCODED_MAGIC_NUM")) {
    return "Model Excel profesional tidak pernah mengetik angka asumsi langsung di dalam rumus. Di sel manakah nilai asumsi tersebut sudah disimpan?";
  }
  if (stage === 1 && diagnosticCodes.includes("VLOOKUP_APPROX_TRAP")) {
    return "Apa yang terjadi saat VLOOKUP tidak diberi argumen ke-4 (FALSE/0) dan kode yang dicari ternyata tidak ada di tabel Master?";
  }
  return localized;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = coachRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Permintaan petunjuk tidak valid" }, { status: 400 });
    }

    const { missionSlug, stepIndex, stage, argSeparator, userFormula, diagnosticCodes, isMockExam } =
      parsed.data;

    // Strict exam lockout (PRD.md §6.2)
    if (isMockExam) {
      return NextResponse.json(
        { error: "Barcell Sensei dinonaktifkan selama Personal Readiness Mock Exam." },
        { status: 403 }
      );
    }

    const mission = getMissionBySlug(missionSlug);
    if (!mission) {
      return NextResponse.json({ error: "Misi tidak ditemukan" }, { status: 404 });
    }

    const step = mission.steps[Math.min(stepIndex, mission.steps.length - 1)];
    const fallbackHint = buildDeterministicAstSocraticHint({
      baseHint: step.staticHints[stage - 1],
      stage,
      diagnosticCodes,
      argSeparator,
    });

    // Optional BYOK OpenAI LLM Socratic Coach with mandatory server-side Anti-Spoiler D1 gate
    const apiKey = process.env.OPENAI_API_KEY;
    if (apiKey && apiKey.trim().length > 10) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 7500);
        const stageInstruction =
          stage === 1
            ? "Tahap 1 (Nudge Konseptual): Ajukan 1 pertanyaan pemantik singkat tanpa menyebut rumus final."
            : stage === 2
              ? "Tahap 2 (Petunjuk Fungsi & Argumen): Sebut nama fungsi & peran argumen tanpa koordinat sel jawaban lengkap."
              : `Tahap 3 (Kerangka Placeholder): Berikan kerangka struktur memakai placeholder ❬...❭ dan pemisah argumen '${argSeparator}', JANGAN tulis jawaban rumus siap pakai.`;

        const llmRes = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          signal: controller.signal,
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: process.env.OPENAI_MODEL || "gpt-4o-mini",
            temperature: 0.3,
            max_tokens: 180,
            messages: [
              {
                role: "system",
                content:
                  "Anda adalah Barcell Sensei, pelatih Excel Sokratik berbahasa Indonesia. DILARANG KERAS membocorkan rumus jawaban final dengan koordinat sel asli.",
              },
              {
                role: "user",
                content: `Misi: ${mission.titleId}. Step: ${step.titleId}. Rumus pembelajar: ${
                  userFormula || "(belum ada)"
                }. Diagnostik AST: ${diagnosticCodes.join(", ") || "belum ada"}. ${stageInstruction}`,
              },
            ],
          }),
        });
        clearTimeout(timer);

        if (llmRes.ok) {
          const data = await llmRes.json();
          const text: string = data.choices?.[0]?.message?.content?.trim() ?? "";
          if (text) {
            const check = validateAntiSpoilerHint(mission, text, argSeparator);
            if (check.safe) {
              return NextResponse.json({
                hint: text,
                stage,
                source: "llm_socratic",
                antiSpoilerTriggered: false,
              });
            }
            // Anti-spoiler triggered -> fall back to safe curator hint!
            return NextResponse.json({
              hint: fallbackHint,
              stage,
              source: "ast_socratic_fallback",
              antiSpoilerTriggered: true,
            });
          }
        }
      } catch {
        // Timeout or network error -> seamless fallback to local AST Socratic engine
      }
    }

    return NextResponse.json({
      hint: fallbackHint,
      stage,
      source: "ast_socratic_local",
      antiSpoilerTriggered: false,
    });
  } catch {
    return NextResponse.json({ error: "Gagal menghasilkan petunjuk Sensei" }, { status: 500 });
  }
}
