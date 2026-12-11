"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import {
  BookOpen,
  ChevronDown,
  Cloud,
  CloudOff,
  Compass,
  Flame,
  FlaskConical,
  GraduationCap,
  Keyboard,
  LayoutDashboard,
  Menu,
  Moon,
  Search,
  Settings,
  ShieldCheck,
  Stethoscope,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from "lucide-react";
import { useBarcellStore } from "@/lib/storage/store";
import { ScrollProgressBar } from "@/components/motion/MotionPrimitives";
import { cn } from "@/lib/utils";

const PRIMARY_LINKS = [
  { href: "/dashboard", label: "Hub", icon: LayoutDashboard },
  { href: "/tracks", label: "Roadmap", icon: Compass },
  { href: "/leaderboard", label: "Leaderboard", icon: Trophy },
  { href: "/playbook", label: "Playbook", icon: BookOpen },
];

const LAB_AND_PRACTICE_LINKS = [
  { href: "/labs", label: "PowerLabs", desc: "Pivot, Power Query & VBA", icon: FlaskConical },
  { href: "/dojo", label: "Shortcut Dojo", desc: "Arcade refleks keyboard", icon: Keyboard },
  { href: "/clinic", label: "Broken Clinic", desc: "Forensik bug sheet rusak", icon: Stethoscope },
  { href: "/drill", label: "Daily Drill", desc: "Spaced repetition 2 menit", icon: Zap },
  { href: "/capstone", label: "Capstone .xlsx", desc: "Ekspor workbook sungguhan", icon: FlaskConical },
  { href: "/exam", label: "Mock Exam", desc: "Ujian kesiapan acak", icon: ShieldCheck },
];

const NAV_LINKS = [
  { href: "/dashboard", label: "Hub", icon: LayoutDashboard },
  { href: "/tracks", label: "Roadmap", icon: Compass },
  { href: "/leaderboard", label: "Leaderboard", icon: Trophy },
  { href: "/labs", label: "PowerLabs", icon: FlaskConical },
  { href: "/dojo", label: "Dojo", icon: Keyboard },
  { href: "/clinic", label: "Clinic", icon: Stethoscope },
  { href: "/drill", label: "Drill", icon: Zap },
  { href: "/playbook", label: "Playbook", icon: BookOpen },
];

export function BarcellLogoMark() {
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="28" height="28" rx="7" fill="var(--color-primary)" />
      <rect x="5" y="6" width="8" height="5" rx="1.5" fill="var(--color-on-primary)" fillOpacity="0.95" />
      <rect x="15" y="6" width="8" height="5" rx="1.5" fill="var(--color-on-primary)" fillOpacity="0.45" />
      <rect x="5" y="13" width="8" height="5" rx="1.5" fill="var(--color-on-primary)" fillOpacity="0.45" />
      <rect x="15" y="13" width="8" height="5" rx="1.5" fill="var(--color-accent-soft)" />
      <rect x="5" y="20" width="18" height="2.5" rx="1.25" fill="var(--color-on-primary)" fillOpacity="0.8" />
    </svg>
  );
}

