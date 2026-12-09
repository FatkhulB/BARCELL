# Barcell Design System Master Specification

> **LOGIC:** When building or reviewing a specific page, first check `design-system/barcell/pages/[page-name].md`.
> If that file exists, its layout/density rules **override** this Master file.
> All color, typography, accessibility, and motion invariants below apply across every route unless explicitly overridden.

---

**Project:** Barcell — Personal Interactive Excel Bootcamp & Practice Lab  
**Visual Direction:** *Precision Studio × Tactile Mastery* (Dual Light/Dark)  
**Authoritative Token Files:** [`tokens.css`](./tokens.css) | [`tokens.json`](./tokens.json)  
**Design Intelligence Dials:** Variance `6/10` (Dynamic & Balanced) | Motion `7/10` (Tactile, `prefers-reduced-motion` safe) | Density `6/10` (Bootcamp Hub) / `8/10` (Spreadsheet Studio & Labs)

---

## 1. Dual-Theme Color Architecture (WCAG 2.2 AA Audited)

Barcell defaults to **Light Mode ("Precision Paper Studio")** inside the spreadsheet workspace to match real-world corporate Excel muscle memory, with a first-class **Dark Mode ("Slate/OLED Studio")** switch via `next-themes` (`attribute="class"`).

> **Contrast Rule:** Every text/background pair meets `>= 4.5:1` (normal text); meaningful icons, focus rings, the active-cell selection ring, and form-control boundaries meet `>= 3:1`. Raw `#0D9488` (`3.74:1`) or `#EA580C` (`3.56:1`) with white `#FFFFFF` body text is prohibited; use `--color-primary` (`#0F766E` + `#FFFFFF` = `5.47:1`) and `--color-accent` (`#C2410C` + `#FFFFFF` = `5.18:1`) for filled buttons. `--color-primary-bright` (`#0D9488`) is reserved for non-text UI (icons, rings, progress fills) and large text.
>
> **Gridline Exception:** `--color-gridline` hairlines are decorative structure (Excel parity) and intentionally low-contrast; cell identity is conveyed by row/column headers, the Name Box, and the `>= 3:1` selection ring, never by gridlines alone. Form inputs use `--color-input-border` (`#64748B`, `4.76:1` light / `4.24:1` dark).

### Semantic Surfaces & Brand Tokens

| Role | Light Mode (`:root`) | Dark Mode (`.dark`) | CSS Variable | Usage |
|---|---|---|---|---|
| **App Background** | `#F8FAFC` | `#020617` | `--color-background` | Hub, Bootcamp Roadmap, Labs Shell |
| **Sheet Surface** | `#FFFFFF` | `#0B1120` | `--color-sheet-surface` | Interactive 2D Spreadsheet Grid |
| **Header / Chrome** | `#F1F5F9` | `#0F172A` | `--color-header-surface` | Col/Row headers, Formula Bar |
| **Foreground** | `#0F172A` | `#F8FAFC` | `--color-foreground` | Primary prose, cell values |
| **Muted Surface** | `#F1F5F9` | `#1E293B` | `--color-muted` | Disabled cells, subtle badges |
| **Muted Ink** | `#475569` | `#94A3B8` | `--color-muted-foreground` | Secondary labels, hints (`7.24:1` light / `7.34:1` dark) |
| **Primary (Emerald-Teal)** | `#0F766E` | `#2DD4BF` | `--color-primary` | Active CTA, mastery progress, Barcell brand |
| **On Primary** | `#FFFFFF` | `#042F2E` | `--color-on-primary` | Text/icon on primary fill (`5.47:1` / `7.77:1`) |
| **Accent (Tactile Amber)** | `#C2410C` | `#FB923C` | `--color-accent` | XP Streak, 3-Star clear, Dojo Combo CTA |
| **On Accent** | `#FFFFFF` | `#1C1917` | `--color-on-accent` | Text/icon on accent fill (`5.18:1` / `7.73:1`) |
| **Border / Gridline** | `#E2E8F0` / `#CBD5E1` | `#334155` / `#1E293B` | `--color-border` / `--color-gridline` | Decorative card borders / Cell hairlines |
| **Input Border** | `#64748B` | `#64748B` | `--color-input-border` | Form-control boundary (`>= 3:1`) |
| **Selection Ring** | `#0F766E` | `#2DD4BF` | `--color-selection-ring` | `2px` active cell border + fill handle |
| **Success / Mastery** | `#15803D` | `#4ADE80` | `--color-success` | Verified formula pass (`★`) |
| **Destructive / Error** | `#DC2626` | `#F87171` | `--color-destructive` | `#N/A`, `#REF!`, `#SPILL!`, AST lint error |

### Colorblind-Safe Formula Reference Tokens (6 Argument Slots)

Never convey formula argument ranges by color alone. Every highlighted cell/range and its SVG Data-Flow Connector pairs a distinct hue with a unique border/stroke dash pattern and argument badge index (`[1]`..`[6]`):

