"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  motion,
  useInView,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import { ArrowRight, CheckCircle2, Star } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Top scroll-linked reading/progress indicator.
 */
export function ScrollProgressBar({ className }: { className?: string }) {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 28,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX, transformOrigin: "0% 50%" }}
      className={cn(
        "pointer-events-none h-[3px] w-full bg-gradient-to-r from-[var(--color-primary)] via-[var(--color-secondary)] to-[var(--color-accent)]",
        className
      )}
    />
  );
}

/**
 * Viewport-triggered scroll reveal (subtle fade + rise, never used on above-the-fold Hero H1).
 */
export function ScrollReveal({
  children,
  delay = 0,
  y = 18,
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  y?: number;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.14 }}
      transition={{ duration: 0.42, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Decorative scroll-linked parallax blueprint grid & ambient glow.
 * Strictly background-only per ui-ux-pro-max (never parallaxes readable copy).
 */
export function ParallaxBackdrop({ className }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end start"],
  });
  const yLayerSlow = useTransform(scrollYProgress, [0, 1], [0, 48]);
  const yLayerFast = useTransform(scrollYProgress, [0, 1], [0, -36]);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={cn("pointer-events-none absolute inset-0 -z-10 overflow-hidden", className)}
    >
      <motion.div
        style={prefersReduced ? undefined : { y: yLayerSlow }}
        className="absolute -top-24 -left-24 h-80 w-80 rounded-full bg-[var(--color-primary)]/10 blur-3xl"
      />
      <motion.div
        style={prefersReduced ? undefined : { y: yLayerFast }}
        className="absolute top-12 -right-20 h-72 w-72 rounded-full bg-[var(--color-accent)]/10 blur-3xl"
      />
      <motion.div
        style={prefersReduced ? undefined : { y: yLayerSlow }}
        className="absolute inset-0 opacity-[0.35] dark:opacity-[0.2]"
      >
        <svg className="h-full w-full" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="barcell-bp-grid" width="36" height="36" patternUnits="userSpaceOnUse">
              <path
                d="M 36 0 L 0 0 0 36"
                fill="none"
                stroke="var(--color-gridline)"
                strokeWidth="0.75"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#barcell-bp-grid)" />
        </svg>
      </motion.div>
    </div>
  );
}

/**
 * Cursor-tracking spotlight card with crisp border feedback (no layout-shifting scale).
 */
