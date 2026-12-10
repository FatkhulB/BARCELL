"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { Command } from "cmdk";
import {
  BookOpen,
  Compass,
  FlaskConical,
  Keyboard,
  Moon,
  Search,
  Settings,
  Sparkles,
  Stethoscope,
  Sun,
  Trophy,
  Zap,
} from "lucide-react";
import { MISSIONS } from "@/data/curriculum";
import { PLAYBOOK_FUNCTIONS } from "@/data/playbook";
import { useBarcellStore } from "@/lib/storage/store";

export function CommandPalette() {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const {
    preferences,
    learnerProfile,
    setTierPickerOpen,
    updateLearnerProfile,
    updatePreferences,
  } = useBarcellStore();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    const onCustomOpen = () => setOpen(true);

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("barcell:open-palette", onCustomOpen);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("barcell:open-palette", onCustomOpen);
    };
  }, []);

  if (!open) return null;

  const urlMode =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("mode")
      : null;
  const effectiveStudioMode =
    urlMode === "tutorial" || urlMode === "challenge"
      ? urlMode
      : learnerProfile.preferredMode;

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Barcell Command Palette"
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/55 px-4 pt-[12vh] backdrop-blur-xs"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <Command label="Barcell Command Palette" className="flex flex-col">
          <div className="flex items-center gap-2 border-b border-[var(--color-border)] px-3.5 py-3">
            <Search className="h-4 w-4 text-[var(--color-muted-foreground)]" aria-hidden="true" />
            <Command.Input
              autoFocus
              placeholder="Cari misi bootcamp, fungsi Excel (XLOOKUP, FILTER...), lab, atau pengaturan..."
              className="w-full bg-transparent text-sm text-[var(--color-foreground)] placeholder:text-[var(--color-muted-foreground)] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="tabular-cell rounded border border-[var(--color-border)] px-1.5 py-0.5 text-[11px] text-[var(--color-muted-foreground)]"
            >
              ESC
            </button>
          </div>

          <Command.List className="max-h-[60vh] overflow-y-auto p-2">
            <Command.Empty className="py-8 text-center text-sm text-[var(--color-muted-foreground)]">
              Tidak ditemukan hasil yang cocok.
            </Command.Empty>

            <Command.Group
              heading="Aksi Cepat Bootcamp"
              className="px-2 py-1 text-[11px] font-semibold tracking-wider text-[var(--color-muted-foreground)] uppercase"
            >
              <Command.Item
                onSelect={() => {
                  setOpen(false);
                  setTierPickerOpen(true);
                }}
                className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-[var(--color-foreground)] aria-selected:bg-[var(--color-muted)]"
              >
                <Sparkles className="h-4 w-4 text-[var(--color-primary)]" />
                <span>Pilih / Ganti Tier Level Excel Bersama Bari (Saat ini: Tier {learnerProfile.selectedTier})</span>
              </Command.Item>
              <Command.Item
                onSelect={() => {
                  const nextMode = effectiveStudioMode === "tutorial" ? "challenge" : "tutorial";
                  updateLearnerProfile({ preferredMode: nextMode });
                  if (typeof window !== "undefined") {
                    window.dispatchEvent(
                      new CustomEvent("barcell:studio-mode-change", { detail: nextMode })
                    );
                  }
                  setOpen(false);
                }}
                className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-[var(--color-foreground)] aria-selected:bg-[var(--color-muted)]"
              >
                <Zap className="h-4 w-4 text-[var(--color-accent)]" />
                <span>
                  Toggle Mode Belajar (Saat ini:{" "}
                  {effectiveStudioMode === "tutorial" ? "Mode Tutorial" : "Mode Challenge"})
                </span>
              </Command.Item>
              <Command.Item
                onSelect={() => go("/dashboard")}
                className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-[var(--color-foreground)] aria-selected:bg-[var(--color-muted)]"
              >
                <Compass className="h-4 w-4 text-[var(--color-primary)]" />
                <span>Bento Bootcamp Hub (/dashboard)</span>
              </Command.Item>
              <Command.Item
                onSelect={() => go("/leaderboard")}
                className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-[var(--color-foreground)] aria-selected:bg-[var(--color-muted)]"
              >
                <Trophy className="h-4 w-4 text-[var(--color-accent)]" />
                <span>Top Leaderboard Level (/leaderboard)</span>
              </Command.Item>
              <Command.Item
                onSelect={() => go("/drill")}
                className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-[var(--color-foreground)] aria-selected:bg-[var(--color-muted)]"
              >
                <Zap className="h-4 w-4 text-[var(--color-accent)]" />
                <span>2-Minute Daily Drill (FSRS-Lite)</span>
              </Command.Item>
              <Command.Item
                onSelect={() => go("/dojo")}
                className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-[var(--color-foreground)] aria-selected:bg-[var(--color-muted)]"
              >
                <Keyboard className="h-4 w-4 text-[var(--color-accent)]" />
                <span>Shortcut Dojo — No-Mouse Arcade</span>
              </Command.Item>
              <Command.Item
                onSelect={() => go("/labs/pivot")}
                className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-[var(--color-foreground)] aria-selected:bg-[var(--color-muted)]"
              >
                <FlaskConical className="h-4 w-4 text-[var(--color-primary)]" />
                <span>Pivot Table Studio + Slicers</span>
              </Command.Item>
              <Command.Item
                onSelect={() => go("/labs/power-query")}
                className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-[var(--color-foreground)] aria-selected:bg-[var(--color-muted)]"
              >
                <FlaskConical className="h-4 w-4 text-[var(--color-primary)]" />
                <span>Visual Power Query ETL Lab</span>
              </Command.Item>
              <Command.Item
                onSelect={() => go("/labs/automation")}
                className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-[var(--color-foreground)] aria-selected:bg-[var(--color-muted)]"
              >
                <Sparkles className="h-4 w-4 text-[var(--color-primary)]" />
                <span>Automation Sandbox (Office Scripts, VBA, Goal Seek)</span>
              </Command.Item>
            </Command.Group>

            <Command.Group
              heading="Misi & Broken Sheet Clinic"
              className="mt-2 px-2 py-1 text-[11px] font-semibold tracking-wider text-[var(--color-muted-foreground)] uppercase"
            >
              {MISSIONS.map((m) => (
                <Command.Item
                  key={m.id}
                  value={`${m.titleId} ${m.tags.join(" ")} ${m.moduleCode}`}
                  onSelect={() =>
                    go(
                      m.mode === "clinic"
                        ? `/clinic/${m.slug}`
                        : m.mode === "capstone"
                          ? `/capstone/${m.slug}`
                          : `/learn/${m.tier}/${m.slug}`
                    )
                  }
                  className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm text-[var(--color-foreground)] aria-selected:bg-[var(--color-muted)]"
                >
                  <div className="flex items-center gap-2">
                    {m.mode === "clinic" ? (
                      <Stethoscope className="h-4 w-4 text-[var(--color-destructive)]" />
                    ) : (
                      <Compass className="h-4 w-4 text-[var(--color-primary)]" />
                    )}
                    <span className="truncate">{m.titleId}</span>
                  </div>
                  <span className="tabular-cell shrink-0 rounded bg-[var(--color-muted)] px-1.5 py-0.5 text-[11px] text-[var(--color-muted-foreground)]">
                    T{m.tier}
                  </span>
                </Command.Item>
              ))}
            </Command.Group>

            <Command.Group
              heading="Formula Playbook (Live Sandbox)"
              className="mt-2 px-2 py-1 text-[11px] font-semibold tracking-wider text-[var(--color-muted-foreground)] uppercase"
            >
              {PLAYBOOK_FUNCTIONS.map((fn) => (
                <Command.Item
                  key={fn.slug}
                  value={`${fn.name} ${fn.indoAlias ?? ""} ${fn.category} ${fn.summaryId}`}
                  onSelect={() => go(`/playbook/${fn.slug}`)}
                  className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm text-[var(--color-foreground)] aria-selected:bg-[var(--color-muted)]"
                >
                  <div className="flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-[var(--color-primary)]" />
                    <span className="tabular-cell font-semibold">{fn.name}</span>
                    <span className="truncate text-xs text-[var(--color-muted-foreground)]">
                      — {fn.category}
                    </span>
                  </div>
                </Command.Item>
              ))}
            </Command.Group>

            <Command.Group
              heading="Pengaturan Cepat"
              className="mt-2 px-2 py-1 text-[11px] font-semibold tracking-wider text-[var(--color-muted-foreground)] uppercase"
            >
              <Command.Item
                onSelect={() => {
                  const nextTheme = resolvedTheme === "dark" ? "light" : "dark";
                  setTheme(nextTheme);
                  updatePreferences({ theme: nextTheme });
                  setOpen(false);
                }}
                className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-[var(--color-foreground)] aria-selected:bg-[var(--color-muted)]"
              >
                {resolvedTheme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                <span>Ubah Tema (Light Paper ↔ Dark Slate)</span>
              </Command.Item>
              <Command.Item
                onSelect={() => {
                  updatePreferences({
                    argSeparator: preferences.argSeparator === ";" ? "," : ";",
                  });
                  setOpen(false);
                }}
                className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-[var(--color-foreground)] aria-selected:bg-[var(--color-muted)]"
              >
                <Settings className="h-4 w-4 text-[var(--color-primary)]" />
                <span>
                  Toggle Pemisah Argumen Regional (Saat ini:{" "}
                  {preferences.argSeparator === ";" ? "Titik Koma ;" : "Koma ,"})
                </span>
              </Command.Item>
              <Command.Item
                onSelect={() => {
                  updatePreferences({
                    osKeymap: preferences.osKeymap === "mac" ? "win" : "mac",
                  });
                  setOpen(false);
                }}
                className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-[var(--color-foreground)] aria-selected:bg-[var(--color-muted)]"
              >
                <Keyboard className="h-4 w-4 text-[var(--color-primary)]" />
                <span>
                  Toggle Keymap OS (Saat ini:{" "}
                  {preferences.osKeymap === "mac" ? "macOS (Cmd)" : "Windows (Ctrl)"})
                </span>
              </Command.Item>
            </Command.Group>
          </Command.List>
        </Command>
      </div>
    </div>
  );
}
