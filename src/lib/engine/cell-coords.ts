export interface ParsedCellAddress {
  col: number;
  row: number;
  colAbs: boolean;
  rowAbs: boolean;
}

export interface ParsedRangeRef {
  sheet?: string;
  start: ParsedCellAddress;
  end: ParsedCellAddress;
}

export function colLabelToIndex(label: string): number {
  const upper = label.toUpperCase();
  let idx = 0;
  for (let i = 0; i < upper.length; i++) {
    const code = upper.charCodeAt(i);
    if (code < 65 || code > 90) return -1;
    idx = idx * 26 + (code - 64);
  }
  return idx - 1;
}

export function colIndexToLabel(index: number): string {
  if (index < 0) return "A";
  let n = index + 1;
  let label = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    label = String.fromCharCode(65 + rem) + label;
    n = Math.floor((n - 1) / 26);
  }
  return label;
}

export function parseCellAddress(raw: string): ParsedCellAddress | null {
  const match = /^(\$?)([A-Za-z]{1,3})(\$?)([1-9][0-9]*)$/.exec(raw.trim());
  if (!match) return null;
  const colAbs = match[1] === "$";
  const col = colLabelToIndex(match[2]);
  const rowAbs = match[3] === "$";
  const row = parseInt(match[4], 10) - 1;
  if (col < 0 || row < 0) return null;
  return { col, row, colAbs, rowAbs };
}

export function formatCellAddress(
  col: number,
  row: number,
  colAbs = false,
  rowAbs = false
): string {
  const safeCol = Math.max(0, col);
  const safeRow = Math.max(0, row);
  return `${colAbs ? "$" : ""}${colIndexToLabel(safeCol)}${rowAbs ? "$" : ""}${safeRow + 1}`;
}

export function normalizeCellKey(raw: string): string {
  const parsed = parseCellAddress(raw);
  if (!parsed) return raw.toUpperCase();
  return formatCellAddress(parsed.col, parsed.row, false, false);
}

export function parseRangeRef(raw: string, defaultSheet?: string): ParsedRangeRef | null {
  const trimmed = raw.trim();
  let sheet = defaultSheet;
  let addrPart = trimmed;

  const bangIdx = trimmed.lastIndexOf("!");
  if (bangIdx !== -1) {
    sheet = trimmed.slice(0, bangIdx).replace(/^'|'$/g, "");
    addrPart = trimmed.slice(bangIdx + 1);
  }

  const parts = addrPart.split(":");
  if (parts.length === 1) {
    const single = parseCellAddress(parts[0]);
    if (!single) return null;
    return { sheet, start: single, end: single };
  }

  if (parts.length === 2) {
    const start = parseCellAddress(parts[0]);
    const end = parseCellAddress(parts[1]);
    if (!start || !end) return null;
    return { sheet, start, end };
  }

  return null;
}

export function expandRange(rangeStr: string): string[] {
  const parsed = parseRangeRef(rangeStr);
  if (!parsed) return [];
  const minRow = Math.min(parsed.start.row, parsed.end.row);
  const maxRow = Math.max(parsed.start.row, parsed.end.row);
  const minCol = Math.min(parsed.start.col, parsed.end.col);
  const maxCol = Math.max(parsed.start.col, parsed.end.col);

  const out: string[] = [];
  for (let r = minRow; r <= maxRow; r++) {
    for (let c = minCol; c <= maxCol; c++) {
      out.push(formatCellAddress(c, r, false, false));
    }
  }
  return out;
}