export function SpotlightCard({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = cardRef.current?.getBoundingClientRect();
    if (!rect) return;
    setCoords({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      active: true,
    });
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMove}
      onMouseLeave={() => setCoords((prev) => ({ ...prev, active: false }))}
      className={cn(
        "relative overflow-hidden transition-transform duration-150 hover:-translate-y-0.5",
        className
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-200"
        style={{
          opacity: coords.active ? 1 : 0,
          background: `radial-gradient(280px circle at ${coords.x}px ${coords.y}px, rgba(15, 118, 110, 0.12), transparent 72%)`,
        }}
      />
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}

export interface JourneyNodeItem {
  tier: number;
  title: string;
  badge: string;
  mathFormula: string;
  excelFormula: string;
  desc: string;
  href: string;
  earnedStars?: number;
  maxStars?: number;
}

/**
 * Scroll-driven Tier 0 -> Tier 5 timeline whose glowing emerald rail draws smoothly on scroll.
 */
export function ScrollJourneyTimeline({ items }: { items: JourneyNodeItem[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start 78%", "end 68%"],
  });
  const railScaleY = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 26,
    restDelta: 0.001,
  });

  return (
    <div ref={containerRef} className="relative pl-8 sm:pl-12">
      {/* Static muted rail */}
      <div
        aria-hidden="true"
        className="absolute top-2 bottom-2 left-[12.5px] w-[3px] rounded-full bg-[var(--color-border)] sm:left-[18.5px]"
      />
      {/* Scroll-drawn animated rail */}
      <motion.div
        aria-hidden="true"
        style={
          prefersReduced
            ? { scaleY: 1, transformOrigin: "50% 0%" }
            : { scaleY: railScaleY, transformOrigin: "50% 0%" }
        }
        className="absolute top-2 bottom-2 left-[12.5px] w-[3px] rounded-full bg-gradient-to-b from-[var(--color-primary)] via-[var(--color-secondary)] to-[var(--color-accent)] sm:left-[18.5px]"
      />

      <div className="space-y-5">
        {items.map((item, idx) => {
          const done =
            typeof item.maxStars === "number" &&
            item.maxStars > 0 &&
            (item.earnedStars ?? 0) >= item.maxStars;
          return (
            <ScrollReveal key={item.tier} delay={Math.min(idx * 0.05, 0.25)} y={16}>
              <div className="relative">
                {/* Node dot */}
                <div
                  aria-hidden="true"
                  className={cn(
                    "tabular-cell absolute top-5 -left-8 flex h-7 w-7 items-center justify-center rounded-full border-2 text-xs font-bold shadow-sm sm:-left-10",
                    done
                      ? "border-[var(--color-success)] bg-[var(--color-success)] text-[var(--color-on-success)]"
                      : "border-[var(--color-primary)] bg-[var(--color-card)] text-[var(--color-primary)]"
                  )}
                >
                  {done ? <CheckCircle2 className="h-4 w-4" /> : item.tier}
                </div>

                <SpotlightCard className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="tabular-cell rounded-full bg-[var(--color-primary)]/12 px-2.5 py-0.5 text-[11px] font-bold text-[var(--color-primary)]">
                          {item.badge}
                        </span>
                        {typeof item.maxStars === "number" && item.maxStars > 0 && (
                          <span className="tabular-cell inline-flex items-center gap-1 rounded-full bg-[var(--color-muted)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--color-foreground)]">
                            <Star className="h-3 w-3 fill-[var(--color-accent)] text-[var(--color-accent)]" />
                            {item.earnedStars ?? 0}/{item.maxStars} ★
                          </span>
                        )}
                      </div>
                      <h3 className="mt-2 text-base font-bold text-[var(--color-foreground)] sm:text-lg">
                        {item.title}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--color-muted-foreground)] sm:text-sm">
                        {item.desc}
                      </p>
                    </div>

                    <Link
                      href={item.href}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-3.5 py-2 text-xs font-bold text-[var(--color-on-primary)] transition-opacity hover:opacity-95"
                    >
                      <span>Latih Tier {item.tier}</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>

                  {/* Math <-> Excel Preview Strip */}
                  <div className="mt-3 grid gap-2 border-t border-[var(--color-border)] pt-3 sm:grid-cols-2">
                    <div className="min-w-0 rounded-lg bg-[var(--color-muted)]/60 px-3 py-2">
                      <span className="block text-[10px] font-bold tracking-wider text-[var(--color-muted-foreground)] uppercase">
                        Persamaan Matematika
                      </span>
                      <code className="tabular-cell mt-0.5 block overflow-x-auto text-xs font-semibold break-words text-[var(--color-foreground)]">
                        {item.mathFormula}
                      </code>
                    </div>
                    <div className="min-w-0 rounded-lg bg-[var(--color-primary)]/8 px-3 py-2">
                      <span className="block text-[10px] font-bold tracking-wider text-[var(--color-primary)] uppercase">
                        Padanan Excel
                      </span>
                      <code className="tabular-cell mt-0.5 block overflow-x-auto text-xs font-semibold break-all text-[var(--color-foreground)]">
                        {item.excelFormula}
                      </code>
                    </div>
                  </div>
                </SpotlightCard>
              </div>
            </ScrollReveal>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Smooth numeric counter triggered when scrolled into view.
 */
export function AnimatedCounter({
  value,
  suffix = "",
  className,
}: {
  value: number;
  suffix?: string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const prefersReduced = useReducedMotion();
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    if (!inView || prefersReduced) {
      setDisplay(value);
      return;
    }
    const startVal = 0;
    const duration = 550;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(startVal + (value - startVal) * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, prefersReduced, value]);

  return (
    <span ref={ref} className={cn("tabular-cell", className)}>
      {display.toLocaleString("id-ID")}
      {suffix}
    </span>
  );
}

const BURST_PARTICLES = [
  { angle: 0, dist: 54, color: "var(--color-primary)" },
  { angle: 45, dist: 46, color: "var(--color-accent)" },
  { angle: 90, dist: 58, color: "var(--color-ref-1)" },
  { angle: 135, dist: 44, color: "var(--color-success)" },
  { angle: 180, dist: 54, color: "var(--color-accent-soft)" },
  { angle: 225, dist: 48, color: "var(--color-primary)" },
  { angle: 270, dist: 56, color: "var(--color-ref-3)" },
  { angle: 315, dist: 46, color: "var(--color-accent)" },
];

/**
 * Lightweight geometric celebration burst on 3-Star mastery (disabled under reduced-motion).
 */
export function CelebrationBurst({ active }: { active: boolean }) {
  const prefersReduced = useReducedMotion();
  if (!active || prefersReduced) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center overflow-hidden"
    >
      {BURST_PARTICLES.map((p, idx) => {
        const rad = (p.angle * Math.PI) / 180;
        const tx = Math.cos(rad) * p.dist;
        const ty = Math.sin(rad) * p.dist;
        return (
          <motion.span
            key={idx}
            initial={{ opacity: 1, x: 0, y: 0, scale: 0.4, rotate: 0 }}
            animate={{ opacity: 0, x: tx, y: ty, scale: 1.15, rotate: 140 }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            style={{ backgroundColor: p.color }}
            className="absolute h-2.5 w-2.5 rounded-sm"
          />
        );
      })}
    </div>
  );
}
