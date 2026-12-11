"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Award,
  Cloud,
  CloudOff,
  Crown,
  Flame,
  FlaskConical,
  Medal,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
  Trophy,
  UserCheck,
} from "lucide-react";
import { BariCompanionBanner } from "@/components/mascot/BariMascot";
import { AnimatedCounter, ScrollReveal, SpotlightCard } from "@/components/motion/MotionPrimitives";
import { BOOTCAMP_TIERS } from "@/data/curriculum";
import type { SkillTierLevel } from "@/lib/engine/types";
import {
  LEVEL_LADDER_MILESTONES,
  mergeLocalSandboxPreview,
  type LeaderboardSortKey,
  type RankedLeaderboardEntry,
  type RawLeaderboardEntry,
} from "@/lib/leaderboard/ranking";
import { useBarcellStore } from "@/lib/storage/store";
import { cn } from "@/lib/utils";

interface LeaderboardApiResponse {
  configured: boolean;
  entries: RankedLeaderboardEntry[];
  currentUserEntry: RankedLeaderboardEntry | null;
  totalPlayers: number;
  signedInEmail: string | null;
  error?: string;
}

const SORT_OPTIONS: Array<{ key: LeaderboardSortKey; label: string }> = [
  { key: "xp", label: "Level & EXP Tertinggi" },
  { key: "stars", label: "Total Bintang" },
  { key: "streak", label: "Daily Streak" },
];

