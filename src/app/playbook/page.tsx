"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Search } from "lucide-react";
import { PLAYBOOK_CATEGORIES, PLAYBOOK_FUNCTIONS, type PlaybookCategory } from "@/data/playbook";
import { formatSyntaxSignature } from "@/lib/engine/regional-lexer";
import { useBarcellStore } from "@/lib/storage/store";
import { cn } from "@/lib/utils";

export default function PlaybookIndexPage() {
  const { preferences } = useBarcellStore();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<PlaybookCategory | "All">("All");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PLAYBOOK_FUNCTIONS.filter((f) => {
      if (category !== "All" && f.category !== category) return false;
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        (f.indoAlias?.toLowerCase().includes(q) ?? false) ||
        f.summaryId.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-wider text-[var(--color-primary)] uppercase">
            Kamus Fungsi Live Sandbox · {PLAYBOOK_FUNCTIONS.length} Fungsi
          </p>
          <h1 className="mt-1 flex items-center gap-2 text-3xl font-bold text-[var(--color-foreground)]">
            <BookOpen className="h-7 w-7 text-[var(--color-primary)]" />
            <span>Interactive Formula Playbook</span>
          </h1>
          <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">
            Klik fungsi mana pun untuk langsung mencoba dan mengedit rumusnya di grid live dengan pemisah regional <code className="tabular-cell font-bold">{preferences.argSeparator}</code>.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--color-muted-foreground)]" />
          <input
            type="text"
            aria-label="Cari fungsi Excel"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari XLOOKUP, FILTER, PMT..."
            className="h-10 w-full rounded-xl border border-[var(--color-input-border)] bg-[var(--color-card)] pr-3 pl-9 text-sm text-[var(--color-foreground)]"
          />
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="mt-5 flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setCategory("All")}
          className={cn(
            "rounded-lg border px-3 py-1.5 text-xs font-bold",
            category === "All"
              ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
              : "border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-foreground)]"
          )}
        >
          Semua ({PLAYBOOK_FUNCTIONS.length})
        </button>
        {PLAYBOOK_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={cn(
              "rounded-lg border px-3 py-1.5 text-xs font-semibold",
              category === cat
                ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                : "border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
            )}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Functions Grid */}
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((fn) => (
          <Link
            key={fn.slug}
            href={`/playbook/${fn.slug}`}
            className="group flex flex-col justify-between rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-4 transition-colors hover:border-[var(--color-primary)]"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="tabular-cell text-base font-bold text-[var(--color-primary)]">
                    {fn.name}
                  </span>
                  {fn.indoAlias && (
                    <span className="rounded bg-[var(--color-muted)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--color-muted-foreground)]">
                      ID: {fn.indoAlias}
                    </span>
                  )}
                </div>
                <span className="tabular-cell rounded-full bg-[var(--color-muted)] px-2 py-0.5 text-[10px] font-bold text-[var(--color-muted-foreground)]">
                  T{fn.tier}
                </span>
              </div>

              <code className="tabular-cell mt-1.5 block truncate text-[11px] text-[var(--color-muted-foreground)]">
                ={formatSyntaxSignature(fn.syntaxCanonical, preferences.argSeparator)}
              </code>
              <p className="mt-2 text-xs leading-relaxed text-[var(--color-foreground)]">
                {fn.summaryId}
              </p>
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-[var(--color-border)]/70 pt-2.5 text-xs">
              <span className="text-[11px] text-[var(--color-muted-foreground)]">{fn.category}</span>
              <span className="inline-flex items-center gap-1 font-bold text-[var(--color-primary)]">
                Coba Live
                <ArrowRight className="h-3 w-3" />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