const CELL_OR_RANGE_TOKEN_RE =
  /(?:(?:'[^']+'|[A-Za-z_][A-Za-z0-9_ ]*)!)?(\$?[A-Za-z]{1,3}\$?[1-9][0-9]*)(?::(\$?[A-Za-z]{1,3}\$?[1-9][0-9]*))?/g;

/**
 * Shifts relative cell references in a canonical formula by (dRow, dCol),
 * leaving $-anchored components, function names, and string literals untouched.
 */
export function shiftFormulaReferences(
  canonicalFormula: string,
  dRow: number,
  dCol: number
): string {
  if (!canonicalFormula.startsWith("=") || (dRow === 0 && dCol === 0)) {
    return canonicalFormula;
  }

  // Split around string literals so we never touch text inside "..."
  const segments: Array<{ text: string; isString: boolean }> = [];
  let inString = false;
  let current = "";
  for (let i = 0; i < canonicalFormula.length; i++) {
    const ch = canonicalFormula[i];
    if (inString) {
      current += ch;
      if (ch === '"') {
        if (canonicalFormula[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          segments.push({ text: current, isString: true });
          current = "";
          inString = false;
        }
      }
    } else if (ch === '"') {
      if (current) segments.push({ text: current, isString: false });
      current = '"';
      inString = true;
    } else {
      current += ch;
    }
  }
  if (current) segments.push({ text: current, isString: inString });

  const shiftAddr = (token: string): string => {
    const p = parseCellAddress(token);
    if (!p) return token;
    const nextCol = p.colAbs ? p.col : p.col + dCol;
    const nextRow = p.rowAbs ? p.row : p.row + dRow;
    if (nextCol < 0 || nextRow < 0) return "#REF!";
    return formatCellAddress(nextCol, nextRow, p.colAbs, p.rowAbs);
  };

  return segments
    .map((seg) => {
      if (seg.isString) return seg.text;
      return seg.text.replace(
        CELL_OR_RANGE_TOKEN_RE,
        (full, first: string, second: string | undefined, offset: number, source: string) => {
          // Do not rewrite function names (followed by '(')
          const after = source[offset + full.length];
          if (after === "(") return full;
          // Do not rewrite trailing part of an identifier (e.g. Q1 inside SalesQ1)
          const before = offset > 0 ? source[offset - 1] : "";
          if (before && /[A-Za-z0-9_.]/.test(before)) return full;

          const bangIdx = full.lastIndexOf("!");
          const prefix = bangIdx !== -1 ? full.slice(0, bangIdx + 1) : "";
          const shiftedFirst = shiftAddr(first);
          if (second) {
            const shiftedSecond = shiftAddr(second);
            return `${prefix}${shiftedFirst}:${shiftedSecond}`;
          }
          return `${prefix}${shiftedFirst}`;
        }
      );
    })
    .join("");
}

function cycleSingleRef(token: string): string {
  const p = parseCellAddress(token);
  if (!p) return token;
  // Cycle: A1 -> $A$1 -> A$1 -> $A1 -> A1
  if (!p.colAbs && !p.rowAbs) return formatCellAddress(p.col, p.row, true, true);
  if (p.colAbs && p.rowAbs) return formatCellAddress(p.col, p.row, false, true);
  if (!p.colAbs && p.rowAbs) return formatCellAddress(p.col, p.row, true, false);
  return formatCellAddress(p.col, p.row, false, false);
}

/**
 * Cycles the Excel F4 anchor state ($A$1 -> A$1 -> $A1 -> A1) for the cell or range
 * reference touching or containing cursorPos inside a formula.
 */
export function cycleF4AtCursor(
  formula: string,
  cursorPos: number
): { formula: string; cursorPos: number; cycled: boolean } {
  if (!formula.startsWith("=")) {
    return { formula, cursorPos, cycled: false };
  }

  // Compute string-literal masks so we never cycle refs inside quotes
  const inStringMask = new Array<boolean>(formula.length).fill(false);
  let inStr = false;
  for (let i = 0; i < formula.length; i++) {
    if (formula[i] === '"') {
      inStringMask[i] = true;
      if (inStr && formula[i + 1] === '"') {
        inStringMask[i + 1] = true;
        i++;
      } else {
        inStr = !inStr;
      }
    } else {
      inStringMask[i] = inStr;
    }
  }

  const re = new RegExp(CELL_OR_RANGE_TOKEN_RE.source, "g");
  let match: RegExpExecArray | null;
  while ((match = re.exec(formula)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    if (inStringMask[start]) continue;
    const after = formula[end];
    if (after === "(") continue;
    const before = start > 0 ? formula[start - 1] : "";
    if (before && /[A-Za-z0-9_.]/.test(before)) continue;

    if (cursorPos >= start && cursorPos <= end) {
      const full = match[0];
      const bangIdx = full.lastIndexOf("!");
      const prefix = bangIdx !== -1 ? full.slice(0, bangIdx + 1) : "";
      const first = match[1];
      const second = match[2];

      let replacement: string;
      if (second) {
        replacement = `${prefix}${cycleSingleRef(first)}:${cycleSingleRef(second)}`;
      } else {
        replacement = `${prefix}${cycleSingleRef(first)}`;
      }

      const nextFormula = formula.slice(0, start) + replacement + formula.slice(end);
      return {
        formula: nextFormula,
        cursorPos: start + replacement.length,
        cycled: true,
      };
    }
  }

  return { formula, cursorPos, cycled: false };
}
