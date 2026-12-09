# Formula AST, Regional Lexer & Bootcamp Simulator Contracts

Authoritative source: [`PRD.md §5`](../../../../PRD.md#5-pedagogical-spreadsheet-studio-core-engine).

## 1. Bidirectional Regional Formula Lexer (`,` ↔ `;`)

| Token Type | Canonical (`en`) | Indonesian Locale (`id`, `;`) | Rule |
|---|---|---|---|
| Argument separator | `,` | `;` | Swap outside `"..."` strings and `{...}` array constants |
| Numeric literal decimal | `1.5` | `1,5` | Swap `.` ↔ `,` inside numeric tokens only |
| String literal | `"Rp 1.500,00"` | `"Rp 1.500,00"` | Preserve byte-for-byte |
| Sheet/Cell reference | `Master!$A$1:B10` | `Master!$A$1:B10` | Preserve unchanged |
| Array constant | `{1,2;3,4}` | `{1,2;3,4}` | Preserve canonical array separators |

## 2. Keyboard Focus & `F4` Reference Cycler

- `READY`: Arrow keys navigate; typing enters `ENTER_TYPING`; `F2` enters `EDIT`; `Ctrl+D` fills down; `Ctrl+Z/Y` undo/redo; `F6`/`Esc` escapes grid focus.
- `POINT`: Clicking a grid cell while editing after `=`, `(`, `,`/`;`, `:`, or binary operators inserts that cell coordinate at the caret.
- `F4` Cycle: `A1` → `$A$1` → `A$1` → `$A1` → `A1` (applies to both endpoints of `A1:B5`).

## 3. Excel 365 AST Function Pack & Spill Bounds

Implemented deterministically in `src/lib/engine/excel365-pack.ts`:
- Lookup: `XLOOKUP(lookup_value, lookup_array, return_array, [if_not_found], [match_mode], [search_mode])`, `XMATCH(...)`
- Dynamic Arrays: `FILTER(array, include, [if_empty])`, `SORT(array, [sort_index], [sort_order], [by_col])`, `SORTBY(...)`, `UNIQUE(array, [by_col], [exactly_once])`, `SEQUENCE(rows, [cols], [start], [step])`
- Text/Array Shaping: `TEXTSPLIT`, `TEXTBEFORE`, `TEXTAFTER`, `VSTACK`, `HSTACK`, `TAKE`, `DROP`
- Functional: `LET(name1, val1, ..., calc)`, `LAMBDA(param1, ..., body)(arg1, ...)`
- `#SPILL!` check: Before writing any `R×C` dynamic matrix into target sheet, verify all non-origin cells in `[r..r+R-1, c..c+C-1]` are empty.

## 4. Formula X-Ray Evaluation Node Contract

```ts
export interface XRayStepNode {
  nodeId: string;
  orderIndex: number; // 0 = innermost leaf evaluated first
  expression: string; // rendered in user's active regional separator
  spanInFormula: [number, number];
  referencedRanges: Array<{ sheet: string; range: string; refSlot: 1 | 2 | 3 | 4 | 5 | 6 }>;
  evaluatedValue:
    | { kind: "scalar"; value: string | number | boolean | null }
    | { kind: "array"; rows: number; cols: number; preview5x5: (string | number | boolean | null)[][] }
    | { kind: "error"; code: string; explanationId: string };
  explanationId: string;
}
```

## 5. PowerTools Simulator Contracts

- **Pivot Engine (`pivot-engine.ts`):** Filters, Columns, Rows, Values (`sum|count|avg|min|max|distinct_count`, `showAs: normal|pct_grand|pct_row|pct_col|running_total`), Slicers, and live chart series output.
- **Power Query Engine (`power-query-engine.ts`):** `promote_headers | trim_clean | remove_top_rows | remove_columns | remove_duplicates | filter_rows | replace_values | fill_down | split_column | unpivot_columns | group_by | sort_rows | add_custom_column`, time-travel preview at any step `k`, generated M-Code string, and Month-2 Refresh Simulation.
- **Automation & What-If (`automation-sandbox.ts`, `whatif-engine.ts`):** Bounded Office Scripts TS runner (`50k` ops / `3s`), Guided VBA AST Interpreter (`100k` iters / `2s` with step-by-step `localsSnapshot` + touched cells), Goal Seek numerical solver, and 2-Variable Sensitivity Data Table.
