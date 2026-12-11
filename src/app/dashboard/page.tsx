"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  Cloud,
  CloudOff,
  Compass,
  Cpu,
  Database,
  FileSpreadsheet,
  Flame,
  Keyboard,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Star,
  Stethoscope,
  TableProperties,
  Trophy,
  Zap,
} from "lucide-react";
import { ActivityHeatmap } from "@/components/charts/ActivityHeatmap";
import { SkillRadarChart } from "@/components/charts/SkillRadarChart";
import { BariCompanionBanner } from "@/components/mascot/BariMascot";
import { AnimatedCounter, ScrollReveal, SpotlightCard } from "@/components/motion/MotionPrimitives";
import { DAILY_DRILL_CARDS } from "@/data/bootcamp-labs";
import { BOOTCAMP_TIERS, MISSIONS, getMissionHref } from "@/data/curriculum";
import { getBranchesForMission } from "@/data/mission-branches";
import { isItemDue } from "@/lib/engine/fsrs-lite";
import { SKILL_AXES } from "@/lib/engine/skill-radar";
import type { RankedLeaderboardEntry } from "@/lib/leaderboard/ranking";
import { useBarcellStore } from "@/lib/storage/store";

export default function DashboardPage() {
  const {
    preferences,
    learnerProfile,
    setTierPickerOpen,
    setAccountModalOpen,
    progress,
    drillItems,
    dojoRecords,
    activityLog,
    xpTotal,
    levelInfo,
    streaks,
    skillRadar,
    totalStars,
    maxStars,
    completedCasesCount,
    totalCasesCount,
    completedSubchaptersCount,
    syncStatus,
    cloudUserId,
    lastSyncMessage,
    triggerCloudSync,
  } = useBarcellStore();

  const [topLeaders, setTopLeaders] = useState<RankedLeaderboardEntry[]>([]);
  const [totalCloudPlayers, setTotalCloudPlayers] = useState<number>(0);

  useEffect(() => {
    let active = true;
    fetch("/api/leaderboard?limit=3", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (Array.isArray(data.entries)) {
          setTopLeaders(data.entries);
        }
        if (typeof data.totalPlayers === "number") {
          setTotalCloudPlayers(data.totalPlayers);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [syncStatus, xpTotal]);

  // Next recommended mission prioritizes learner's chosen Skill Tier first (so Tier 5 Pro gets Pro material immediately!)
  const nextMission = useMemo(() => {
    const preferredPool = MISSIONS.filter((m) => m.tier >= learnerProfile.selectedTier);
    const searchOrder = [...preferredPool, ...MISSIONS.filter((m) => m.tier < learnerProfile.selectedTier)];
    const unstarted = searchOrder.find((m) => (progress[m.id]?.bestStars ?? 0) === 0);
    if (unstarted) return unstarted;
    const improvable = searchOrder.find((m) => (progress[m.id]?.bestStars ?? 0) < 3);
    return improvable ?? searchOrder[0] ?? MISSIONS[0];
  }, [learnerProfile.selectedTier, progress]);

  const dueDrillCount = useMemo(() => {
    let due = 0;
    for (const card of DAILY_DRILL_CARDS) {
      const item = drillItems[card.conceptKey];
      if (!item || isItemDue(item)) due++;
    }
    return due;
  }, [drillItems]);

  const bestDojoScore = Object.values(dojoRecords).reduce((m, r) => Math.max(m, r.bestScore), 0);
  const bestDojoCombo = Object.values(dojoRecords).reduce((m, r) => Math.max(m, r.bestCombo), 0);

  const weakestAxis = useMemo(() => {
    let minKey = SKILL_AXES[0];
    let minVal = Infinity;
    for (const ax of SKILL_AXES) {
      const val = skillRadar[ax.key] ?? 0;
      if (val < minVal) {
        minVal = val;
        minKey = ax;
      }
    }
    return { ...minKey, val: minVal };
  }, [skillRadar]);

  const hubBariMood =
    streaks.currentStreak >= 3
      ? "streak_fire"
      : totalStars > 0
        ? "cheering"
        : "waving";

  const hubBariMsg =
    streaks.currentStreak >= 3
      ? `Streak ${streaks.currentStreak} hari menyala! Lanjutkan "${nextMission.titleId}" atau pertajam sumbu ${weakestAxis.labelId} (${weakestAxis.val}/100).`
      : completedCasesCount === 0
        ? `Target aktif kamu: Tier ${learnerProfile.selectedTier} (${learnerProfile.preferredMode === "challenge" ? "Mode Challenge" : "Mode Tutorial"}). Siap mulai "${nextMission.titleId}" atau ubah level kapan saja!`
        : `Sumbu Skill Radar terlemah Anda saat ini: ${weakestAxis.labelId} (${weakestAxis.val}/100). Yuk kejar lewat misi "${nextMission.titleId}"!`;

  const nextMissionBranches = getBranchesForMission(nextMission.id);
  const nextMissionBranchNum = nextMissionBranches.find(
    (br) => (progress[br.mission.id]?.bestStars ?? 0) === 0
  )?.branchIndex;
  const nextMissionHref = getMissionHref(
    nextMission,
    learnerProfile.preferredMode,
    nextMissionBranchNum && nextMissionBranchNum > 1 ? nextMissionBranchNum : undefined
  );

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6 lg:px-8">
      {/* Header Greeting & Cloud Sync Action */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-wider text-[var(--color-primary)] uppercase">
            Bootcamp Hub · Simpan &amp; Update Progres Cloud
          </p>
          <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-[var(--color-foreground)] sm:text-3xl">
            Halo, {preferences.displayName} — Siap Naik Level Hari Ini?
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={syncStatus === "syncing"}
            onClick={() => {
              if (cloudUserId) {
                void triggerCloudSync();
              } else {
                setAccountModalOpen(true);
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] px-3 py-2 text-xs font-semibold text-[var(--color-foreground)] hover:border-[var(--color-primary)] disabled:opacity-60"
          >
            {cloudUserId ? (
              <Cloud className="h-4 w-4 text-[var(--color-success)]" />
            ) : (
              <CloudOff className="h-4 w-4 text-[var(--color-muted-foreground)]" />
            )}
            <span>
              {syncStatus === "syncing"
                ? "Mengupdate..."
                : cloudUserId
                  ? "Update Progres Cloud"
                  : "Daftar / Masuk Cloud"}
            </span>
            <RefreshCw className="h-3.5 w-3.5 text-[var(--color-primary)]" />
          </button>

          <button
            type="button"
            onClick={() => setTierPickerOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-primary)]/40 bg-[var(--color-primary)]/10 px-3 py-2 text-xs font-bold text-[var(--color-primary)] hover:bg-[var(--color-primary)] hover:text-[var(--color-on-primary)]"
          >
            <Sparkles className="h-4 w-4" />
            <span>Level Aktif: Tier {learnerProfile.selectedTier}</span>
          </button>

          <Link
            href="/placement"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] px-3 py-2 text-xs font-semibold text-[var(--color-foreground)] hover:border-[var(--color-primary)]"
          >
            <Compass className="h-4 w-4 text-[var(--color-primary)]" />
            <span>Placement Test</span>
          </Link>
        </div>
      </div>

      {lastSyncMessage && (
        <div className="mt-3 rounded-lg border border-[var(--color-primary)]/30 bg-[var(--color-primary)]/8 px-3.5 py-2 text-xs font-medium text-[var(--color-foreground)]">
          {lastSyncMessage}
        </div>
      )}

      {!cloudUserId && xpTotal > 0 && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--color-accent)]/40 bg-[var(--color-accent)]/10 px-3.5 py-2 text-xs">
          <span className="font-medium text-[var(--color-foreground)]">
            Kamu sudah mengumpulkan <strong>{xpTotal} XP (Lv. {levelInfo.level})</strong> di browser ini. Daftar atau masuk sekali agar progresmu tersimpan ke Supabase &amp; tampil di Leaderboard!
          </span>
          <button
            type="button"
            onClick={() => setAccountModalOpen(true)}
            className="shrink-0 rounded-md bg-[var(--color-primary)] px-3 py-1.5 font-bold text-[var(--color-on-primary)]"
          >
            Daftar / Masuk &amp; Simpan
          </button>
        </div>
      )}

      <BariCompanionBanner
        mood={hubBariMood}
        title="Bari · Bootcamp Mentor"
        message={hubBariMsg}
        className="mt-4"
      />

      {/* Top KPI Bento Strip */}
      <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Streak Card */}
        <SpotlightCard className="rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--color-muted-foreground)]">
              Daily Streak
            </span>
            <Flame className="h-4 w-4 text-[var(--color-accent)]" />
          </div>
          <div className="tabular-cell mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[var(--color-foreground)]">
              <AnimatedCounter value={streaks.currentStreak} suffix=" hari" />
            </span>
            <span className="text-xs text-[var(--color-muted-foreground)]">
              Rekor: {streaks.longestStreak}h
            </span>
          </div>
          <p className="mt-1 text-[11px] text-[var(--color-muted-foreground)]">
            Minimal 15 XP/hari untuk menjaga ritme bootcamp.
          </p>
        </SpotlightCard>

        {/* Mastery Stars Card */}
        <SpotlightCard className="rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--color-muted-foreground)]">
              Mastery Stars
            </span>
            <Star className="h-4 w-4 fill-[var(--color-accent)] text-[var(--color-accent)]" />
          </div>
          <div className="tabular-cell mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[var(--color-foreground)]">
              <AnimatedCounter value={totalStars} /> / {maxStars} ★
            </span>
            <span className="text-xs text-[var(--color-muted-foreground)]">
              ({completedCasesCount}/{totalCasesCount} kasus · {completedSubchaptersCount}/{MISSIONS.length} subbab)
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--color-muted)]">
            <div
              className="h-full rounded-full bg-[var(--color-primary)] transition-all"
              style={{ width: `${Math.round((totalStars / Math.max(1, maxStars)) * 100)}%` }}
            />
          </div>
        </SpotlightCard>

        {/* Bootcamp Level & XP */}
        <SpotlightCard className="rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--color-muted-foreground)]">
              Level Bootcamp
            </span>
            <Award className="h-4 w-4 text-[var(--color-primary)]" />
          </div>
          <div className="tabular-cell mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-[var(--color-foreground)]">
              Lv. <AnimatedCounter value={levelInfo.level} />
            </span>
            <span className="text-xs font-bold text-[var(--color-primary)]">
              {levelInfo.title}
            </span>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--color-muted)]">
              <div
                className="h-full rounded-full bg-[var(--color-accent)] transition-all"
                style={{ width: `${levelInfo.progressPct}%` }}
              />
            </div>
            <span className="tabular-cell text-[11px] font-semibold text-[var(--color-muted-foreground)]">
              <AnimatedCounter value={xpTotal} suffix=" XP" />
            </span>
          </div>
        </SpotlightCard>

        {/* Personal Best Speedrun */}
        <SpotlightCard className="rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--color-muted-foreground)]">
              Rekor Shortcut Dojo
            </span>
            <Trophy className="h-4 w-4 text-[var(--color-accent)]" />
          </div>
          <div className="tabular-cell mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[var(--color-foreground)]">
              <AnimatedCounter value={bestDojoScore} suffix=" pts" />
            </span>
            <span className="text-xs text-[var(--color-muted-foreground)]">
              Max Combo ×{bestDojoCombo}
            </span>
          </div>
          <Link
            href="/dojo"
            className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-[var(--color-primary)] hover:underline"
          >
            <span>Pecahkan rekor di Dojo</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        </SpotlightCard>
      </section>

      {/* Primary Asymmetric 12-Col Bento Row */}
      <ScrollReveal className="mt-6">
      <section className="grid gap-6 lg:grid-cols-12">
        {/* Left 7 cols: Continue Active Mission + 12-Week Practice Heatmap */}
        <div className="flex flex-col gap-6 lg:col-span-7">
          {/* Continue Active Mission Card */}
          <div className="rounded-xl border border-[var(--color-primary)]/40 bg-[var(--color-card)] p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="tabular-cell rounded-full bg-[var(--color-primary)]/12 px-2.5 py-0.5 text-xs font-bold text-[var(--color-primary)]">
                Lanjutkan Latihan · Tier {nextMission.tier} ({nextMission.moduleCode})
              </span>
              <span className="tabular-cell text-xs text-[var(--color-muted-foreground)]">
                ~{nextMission.estimatedMinutes} menit
              </span>
            </div>

            <h2 className="mt-3 text-xl font-bold text-[var(--color-foreground)]">
              {nextMission.titleId}
            </h2>
            <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">
              {nextMission.subtitleId}
            </p>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {nextMission.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md bg-[var(--color-muted)] px-2 py-0.5 text-[11px] font-semibold text-[var(--color-muted-foreground)]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
              <Link
                href={nextMissionHref}
                className="inline-flex items-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 py-2.5 text-sm font-bold text-[var(--color-on-primary)] shadow-xs hover:opacity-95"
              >
                <FileSpreadsheet className="h-4 w-4" />
                <span>Masuk Studio</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* 12-Week Personal Activity Heatmap */}
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-5">
            <ActivityHeatmap activityLog={activityLog} />
          </div>

          {/* 5-Tier Progress Summary */}
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[var(--color-foreground)]">
                Progres Kurikulum Bootcamp (Tier 0 → 5)
              </h2>
              <Link
                href="/tracks"
                className="text-xs font-bold text-[var(--color-primary)] hover:underline"
              >
                Buka Peta Lengkap
              </Link>
            </div>
            <div className="mt-3 space-y-2.5">
              {BOOTCAMP_TIERS.map((t) => {
                const tierMissions = MISSIONS.filter((m) => m.tier === t.tier);
                const tierBranches = tierMissions.flatMap((m) => getBranchesForMission(m.id));
                const earned = tierBranches.reduce(
                  (acc, br) => acc + (progress[br.mission.id]?.bestStars ?? 0),
                  0
                );
                const possible = tierBranches.length * 3;
                const pct = possible > 0 ? Math.round((earned / possible) * 100) : 0;
                return (
                  <div key={t.tier}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--color-foreground)]">
                        {t.titleId}
                      </span>
                      <span className="tabular-cell font-semibold text-[var(--color-muted-foreground)]">
                        {earned}/{possible} ★ ({pct}%)
                      </span>
                    </div>
                    <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-[var(--color-muted)]">
                      <div
                        className="h-full rounded-full bg-[var(--color-primary)] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right 5 cols: 6-Axis Skill Radar + Daily Drill + Quick Labs Launcher */}
        <div className="flex flex-col gap-6 lg:col-span-5">
          {/* 6-Axis Skill Radar */}
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-5">
            <h2 className="mb-3 text-sm font-bold text-[var(--color-foreground)]">
              6-Axis Skill Radar Pribadi
            </h2>
            <SkillRadarChart scores={skillRadar} />
          </div>

          {/* 2-Minute Daily Drill Card */}
          <div className="rounded-xl border border-[var(--color-accent)]/40 bg-[var(--color-card)] p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Zap className="h-5 w-5 text-[var(--color-accent)]" />
                <h2 className="text-base font-bold text-[var(--color-foreground)]">
                  2-Minute Daily Drill
                </h2>
              </div>
              <span className="tabular-cell rounded-full bg-[var(--color-accent)]/15 px-2.5 py-0.5 text-xs font-bold text-[var(--color-accent)]">
                {dueDrillCount} kartu siap
              </span>
            </div>
            <p className="mt-1.5 text-xs text-[var(--color-muted-foreground)]">
              Spaced Repetition (FSRS-lite) menguji ulang rumus, shortcut, dan jebakan error tepat sebelum terlupa.
            </p>
            <Link
              href="/drill"
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--color-accent)] px-4 py-2.5 text-sm font-bold text-[var(--color-on-accent)] hover:opacity-95"
            >
              <Zap className="h-4 w-4" />
              <span>Mulai Daily Drill (+15 XP)</span>
            </Link>
          </div>

          {/* Top Leaderboard Level Preview Card */}
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-[var(--color-accent)]" />
                <h2 className="text-sm font-bold text-[var(--color-foreground)]">
                  Top Leaderboard Level
                </h2>
              </div>
              <Link
                href="/leaderboard"
                className="text-xs font-bold text-[var(--color-primary)] hover:underline"
              >
                Lihat Semua ({totalCloudPlayers})
              </Link>
            </div>

            {topLeaders.length > 0 ? (
              <div className="mt-3 space-y-2">
                {topLeaders.map((leader) => (
                  <div
                    key={`${leader.rank}-${leader.displayName}`}
                    className="flex items-center justify-between rounded-lg border border-[var(--color-border)] bg-[var(--color-background)] px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="tabular-cell font-bold text-[var(--color-accent)]">
                        #{leader.rank}
                      </span>
                      <span className="font-semibold text-[var(--color-foreground)]">
                        {leader.displayName}
                      </span>
                      {leader.isCurrentUser && (
                        <span className="rounded-full bg-[var(--color-primary)]/15 px-1.5 py-0.5 text-[10px] font-bold text-[var(--color-primary)]">
                          Anda
                        </span>
                      )}
                    </div>
                    <div className="tabular-cell font-bold text-[var(--color-primary)]">
                      Lv. {leader.level} · {leader.xpTotal} XP
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-background)] p-3 text-xs text-[var(--color-muted-foreground)]">
                Belum ada user tersinkron di Supabase. Posisi lokalmu saat ini:{" "}
                <strong className="text-[var(--color-foreground)]">
                  Lv. {levelInfo.level} ({xpTotal} XP)
                </strong>
                .
              </div>
            )}
          </div>

          {/* Anti-Monotony Bootcamp Rotation Strip */}
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-5">
            <h2 className="text-sm font-bold text-[var(--color-foreground)]">
              Rotasi Lab Teknis (Pecah Monotoni)
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {[
                { href: "/labs/pivot", label: "Pivot Studio", icon: TableProperties },
                { href: "/labs/power-query", label: "Power Query ETL", icon: Database },
                { href: "/labs/automation", label: "Scripts & VBA", icon: Cpu },
                { href: "/dojo", label: "Shortcut Dojo", icon: Keyboard },
                { href: "/clinic", label: "Sheet Clinic", icon: Stethoscope },
                { href: "/exam", label: "Mock Exam", icon: ShieldCheck },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="flex items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-background)] px-3 py-2.5 text-xs font-semibold text-[var(--color-foreground)] transition-colors hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
                  >
                    <Icon className="h-4 w-4 shrink-0 text-[var(--color-primary)]" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </section>
      </ScrollReveal>
    </div>
  );
}
