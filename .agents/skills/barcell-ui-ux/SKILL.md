---
name: barcell-ui-ux
description: >-
  Use when styling Barcell pages, implementing Tailwind CSS v4 design tokens, building the
  resizable Spreadsheet Studio, DeepConceptPanel, BariMascot SVG companion, framer-motion
  scroll-driven primitives, SVG Data-Flow Connectors, Live Keystroke HUD, Visual Dojo
  Keyboard, Mobile Smart Formula Deck, accessible Bento charts, or auditing WCAG 2.2 AA contrast.
---

# Barcell Dynamic UI/UX & Accessibility Guide

Authoritative spec: [`design-system/barcell/MASTER.md`](../../../design-system/barcell/MASTER.md), [`tokens.css`](../../../design-system/barcell/tokens.css), and page overrides (`pages/spreadsheet-studio.md`, `pages/bento-dashboard.md`). Tailwind v4 `@theme` bridge and checklists live in [`references/tokens-and-components.md`](./references/tokens-and-components.md).

## Core Principle

**Precision Studio × Tactile Mastery — dynamic, non-monotonous, zero visual clutter.** Pair clean paper-like spreadsheet precision with energetic bootcamp interactivity (SVG Data-Flow Connectors, animated X-Ray stepper, live Dojo keyboard, PowerTools ribbons, tactile micro-audio) while enforcing strict WCAG 2.2 AA contrast in both Light and Dark themes.

## Quick Reference

| Rule | Exact Standard |
|---|---|
| Contrast (Light) | Primary `#0F766E` / `#FFFFFF` (`5.47:1`), Accent `#C2410C` / `#FFFFFF` (`5.18:1`) — NEVER white text on `#0D9488` or `#EA580C` |
| Contrast (Dark) | Primary `#2DD4BF` / `#042F2E` (`7.77:1`), Accent `#FB923C` / `#1C1917` (`7.73:1`) |
| Typography | `Plus Jakarta Sans` (UI) + `JetBrains Mono` with `font-variant-numeric: tabular-nums` (grid, coordinates, timers, XP) |
| Icons | `lucide-react` SVGs exclusively — zero emojis as UI icons |
| Formula Ref Slots | Always combine hue (`--color-ref-1..6`) + stroke dash (`--dash-ref-1..6`) + numeric badge `[1]`..`[6]` |
| Mobile `<768px` | Sticky Smart Formula Deck (`>= 44×44px` buttons, `inputMode="none"`, `$` F4 cycler, `env(safe-area-inset-bottom)`) |
| Grid Stability | Zero `hover:scale` or spring overshoot inside grid cells; `< 80ms` focus feedback |

## Invariants

1. **Keyboard Escape Routes:** `F6` / `Shift+F6` and `Esc` always escape the spreadsheet grid cleanly with visible `>= 2px` `--color-ring` focus indicators.
2. **Drag Alternatives (WCAG 2.5.7):** Every drag action (Fill Handle, Pivot Fields, Power Query steps, split divider) MUST have a button or keyboard equivalent.
3. **Tabular Fallback for Charts:** The 6-Axis Skill Radar includes an accessible `"Lihat sebagai tabel"` toggle.
4. **Reduced Motion & Kinetic Boundaries:** Wrap the app in `<MotionConfig reducedMotion={preferences.reducedMotion ? "always" : "user"}>`. Keep `framer-motion` scroll reveals, `ParallaxBackdrop`, `ScrollJourneyTimeline`, `SpotlightCard`, `BariMascot`, and `CelebrationBurst` strictly outside individual grid cells so grid interactions stay `0–80ms`.

## Common Mistakes

- **Hardcoding raw hex colors inside React components:** Always consume semantic CSS variables (`var(--color-primary)`, Tailwind theme tokens) so Dark Mode never breaks.
- **Using emojis for streak flames, stars, or warnings:** Use `Flame`, `Star`, `AlertTriangle`, etc. from `lucide-react`.
