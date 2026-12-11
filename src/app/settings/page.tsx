"use client";

import React, { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import {
  Cloud,
  CloudOff,
  Download,
  Settings,
  Trash2,
  Upload,
} from "lucide-react";
import { CloudAuthSection } from "@/components/auth/CloudAuthSection";
import { useBarcellStore } from "@/lib/storage/store";
import { cn } from "@/lib/utils";

export default function SettingsPage() {
  const { setTheme } = useTheme();
  const {
    preferences,
    updatePreferences,
    supabaseAvailable,
    cloudUserId,
    syncStatus,
    exportLocalBackupJson,
    importLocalBackupJson,
    resetLocalSandbox,
  } = useBarcellStore();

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
        Konfigurasi Studio &amp; Sinkronisasi Cloud Multi-User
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

        {/* 2. Multi-User Supabase Cloud Account & Sync */}
        <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {cloudUserId ? (
                <Cloud className="h-5 w-5 text-[var(--color-success)]" />
              ) : (
                <CloudOff className="h-5 w-5 text-[var(--color-muted-foreground)]" />
              )}
              <h2 className="text-base font-bold text-[var(--color-foreground)]">
                Akun Cloud Supabase (Simpan &amp; Update Progres Multi-User)
              </h2>
            </div>
            <span
              className={cn(
                "rounded-full px-2.5 py-0.5 text-xs font-bold",
                cloudUserId
                  ? "bg-[var(--color-success)]/15 text-[var(--color-success)]"
                  : "bg-[var(--color-muted)] text-[var(--color-muted-foreground)]"
              )}
            >
              {cloudUserId
                ? syncStatus === "syncing"
                  ? "Mengupdate..."
                  : "Terhubung · Auto-Sync Aktif"
                : supabaseAvailable
                  ? "Siap Daftar / Masuk"
                  : "Mode Offline Lokal"}
            </span>
          </div>

          <CloudAuthSection initialStatusMessage={authStatus} />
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
