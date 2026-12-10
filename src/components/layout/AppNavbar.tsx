"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import {
  BookOpen,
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
    updatePreferences,
    streaks,
    syncStatus,
    cloudUserEmail,
  } = useBarcellStore();
  const [mobileOpen, setMobileOpen] = useState(false);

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
      <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-2 px-3 sm:px-5">
        {/* Brand + Primary Nav */}
        <div className="flex min-w-0 items-center gap-2 xl:gap-3">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2 rounded-lg px-1 py-1 font-bold tracking-tight text-[var(--color-foreground)] transition-opacity hover:opacity-90"
          >
            <BarcellLogoMark />
            <span className="text-base font-bold">
              Bar<span className="text-[var(--color-primary)]">cell</span>
            </span>
          </Link>

          <nav aria-label="Navigasi Bootcamp Utama" className="hidden items-center gap-0.5 lg:flex">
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
                    "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-1.5 py-1.5 text-[13px] font-medium transition-colors 2xl:gap-1.5 2xl:px-2.5 2xl:text-sm",
                    active
                      ? "bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                      : "text-[var(--color-muted-foreground)] hover:bg-[var(--color-muted)] hover:text-[var(--color-foreground)]"
                  )}
                >
                  <Icon className="h-3.5 w-3.5 2xl:h-4 2xl:w-4" aria-hidden="true" />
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
            className="tabular-cell inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--color-primary)]/40 bg-[var(--color-primary)]/10 px-2.5 py-1 text-xs font-bold text-[var(--color-primary)] transition-colors hover:bg-[var(--color-primary)] hover:text-[var(--color-on-primary)]"
          >
            {learnerProfile.preferredMode === "challenge" ? (
              <Flame className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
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
            className="hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--color-border)] bg-[var(--color-muted)]/60 px-2 py-1.5 text-xs font-medium text-[var(--color-muted-foreground)] transition-colors hover:border-[var(--color-primary)] hover:text-[var(--color-foreground)] md:inline-flex"
            title="Buka Command Palette (Ctrl/Cmd + K)"
          >
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden 2xl:inline">Cari fungsi / misi...</span>
            <kbd className="tabular-cell rounded border border-[var(--color-border)] bg-[var(--color-card)] px-1.5 py-0.5 text-[10px] font-semibold">
              {preferences.osKeymap === "mac" ? "⌘K" : "Ctrl+K"}
            </kbd>
          </button>

          {/* Streak Pill */}
          <Link
            href="/dashboard"
            className="tabular-cell hidden shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[var(--color-border)] bg-[var(--color-muted)]/60 px-2 py-1 text-xs font-semibold text-[var(--color-foreground)] sm:inline-flex"
            title="Daily Streak Latihan"
          >
            <Flame className="h-3.5 w-3.5 text-[var(--color-accent)]" aria-hidden="true" />
            <span>{streaks.currentStreak}h</span>
          </Link>

          {/* Sync Status Pill */}
          <Link
            href="/settings"
            className={cn(
              "hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-1 text-xs font-medium transition-colors sm:inline-flex 2xl:px-2.5",
              cloudUserEmail && syncStatus === "synced"
                ? "border-[var(--color-success)]/40 bg-[var(--color-success)]/10 text-[var(--color-success)]"
                : cloudUserEmail && syncStatus === "syncing"
                  ? "border-[var(--color-primary)]/40 bg-[var(--color-primary)]/10 text-[var(--color-primary)]"
                  : cloudUserEmail && syncStatus === "error"
                    ? "border-[var(--color-destructive)]/40 bg-[var(--color-destructive)]/10 text-[var(--color-destructive)]"
                    : "border-[var(--color-border)] bg-[var(--color-muted)]/60 text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
            )}
            title={
              cloudUserEmail
                ? `Cloud Auto-Sync aktif (${cloudUserEmail})`
                : "Local Sandbox (IndexedDB) — Klik untuk masuk Supabase Pribadi"
            }
          >
            {cloudUserEmail && syncStatus !== "error" ? (
              <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <CloudOff className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span className="hidden 2xl:inline">
              {cloudUserEmail
                ? syncStatus === "syncing"
                  ? "Menyinkronkan..."
                  : syncStatus === "error"
                    ? "Sync Error"
                    : "Cloud Synced"
                : "Local Sandbox"}
            </span>
          </Link>

          {/* Tactile Audio Toggle */}
          <button
            type="button"
            onClick={() => updatePreferences({ audioEnabled: !preferences.audioEnabled })}
            aria-label={preferences.audioEnabled ? "Matikan audio taktil" : "Nyalakan audio taktil"}
            title={preferences.audioEnabled ? "Audio Taktil: Nyala" : "Audio Taktil: Mati"}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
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
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
          >
            <Sun className="hidden h-4 w-4 dark:block" aria-hidden="true" />
            <Moon className="block h-4 w-4 dark:hidden" aria-hidden="true" />
          </button>

          {/* Settings */}
          <Link
            href="/settings"
            aria-label="Pengaturan Barcell & Sinkronisasi Supabase"
            className={cn(
              "inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] transition-colors",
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
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-foreground)] lg:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Navigation */}
      {mobileOpen && (
        <div className="border-b border-[var(--color-border)] bg-[var(--color-card)] px-4 py-3 shadow-lg lg:hidden">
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
              className="flex items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-background)] px-3 py-2.5 text-sm font-medium"
            >
              <FlaskConical className="h-4 w-4 text-[var(--color-accent)]" aria-hidden="true" />
              <span>Capstone .xlsx</span>
            </Link>
            <Link
              href="/exam"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-background)] px-3 py-2.5 text-sm font-medium"
            >
              <Zap className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
              <span>Mock Exam</span>
            </Link>
          </div>
        </div>
      )}
      {!isStudioViewport && <ScrollProgressBar />}
    </header>
  );
}
