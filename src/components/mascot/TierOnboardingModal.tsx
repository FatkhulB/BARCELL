"use client";

import React, { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Compass,
  Flame,
  GraduationCap,
  Sparkles,
  X,
} from "lucide-react";
import { BariMascot, type BariMood } from "@/components/mascot/BariMascot";
import {
  BOOTCAMP_TIERS,
  getMissionHref,
  getStarterMissionForTier,
} from "@/data/curriculum";
import { playTactileSound } from "@/lib/audio";
import type { SkillTierLevel, StudioLearningMode } from "@/lib/engine/types";
import { useBarcellStore } from "@/lib/storage/store";
import { cn } from "@/lib/utils";

interface TierChoiceMeta {
  tier: SkillTierLevel;
  badge: string;
  personaTitle: string;
  selfCheckId: string;
  bariMood: BariMood;
  bariReplyId: string;
}

const TIER_CHOICES: TierChoiceMeta[] = [
  {
    tier: 0,
    badge: "Pemula Nol",
    personaTitle: "Baru Mulai dari Nol",
    selfCheckId: "Belum pernah menulis rumus '=', ingin paham sel, + − × ÷, kurung PEMDAS, dan SUM pertama.",
    bariMood: "waving",
    bariReplyId:
      "Asyik! Kita mulai pelan-pelan dari Tier 0 dengan Mode Tutorial: saya akan muncul langsung di setiap sel target + tampilkan bayangan rumus agar kamu paham penuh!",
  },
  {
    tier: 1,
    badge: "Dasar",
    personaTitle: "Paham Dasar, Mau Kuasai F4 ($)",
    selfCheckId: "Sudah bisa SUM & hitung dasar, tapi sering bingung saat rumus bergeser waktu ditarik autofill.",
    bariMood: "idle",
    bariReplyId:
      "Pas banget! Di Tier 1 kita kuasai refleks kunci absolut F4 ($A$1), referensi campuran 2D ($A2*B$1), dan laporan kas bebas hardcode.",
  },
  {
    tier: 2,
    badge: "Menengah",
    personaTitle: "Admin & Office Core",
    selfCheckId: "Sudah lancar dasar, mau kuasai IF/AND, IFS, SUMIFS multi-kriteria, TRIM/PROPER, EOMONTH, & XLOOKUP.",
    bariMood: "thinking",
    bariReplyId:
      "Pilihan mantap untuk kerja kantoran! Langsung kita bedah logika IFS, SUMIFS, tanggal serial, hingga XLOOKUP lintas sheet.",
  },
  {
    tier: 3,
    badge: "Analis",
    personaTitle: "Data & Business Analyst",
    selfCheckId: "Sudah biasa lookup & IF, mau naik ke analisis Margin %, Aging Piutang, Pareto 80/20, MEDIAN/STDEV.S & Pivot.",
    bariMood: "cheering",
    bariReplyId:
      "Keren! Saya langsung siapkan materi Tier 3 Analis: expanding range Pareto, statistik anti-outlier, dan dashboard KPI bisnis.",
  },
  {
    tier: 4,
    badge: "Modern 365",
    personaTitle: "Excel 365 & Power Query",
    selfCheckId: "Ingin langsung menguasai Dynamic Arrays (FILTER, SORT, UNIQUE, spill #), TEXTSPLIT, LET/LAMBDA & ETL.",
    bariMood: "cheering",
    bariReplyId:
      "Level modern! Satu rumus di sel tunggal langsung menumpahkan (spill) seluruh tabel dinamis. Yuk langsung masuk Tier 4!",
  },
  {
    tier: 5,
    badge: "Professional",
    personaTitle: "Sudah Professional",
    selfCheckId: "Sudah mahir Excel — langsung kasih materi & proyek Professional: PMT KPR, NPV/IRR, Model 3 Tahun, & Automation!",
    bariMood: "streak_fire",
    bariReplyId:
      "Siap, Pro! Tidak perlu mengulang dari dasar — saya langsung antar ke Tier 5 Professional: Financial Modeling, DCF (NPV/IRR), & Capstone .xlsx!",
  },
];

