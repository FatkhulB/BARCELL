---
name: barcell-spreadsheet-engine
description: >-
  Use when implementing or debugging Barcell's interactive 2D spreadsheet grid, HyperFormula +
  Excel 365 AST Function Pack, regional comma/semicolon lexer, F4 reference cycler, POINT mode,
  Formula X-Ray stepper, or Pivot/Power Query/Office Scripts/Guided VBA/What-If simulators.
---

# Barcell Pedagogical Spreadsheet Engine

Authoritative spec: [`PRD.md §5`](../../../PRD.md#5-pedagogical-spreadsheet-studio-core-engine). Lexer rules, `F4` cycle, X-Ray contracts, and simulator AST specs live in [`references/formula-ast-and-simulators.md`](./references/formula-ast-and-simulators.md).

## Core Principle

**Canonical inside, localized outside.** Every formula stored in `HyperFormula`, mission JSON, and database uses canonical `,` argument separators and `.` decimals. Bidirectional Regional Lexer translation happens strictly at the UI display/input boundary without mutating string literals.

## Quick Reference

| Subsystem | Contract |
|---|---|
| Regional Lexer | `,` ↔ `;` outside `"..."` strings and `{...}` arrays; decimal `.` ↔ `,` inside numeric tokens only |
| `F4` Reference Cycler | `A1` → `$A$1` → `A$1` → `$A1` → `A1` (both endpoints for ranges `A1:B5`) |
| Keyboard Modes | `READY`, `ENTER_TYPING`, `EDIT`, `POINT` (`F2` toggles, `F6`/`Esc` escapes grid) |
| Excel 365 AST Pack | `XLOOKUP`, `XMATCH`, `FILTER`, `SORT`, `SORTBY`, `UNIQUE`, `SEQUENCE`, `TEXTSPLIT`, `TEXTBEFORE`, `TEXTAFTER`, `VSTACK`, `HSTACK`, `TAKE`, `DROP`, `LET`, `LAMBDA` + `#SPILL!` bounds check |
| Formula X-Ray | Leaf-to-root evaluation order, span highlighting, scalar/5×5 array/error preview, Indonesian explanation |
| PowerTools Simulators | Pivot Engine (Slicers + Show Values As), Power Query Applied-Steps (+ M-Code + Refresh Sim), Office Scripts & Guided VBA Trace, What-If Goal Seek & 2D Sensitivity |

## Invariants

1. **Never pass raw localized `;` formulas into HyperFormula or AST graders** — normalize via `localizeToCanonical()` first.
2. **Clamp SVG Data-Flow Connectors to 6 slots** (`--color-ref-1..6` + `--dash-ref-1..6`) and show a `+N referensi` overflow badge beyond 6.
3. **Guided VBA is strictly an AST interpreter** — never `eval` VBA or allow unbounded loops (`100,000` iteration cap, `2,000ms` timeout).
4. **Spill Collision Safety:** Before writing a dynamic array result to neighboring cells, check every target cell in the spill rectangle; if any non-empty cell collides, return `#SPILL!` without overwriting user data.

## Common Mistakes

- **Mutating string literals in the lexer:** `"Rp 1.500,00"` must remain byte-for-byte identical when toggling `,` ↔ `;`.
- **Evaluating `XLOOKUP` with naive `includes` instead of exact/wildcard/approximate match modes:** Always respect `match_mode` and `if_not_found`.
