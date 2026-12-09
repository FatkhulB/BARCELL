import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft, ArrowRight, BookOpen, Calculator, Lightbulb } from "lucide-react";
import { PLAYBOOK_FUNCTIONS, getPlaybookFunction } from "@/data/playbook";
import { getPlaybookDeepTheory } from "@/data/playbook-theory";
import { getMissionBySlug } from "@/data/curriculum";
import { PlaybookLiveSandbox } from "@/components/playbook/PlaybookLiveSandbox";

export function generateStaticParams() {
  return PLAYBOOK_FUNCTIONS.map((f) => ({ fn: f.slug }));
}

export default async function PlaybookDetailPage({
  params,
}: {
  params: Promise<{ fn: string }>;
}) {
  const { fn: slug } = await params;
  const fn = getPlaybookFunction(slug);
  if (!fn) notFound();
  const deepTheory = getPlaybookDeepTheory(fn);

  const relatedMission = fn.relatedMissionSlug
    ? getMissionBySlug(fn.relatedMissionSlug)
    : undefined;

  const relatedHref = relatedMission
    ? relatedMission.mode === "clinic"
      ? `/clinic/${relatedMission.slug}`
      : relatedMission.mode === "capstone"
        ? `/capstone/${relatedMission.slug}`
        : `/learn/${relatedMission.tier}/${relatedMission.slug}`
    : null;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <Link
        href="/playbook"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--color-primary)] hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Kembali ke Formula Playbook</span>
      </Link>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <h1 className="tabular-cell text-3xl font-bold text-[var(--color-foreground)]">
          {fn.name}
        </h1>
        <span className="rounded-full bg-[var(--color-primary)]/12 px-3 py-1 text-xs font-bold text-[var(--color-primary)]">
          {fn.category} · Tier {fn.tier}
        </span>
        {fn.indoAlias && (
          <span className="rounded-full bg-[var(--color-muted)] px-3 py-1 text-xs font-semibold text-[var(--color-muted-foreground)]">
            Padanan Excel Indonesia: {fn.indoAlias}
          </span>
        )}
      </div>

      <p className="mt-3 text-base leading-relaxed text-[var(--color-foreground)]">
        {fn.summaryId}
      </p>

      {/* Mathematical Equation & Rationale Card */}
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-4">
          <div className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-[var(--color-primary)] uppercase">
            <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Persamaan &amp; Logika Matematis</span>
          </div>
          <code className="tabular-cell mt-2 block rounded-lg bg-[var(--color-background)] px-3 py-2 text-xs font-bold text-[var(--color-foreground)] sm:text-sm">
            {deepTheory.mathEquation}
          </code>
          <p className="mt-2 text-xs leading-relaxed text-[var(--color-muted-foreground)]">
            {deepTheory.mathExplanationId}
          </p>
        </div>

        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-4">
          <div className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-[var(--color-accent)] uppercase">
            <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kenapa Pakai Ini?</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[var(--color-foreground)]">
            {deepTheory.whyUseThisId}
          </p>
          <p className="mt-2 rounded-lg bg-[var(--color-muted)]/60 p-2 text-[11px] leading-relaxed text-[var(--color-muted-foreground)]">
            <strong className="text-[var(--color-foreground)]">Perbandingan: </strong>
            {deepTheory.alternativeVsId}
          </p>
        </div>
      </div>

      {/* Common Trap Callout */}
      <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[var(--color-warning)]/40 bg-[var(--color-warning)]/10 p-4 text-sm text-[var(--color-foreground)]">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-warning)]" />
        <div>
          <strong className="font-bold">Jebakan Umum di Dunia Kerja: </strong>
          {fn.commonTrapId}
        </div>
      </div>

      {/* Live Editable Sandbox */}
      <div className="mt-6">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-[var(--color-foreground)] uppercase">
          <BookOpen className="h-4 w-4 text-[var(--color-primary)]" />
          <span>Coba Edit Langsung di Grid Live</span>
        </h2>
        <PlaybookLiveSandbox fn={fn} />
      </div>

      {relatedMission && relatedHref && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-primary)]/40 bg-[var(--color-primary)]/8 p-4">
          <div>
            <div className="text-xs font-bold text-[var(--color-primary)] uppercase">
              Latih Fungsi Ini di Misi Bootcamp
            </div>
            <div className="mt-0.5 text-sm font-bold text-[var(--color-foreground)]">
              {relatedMission.titleId}
            </div>
          </div>
          <Link
            href={relatedHref}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-4 py-2 text-xs font-bold text-[var(--color-on-primary)]"
          >
            <span>Buka Misi</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}
    </div>
  );
}