export function TierOnboardingModal() {
  const router = useRouter();
  const pathname = usePathname();
  const {
    hydrated,
    preferences,
    learnerProfile,
    tierPickerOpen,
    setTierPickerOpen,
    updateLearnerProfile,
  } = useBarcellStore();

  const [selectedTier, setSelectedTier] = useState<SkillTierLevel>(learnerProfile.selectedTier);
  const [selectedMode, setSelectedMode] = useState<StudioLearningMode>(learnerProfile.preferredMode);

  // Sync local draft whenever modal opens (respect active studio ?mode= query if present)
  useEffect(() => {
    if (tierPickerOpen) {
      setSelectedTier(learnerProfile.selectedTier);
      const urlMode =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("mode")
          : null;
      setSelectedMode(
        urlMode === "tutorial" || urlMode === "challenge"
          ? urlMode
          : learnerProfile.preferredMode
      );
    }
  }, [learnerProfile.preferredMode, learnerProfile.selectedTier, tierPickerOpen]);

  // Auto-open Bari Skill-Tier Popup once for fresh visitors (skip during active /exam or /placement)
  useEffect(() => {
    if (!hydrated) return;
    if (learnerProfile.onboardingCompleted) return;
    if (pathname === "/exam" || pathname === "/placement") return;
    const timer = setTimeout(() => {
      setTierPickerOpen(true);
    }, 350);
    return () => clearTimeout(timer);
  }, [hydrated, learnerProfile.onboardingCompleted, pathname, setTierPickerOpen]);

  // Allow Esc key to dismiss gracefully
  useEffect(() => {
    if (!tierPickerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        updateLearnerProfile({ onboardingCompleted: true });
        setTierPickerOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setTierPickerOpen, tierPickerOpen, updateLearnerProfile]);

  const activeChoice = TIER_CHOICES.find((t) => t.tier === selectedTier) ?? TIER_CHOICES[0];
  const tierMeta = BOOTCAMP_TIERS.find((t) => t.tier === selectedTier);
  const starterMission = getStarterMissionForTier(selectedTier);

  const handleConfirmAndStart = () => {
    playTactileSound("step_pass", preferences.audioEnabled);
    updateLearnerProfile({
      onboardingCompleted: true,
      selectedTier,
      preferredMode: selectedMode,
    });
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("barcell:studio-mode-change", { detail: selectedMode })
      );
    }
    setTierPickerOpen(false);
    router.push(getMissionHref(starterMission, selectedMode));
  };

  const handleDismissExplore = () => {
    updateLearnerProfile({
      onboardingCompleted: true,
    });
    setTierPickerOpen(false);
  };

  const handleGoPlacement = () => {
    updateLearnerProfile({ onboardingCompleted: true });
    setTierPickerOpen(false);
    router.push("/placement");
  };

  return (
    <AnimatePresence>
      {tierPickerOpen && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="bari-tier-onboarding-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 backdrop-blur-xs sm:p-5"
          onClick={handleDismissExplore}
        >
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            className="relative max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-5 shadow-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close Button */}
            <button
              type="button"
              onClick={handleDismissExplore}
              aria-label="Tutup pilihan level Excel"
              className="absolute top-4 right-4 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-background)] text-[var(--color-muted-foreground)] transition-colors hover:border-[var(--color-primary)] hover:text-[var(--color-foreground)]"
            >
              <X className="h-4 w-4" />
            </button>

            {/* Bari Character Speech Bubble Header */}
            <div className="flex flex-col items-start gap-4 pr-8 sm:flex-row sm:items-center">
              <div className="shrink-0">
                <BariMascot mood={activeChoice.bariMood} size="lg" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-primary)]/12 px-2.5 py-0.5 text-[11px] font-bold tracking-wider text-[var(--color-primary)] uppercase">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  <span>Bari · Penyesuaian Materi Personal</span>
                </div>
                <h2
                  id="bari-tier-onboarding-title"
                  className="mt-1.5 text-xl font-bold tracking-tight text-[var(--color-foreground)] sm:text-2xl"
                >
                  Halo {preferences.displayName}! Kamu sudah paham Excel sampai tier apa?
                </h2>
                <div className="mt-2 rounded-xl border border-[var(--color-primary)]/30 bg-[var(--color-primary)]/8 px-3.5 py-2.5 text-xs leading-relaxed text-[var(--color-foreground)] sm:text-sm">
                  {activeChoice.bariReplyId}
                </div>
              </div>
            </div>

            {/* 6 Tier Self-Assessment Cards */}
            <div className="mt-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold tracking-wider text-[var(--color-muted-foreground)] uppercase">
                  1. Pilih Level Pemahaman Excel Kamu Saat Ini
                </span>
                <span className="tabular-cell text-[11px] font-semibold text-[var(--color-primary)]">
                  Semua Tier 100% Terbuka
                </span>
              </div>

              <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {TIER_CHOICES.map((choice) => {
                  const isSelected = selectedTier === choice.tier;
                  return (
                    <button
                      key={choice.tier}
                      type="button"
                      onClick={() => {
                        setSelectedTier(choice.tier);
                        playTactileSound("tick", preferences.audioEnabled);
                      }}
                      className={cn(
                        "flex flex-col justify-between rounded-xl border p-3.5 text-left transition-all",
                        isSelected
                          ? "border-[var(--color-primary)] bg-[var(--color-primary)]/10 ring-2 ring-[var(--color-primary)]/25"
                          : "border-[var(--color-border)] bg-[var(--color-background)] hover:border-[var(--color-primary)]/60"
                      )}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={cn(
                              "tabular-cell rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                              isSelected
                                ? "bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                                : "bg-[var(--color-muted)] text-[var(--color-foreground)]"
                            )}
                          >
                            Tier {choice.tier} · {choice.badge}
                          </span>
                        </div>
                        <div className="mt-2 text-sm font-bold text-[var(--color-foreground)]">
                          {choice.personaTitle}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[var(--color-muted-foreground)]">
                          {choice.selfCheckId}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Mode Tutorial vs Mode Challenge Picker */}
            <div className="mt-5">
              <span className="text-xs font-bold tracking-wider text-[var(--color-muted-foreground)] uppercase">
                2. Pilih Gaya Belajar Awal di Studio (Bisa Diganti Kapan Saja)
              </span>
              <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedMode("tutorial");
                    playTactileSound("tick", preferences.audioEnabled);
                  }}
                  className={cn(
                    "flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all",
                    selectedMode === "tutorial"
                      ? "border-[var(--color-primary)] bg-[var(--color-primary)]/10 ring-2 ring-[var(--color-primary)]/25"
                      : "border-[var(--color-border)] bg-[var(--color-background)] hover:border-[var(--color-primary)]/60"
                  )}
                >
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--color-primary)]/15 text-[var(--color-primary)]">
                    <GraduationCap className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-[var(--color-foreground)]">
                        Mode Tutorial Terpandu
                      </span>
                      <span className="rounded bg-[var(--color-primary)]/15 px-1.5 py-0.5 text-[10px] font-bold text-[var(--color-primary)]">
                        Pop-up Bari + Shadow
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--color-muted-foreground)]">
                      Karakter Bari muncul langsung di sel/baris target dengan <strong>bayangan rumus (shadow font)</strong> serta bedah lengkap kegunaan setiap operasi.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedMode("challenge");
                    playTactileSound("tick", preferences.audioEnabled);
                  }}
                  className={cn(
                    "flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all",
                    selectedMode === "challenge"
                      ? "border-[var(--color-accent)] bg-[var(--color-accent)]/10 ring-2 ring-[var(--color-accent)]/25"
                      : "border-[var(--color-border)] bg-[var(--color-background)] hover:border-[var(--color-accent)]/60"
                  )}
                >
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--color-accent)]/15 text-[var(--color-accent)]">
                    <Flame className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-[var(--color-foreground)]">
                        Mode Challenge Mandiri
                      </span>
                      <span className="rounded bg-[var(--color-accent)]/15 px-1.5 py-0.5 text-[10px] font-bold text-[var(--color-accent)]">
                        Tanpa Bayangan
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--color-muted-foreground)]">
                      Tanpa pop-up penuntun &amp; tanpa shadow font — uji ketajaman rumus murni dengan timer aktif untuk membuktikan Mastery ★3.
                    </p>
                  </div>
                </button>
              </div>
            </div>

            {/* Selected Tier Mission Preview & Primary CTA */}
            <div className="mt-5 flex flex-col gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="tabular-cell text-[11px] font-bold text-[var(--color-primary)] uppercase">
                  Materi Pembuka Tier {selectedTier} · {starterMission.moduleCode}
                </div>
                <div className="mt-0.5 text-sm font-bold text-[var(--color-foreground)]">
                  {starterMission.titleId}
                </div>
                {tierMeta && (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {tierMeta.focusSkills.slice(0, 4).map((sk) => (
                      <span
                        key={sk}
                        className="tabular-cell rounded bg-[var(--color-muted)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--color-muted-foreground)]"
                      >
                        {sk}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleConfirmAndStart}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-5 py-3 text-sm font-bold text-[var(--color-on-primary)] shadow-sm transition-opacity hover:opacity-95"
              >
                <span>
                  Mulai Tier {selectedTier} ({selectedMode === "tutorial" ? "Tutorial" : "Challenge"})
                </span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Footer Shortcuts */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
              <button
                type="button"
                onClick={handleGoPlacement}
                className="inline-flex items-center gap-1.5 font-semibold text-[var(--color-primary)] hover:underline"
              >
                <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Belum yakin levelmu? Ambil Tes Placement 3 Menit</span>
              </button>
              <button
                type="button"
                onClick={handleDismissExplore}
                className="font-semibold text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
              >
                Jelajahi Halaman Dulu
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
