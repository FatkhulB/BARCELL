"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Cloud,
  KeyRound,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trophy,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { getBrowserSupabaseClient } from "@/lib/supabase/client";
import { DEFAULT_PREFERENCES, useBarcellStore } from "@/lib/storage/store";
import { cn } from "@/lib/utils";

interface CloudAuthSectionProps {
  compact?: boolean;
  initialStatusMessage?: string | null;
  onSyncComplete?: () => void;
  onCloseModal?: () => void;
}

export function CloudAuthSection({
  compact = false,
  initialStatusMessage = null,
  onSyncComplete,
  onCloseModal,
}: CloudAuthSectionProps) {
  const {
    preferences,
    updatePreferences,
    supabaseAvailable,
    cloudUserId,
    cloudUserLabel,
    isAnonymousCloudUser,
    lastSyncedAt,
    authCapabilities,
    xpTotal,
    levelInfo,
    completedCasesCount,
    syncStatus,
    lastSyncMessage,
    triggerCloudSync,
    signOutCloudAccount,
  } = useBarcellStore();

  const [authTab, setAuthTab] = useState<"password" | "magic">("password");
  const [passwordMode, setPasswordMode] = useState<"signup" | "signin">("signup");
  const [displayNameInput, setDisplayNameInput] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [otpInput, setOtpInput] = useState("");
  const [magicLinkSent, setMagicLinkSent] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authStatus, setAuthStatus] = useState<string | null>(initialStatusMessage);
  const [activeNameDraft, setActiveNameDraft] = useState(preferences.displayName);

  useEffect(() => {
    setActiveNameDraft(preferences.displayName);
  }, [preferences.displayName]);

  useEffect(() => {
    if (
      !displayNameInput &&
      preferences.displayName &&
      preferences.displayName !== DEFAULT_PREFERENCES.displayName &&
      preferences.displayName !== "Fatkhul Barri"
    ) {
      setDisplayNameInput(preferences.displayName);
    }
  }, [displayNameInput, preferences.displayName]);

  useEffect(() => {
    if (initialStatusMessage) {
      setAuthStatus(initialStatusMessage);
    }
  }, [initialStatusMessage]);

  const formatAuthError = (message: string, code?: string): string => {
    const lower = `${code ?? ""} ${message}`.toLowerCase();
    if (lower.includes("email_address_not_authorized")) {
      return "Email ini belum diizinkan oleh SMTP bawaan Supabase Free Tier (dibatasi ke email tim org BARCELL). Pemilik proyek dapat mematikan 'Confirm email' di Supabase Auth → Providers → Email atau memasang Custom SMTP agar semua pengguna bisa langsung mendaftar.";
    }
    if (lower.includes("user_already_registered") || lower.includes("already been registered")) {
      return "Email ini sudah terdaftar. Klik tombol 'Sudah Punya Akun (Masuk)' untuk masuk dengan passwordmu.";
    }
    if (lower.includes("over_email_send_rate_limit") || lower.includes("rate limit")) {
      return "Batas pengiriman email sementara penuh (rate limit Supabase). Tunggu beberapa menit atau masuk memakai Email & Password.";
    }
    if (lower.includes("invalid login credentials")) {
      return "Email atau password belum cocok. Jika belum punya akun, pilih 'Daftar Akun Baru'.";
    }
    if (lower.includes("email not confirmed")) {
      return "Email belum dikonfirmasi. Cek kotak masuk / spam emailmu untuk klik tautan konfirmasi.";
    }
    if (lower.includes("anonymous_provider_disabled")) {
      return "Mode Tamu Cloud belum diaktifkan di Supabase Dashboard (Authentication → Providers → Anonymous Sign-Ins).";
    }
    return message;
  };

  const handlePasswordAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    const sb = getBrowserSupabaseClient();
    if (!sb) {
      setAuthStatus("Isi NEXT_PUBLIC_SUPABASE_URL & kunci publik Supabase di environment terlebih dahulu.");
      return;
    }
    const cleanEmail = emailInput.trim();
    const cleanName = displayNameInput.trim().slice(0, 60);
    if (!cleanEmail || passwordInput.length < 6) {
      setAuthStatus("Masukkan email valid dan password minimal 6 karakter.");
      return;
    }

    setAuthBusy(true);
    try {
      if (passwordMode === "signin") {
        const { error } = await sb.auth.signInWithPassword({
          email: cleanEmail,
          password: passwordInput,
        });
        if (error) {
          setAuthStatus(`Gagal masuk: ${formatAuthError(error.message, error.code)}`);
        } else {
          setPasswordInput("");
          setAuthStatus("Berhasil masuk! Progresmu sedang disinkronkan ke Supabase.");
          window.setTimeout(() => {
            onSyncComplete?.();
          }, 500);
        }
      } else {
        if (!cleanName || cleanName.length < 2) {
          setAuthStatus("Isi Nama Tampilan minimal 2 karakter agar tampil rapi di Leaderboard.");
          return;
        }
        const { data, error } = await sb.auth.signUp({
          email: cleanEmail,
          password: passwordInput,
          options: {
            data: { full_name: cleanName },
            emailRedirectTo: `${window.location.origin}/auth/callback?next=/settings`,
          },
        });
        if (error) {
          setAuthStatus(`Gagal mendaftar: ${formatAuthError(error.message, error.code)}`);
          if (error.message.toLowerCase().includes("already")) {
            setPasswordMode("signin");
          }
        } else {
          updatePreferences({ displayName: cleanName });
          if (data.session) {
            setPasswordInput("");
            setAuthStatus(
              `Akun ${cleanName} dibuat! Progres lokalmu (${xpTotal} XP) langsung disimpan & diupdate ke Supabase.`
            );
            window.setTimeout(() => {
              onSyncComplete?.();
            }, 500);
          } else {
            setAuthStatus(
              "Akun dibuat! Cek inbox emailmu untuk klik tautan konfirmasi sekali saja, lalu login."
            );
          }
        }
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAnonymousCloudSignIn = async () => {
    const sb = getBrowserSupabaseClient();
    if (!sb) return;
    const cleanName =
      displayNameInput.trim().slice(0, 60) ||
      (preferences.displayName !== DEFAULT_PREFERENCES.displayName
        ? preferences.displayName
        : "Pelajar Barcell");
    setAuthBusy(true);
    try {
      const { error } = await sb.auth.signInAnonymously({
        options: { data: { full_name: cleanName } },
      });
      if (error) {
        setAuthStatus(`Gagal membuat sesi Tamu Cloud: ${formatAuthError(error.message, error.code)}`);
      } else {
        if (cleanName !== DEFAULT_PREFERENCES.displayName) {
          updatePreferences({ displayName: cleanName });
        }
        setAuthStatus(
          `Sesi Tamu Cloud (${cleanName}) aktif! Progres tersimpan ke Supabase selama sesi browser ini.`
        );
        window.setTimeout(() => {
          onSyncComplete?.();
        }, 500);
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleMagicLinkLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const sb = getBrowserSupabaseClient();
    if (!sb) {
      setAuthStatus("Konfigurasi Supabase belum tersedia.");
      return;
    }
    setAuthBusy(true);
    try {
      const { error } = await sb.auth.signInWithOtp({
        email: emailInput.trim(),
        options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=/settings` },
      });
      if (error) {
        setAuthStatus(`Gagal mengirim Magic Link: ${formatAuthError(error.message, error.code)}`);
      } else {
        setMagicLinkSent(true);
        setAuthStatus(
          "Magic Link terkirim! Cek inbox (atau folder spam) emailmu lalu klik tautan dari browser yang sama."
        );
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const sb = getBrowserSupabaseClient();
    if (!sb || !emailInput.trim() || !otpInput.trim()) return;
    setAuthBusy(true);
    try {
      const { error } = await sb.auth.verifyOtp({
        email: emailInput.trim(),
        token: otpInput.trim(),
        type: "email",
      });
      if (error) {
        setAuthStatus(`Kode OTP gagal diverifikasi: ${formatAuthError(error.message, error.code)}`);
      } else {
        setOtpInput("");
        setAuthStatus("Verifikasi berhasil! Progres Barcell kini tersinkron ke Supabase.");
        window.setTimeout(() => {
          onSyncComplete?.();
        }, 500);
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSaveDisplayNameAndUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = activeNameDraft.trim().slice(0, 60);
    if (clean.length < 2) {
      setAuthStatus("Nama Tampilan minimal 2 karakter.");
      return;
    }
    setAuthBusy(true);
    try {
      updatePreferences({ displayName: clean });
      const sb = getBrowserSupabaseClient();
      if (sb) {
        await sb.auth.updateUser({ data: { full_name: clean } }).catch(() => {});
      }
      await new Promise((r) => setTimeout(r, 50));
      await triggerCloudSync();
      onSyncComplete?.();
      setAuthStatus(`Profil "${clean}" dan progres terbaru (${xpTotal} XP) berhasil diupdate ke Supabase.`);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    try {
      await signOutCloudAccount();
      setAuthStatus("Berhasil keluar. Cache lokal dibersihkan agar aman untuk pengguna lain.");
      onSyncComplete?.();
    } finally {
      setAuthBusy(false);
    }
  };

  if (!supabaseAvailable) {
    return (
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-4 text-xs leading-relaxed text-[var(--color-muted-foreground)]">
        <p className="font-semibold text-[var(--color-foreground)]">
          Barcell saat ini berjalan penuh di Local Sandbox (IndexedDB).
        </p>
        <p className="mt-1">
          Untuk mengaktifkan simpan progres multi-user antar perangkat: isi{" "}
          <code className="tabular-cell">NEXT_PUBLIC_SUPABASE_URL</code> dan{" "}
          <code className="tabular-cell">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> di environment.
        </p>
      </div>
    );
  }

  if (cloudUserId) {
    return (
      <div className="space-y-4">
        <div className="rounded-xl border border-[var(--color-success)]/35 bg-[var(--color-success)]/8 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[var(--color-foreground)]">
                <CheckCircle2 className="h-4 w-4 text-[var(--color-success)]" />
                <span>Terhubung ke Cloud: {cloudUserLabel}</span>
                {isAnonymousCloudUser && (
                  <span className="rounded-full bg-[var(--color-accent)]/15 px-2 py-0.5 text-[10px] font-bold text-[var(--color-accent)]">
                    Tamu Cloud
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-[var(--color-muted-foreground)]">
                Progres aktif: <strong>Lv. {levelInfo.level}</strong> · <strong>{xpTotal} XP</strong> ·{" "}
                <strong>{completedCasesCount}</strong> kasus selesai. Setiap latihan otomatis tersimpan &amp; memperbarui Leaderboard.
              </p>
              {lastSyncedAt && (
                <p className="tabular-cell mt-1 text-[11px] text-[var(--color-muted-foreground)]">
                  Terakhir update: {new Date(lastSyncedAt).toLocaleTimeString("id-ID")}
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={syncStatus === "syncing" || authBusy}
                onClick={async () => {
                  await triggerCloudSync();
                  onSyncComplete?.();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-3.5 py-2 text-xs font-bold text-[var(--color-on-primary)] disabled:opacity-60"
              >
                <RefreshCw
                  className={cn("h-3.5 w-3.5", syncStatus === "syncing" && "animate-spin")}
                />
                <span>
                  {syncStatus === "syncing" ? "Mengupdate..." : "Simpan & Update Sekarang"}
                </span>
              </button>

              <Link
                href="/leaderboard"
                onClick={() => onCloseModal?.()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-primary)]/40 bg-[var(--color-card)] px-3 py-2 text-xs font-bold text-[var(--color-primary)] hover:bg-[var(--color-primary)]/10"
              >
                <Trophy className="h-3.5 w-3.5" />
                <span>Lihat Leaderboard</span>
              </Link>

              <button
                type="button"
                disabled={authBusy}
                onClick={handleSignOut}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] px-3 py-2 text-xs font-semibold text-[var(--color-foreground)] hover:border-[var(--color-destructive)]/50 hover:text-[var(--color-destructive)] disabled:opacity-60"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Keluar (Ganti Akun)</span>
              </button>
            </div>
          </div>
        </div>

        {/* Profile Display Name Updater */}
        <form
          onSubmit={handleSaveDisplayNameAndUpdate}
          className="flex flex-wrap items-end gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-3.5"
        >
          <label className="min-w-[200px] flex-1 text-xs">
            <span className="font-semibold text-[var(--color-muted-foreground)]">
              Nama Tampilan di Leaderboard
            </span>
            <input
              type="text"
              minLength={2}
              maxLength={60}
              value={activeNameDraft}
              onChange={(e) => setActiveNameDraft(e.target.value)}
              placeholder="Nama kamu..."
              className="mt-1 h-9 w-full rounded-lg border border-[var(--color-input-border)] bg-[var(--color-card)] px-3 text-sm font-semibold"
            />
          </label>
          <button
            type="submit"
            disabled={authBusy || syncStatus === "syncing"}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--color-primary)] bg-[var(--color-primary)]/10 px-3.5 text-xs font-bold text-[var(--color-primary)] transition-colors hover:bg-[var(--color-primary)] hover:text-[var(--color-on-primary)] disabled:opacity-60"
          >
            <Cloud className="h-3.5 w-3.5" />
            <span>Update Nama &amp; Sync</span>
          </button>
        </form>

        {(authStatus || lastSyncMessage) && (
          <p className="text-xs font-medium text-[var(--color-primary)]">
            {authStatus ?? lastSyncMessage}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[var(--color-primary)]/25 bg-[var(--color-primary)]/6 p-3.5 text-xs leading-relaxed text-[var(--color-muted-foreground)]">
        <div className="flex items-center gap-1.5 font-bold text-[var(--color-foreground)]">
          <ShieldCheck className="h-4 w-4 text-[var(--color-primary)]" />
          <span>Simpan &amp; Update Progres Multi-User di Cloud Supabase</span>
        </div>
        <p className="mt-1">
          Siapa saja dapat membuat akun atau masuk untuk menyimpan EXP ({xpTotal} XP lokal saat ini), melanjutkan latihan di perangkat lain, dan mencatat peringkat resmi di{" "}
          <strong className="text-[var(--color-foreground)]">Top Leaderboard</strong>.
        </p>
        {authCapabilities.checked && !authCapabilities.mailerAutoconfirm && (
          <p className="mt-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] px-2.5 py-1.5 text-[11px] text-[var(--color-muted-foreground)]">
            <strong className="text-[var(--color-foreground)]">Catatan Konfigurasi Proyek:</strong>{" "}
            Saat ini Supabase masih mengaktifkan verifikasi email (<em>Confirm email</em>). Pastikan{" "}
            <strong className="text-[var(--color-foreground)]">Confirm email dimatikan</strong> di
            Supabase Dashboard (<em>Authentication → Providers → Email</em>) atau gunakan Custom SMTP agar akun baru siap pakai langsung tanpa konfirmasi email.
          </p>
        )}
      </div>

      {/* Primary Auth Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg border border-[var(--color-border)] bg-[var(--color-background)] p-1 text-xs">
          <button
            type="button"
            onClick={() => setAuthTab("password")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-bold transition-colors",
              authTab === "password"
                ? "bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                : "text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
            )}
          >
            <KeyRound className="h-3.5 w-3.5" />
            <span>Email &amp; Password</span>
          </button>
          <button
            type="button"
            onClick={() => setAuthTab("magic")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-bold transition-colors",
              authTab === "magic"
                ? "bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                : "text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
            )}
          >
            <Mail className="h-3.5 w-3.5" />
            <span>Magic Link</span>
          </button>
        </div>

        {authTab === "password" && (
          <div className="inline-flex rounded-lg border border-[var(--color-border)] bg-[var(--color-background)] p-1 text-xs">
            <button
              type="button"
              onClick={() => setPasswordMode("signup")}
              className={cn(
                "inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-bold transition-colors",
                passwordMode === "signup"
                  ? "bg-[var(--color-primary)]/15 text-[var(--color-primary)]"
                  : "text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
              )}
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Daftar Akun Baru</span>
            </button>
            <button
              type="button"
              onClick={() => setPasswordMode("signin")}
              className={cn(
                "inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-bold transition-colors",
                passwordMode === "signin"
                  ? "bg-[var(--color-primary)]/15 text-[var(--color-primary)]"
                  : "text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
              )}
            >
              <UserCheck className="h-3.5 w-3.5" />
              <span>Sudah Punya Akun (Masuk)</span>
            </button>
          </div>
        )}
      </div>

      {authTab === "password" ? (
        <form onSubmit={handlePasswordAuth} className="space-y-3">
          {passwordMode === "signup" && (
            <label className="block text-xs">
              <span className="font-semibold text-[var(--color-muted-foreground)]">
                Nama Tampilan (tampil di Leaderboard)
              </span>
              <input
                type="text"
                required
                minLength={2}
                maxLength={60}
                value={displayNameInput}
                onChange={(e) => setDisplayNameInput(e.target.value)}
                placeholder="Contoh: Rina Analis"
                className="mt-1 h-10 w-full rounded-lg border border-[var(--color-input-border)] bg-[var(--color-background)] px-3 text-sm font-medium"
              />
            </label>
          )}

          <div className={cn("grid gap-2", compact ? "sm:grid-cols-2" : "sm:grid-cols-2")}>
            <label className="text-xs">
              <span className="font-semibold text-[var(--color-muted-foreground)]">Email</span>
              <input
                type="email"
                required
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="nama@email.com"
                className="mt-1 h-10 w-full rounded-lg border border-[var(--color-input-border)] bg-[var(--color-background)] px-3 text-sm"
              />
            </label>
            <label className="text-xs">
              <span className="font-semibold text-[var(--color-muted-foreground)]">
                Password (min. 6 karakter)
              </span>
              <input
                type="password"
                required
                minLength={6}
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="••••••"
                className="mt-1 h-10 w-full rounded-lg border border-[var(--color-input-border)] bg-[var(--color-background)] px-3 text-sm"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={authBusy}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-4 text-xs font-bold text-[var(--color-on-primary)] shadow-xs transition-opacity hover:opacity-95 disabled:opacity-60"
            >
              {passwordMode === "signup" ? (
                <>
                  <UserPlus className="h-4 w-4" />
                  <span>{authBusy ? "Mendaftarkan..." : "Daftar & Simpan Progres"}</span>
                </>
              ) : (
                <>
                  <KeyRound className="h-4 w-4" />
                  <span>{authBusy ? "Memeriksa..." : "Masuk & Sinkronkan"}</span>
                </>
              )}
            </button>

            {authCapabilities.anonymousEnabled && (
              <button
                type="button"
                disabled={authBusy}
                onClick={handleAnonymousCloudSignIn}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-background)] px-3.5 text-xs font-bold text-[var(--color-foreground)] hover:border-[var(--color-primary)] disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4 text-[var(--color-accent)]" />
                <span>Simpan Cepat Tamu Cloud</span>
              </button>
            )}
          </div>
        </form>
      ) : (
        <div className="space-y-3">
          <form onSubmit={handleMagicLinkLogin} className="flex flex-wrap gap-2">
            <input
              type="email"
              required
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder="nama@email.com"
              className="h-10 flex-1 rounded-lg border border-[var(--color-input-border)] bg-[var(--color-background)] px-3 text-sm"
            />
            <button
              type="submit"
              disabled={authBusy}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-4 text-xs font-bold text-[var(--color-on-primary)] disabled:opacity-60"
            >
              <Mail className="h-4 w-4" />
              <span>{authBusy ? "Mengirim..." : "Kirim Magic Link"}</span>
            </button>
          </form>

          {magicLinkSent && (
            <form
              onSubmit={handleVerifyOtp}
              className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-3"
            >
              <span className="text-xs font-medium text-[var(--color-muted-foreground)]">
                Atau masukkan kode 6 digit jika memakai template OTP:
              </span>
              <input
                type="text"
                inputMode="numeric"
                maxLength={8}
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value)}
                placeholder="123456"
                className="tabular-cell h-9 w-32 rounded-lg border border-[var(--color-input-border)] bg-[var(--color-card)] px-3 text-sm font-semibold"
              />
              <button
                type="submit"
                disabled={authBusy || !otpInput.trim()}
                className="h-9 rounded-lg border border-[var(--color-primary)] px-3 text-xs font-bold text-[var(--color-primary)] hover:bg-[var(--color-primary)] hover:text-[var(--color-on-primary)] disabled:opacity-50"
              >
                Verifikasi Kode
              </button>
            </form>
          )}
        </div>
      )}

      {(authStatus || lastSyncMessage) && (
        <p className="text-xs font-medium text-[var(--color-primary)]">
          {authStatus ?? lastSyncMessage}
        </p>
      )}
    </div>
  );
}