export function AppNavbar() {
  const pathname = usePathname();
  const { resolvedTheme, setTheme } = useTheme();
  const {
    preferences,
    learnerProfile,
    setTierPickerOpen,
    setAccountModalOpen,
    updatePreferences,
    streaks,
    syncStatus,
    cloudUserId,
    cloudUserLabel,
  } = useBarcellStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [practiceMenuOpen, setPracticeMenuOpen] = useState(false);
  const practiceMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMobileOpen(false);
    setPracticeMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!practiceMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (practiceMenuRef.current && !practiceMenuRef.current.contains(e.target as Node)) {
        setPracticeMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPracticeMenuOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [practiceMenuOpen]);

  const practiceGroupActive = LAB_AND_PRACTICE_LINKS.some(
    (item) => pathname === item.href || pathname?.startsWith(`${item.href}/`)
  );

  const openPalette = () => {
    window.dispatchEvent(new CustomEvent("barcell:open-palette"));
  };

  const isStudioViewport =
    pathname?.startsWith("/learn/") ||
    pathname?.startsWith("/clinic/") ||
    pathname?.startsWith("/capstone/") ||
    pathname === "/exam";

  return (
    <header className="sticky top-0 z-40 h-14 border-b border-[var(--color-border)] bg-[var(--color-card)]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-full max-w-[1600px] items-center justify-between gap-3 px-3 sm:px-5 xl:px-6">
        {/* Brand + Primary Nav */}
        <div className="flex min-w-0 flex-1 items-center gap-2.5 xl:gap-3.5">
          <Link
            href="/"
            className="flex h-9 shrink-0 items-center gap-2 rounded-lg px-1 font-bold tracking-tight text-[var(--color-foreground)] transition-opacity hover:opacity-90"
          >
            <BarcellLogoMark />
            <span className="text-base font-bold">
              Bar<span className="text-[var(--color-primary)]">cell</span>
            </span>
          </Link>

          {/* Medium Laptop Nav (1024px–1279px): 4 core links + Practice/Lab menu -> guaranteed zero overlap */}
          <nav
            aria-label="Navigasi Bootcamp Utama"
            className="hidden items-center gap-1 lg:flex xl:hidden"
          >
            {PRIMARY_LINKS.map((item) => {
              const Icon = item.icon;
              const active =
                pathname === item.href ||
                (item.href !== "/" && pathname?.startsWith(`${item.href}/`));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-[13px] font-medium transition-colors",
                    active
                      ? "bg-[var(--color-primary)] text-[var(--color-on-primary)] shadow-xs"
                      : "text-[var(--color-muted-foreground)] hover:bg-[var(--color-muted)] hover:text-[var(--color-foreground)]"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}

            <div ref={practiceMenuRef} className="relative shrink-0">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={practiceMenuOpen}
                onClick={() => setPracticeMenuOpen((v) => !v)}
                className={cn(
                  "inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2 text-[13px] font-medium transition-colors",
                  practiceGroupActive
                    ? "bg-[var(--color-primary)] text-[var(--color-on-primary)] shadow-xs"
                    : "text-[var(--color-muted-foreground)] hover:bg-[var(--color-muted)] hover:text-[var(--color-foreground)]"
                )}
              >
                <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Lab</span>
                <ChevronDown
                  className={cn(
                    "h-3.5 w-3.5 transition-transform",
                    practiceMenuOpen && "rotate-180"
                  )}
                  aria-hidden="true"
                />
              </button>

              {practiceMenuOpen && (
                <div
                  role="menu"
                  aria-label="Menu Lab dan Latihan Barcell"
                  className="absolute top-full left-0 z-50 mt-1.5 w-64 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-1.5 shadow-xl"
                >
                  {LAB_AND_PRACTICE_LINKS.map((item) => {
                    const Icon = item.icon;
                    const active =
                      pathname === item.href || pathname?.startsWith(`${item.href}/`);
                    return (
                      <Link
                        key={item.href}
                        role="menuitem"
                        href={item.href}
                        onClick={() => setPracticeMenuOpen(false)}
                        className={cn(
                          "flex items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors",
                          active
                            ? "bg-[var(--color-primary)]/12 text-[var(--color-primary)]"
                            : "text-[var(--color-foreground)] hover:bg-[var(--color-muted)]"
                        )}
                      >
                        <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        <div className="min-w-0">
                          <div className="text-xs font-bold">{item.label}</div>
                          <div className="text-[11px] text-[var(--color-muted-foreground)]">
                            {item.desc}
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          </nav>

          {/* Wide Desktop Nav (>= 1280px): 8 bootcamp links inside isolated scroll-safe flex lane */}
          <nav
            aria-label="Navigasi Bootcamp Utama"
            className="hidden min-w-0 flex-1 items-center gap-0.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden xl:flex 2xl:gap-1"
          >
            {NAV_LINKS.map((item) => {
              const Icon = item.icon;
              const active =
                pathname === item.href ||
                (item.href !== "/" && pathname?.startsWith(`${item.href}/`));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-[13px] font-medium transition-colors 2xl:px-2.5",
                    active
                      ? "bg-[var(--color-primary)] text-[var(--color-on-primary)] shadow-xs"
                      : "text-[var(--color-muted-foreground)] hover:bg-[var(--color-muted)] hover:text-[var(--color-foreground)]"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Right Utility Controls */}
        <div className="flex shrink-0 items-center gap-1.5">
          {/* Interactive Tier & Mode Picker Trigger (Opens Bari Character Popup) */}
          <button
            type="button"
            onClick={() => setTierPickerOpen(true)}
            title="Ubah Level Tier Excel (Pemula → Pro) & Mode Tutorial/Challenge bersama Bari"
            className="tabular-cell inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--color-primary)]/40 bg-[var(--color-primary)]/10 px-2.5 text-xs font-bold text-[var(--color-primary)] transition-colors hover:bg-[var(--color-primary)] hover:text-[var(--color-on-primary)]"
          >
            {learnerProfile.preferredMode === "challenge" ? (
              <Flame className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <GraduationCap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>Tier {learnerProfile.selectedTier}</span>
            <span className="hidden 2xl:inline">
              · {learnerProfile.preferredMode === "challenge" ? "Challenge" : "Tutorial"}
            </span>
          </button>

          {/* Quick Command Palette Trigger */}
          <button
            type="button"
            onClick={openPalette}
            className="hidden h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--color-border)] bg-[var(--color-muted)]/60 px-2.5 text-xs font-medium text-[var(--color-muted-foreground)] transition-colors hover:border-[var(--color-primary)] hover:text-[var(--color-foreground)] md:inline-flex"
            title="Buka Command Palette (Ctrl/Cmd + K)"
          >
            <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden 2xl:inline">Cari...</span>
            <kbd className="tabular-cell rounded border border-[var(--color-border)] bg-[var(--color-card)] px-1.5 py-0.5 text-[10px] font-semibold leading-none">
              {preferences.osKeymap === "mac" ? "⌘K" : "Ctrl+K"}
            </kbd>
          </button>

          {/* Streak Pill */}
          <Link
            href="/dashboard"
            className="tabular-cell hidden h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[var(--color-border)] bg-[var(--color-muted)]/60 px-2.5 text-xs font-semibold text-[var(--color-foreground)] sm:inline-flex"
            title="Daily Streak Latihan"
          >
            <Flame className="h-3.5 w-3.5 shrink-0 text-[var(--color-accent)]" aria-hidden="true" />
            <span>{streaks.currentStreak}h</span>
          </Link>

          {/* Cloud Sync / Account Trigger (Opens Multi-User Save & Update Modal) */}
          <button
            type="button"
            onClick={() => setAccountModalOpen(true)}
            className={cn(
              "hidden h-8 w-8 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border text-xs font-semibold transition-colors sm:inline-flex 2xl:w-auto 2xl:px-2.5",
              cloudUserId && syncStatus === "synced"
                ? "border-[var(--color-success)]/40 bg-[var(--color-success)]/10 text-[var(--color-success)] hover:bg-[var(--color-success)]/15"
                : cloudUserId && syncStatus === "syncing"
                  ? "border-[var(--color-primary)]/40 bg-[var(--color-primary)]/10 text-[var(--color-primary)]"
                  : cloudUserId && syncStatus === "error"
                    ? "border-[var(--color-destructive)]/40 bg-[var(--color-destructive)]/10 text-[var(--color-destructive)]"
                    : "border-[var(--color-border)] bg-[var(--color-muted)]/60 text-[var(--color-foreground)] hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
            )}
            aria-label={
              cloudUserId
                ? `Akun Cloud aktif (${cloudUserLabel}) — Klik untuk update progres`
                : "Daftar atau Masuk untuk simpan & update progres ke Supabase"
            }
            title={
              cloudUserId
                ? `Cloud Auto-Sync aktif (${cloudUserLabel}) — Klik untuk kelola akun & update progres`
                : "Local Sandbox — Klik untuk Daftar / Masuk agar progres tersimpan ke Supabase"
            }
          >
            {cloudUserId && syncStatus !== "error" ? (
              <Cloud className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <CloudOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span className="hidden 2xl:inline">
              {cloudUserId
                ? syncStatus === "syncing"
                  ? "Sync..."
                  : syncStatus === "error"
                    ? "Error"
                    : "Synced"
                : "Masuk"}
            </span>
          </button>

          <span className="mx-0.5 hidden h-4 w-px bg-[var(--color-border)] sm:block" aria-hidden="true" />

          {/* Tactile Audio Toggle */}
          <button
            type="button"
            onClick={() => updatePreferences({ audioEnabled: !preferences.audioEnabled })}
            aria-label={preferences.audioEnabled ? "Matikan audio taktil" : "Nyalakan audio taktil"}
            title={preferences.audioEnabled ? "Audio Taktil: Nyala" : "Audio Taktil: Mati"}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-muted-foreground)] transition-colors hover:text-[var(--color-foreground)]"
          >
            {preferences.audioEnabled ? (
              <Volume2 className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
            ) : (
              <VolumeX className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          {/* Dual Theme Toggle */}
          <button
            type="button"
            onClick={() => {
              const nextTheme = resolvedTheme === "dark" ? "light" : "dark";
              setTheme(nextTheme);
              updatePreferences({ theme: nextTheme });
            }}
            aria-label="Ubah tema terang atau gelap"
            title="Toggle Light / Dark Studio"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-muted-foreground)] transition-colors hover:text-[var(--color-foreground)]"
          >
            <Sun className="hidden h-4 w-4 dark:block" aria-hidden="true" />
            <Moon className="block h-4 w-4 dark:hidden" aria-hidden="true" />
          </button>

          {/* Settings */}
          <Link
            href="/settings"
            aria-label="Pengaturan Barcell & Sinkronisasi Supabase"
            className={cn(
              "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] transition-colors",
              pathname === "/settings"
                ? "border-[var(--color-primary)] text-[var(--color-primary)]"
                : "text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
            )}
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
          </Link>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Buka menu navigasi"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-foreground)] lg:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {!isStudioViewport && <ScrollProgressBar />}

      {/* Mobile Dropdown Navigation */}
      {mobileOpen && (
        <div className="absolute top-14 right-0 left-0 z-50 max-h-[calc(100dvh-3.5rem)] overflow-y-auto border-b border-[var(--color-border)] bg-[var(--color-card)] px-4 py-3 shadow-xl lg:hidden">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-background)] px-3 py-2 text-xs sm:hidden">
            <span className="tabular-cell inline-flex items-center gap-1 font-semibold text-[var(--color-foreground)]">
              <Flame className="h-3.5 w-3.5 text-[var(--color-accent)]" aria-hidden="true" />
              <span>Streak {streaks.currentStreak} hari</span>
            </span>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                setAccountModalOpen(true);
              }}
              className="inline-flex items-center gap-1 font-bold text-[var(--color-primary)]"
            >
              {cloudUserId ? (
                <>
                  <Cloud className="h-3.5 w-3.5 text-[var(--color-success)]" aria-hidden="true" />
                  <span>Cloud Aktif · Update</span>
                </>
              ) : (
                <>
                  <CloudOff className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Daftar / Masuk Cloud</span>
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {NAV_LINKS.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href || pathname?.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "flex items-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium",
                    active
                      ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                      : "border-[var(--color-border)] bg-[var(--color-background)] text-[var(--color-foreground)]"
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
            <Link
              href="/capstone"
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium",
                pathname === "/capstone" || pathname?.startsWith("/capstone/")
                  ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                  : "border-[var(--color-border)] bg-[var(--color-background)] text-[var(--color-foreground)]"
              )}
            >
              <FlaskConical
                className={cn(
                  "h-4 w-4",
                  pathname === "/capstone" || pathname?.startsWith("/capstone/")
                    ? "text-[var(--color-on-primary)]"
                    : "text-[var(--color-accent)]"
                )}
                aria-hidden="true"
              />
              <span>Capstone .xlsx</span>
            </Link>
            <Link
              href="/exam"
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium",
                pathname === "/exam"
                  ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                  : "border-[var(--color-border)] bg-[var(--color-background)] text-[var(--color-foreground)]"
              )}
            >
              <ShieldCheck
                className={cn(
                  "h-4 w-4",
                  pathname === "/exam" ? "text-[var(--color-on-primary)]" : "text-[var(--color-primary)]"
                )}
                aria-hidden="true"
              />
              <span>Mock Exam</span>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
