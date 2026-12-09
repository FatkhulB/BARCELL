# Spreadsheet Studio & Bootcamp Labs Page Overrides

> **PROJECT:** Barcell  
> **Routes:** `/learn/[tier]/[missionSlug]`, `/clinic/[missionSlug]`, `/dojo`, `/labs/*`, `/capstone/[slug]`, `/exam`  
> **Page Type:** High-Density Interactive IDE / Technical Bootcamp Workspace

> **RULE:** Overrides [`../MASTER.md`](../MASTER.md) for layout density, viewport locking, and grid interaction ergonomics.

---

## Page-Specific Overrides

### 1. Layout & Viewport Locking
- **Full-Bleed App Shell (`100dvh`):** Lock the outer studio shell to `h-[calc(100dvh-3.5rem)] overflow-hidden flex flex-col` on desktop (`>=1024px`) so scrolling happens independently inside the Lesson Brief Pane and the Spreadsheet Grid.
- **Desktop Resizable Split (`>=1024px`):** `react-resizable-panels` horizontal split:
  - Left Pane (`32%–38%`, `minSize={24}`): Mission Brief, Step Checklist, Layer-1 AST Diagnostic Card, and *Barcell Sensei* 3-Stage Socratic Drawer (locked during `/exam`).
  - Right Pane (`62%–68%`, `minSize={50}`): Compact Studio Toolbar (`Regional ,/; Toggle`, `OS Keymap Toggle`, `Formula X-Ray`, `Precedents/Dependents`, `Undo/Redo`, `Fill Down`, `.xlsx Export`) + Name Box (`A1`) & Monospace Formula Bar (`fx`) + Interactive 2D Grid + Bottom Sheet Tabs + SVG Data-Flow Overlay.
- **Mobile Portrait (`<768px`):** Stack vertically: Collapsible Objective Strip (top) → Focused Micro-Grid Viewport (middle, auto-scrolled to active cell) → Sticky **Smart Formula Deck** custom keypad (`>=44×44px` keys, bottom with `env(safe-area-inset-bottom)`).

### 2. Density & Visual Restraint
- **Content Density:** `8/10` (High) — crisp `1px` `--color-gridline` borders, `30px` row height, zero layout shift on hover.
- **Motion Override:** Instant `0–80ms` cell focus and keyboard arrows. Animate only SVG Data-Flow Connectors, Formula X-Ray active nodes, and the post-submission `3-Star Mastery` modal.

### 3. Studio Ergonomics & Accessibility
- **Pane Switching:** `F6` / `Shift+F6` cycles focus predictably across: `Mission Brief Pane` → `Formula Bar` → `Spreadsheet Grid` → `Sheet Tabs`.
- **No Horizontal Page Overflow:** Column overflow scrolls strictly inside the grid container (`overscroll-x-contain`).
- **Desktop-Recommended Badge:** Display a non-blocking informational badge (`"Best Completed on Desktop Keyboard"`) on heavy No-Mouse Dojo and full Capstone screens when opened on `<768px`.
