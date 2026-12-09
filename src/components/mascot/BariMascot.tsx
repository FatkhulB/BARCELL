"use client";

import React, { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export type BariMood =
  | "idle"
  | "waving"
  | "thinking"
  | "cheering"
  | "celebrating"
  | "encouraging"
  | "streak_fire";

const DEFAULT_TIPS_ID = [
  "Ketik '=' untuk membangunkan mesin rumus Excel — tanpa '=', Excel menganggapnya teks biasa.",
  "Tekan F4 saat kursor di sebelah alamat sel untuk menyiklus A1 → $A$1 → A$1 → $A1 secara instan.",
  "Jangan pernah mengetik angka tarif/pajak langsung di dalam rumus; selalu rujuk ke sel input.",
  "Menemukan #N/A pada lookup? Cek spasi tersembunyi di akhir teks dengan fungsi LEN() dan TRIM().",
  "Di Indonesia, kebanyakan Excel kantor memakai titik-koma (;). Toggle di header Barcell bisa mengubahnya 1 klik!",
];

/**
 * Handcrafted animated SVG mascot ("Bari") inspired by interactive learning companions.
 * Zero emojis — 100% vector SVG with Barcell semantic tokens & spring motion.
 */
export function BariMascot({
  mood = "idle",
  size = "md",
  onClick,
  className,
}: {
  mood?: BariMood;
  size?: "sm" | "md" | "lg";
  onClick?: () => void;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();
  const dim = size === "sm" ? 44 : size === "lg" ? 96 : 68;
  const [tapCount, setTapCount] = useState(0);

  const floatAnimate = prefersReduced
    ? undefined
    : mood === "celebrating" || mood === "cheering"
      ? { y: [0, -6, 0], rotate: [0, -3, 3, 0] }
      : mood === "thinking"
        ? { rotate: [0, -2, 0] }
        : { y: [0, -3, 0] };

  const floatTransition = prefersReduced
    ? undefined
    : {
        duration: mood === "celebrating" ? 0.9 : 2.6,
        repeat: Infinity,
        ease: "easeInOut" as const,
      };

  const mouthPath =
    mood === "celebrating" || mood === "cheering" || mood === "streak_fire"
      ? "M 32 45 Q 40 54 48 45"
      : mood === "thinking"
        ? "M 35 47 Q 40 45 45 47"
        : mood === "encouraging"
          ? "M 34 46 Q 40 49 46 46"
          : "M 34 45 Q 40 50 46 45";

  return (
    <motion.button
      type="button"
      onClick={() => {
        setTapCount((c) => c + 1);
        onClick?.();
      }}
      whileTap={prefersReduced ? undefined : { scale: 0.92 }}
      animate={
        prefersReduced
          ? undefined
          : tapCount > 0
            ? { scale: [1, 1.09, 1], ...floatAnimate }
            : floatAnimate
      }
      transition={floatTransition}
      aria-label="Maskot Bari — klik untuk tip Excel cepat"
      title="Klik Bari untuk tip cepat!"
      className={cn(
        "relative inline-flex shrink-0 cursor-pointer items-center justify-center rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)]",
        className
      )}
    >
      <svg
        width={dim}
        height={dim}
        viewBox="0 0 80 80"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        {/* Streak Fire Aura */}
        {mood === "streak_fire" && (
          <motion.path
            d="M40 4 C54 14 66 24 64 42 C63 58 53 72 40 74 C27 72 17 58 16 42 C14 24 26 14 40 4 Z"
            fill="var(--color-accent)"
            fillOpacity="0.22"
            animate={prefersReduced ? undefined : { scale: [1, 1.05, 1] }}
            transition={{ duration: 1.2, repeat: Infinity }}
          />
        )}

        {/* Celebrating Golden Crown / Star */}
        {mood === "celebrating" && (
          <path
            d="M40 5 L43 12 L50 12 L44.5 16.5 L46.5 23 L40 19 L33.5 23 L35.5 16.5 L30 12 L37 12 Z"
            fill="var(--color-accent-soft)"
            stroke="var(--color-accent)"
            strokeWidth="1.5"
          />
        )}

        {/* Left waving/idle arm */}
        <motion.path
          d={mood === "waving" || mood === "celebrating" ? "M16 42 Q8 30 12 22" : "M16 45 Q9 48 11 55"}
          stroke="var(--color-primary)"
          strokeWidth="5"
          strokeLinecap="round"
          animate={
            prefersReduced || (mood !== "waving" && mood !== "celebrating")
              ? undefined
              : { rotate: [0, -14, 8, 0] }
          }
          style={{ originX: "16px", originY: "42px" }}
          transition={{ duration: 0.9, repeat: Infinity }}
        />

        {/* Right arm */}
        <motion.path
          d={mood === "cheering" || mood === "celebrating" ? "M64 42 Q72 30 68 22" : "M64 45 Q71 48 69 55"}
          stroke="var(--color-primary)"
          strokeWidth="5"
          strokeLinecap="round"
          animate={
            prefersReduced || mood !== "cheering"
              ? undefined
              : { rotate: [0, 12, -6, 0] }
          }
          style={{ originX: "64px", originY: "42px" }}
          transition={{ duration: 0.9, repeat: Infinity }}
        />

        {/* Main Rounded 3x3 Spreadsheet Body */}
        <rect
          x="16"
          y="18"
          width="48"
          height="46"
          rx="14"
          fill="var(--color-primary)"
          stroke="var(--color-on-primary)"
          strokeOpacity="0.25"
          strokeWidth="2"
        />

        {/* Inner Grid Etchings */}
        <line x1="18" y1="33" x2="62" y2="33" stroke="var(--color-on-primary)" strokeOpacity="0.16" strokeWidth="1.2" />
        <line x1="18" y1="49" x2="62" y2="49" stroke="var(--color-on-primary)" strokeOpacity="0.16" strokeWidth="1.2" />
        <line x1="32" y1="20" x2="32" y2="62" stroke="var(--color-on-primary)" strokeOpacity="0.16" strokeWidth="1.2" />
        <line x1="48" y1="20" x2="48" y2="62" stroke="var(--color-on-primary)" strokeOpacity="0.16" strokeWidth="1.2" />

        {/* Active Cell Badge on Forehead */}
        <rect
          x="33"
          y="21"
          width="14"
          height="8"
          rx="2.5"
          fill="var(--color-accent-soft)"
        />
        <text
          x="40"
          y="27"
          textAnchor="middle"
          fontSize="6"
          fontWeight="800"
          fontFamily="monospace"
          fill="var(--color-on-accent-soft)"
        >
          fx
        </text>

        {/* Expressive Eyes with Periodic Blink */}
        <motion.g
          animate={
            prefersReduced
              ? undefined
              : { scaleY: [1, 1, 0.1, 1, 1] }
          }
          transition={{ duration: 4.2, repeat: Infinity, times: [0, 0.9, 0.94, 0.98, 1] }}
          style={{ originY: "38px" }}
        >
          <circle cx="31" cy="38" r="4" fill="#FFFFFF" />
          <circle cx="49" cy="38" r="4" fill="#FFFFFF" />
          <circle
            cx={mood === "thinking" ? 32.5 : 31.5}
            cy={mood === "thinking" ? 37 : 38}
            r="2"
            fill="#0F172A"
          />
          <circle
            cx={mood === "thinking" ? 50.5 : 49.5}
            cy={mood === "thinking" ? 37 : 38}
            r="2"
            fill="#0F172A"
          />
        </motion.g>

        {/* Eyebrows for thinking / encouraging */}
        {mood === "thinking" && (
          <>
            <path d="M27 32 L34 33" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M46 31 L53 33" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
          </>
        )}

        {/* Mouth */}
        <path
          d={mouthPath}
          stroke="#FFFFFF"
          strokeWidth="2.4"
          strokeLinecap="round"
          fill="none"
        />

        {/* Little feet */}
        <rect x="27" y="64" width="8" height="6" rx="3" fill="var(--color-primary)" />
        <rect x="45" y="64" width="8" height="6" rx="3" fill="var(--color-primary)" />

        {/* Thinking X-Ray Magnifier */}
        {mood === "thinking" && (
          <g>
            <circle
              cx="63"
              cy="53"
              r="6.5"
              fill="var(--color-card)"
              stroke="var(--color-accent)"
              strokeWidth="2.2"
            />
            <line
              x1="67.5"
              y1="57.5"
              x2="73"
              y2="63"
              stroke="var(--color-accent)"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          </g>
        )}
      </svg>
    </motion.button>
  );
}

/**
 * Interactive speech-bubble companion banner powered by BariMascot.
 */
export function BariCompanionBanner({
  mood = "idle",
  title,
  message,
  tips = DEFAULT_TIPS_ID,
  compact = false,
  className,
}: {
  mood?: BariMood;
  title?: string;
  message: string;
  tips?: string[];
  compact?: boolean;
  className?: string;
}) {
  const [tipIdx, setTipIdx] = useState<number | null>(null);
  const shownMessage = tipIdx !== null && tips.length > 0 ? tips[tipIdx % tips.length] : message;

  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] transition-colors",
        compact ? "p-2.5" : "p-3.5",
        mood === "celebrating" && "border-[var(--color-success)]/50 bg-[var(--color-success)]/8",
        mood === "encouraging" && "border-[var(--color-warning)]/50 bg-[var(--color-warning)]/8",
        className
      )}
    >
      <BariMascot
        mood={mood}
        size={compact ? "sm" : "md"}
        onClick={() => setTipIdx((prev) => (prev === null ? 0 : prev + 1))}
      />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-bold tracking-wider text-[var(--color-primary)] uppercase">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            <span>{title ?? "Bari Coach"}</span>
          </span>
          {tipIdx !== null && (
            <button
              type="button"
              onClick={() => setTipIdx(null)}
              className="text-[10px] font-semibold text-[var(--color-muted-foreground)] underline"
            >
              kembali ke pesan
            </button>
          )}
        </div>
        <p
          className={cn(
            "mt-0.5 leading-relaxed text-[var(--color-foreground)]",
            compact ? "text-xs" : "text-xs sm:text-sm"
          )}
        >
          {shownMessage}
        </p>
      </div>
    </div>
  );
}