export function LeaderboardExperience() {
  const {
    hydrated,
    preferences,
    learnerProfile,
    xpTotal,
    levelInfo,
    streaks,
    totalStars,
    completedCasesCount,
    completedLabs,
    cloudUserId,
    syncStatus,
    triggerCloudSync,
    setAccountModalOpen,
  } = useBarcellStore();

  const [tierFilter, setTierFilter] = useState<SkillTierLevel | "all">("all");
  const [sortBy, setSortBy] = useState<LeaderboardSortKey>("xp");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [payload, setPayload] = useState<LeaderboardApiResponse | null>(null);

  const loadLeaderboard = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const qs = new URLSearchParams({
        tier: String(tierFilter),
        sort: sortBy,
        limit: "50",
      });
      const res = await fetch(`/api/leaderboard?${qs.toString()}`, {
        cache: "no-store",
      });
      const data = (await res.json()) as LeaderboardApiResponse;
      if (!res.ok) {
        setErrorMsg(data.error ?? "Gagal memuat leaderboard dari Supabase.");
        return;
      }
      setPayload(data);
    } catch {
      setErrorMsg("Tidak dapat menghubungi server Barcell untuk memuat leaderboard.");
    } finally {
      setLoading(false);
    }
  }, [sortBy, tierFilter]);

  useEffect(() => {
    void loadLeaderboard();
  }, [loadLeaderboard]);

  useEffect(() => {
    const onRefresh = () => {
      void loadLeaderboard();
    };
    window.addEventListener("barcell:leaderboard-refresh", onRefresh);
    return () => window.removeEventListener("barcell:leaderboard-refresh", onRefresh);
  }, [loadLeaderboard]);

  const localPreviewRow: RawLeaderboardEntry | null = useMemo(() => {
    if (!hydrated) return null;
    return {
      displayName: preferences.displayName?.trim() || "Pelajar Barcell",
      selectedTier: learnerProfile.selectedTier,
      xpTotal,
      level: levelInfo.level,
      levelTitle: levelInfo.title,
      streakCurrent: streaks.currentStreak,
      longestStreak: streaks.longestStreak,
      missionsCompleted: completedCasesCount,
      totalStars,
      completedLabsCount: completedLabs.length,
      updatedAt: new Date().toISOString(),
    };
  }, [
    completedCasesCount,
    completedLabs.length,
    hydrated,
    learnerProfile.selectedTier,
    levelInfo.level,
    levelInfo.title,
    preferences.displayName,
    streaks.currentStreak,
    streaks.longestStreak,
    totalStars,
    xpTotal,
  ]);

  const { displayEntries, activeUserEntry, cloudCount } = useMemo(() => {
    const cloudRows: RawLeaderboardEntry[] = payload?.entries ?? [];
    const totalCloud = payload?.totalPlayers ?? cloudRows.length;

    if (cloudUserId && payload?.currentUserEntry) {
      return {
        displayEntries: payload.entries,
        activeUserEntry: payload.currentUserEntry,
        cloudCount: totalCloud,
      };
    }

    const previewAllowed =
      !cloudUserId &&
      localPreviewRow &&
      (tierFilter === "all" || localPreviewRow.selectedTier === tierFilter);

    const merged = mergeLocalSandboxPreview(
      cloudRows,
      previewAllowed ? localPreviewRow : null,
      { tierFilter, sortBy }
    );

    return {
      displayEntries: merged.ranked,
      activeUserEntry: merged.previewEntry,
      cloudCount: totalCloud,
    };
  }, [cloudUserId, localPreviewRow, payload, sortBy, tierFilter]);

  const topThree = displayEntries.slice(0, 3);

  const bariMood = !cloudUserId
    ? "waving"
    : activeUserEntry?.rank === 1
      ? "cheering"
      : streaks.currentStreak >= 3
        ? "streak_fire"
        : "idle";

  const bariMessage = useMemo(() => {
    if (!cloudUserId) {
      return `Saat ini kamu berada di Mode Local Sandbox (Lv. ${levelInfo.level} · ${xpTotal} XP). Daftar atau masuk sekali saja supaya progresmu tersimpan ke Supabase, bisa diupdate kapan saja, dan tampil resmi di Top Leaderboard!`;
    }
    if (!activeUserEntry) {
      return "Akun Supabase-mu sudah aktif! Klik Update Progres & Rank untuk mencatat peringkat Level dan EXP ke Leaderboard.";
    }
    if (activeUserEntry.rank === 1) {
      return `Mantap! Kamu memuncaki Rank #1 (${activeUserEntry.levelTitle} · Lv. ${activeUserEntry.level}) dengan ${activeUserEntry.xpTotal} XP. Pertahankan streak dan taklukkan cabang kasus Tier 5!`;
    }
    const aboveEntry = displayEntries.find((e) => e.rank === activeUserEntry.rank - 1);
    if (aboveEntry) {
      const xpGap = Math.max(1, aboveEntry.xpTotal - activeUserEntry.xpTotal + 1);
      return `Kamu di Rank #${activeUserEntry.rank} (Lv. ${activeUserEntry.level}). Butuh +${xpGap} XP lagi untuk menyalip ${aboveEntry.displayName} di Rank #${aboveEntry.rank}!`;
    }
    return `Kamu di Rank #${activeUserEntry.rank} · ${activeUserEntry.levelTitle}. Kerjakan misi, cabang kasus, dan PowerLabs untuk naik level!`;
  }, [activeUserEntry, cloudUserId, displayEntries, levelInfo.level, xpTotal]);

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider text-[var(--color-primary)] uppercase">
            <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Top Leaderboard Level · Barcell Bootcamp</span>
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--color-foreground)] sm:text-3xl">
            Peringkat Level, Tier &amp; EXP Antar User
          </h1>
          <p className="mt-1 text-xs text-[var(--color-muted-foreground)] sm:text-sm">
            Diurutkan deterministik dari hasil latihan nyata di Supabase ({cloudCount} pengguna tersinkron).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {cloudUserId ? (
            <>
              <button
                type="button"
                disabled={syncStatus === "syncing"}
                onClick={async () => {
                  await triggerCloudSync();
                  await loadLeaderboard();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-3.5 py-2 text-xs font-bold text-[var(--color-on-primary)] shadow-xs hover:opacity-95 disabled:opacity-60"
              >
                <Cloud className="h-4 w-4" aria-hidden="true" />
                <span>
                  {syncStatus === "syncing" ? "Mengupdate..." : "Update Progres & Rank"}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setAccountModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] px-3 py-2 text-xs font-semibold text-[var(--color-foreground)] hover:border-[var(--color-primary)]"
              >
                <UserCheck className="h-3.5 w-3.5 text-[var(--color-primary)]" aria-hidden="true" />
                <span>Profil &amp; Ganti Akun</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setAccountModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-3.5 py-2 text-xs font-bold text-[var(--color-on-primary)] shadow-xs hover:opacity-95"
            >
              <CloudOff className="h-4 w-4" aria-hidden="true" />
              <span>Daftar / Masuk untuk Simpan Rank</span>
            </button>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={() => void loadLeaderboard()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] px-3 py-2 text-xs font-semibold text-[var(--color-foreground)] hover:border-[var(--color-primary)] disabled:opacity-60"
          >
            <RefreshCw className={cn("h-3.5 w-3.5 text-[var(--color-primary)]", loading && "animate-spin")} />
            <span>Muat Ulang</span>
          </button>
        </div>
      </div>

      {/* Bari Companion */}
      <BariCompanionBanner
        mood={bariMood}
        title="Bari · Leaderboard Judge"
        message={bariMessage}
        className="mt-4"
      />

      {errorMsg && (
        <div className="mt-4 rounded-xl border border-[var(--color-destructive)]/40 bg-[var(--color-destructive)]/10 px-4 py-3 text-xs font-semibold text-[var(--color-destructive)]">
          {errorMsg}
        </div>
      )}

      {/* Active User Rank Spotlight + Filter Bar */}
      <section className="mt-6 grid gap-4 lg:grid-cols-12">
        {/* Current User Rank Spotlight */}
        <SpotlightCard className="rounded-2xl border border-[var(--color-primary)]/40 bg-[var(--color-card)] p-5 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-primary)]/12 px-2.5 py-0.5 text-[11px] font-bold text-[var(--color-primary)]">
              {cloudUserId ? (
                <>
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Rank Resmi Supabase</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Preview Local Sandbox</span>
                </>
              )}
            </span>
            <span className="tabular-cell text-xs font-semibold text-[var(--color-muted-foreground)]">
              Tier {learnerProfile.selectedTier} Aktif
            </span>
          </div>

          <div className="mt-3 flex items-baseline justify-between gap-3">
            <div>
              <div className="text-lg font-bold text-[var(--color-foreground)]">
                {activeUserEntry?.displayName ?? preferences.displayName}
              </div>
              <div className="mt-0.5 text-xs font-semibold text-[var(--color-primary)]">
                Lv. {activeUserEntry?.level ?? levelInfo.level} ·{" "}
                {activeUserEntry?.levelTitle ?? levelInfo.title}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[11px] font-semibold text-[var(--color-muted-foreground)]">
                Peringkat
              </div>
              <div className="tabular-cell text-2xl font-bold text-[var(--color-foreground)]">
                #{activeUserEntry?.rank ?? 1}
              </div>
            </div>
          </div>

          <div className="mt-4">
            <div className="flex items-center justify-between text-xs">
              <span className="tabular-cell font-bold text-[var(--color-foreground)]">
                <AnimatedCounter value={activeUserEntry?.xpTotal ?? xpTotal} suffix=" XP" />
              </span>
              <span className="tabular-cell text-[var(--color-muted-foreground)]">
                +{activeUserEntry?.xpToNextLevel ?? Math.max(0, levelInfo.nextLevelXp - levelInfo.currentLevelXp)} XP ke Lv. {(activeUserEntry?.level ?? levelInfo.level) + 1}
              </span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[var(--color-muted)]">
              <div
                className="h-full rounded-full bg-[var(--color-primary)] transition-all"
                style={{ width: `${activeUserEntry?.levelProgressPct ?? levelInfo.progressPct}%` }}
              />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-[var(--color-border)] pt-3 text-center">
            <div>
              <div className="text-[11px] text-[var(--color-muted-foreground)]">Bintang</div>
              <div className="tabular-cell text-sm font-bold text-[var(--color-foreground)]">
                {activeUserEntry?.totalStars ?? totalStars} ★
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--color-muted-foreground)]">Misi Lulus</div>
              <div className="tabular-cell text-sm font-bold text-[var(--color-foreground)]">
                {activeUserEntry?.missionsCompleted ?? completedCasesCount}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--color-muted-foreground)]">Streak</div>
              <div className="tabular-cell text-sm font-bold text-[var(--color-foreground)]">
                {activeUserEntry?.streakCurrent ?? streaks.currentStreak} hari
              </div>
            </div>
          </div>
        </SpotlightCard>

        {/* Tier & Sort Filters + Level Ladder Summary */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-5 lg:col-span-7">
          <div>
            <div className="text-xs font-bold text-[var(--color-foreground)]">
              Filter Tier Excel &amp; Urutan Peringkat
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setTierFilter("all")}
                className={cn(
                  "rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors",
                  tierFilter === "all"
                    ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                    : "border-[var(--color-border)] bg-[var(--color-background)] text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
                )}
              >
                Semua Tier
              </button>
              {BOOTCAMP_TIERS.map((t) => (
                <button
                  key={t.tier}
                  type="button"
                  onClick={() => setTierFilter(t.tier)}
                  className={cn(
                    "tabular-cell rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors",
                    tierFilter === t.tier
                      ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                      : "border-[var(--color-border)] bg-[var(--color-background)] text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
                  )}
                >
                  Tier {t.tier}
                </button>
              ))}
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {SORT_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setSortBy(opt.key)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                    sortBy === opt.key
                      ? "border-[var(--color-accent)] bg-[var(--color-accent)]/15 text-[var(--color-foreground)]"
                      : "border-[var(--color-border)] bg-[var(--color-background)] text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-[var(--color-border)] pt-3">
            <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold text-[var(--color-muted-foreground)] uppercase">
              <Award className="h-3.5 w-3.5 text-[var(--color-primary)]" />
              <span>Jenjang Gelar Level Barcell</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {LEVEL_LADDER_MILESTONES.map((m) => {
                const unlocked = (activeUserEntry?.level ?? levelInfo.level) >= m.minLevel;
                return (
                  <div
                    key={m.minLevel}
                    className={cn(
                      "rounded-lg border px-2.5 py-1.5 text-[11px]",
                      unlocked
                        ? "border-[var(--color-primary)]/40 bg-[var(--color-primary)]/8 text-[var(--color-foreground)]"
                        : "border-[var(--color-border)] bg-[var(--color-background)] text-[var(--color-muted-foreground)]"
                    )}
                  >
                    <div className="tabular-cell font-bold">
                      Lv. {m.minLevel}+ · {m.title}
                    </div>
                    <div className="text-[10px] leading-snug opacity-80">
                      {m.minXp} XP · {m.badgeLabel}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Top 3 Podium Cards */}
      {topThree.length > 0 && (
        <ScrollReveal className="mt-6">
          <section aria-label="Podium Top 3 Level">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-[var(--color-foreground)]">
              <Crown className="h-4 w-4 text-[var(--color-accent)]" />
              <span>Podium Top 3 Level</span>
            </h2>
            <div className="grid gap-4 md:grid-cols-3">
              {topThree.map((entry) => {
                const isFirst = entry.rank === 1;
                const isSecond = entry.rank === 2;
                return (
                  <SpotlightCard
                    key={`${entry.rank}-${entry.displayName}-${entry.isLocalPreview ? "local" : "cloud"}`}
                    className={cn(
                      "rounded-2xl border p-5 transition-colors",
                      isFirst
                        ? "border-[var(--color-accent)]/60 bg-[var(--color-card)] shadow-sm"
                        : isSecond
                          ? "border-[var(--color-primary)]/40 bg-[var(--color-card)]"
                          : "border-[var(--color-border)] bg-[var(--color-card)]",
                      entry.isCurrentUser && "ring-2 ring-[var(--color-primary)]/35"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={cn(
                          "tabular-cell inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold",
                          isFirst
                            ? "bg-[var(--color-accent)] text-[var(--color-on-accent)]"
                            : isSecond
                              ? "bg-[var(--color-primary)]/15 text-[var(--color-primary)]"
                              : "bg-[var(--color-muted)] text-[var(--color-foreground)]"
                        )}
                      >
                        <Medal className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Rank #{entry.rank}</span>
                      </span>
                      <span className="tabular-cell rounded-md bg-[var(--color-muted)] px-2 py-0.5 text-[11px] font-bold text-[var(--color-muted-foreground)]">
                        Tier {entry.selectedTier}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      <span className="text-base font-bold text-[var(--color-foreground)]">
                        {entry.displayName}
                      </span>
                      {entry.isCurrentUser && (
                        <span className="rounded-full bg-[var(--color-primary)]/12 px-2 py-0.5 text-[10px] font-bold text-[var(--color-primary)]">
                          {entry.isLocalPreview ? "Anda (Lokal)" : "Anda"}
                        </span>
                      )}
                    </div>

                    <div className="mt-1 flex items-baseline justify-between">
                      <span className="tabular-cell text-xl font-bold text-[var(--color-primary)]">
                        Lv. {entry.level}
                      </span>
                      <span className="text-xs font-bold text-[var(--color-foreground)]">
                        {entry.levelTitle}
                      </span>
                    </div>

                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--color-muted)]">
                      <div
                        className="h-full rounded-full bg-[var(--color-accent)] transition-all"
                        style={{ width: `${entry.levelProgressPct}%` }}
                      />
                    </div>

                    <div className="tabular-cell mt-3 flex items-center justify-between text-xs text-[var(--color-muted-foreground)]">
                      <span className="font-bold text-[var(--color-foreground)]">
                        {entry.xpTotal} XP
                      </span>
                      <span>
                        {entry.totalStars} ★ · {entry.streakCurrent}h streak
                      </span>
                    </div>
                  </SpotlightCard>
                );
              })}
            </div>
          </section>
        </ScrollReveal>
      )}

      {/* Full Leaderboard Table */}
      <ScrollReveal className="mt-6">
        <section className="overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] px-5 py-3.5">
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 text-[var(--color-primary)]" />
              <h2 className="text-sm font-bold text-[var(--color-foreground)]">
                Daftar Peringkat Lengkap ({displayEntries.length})
              </h2>
            </div>
            <span className="text-xs text-[var(--color-muted-foreground)]">
              {cloudCount === 0
                ? "Belum ada user login di Supabase — tampilkan preview lokal"
                : `${cloudCount} user tersimpan di Supabase`}
            </span>
          </div>

          {loading && displayEntries.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--color-muted-foreground)]">
              Memuat peringkat level dari Supabase...
            </div>
          ) : displayEntries.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-semibold text-[var(--color-foreground)]">
                Belum ada peserta di filter Tier {tierFilter}.
              </p>
              <p className="mt-1 text-xs text-[var(--color-muted-foreground)]">
                Pilih &quot;Semua Tier&quot; atau mulai latihan di Tier {tierFilter} dan login di /settings untuk menjadi peringkat #1!
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--color-border)] bg-[var(--color-muted)]/50 text-[11px] font-bold text-[var(--color-muted-foreground)] uppercase">
                    <th className="px-4 py-3">Rank</th>
                    <th className="px-4 py-3">Pengguna</th>
                    <th className="px-4 py-3">Level &amp; Gelar</th>
                    <th className="px-4 py-3">Tier Aktif</th>
                    <th className="px-4 py-3">EXP &amp; Progres Level</th>
                    <th className="px-4 py-3 text-right">Misi &amp; Bintang</th>
                    <th className="px-4 py-3 text-right">Labs</th>
                    <th className="px-4 py-3 text-right">Streak</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {displayEntries.map((row) => (
                    <tr
                      key={`${row.rank}-${row.displayName}-${row.isLocalPreview ? "preview" : "cloud"}`}
                      className={cn(
                        "transition-colors hover:bg-[var(--color-muted)]/35",
                        row.isCurrentUser && "bg-[var(--color-primary)]/8"
                      )}
                    >
                      <td className="tabular-cell px-4 py-3 font-bold text-[var(--color-foreground)]">
                        #{row.rank}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-[var(--color-foreground)]">
                            {row.displayName}
                          </span>
                          {row.isCurrentUser && (
                            <span
                              className={cn(
                                "rounded-full px-2 py-0.5 text-[10px] font-bold",
                                row.isLocalPreview
                                  ? "bg-[var(--color-accent)]/20 text-[var(--color-foreground)]"
                                  : "bg-[var(--color-primary)]/15 text-[var(--color-primary)]"
                              )}
                            >
                              {row.isLocalPreview ? "Anda · Belum Sync" : "Anda"}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="tabular-cell font-bold text-[var(--color-primary)]">
                          Lv. {row.level}
                        </span>
                        <span className="ml-1.5 text-[var(--color-muted-foreground)]">
                          · {row.levelTitle}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="tabular-cell rounded-md border border-[var(--color-border)] bg-[var(--color-background)] px-2 py-0.5 font-semibold">
                          Tier {row.selectedTier}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="tabular-cell min-w-[68px] font-bold text-[var(--color-foreground)]">
                            {row.xpTotal} XP
                          </span>
                          <div className="h-1.5 w-20 overflow-hidden rounded-full bg-[var(--color-muted)]">
                            <div
                              className="h-full rounded-full bg-[var(--color-primary)]"
                              style={{ width: `${row.levelProgressPct}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="tabular-cell px-4 py-3 text-right font-semibold text-[var(--color-foreground)]">
                        <span className="inline-flex items-center justify-end gap-1">
                          <span>{row.missionsCompleted} misi</span>
                          <span className="text-[var(--color-muted-foreground)]">·</span>
                          <Star className="h-3.5 w-3.5 fill-[var(--color-accent)] text-[var(--color-accent)]" />
                          <span>{row.totalStars}</span>
                        </span>
                      </td>
                      <td className="tabular-cell px-4 py-3 text-right text-[var(--color-muted-foreground)]">
                        <span className="inline-flex items-center justify-end gap-1">
                          <FlaskConical className="h-3.5 w-3.5 text-[var(--color-primary)]" />
                          <span>{row.completedLabsCount}</span>
                        </span>
                      </td>
                      <td className="tabular-cell px-4 py-3 text-right font-semibold text-[var(--color-foreground)]">
                        <span className="inline-flex items-center justify-end gap-1">
                          <Flame className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                          <span>{row.streakCurrent}h</span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </ScrollReveal>
    </div>
  );
}
