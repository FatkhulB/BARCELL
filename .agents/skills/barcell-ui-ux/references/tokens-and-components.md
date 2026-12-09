# Barcell Tailwind v4 Tokens, Studio Blueprint & WCAG 2.2 AA Checklist

Authoritative sources: [`MASTER.md`](../../../../design-system/barcell/MASTER.md) and [`tokens.css`](../../../../design-system/barcell/tokens.css).

## 1. Tailwind v4 `@theme` Bridge (`src/app/globals.css`)

Import `tokens.css` first and map `--color-*`, `--font-sans`, `--font-mono`, and `.tabular-cell` (`font-variant-numeric: tabular-nums`) cleanly so Light (`:root`) and Dark (`.dark`) automatically propagate across every Tailwind utility.

## 2. Studio & Bootcamp Workspace Blueprint

- **Top App Bar (`h-14`):** Barcell SVG grid brand mark, primary bootcamp navigation (Dashboard, Roadmap, Labs, Dojo, Clinic, Playbook, Drill), `Cmd/Ctrl+K` launcher, `Local Sandbox` / `Cloud Synced` status badge, Audio toggle, Theme toggle.
- **Desktop Split Studio (`>=1024px`):** Resizable horizontal panels (`Mission Brief + Step Checklist + Layer-1 AST Diagnostics + Barcell Sensei` | `Studio Toolbar + Name Box & Monospace Formula Bar + Interactive 2D Grid + SVG Data-Flow Overlay + Formula X-Ray Bottom Drawer + Sheet Tabs`).
- **Mobile Studio (`<768px`):** Collapsible objective strip + focused grid viewport + sticky **Smart Formula Deck** (`>=44×44px` keys, `inputMode="none"`, `$` F4 cycler, active `,`/`;` separator, `env(safe-area-inset-bottom)`).

## 3. Pre-Delivery Audit Checklist

- [ ] Both Light and Dark themes verified (`>= 4.5:1` text, `>= 3:1` rings/icons/input borders).
- [ ] Zero emojis used as structural UI icons (`lucide-react` SVGs only).
- [ ] `tabular-nums` applied on grid cells, coordinates, XP, timers, and Dojo counters.
- [ ] All 6 formula reference slots display color + dash pattern + `[1]`..`[6]` numeric badge.
- [ ] `F6` / `Esc` escape routes verified across Brief, Formula Bar, Grid, and Sheet Tabs.
- [ ] Every drag interaction has a button/keyboard equivalent.
- [ ] `375px` mobile layout has zero horizontal page overflow and `>= 44×44px` Smart Formula Deck keys.
- [ ] `prefers-reduced-motion` disables dash flow, celebration animations, and error shake.