| Slot | Light Hex | Dark Hex | SVG Dash (`--dash-ref-N`) | Token |
|---|---|---|---|---|
| **Ref 1** | `#2563EB` | `#60A5FA` | `none` (Solid) | `--color-ref-1` |
| **Ref 2** | `#DC2626` | `#F87171` | `6 3` (Long Dash) | `--color-ref-2` |
| **Ref 3** | `#7C3AED` | `#A78BFA` | `2 2` (Dotted) | `--color-ref-3` |
| **Ref 4** | `#0F766E` | `#2DD4BF` | `8 3 2 3` (Dash-Dot) | `--color-ref-4` |
| **Ref 5** | `#C2410C` | `#FB923C` | `4 4` (Short Dash) | `--color-ref-5` |
| **Ref 6** | `#DB2777` | `#F472B6` | `10 2 2 2` (Long-Dot) | `--color-ref-6` |

---

## 2. Typography & Tabular Precision

- **UI & Headings (`--font-heading` / `--font-body`):** `Plus Jakarta Sans` (`400`, `500`, `600`, `700`).
- **Formulas, Coordinates & Numeric Cells (`--font-mono`):** `JetBrains Mono` (`400`, `500`, `600`) paired with **`font-variant-numeric: tabular-nums`** on all numeric grid cells, row/column headers, XP counters, timers, Dojo combo counters, and Formula X-Ray steps.
- **Minimum Sizes:** Body prose `>= 14px` (`15–16px` on lesson briefs); dense grid cells `13px` (`0.8125rem`) monospace with `1.4` line-height and `30px` default row height.

---

## 3. Component & Interaction Architecture (`Tailwind v4` + `shadcn/ui` Primitives)

1. **Vector Icons Only:** Use `lucide-react` exclusively across navigation, ribbon actions, status badges, and star rubrics. Never use emojis as UI icons.
2. **Command Palette (`Cmd/Ctrl+K`):** Built with `cmdk` for instant navigation across 60+ Formula Playbook functions, all Bootcamp missions, PowerTools Labs, Shortcut Dojo, Clinic cases, and theme/regional-separator/keymap toggles.
3. **Live Keystroke & Shortcut HUD:** Non-intrusive floating pill (`bottom-right` on desktop) rendering tactile keycaps (`Ctrl` + `Shift` + `L`, `F4`) with `aria-hidden="true"` outside Dojo and `aria-live="polite"` feedback inside Shortcut Dojo.
4. **Mobile Smart Formula Deck (`<768px`):** Sticky bottom tactile keypad (`>= 44×44px` buttons, `8px` gap) respecting `env(safe-area-inset-bottom)` with contextual function chips (`=`, `SUM(`, `XLOOKUP(`), one-tap `$` F4 reference cycler, active regional separator key (`,` or `;`), and tap-to-reference cell insertion.
5. **Tactile Bootcamp Feedback:** Optional subtle Web Audio synthesizer cues (cell commit tick, step pass chime, 3-star arpeggio, Dojo combo streak tone) — muted by default, 1-click toggle.

6. **Reactive Mascot Companion (`BariMascot`) & Kinetic Scroll Choreography:** Handcrafted animated vector companion **Bari** (7 moods: `idle`, `waving`, `thinking`, `cheering`, `celebrating`, `encouraging`, `streak_fire`; zero emojis) paired with `framer-motion` scroll-progress rail, background-only `ParallaxBackdrop`, scroll-drawn `ScrollJourneyTimeline` (Tier 0–5), cursor-tracking `SpotlightCard`, animated `layoutId` pills, `AnimatedCounter`, and `★3` `CelebrationBurst`.

---

## 4. Motion Choreography & Performance Budgets

- **Scroll & Hub Motion (`framer-motion`):** Wrap app in `<MotionConfig reducedMotion={preferences.reducedMotion ? "always" : "user"}>`. Use subtle scroll reveals (`18px` y-rise, `420ms`), background-only parallax, and cursor spotlight without layout-shifting `hover:scale`.
- **Hub / Bento Cards:** Staggered entrance (`300–400ms`, `cubic-bezier(0.22, 1, 0.36, 1)`); never apply overshoot (`back.out`) or Framer Motion wrappers inside virtualized spreadsheet grid cells.
- **SVG Data-Flow Connectors:** Subtle `stroke-dashoffset` flow (`1.2s` linear) switching to crisp static arrows under `prefers-reduced-motion: reduce`.
- **Spreadsheet Grid Budget:** Instant `0–80ms` cell selection response, zero layout shift on hover, smooth independent scrolling.
- **Reduced Motion Compliance:** Honor `@media (prefers-reduced-motion: reduce)` and user manual toggle in Settings.

---

## 5. Pre-Delivery Checklist

- [ ] Dual Light & Dark themes both verified independently at `>= 4.5:1` text contrast and `>= 3:1` for icons, focus/selection rings, and input boundaries.
- [ ] Zero emojis used as structural UI icons (`lucide-react` SVGs only).
- [ ] `tabular-nums` applied to all grid numeric cells, timers, coordinates, and XP counters.
- [ ] All 6 formula reference ranges distinguish via color + border/SVG dash style + numeric tag.
- [ ] `F6` / `Esc` keyboard escape routes allow navigating between Grid, Formula Bar, and Lesson Pane without keyboard traps.
- [ ] Mobile `<768px` audited at `375px` width with `>= 44×44px` Smart Formula Deck targets and zero horizontal page overflow.
- [ ] `prefers-reduced-motion` disables celebration effects, SVG connector dash animation, and error shake.
