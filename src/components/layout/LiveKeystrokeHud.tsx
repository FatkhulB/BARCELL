"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Keyboard } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Non-intrusive bottom-right tactile keystroke HUD (PRD.md §8.6).
 * Marked aria-hidden="true" because it mirrors keyboard actions visually.
 */
export function LiveKeystrokeHud() {
  const pathname = usePathname();
  const [combo, setCombo] = useState<string | null>(null);

  const isStudioRoute =
    pathname?.startsWith("/learn/") ||
    pathname?.startsWith("/clinic/") ||
    pathname?.startsWith("/capstone/") ||
    pathname === "/exam";

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const onKeyDown = (e: KeyboardEvent) => {
      const interesting =
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.key === "F2" ||
        e.key === "F4" ||
        e.key === "F6";
      if (!interesting) return;
      if (["Control", "Meta", "Alt", "Shift"].includes(e.key)) return;

      const parts: string[] = [];
      if (e.metaKey) parts.push("Cmd");
      if (e.ctrlKey) parts.push("Ctrl");
      if (e.altKey) parts.push("Alt");
      if (e.shiftKey) parts.push("Shift");
      const keyLabel =
        e.key === " "
          ? "Space"
          : e.key.startsWith("Arrow")
            ? e.key.replace("Arrow", "")
            : e.key.length === 1
              ? e.key.toUpperCase()
              : e.key;
      parts.push(keyLabel);

      setCombo(parts.join(" + "));
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => setCombo(null), 1300);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (timer) clearTimeout(timer);
    };
  }, []);

  if (!combo) return null;

  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none fixed right-4 z-40 hidden items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-card)]/95 px-3 py-1.5 shadow-lg backdrop-blur-xs md:flex",
        isStudioRoute ? "bottom-11" : "bottom-4"
      )}
    >
      <Keyboard className="h-3.5 w-3.5 text-[var(--color-primary)]" />
      <span className="tabular-cell text-xs font-semibold text-[var(--color-foreground)]">
        {combo}
      </span>
    </div>
  );
}
