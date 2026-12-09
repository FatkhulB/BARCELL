"use client";

import React, { useState } from "react";
import { useTheme } from "next-themes";
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  LogOut,
  Mail,
  RefreshCw,
  Settings,
  Trash2,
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

  const [emailInput, setEmailInput] = useState("");
  const [authStatus, setAuthStatus] = useState<string | null>(null);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);

  const handleMagicLinkLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const sb = getBrowserSupabaseClient();
    if (!sb) {
      setAuthStatus("Isi NEXT_PUBLIC_SUPABASE_URL & ANON_KEY di .env.local terlebih dahulu.");
      return;
    }
    const { error } = await sb.auth.signInWithOtp({
      email: emailInput.trim(),
      options: { emailRedirectTo: `${window.location.origin}/settings` },
    });
    if (error) setAuthStatus(`Gagal mengirim Magic Link: ${error.message}`);
    else setAuthStatus("Magic Link terkirim! Cek email Anda lalu klik tautan untuk mengaktifkan Cloud Sync.");
  };

  const handleSignOut = async () => {
    const sb = getBrowserSupabaseClient();
    if (sb) await sb.auth.signOut();
    setAuthStatus("Berhasil logout. Anda kembali ke mode Local Sandbox.");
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
              {cloudUserEmail ? "Terhubung" : supabaseAvailable ? "Siap Login" : "Mode Offline Lokal"}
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
                <code className="tabular-cell">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> di file{" "}
                <code className="tabular-cell">.env.local</code>.
              </p>
            </div>
          ) : cloudUserEmail ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-success)]/35 bg-[var(--color-success)]/8 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold">
                <CheckCircle2 className="h-4 w-4 text-[var(--color-success)]" />
                <span>Login sebagai {cloudUserEmail}</span>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={syncStatus === "syncing"}
                  onClick={() => triggerCloudSync()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-3.5 py-2 text-xs font-bold text-[var(--color-on-primary)] disabled:opacity-60"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>{syncStatus === "syncing" ? "Menyinkronkan..." : "Sinkronkan Sekarang"}</span>
                </button>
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
          ) : (
            <form onSubmit={handleMagicLinkLogin} className="mt-4 flex flex-wrap gap-2">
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
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-4 text-xs font-bold text-[var(--color-on-primary)]"
              >
                <Mail className="h-4 w-4" />
                <span>Kirim Magic Link</span>
              </button>
            </form>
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
