"use client";

import React, { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Cloud, X } from "lucide-react";
import { CloudAuthSection } from "./CloudAuthSection";
import { useBarcellStore } from "@/lib/storage/store";

export function CloudAccountModal() {
  const { accountModalOpen, setAccountModalOpen, cloudUserId } = useBarcellStore();

  useEffect(() => {
    if (!accountModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAccountModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [accountModalOpen, setAccountModalOpen]);

  return (
    <AnimatePresence>
      {accountModalOpen && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Akun Cloud & Simpan Progres Barcell"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 backdrop-blur-xs sm:p-5"
          onClick={() => setAccountModalOpen(false)}
        >
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="relative max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-5 shadow-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-3 border-b border-[var(--color-border)] pb-3">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--color-primary)]/12 text-[var(--color-primary)]">
                  <Cloud className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-[var(--color-foreground)]">
                    {cloudUserId ? "Akun & Update Progres Cloud" : "Daftar / Masuk untuk Simpan Progres"}
                  </h2>
                  <p className="text-[11px] text-[var(--color-muted-foreground)]">
                    Sinkronisasi multi-user ke Supabase &amp; Top Leaderboard
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setAccountModalOpen(false)}
                aria-label="Tutup dialog akun"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-background)] text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <CloudAuthSection
              compact
              onSyncComplete={() => {
                window.dispatchEvent(new CustomEvent("barcell:leaderboard-refresh"));
              }}
              onCloseModal={() => setAccountModalOpen(false)}
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
