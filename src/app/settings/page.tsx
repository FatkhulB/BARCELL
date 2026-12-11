"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  KeyRound,
  LogOut,
  Mail,
  RefreshCw,
  Settings,
  ShieldCheck,
  Trash2,
  Trophy,
  Upload,
} from "lucide-react";
import { getBrowserSupabaseClient } from "@/lib/supabase/client";
import { useBarcellStore } from "@/lib/storage/store";
import { cn } from "@/lib/utils";

export default function SettingsPage() {
  const { setTheme } = useTheme();
  const {
    preferences,
    updatePreferences,
    supabaseAvailable,
    cloudUserEmail,
    syncStatus,
    lastSyncMessage,
    triggerCloudSync,
    exportLocalBackupJson,
    importLocalBackupJson,
    resetLocalSandbox,
  } = useBarcellStore();

  const [authTab, setAuthTab] = useState<"magic" | "password">("magic");
  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [otpInput, setOtpInput] = useState("");
  const [magicLinkSent, setMagicLinkSent] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authStatus, setAuthStatus] = useState<string | null>(null);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const authState = params.get("auth");
    const authErr = params.get("auth_error");
    if (authState === "connected") {
      setAuthStatus("Berhasil login ke Supabase! Progres lokal dan cloud sedang disinkronkan otomatis.");
      params.delete("auth");
      const nextQs = params.toString();
      window.history.replaceState({}, "", `${window.location.pathname}${nextQs ? `?${nextQs}` : ""}`);
    } else if (authErr) {
      setAuthStatus(
        authErr === "otp_invalid"
          ? "Token verifikasi email tidak valid atau sudah kedaluwarsa. Silakan minta tautan baru."
          : "Tautan login sudah kedaluwarsa atau dibuka dari browser berbeda. Silakan kirim ulang Magic Link."
      );
      params.delete("auth_error");
      const nextQs = params.toString();
      window.history.replaceState({}, "", `${window.location.pathname}${nextQs ? `?${nextQs}` : ""}`);
    }
  }, []);

  const formatAuthError = (message: string, code?: string): string => {
    const lower = `${code ?? ""} ${message}`.toLowerCase();
    if (lower.includes("email_address_not_authorized")) {
      return "Email ini belum diizinkan oleh SMTP bawaan Supabase Free Tier (hanya bisa kirim ke email pemilik/tim org BARCELL). Gunakan email akun Supabase-mu atau atur Custom SMTP.";
    }
    if (lower.includes("over_email_send_rate_limit") || lower.includes("rate limit")) {
      return "Batas pengiriman email sementara penuh (rate limit Supabase). Tunggu beberapa menit sebelum mengirim ulang.";
    }
    if (lower.includes("invalid login credentials")) {
      return "Email atau password belum cocok. Jika belum pernah mendaftar dengan password, klik Daftar Akun Baru atau gunakan tab Magic Link.";
    }
    if (lower.includes("email not confirmed")) {
      return "Email belum dikonfirmasi. Cek kotak masuk / spam emailmu untuk klik tautan konfirmasi.";
    }
    return message;
  };

  const handleMagicLinkLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const sb = getBrowserSupabaseClient();
    if (!sb) {
      setAuthStatus("Isi NEXT_PUBLIC_SUPABASE_URL & kunci publik Supabase di .env.local terlebih dahulu.");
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
          "Magic Link terkirim! Cek inbox (atau folder spam) emailmu di browser yang sama lalu klik tautan untuk mengaktifkan Cloud Auto-Sync."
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
        setAuthStatus("Verifikasi berhasil! Progres Barcell kini tersinkron otomatis ke Supabase.");
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handlePasswordAuth = async (mode: "signin" | "signup") => {
    const sb = getBrowserSupabaseClient();
    if (!sb) {
      setAuthStatus("Isi NEXT_PUBLIC_SUPABASE_URL & kunci publik Supabase di .env.local terlebih dahulu.");
      return;
    }
    if (!emailInput.trim() || passwordInput.length < 6) {
      setAuthStatus("Masukkan email valid dan password minimal 6 karakter.");
      return;
    }
    setAuthBusy(true);
    try {
      if (mode === "signin") {
        const { error } = await sb.auth.signInWithPassword({
          email: emailInput.trim(),
          password: passwordInput,
        });
        if (error) {
          setAuthStatus(`Gagal masuk: ${formatAuthError(error.message, error.code)}`);
        } else {
          setPasswordInput("");
          setAuthStatus("Berhasil masuk! Cloud Auto-Sync ke Supabase aktif.");
        }
      } else {
        const { data, error } = await sb.auth.signUp({
          email: emailInput.trim(),
          password: passwordInput,
          options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=/settings` },
        });
        if (error) {
          setAuthStatus(`Gagal mendaftar: ${formatAuthError(error.message, error.code)}`);
        } else if (data.session) {
          setPasswordInput("");
          setAuthStatus("Akun dibuat & langsung terhubung ke Supabase Cloud Auto-Sync!");
        } else {
          setAuthStatus(
            "Akun dibuat! Cek inbox emailmu untuk klik tautan konfirmasi sekali saja, lalu login."
          );
        }
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    const sb = getBrowserSupabaseClient();
    if (sb) await sb.auth.signOut();
    setAuthStatus("Berhasil keluar. Anda kembali ke mode Local Sandbox.");
  };

  const handleDownloadJson = () => {
    const text = exportLocalBackupJson();
    const blob = new Blob([text], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `barcell-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupMsg("Backup JSON berhasil diunduh.");
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const text = await f.text();
    const ok = importLocalBackupJson(text);
    setBackupMsg(ok ? "Backup JSON berhasil dipulihkan!" : "File JSON tidak valid.");
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <p className="text-xs font-bold tracking-wider text-[var(--color-primary)] uppercase">
        Konfigurasi Studio &amp; Sinkronisasi Pribadi (Opsi B)
      </p>
      <h1 className="mt-1 flex items-center gap-2 text-3xl font-bold text-[var(--color-foreground)]">
        <Settings className="h-7 w-7 text-[var(--color-primary)]" />
        <span>Pengaturan Barcell</span>
      </h1>

      <div className="mt-8 space-y-6">
        {/* 1. Studio Preferences */}
        <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-6">
          <h2 className="text-base font-bold text-[var(--color-foreground)]">
            Preferensi Profil &amp; Studio Excel
          </h2>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="text-xs">
              <span className="font-semibold text-[var(--color-muted-foreground)]">Nama Tampilan</span>
              <input
                type="text"
                value={preferences.displayName}
                onChange={(e) => updatePreferences({ displayName: e.target.value })}
                className="mt-1 h-9 w-full rounded-lg border border-[var(--color-input-border)] bg-[var(--color-background)] px-3 text-sm font-semibold"
              />
            </label>

            <div>
              <span className="block text-xs font-semibold text-[var(--color-muted-foreground)]">
                Pemisah Argumen Regional
              </span>
              <div className="mt-1 grid grid-cols-2 gap-2">
                {(
                  [
                    { val: ";", label: "Indonesia (;)" },
                    { val: ",", label: "Internasional (,)" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.val}
                    type="button"
                    onClick={() => updatePreferences({ argSeparator: opt.val })}
                    className={cn(
                      "tabular-cell h-9 rounded-lg border text-xs font-bold",
                      preferences.argSeparator === opt.val
                        ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                        : "border-[var(--color-border)] bg-[var(--color-background)]"
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-[var(--color-muted-foreground)]">
                Keymap OS (Dojo &amp; Tooltip)
              </span>
              <div className="mt-1 grid grid-cols-2 gap-2">
                {(
                  [
                    { val: "mac", label: "macOS (Cmd)" },
                    { val: "win", label: "Windows (Ctrl)" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.val}
                    type="button"
                    onClick={() => updatePreferences({ osKeymap: opt.val })}
                    className={cn(
                      "h-9 rounded-lg border text-xs font-bold",
                      preferences.osKeymap === opt.val
                        ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                        : "border-[var(--color-border)] bg-[var(--color-background)]"
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-[var(--color-muted-foreground)]">
                Tema Visual
              </span>
              <div className="mt-1 grid grid-cols-3 gap-1.5">
                {(
                  [
                    { val: "light", label: "Light Paper" },
                    { val: "dark", label: "Dark Slate" },
                    { val: "system", label: "Sistem" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.val}
                    type="button"
                    onClick={() => {
                      setTheme(opt.val);
                      updatePreferences({ theme: opt.val });
                    }}
                    className={cn(
                      "h-9 rounded-lg border text-xs font-bold",
                      preferences.theme === opt.val
                        ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                        : "border-[var(--color-border)] bg-[var(--color-background)]"
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-6 border-t border-[var(--color-border)] pt-4 text-xs">
            <label className="flex cursor-pointer items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={preferences.audioEnabled}
                onChange={(e) => updatePreferences({ audioEnabled: e.target.checked })}
                className="h-4 w-4 accent-[var(--color-primary)]"
              />
              <span>Audio Taktil Studio (klik lembut &amp; chime lulus)</span>
            </label>

            <label className="flex cursor-pointer items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={preferences.reducedMotion}
                onChange={(e) => updatePreferences({ reducedMotion: e.target.checked })}
                className="h-4 w-4 accent-[var(--color-primary)]"
              />
              <span>Kurangi Animasi (Reduced Motion)</span>
            </label>
          </div>
        </section>

        {/* 2. Personal Supabase Cloud Sync (Opsi B) */}
        <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {cloudUserEmail ? (
                <Cloud className="h-5 w-5 text-[var(--color-success)]" />
              ) : (
                <CloudOff className="h-5 w-5 text-[var(--color-muted-foreground)]" />
              )}
              <h2 className="text-base font-bold text-[var(--color-foreground)]">
                Personal Supabase Cloud Sync (Lintas Laptop &amp; HP)
              </h2>
            </div>
            <span
              className={cn(
                "rounded-full px-2.5 py-0.5 text-xs font-bold",
                cloudUserEmail
                  ? "bg-[var(--color-success)]/15 text-[var(--color-success)]"
                  : "bg-[var(--color-muted)] text-[var(--color-muted-foreground)]"
              )}
            >
              {cloudUserEmail
                ? syncStatus === "syncing"
                  ? "Menyinkronkan..."
                  : "Terhubung · Auto-Sync Aktif"
                : supabaseAvailable
                  ? "Siap Login"
                  : "Mode Offline Lokal"}
            </span>
          </div>

          {!supabaseAvailable ? (
            <div className="mt-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-4 text-xs leading-relaxed text-[var(--color-muted-foreground)]">
              <p className="font-semibold text-[var(--color-foreground)]">
                Barcell saat ini berjalan penuh di Local Sandbox (IndexedDB).
              </p>
              <p className="mt-1">
                Untuk mengaktifkan sinkronisasi cloud pribadi antar perangkat: buat proyek gratis di Supabase, jalankan migrasi{" "}
                <code className="tabular-cell font-semibold text-[var(--color-primary)]">
                  supabase/migrations/0001_barcell_personal_schema.sql
                </code>
                , lalu isi <code className="tabular-cell">NEXT_PUBLIC_SUPABASE_URL</code> dan{" "}
                <code className="tabular-cell">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> di file{" "}
                <code className="tabular-cell">.env.local</code>.
              </p>
            </div>
          ) : cloudUserEmail ? (
            <div className="mt-4 space-y-3 rounded-xl border border-[var(--color-success)]/35 bg-[var(--color-success)]/8 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-foreground)]">
                    <CheckCircle2 className="h-4 w-4 text-[var(--color-success)]" />
                    <span>Login sebagai {cloudUserEmail}</span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--color-muted-foreground)]">
                    Setiap progres misi, cabang kasus, draft workbook, rekor Dojo, PowerLabs, drill FSRS, dan pilihan Tier/Mode otomatis disimpan ke database Supabase pribadimu.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={syncStatus === "syncing"}
                    onClick={() => triggerCloudSync()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-3.5 py-2 text-xs font-bold text-[var(--color-on-primary)] disabled:opacity-60"
                  >
                    <RefreshCw className={cn("h-3.5 w-3.5", syncStatus === "syncing" && "animate-spin")} />
                    <span>{syncStatus === "syncing" ? "Menyinkronkan..." : "Sinkronkan Sekarang"}</span>
                  </button>
                  <Link
                    href="/leaderboard"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-primary)]/40 bg-[var(--color-card)] px-3 py-2 text-xs font-bold text-[var(--color-primary)]"
                  >
                    <Trophy className="h-3.5 w-3.5" />
                    <span>Lihat Leaderboard</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] px-3 py-2 text-xs font-semibold"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Keluar</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              <div className="rounded-xl border border-[var(--color-primary)]/25 bg-[var(--color-primary)]/6 p-3.5 text-xs leading-relaxed text-[var(--color-muted-foreground)]">
                <div className="flex items-center gap-1.5 font-bold text-[var(--color-foreground)]">
                  <ShieldCheck className="h-4 w-4 text-[var(--color-primary)]" />
                  <span>Server Supabase Sudah Terkonfigurasi &amp; Siap Dipakai</span>
                </div>
                <p className="mt-1">
                  Masuk sekali saja dengan emailmu untuk mengaktifkan sinkronisasi otomatis ke Supabase.{" "}
                  <span className="font-medium text-[var(--color-foreground)]">
                    Sudah mendaftar atau baru mengklik tautan konfirmasi email? Pilih tab{" "}
                    <strong>Email &amp; Password → Masuk</strong> untuk langsung terhubung ke Cloud Sync &amp; Leaderboard.
                  </span>
                </p>
              </div>

              <div className="inline-flex rounded-lg border border-[var(--color-border)] bg-[var(--color-background)] p-1 text-xs">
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
                  <span>Magic Link Email</span>
                </button>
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
              </div>

              {authTab === "magic" ? (
                <div className="space-y-3">
                  <form onSubmit={handleMagicLinkLogin} className="flex flex-wrap gap-2">
                    <input
                      type="email"
                      required
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      placeholder="email.pribadi@domain.com"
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
              ) : (
                <div className="space-y-3">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      type="email"
                      required
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      placeholder="email.pribadi@domain.com"
                      className="h-10 rounded-lg border border-[var(--color-input-border)] bg-[var(--color-background)] px-3 text-sm"
                    />
                    <input
                      type="password"
                      minLength={6}
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      placeholder="Password (min. 6 karakter)"
                      className="h-10 rounded-lg border border-[var(--color-input-border)] bg-[var(--color-background)] px-3 text-sm"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={() => handlePasswordAuth("signin")}
                      className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-4 text-xs font-bold text-[var(--color-on-primary)] disabled:opacity-60"
                    >
                      <KeyRound className="h-4 w-4" />
                      <span>Masuk</span>
                    </button>
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={() => handlePasswordAuth("signup")}
                      className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-background)] px-4 text-xs font-bold text-[var(--color-foreground)] hover:border-[var(--color-primary)] disabled:opacity-60"
                    >
                      <span>Daftar Akun Baru</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {(authStatus || lastSyncMessage) && (
            <p className="mt-3 text-xs font-medium text-[var(--color-primary)]">
              {authStatus ?? lastSyncMessage}
            </p>
          )}
        </section>

        {/* 3. Local JSON Backup & Reset */}
        <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-6">
          <h2 className="text-base font-bold text-[var(--color-foreground)]">
            Backup &amp; Pemulihan Data Lokal
          </h2>
          <p className="mt-1 text-xs text-[var(--color-muted-foreground)]">
            Ekspor seluruh progres, bintang, jadwal FSRS-lite, dan rekor Dojo ke file JSON portabel kapan saja.
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleDownloadJson}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-background)] px-3.5 py-2 text-xs font-bold hover:border-[var(--color-primary)]"
            >
              <Download className="h-3.5 w-3.5 text-[var(--color-primary)]" />
              <span>Ekspor Backup JSON</span>
            </button>

            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-background)] px-3.5 py-2 text-xs font-bold hover:border-[var(--color-primary)]">
              <Upload className="h-3.5 w-3.5 text-[var(--color-primary)]" />
              <span>Impor Backup JSON</span>
              <input
                type="file"
                accept=".json"
                onChange={handleImportJson}
                className="sr-only"
              />
            </label>

            <button
              type="button"
              onClick={async () => {
                await resetLocalSandbox();
                setBackupMsg("Progres Local Sandbox berhasil direset.");
              }}
              className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-destructive)]/40 bg-[var(--color-destructive)]/8 px-3.5 py-2 text-xs font-bold text-[var(--color-destructive)]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Reset Local Sandbox</span>
            </button>
          </div>

          {backupMsg && (
            <p className="mt-2.5 text-xs font-semibold text-[var(--color-primary)]">{backupMsg}</p>
          )}
        </section>
      </div>
    </div>
  );
}
