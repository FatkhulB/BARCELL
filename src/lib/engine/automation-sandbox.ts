import { formatCellAddress, parseRangeRef } from "./cell-coords";
import type { CellValue } from "./types";

export interface ScriptMutation {
  address: string;
  value: CellValue;
  fillColor?: string;
  bold?: boolean;
}

export interface OfficeScriptResult {
  ok: boolean;
  grid: CellValue[][];
  styles: Record<string, { fillColor?: string; bold?: boolean }>;
  mutations: ScriptMutation[];
  logs: string[];
  opsCount: number;
  error?: string;
}

const MAX_OFFICE_SCRIPT_OPS = 50_000;

/**
 * Strips light TypeScript type annotations so learners can write realistic Office Scripts
 * (`function main(workbook: ExcelScript.Workbook) { ... }`) without needing a heavy compiler in-browser.
 */
function stripSimpleTsTypes(code: string): string {
  return code
    .replace(/:\s*ExcelScript\.[A-Za-z0-9_[\]]+/g, "")
    .replace(/:\s*(?:string|number|boolean|any|void|unknown)(?:\[\])*/g, "")
    .replace(/\bas\s+(?:string|number|boolean|any|unknown)(?:\[\])*/g, "");
}

/**
 * Executes a bounded Office Scripts subset against an isolated 2D grid proxy.
 * Strictly prohibits network/DOM globals and aborts above 50,000 range operations (PRD.md §12).
 */
export function runOfficeScriptSandbox(
  code: string,
  initialGrid: CellValue[][],
  maxOps = MAX_OFFICE_SCRIPT_OPS
): OfficeScriptResult {
  const grid: CellValue[][] = initialGrid.map((r) => [...r]);
  const styles: Record<string, { fillColor?: string; bold?: boolean }> = {};
  const mutations: ScriptMutation[] = [];
  const logs: string[] = [];
  let opsCount = 0;

  const tickOp = () => {
    opsCount++;
    if (opsCount > maxOps) {
      throw new Error(
        `Batas keamanan terlampaui: lebih dari ${maxOps.toLocaleString("id-ID")} operasi range (kemungkinan infinite loop).`
      );
    }
  };

  const ensureBounds = (r: number, c: number) => {
    while (grid.length <= r) grid.push([]);
    while (grid[r].length <= c) grid[r].push(null);
  };

  const makeRangeProxy = (r1: number, c1: number, r2: number, c2: number) => {
    const minR = Math.min(r1, r2);
    const maxR = Math.max(r1, r2);
    const minC = Math.min(c1, c2);
    const maxC = Math.max(c1, c2);

    return {
      getValues(): CellValue[][] {
        tickOp();
        const out: CellValue[][] = [];
        for (let r = minR; r <= maxR; r++) {
          const row: CellValue[] = [];
          for (let c = minC; c <= maxC; c++) {
            row.push(grid[r]?.[c] ?? null);
          }
          out.push(row);
        }
        return out;
      },
      getValue(): CellValue {
        tickOp();
        return grid[minR]?.[minC] ?? null;
      },
      setValues(values: CellValue[][]) {
        for (let dr = 0; dr < values.length; dr++) {
          for (let dc = 0; dc < (values[dr]?.length ?? 0); dc++) {
            tickOp();
            const tr = minR + dr;
            const tc = minC + dc;
            ensureBounds(tr, tc);
            grid[tr][tc] = values[dr][dc];
            mutations.push({
              address: formatCellAddress(tc, tr),
              value: values[dr][dc],
            });
          }
        }
      },
      setValue(val: CellValue) {
        for (let r = minR; r <= maxR; r++) {
          for (let c = minC; c <= maxC; c++) {
            tickOp();
            ensureBounds(r, c);
            grid[r][c] = val;
            mutations.push({ address: formatCellAddress(c, r), value: val });
          }
        }
      },
      getFormat() {
        return {
          getFill() {
            return {
              setColor(color: string) {
                for (let r = minR; r <= maxR; r++) {
                  for (let c = minC; c <= maxC; c++) {
                    tickOp();
                    const addr = formatCellAddress(c, r);
                    styles[addr] = { ...(styles[addr] ?? {}), fillColor: color };
                    mutations.push({
                      address: addr,
                      value: grid[r]?.[c] ?? null,
                      fillColor: color,
                    });
                  }
                }
              },
            };
          },
          getFont() {
            return {
              setBold(bold: boolean) {
                for (let r = minR; r <= maxR; r++) {
                  for (let c = minC; c <= maxC; c++) {
                    tickOp();
                    const addr = formatCellAddress(c, r);
                    styles[addr] = { ...(styles[addr] ?? {}), bold };
                    mutations.push({
                      address: addr,
                      value: grid[r]?.[c] ?? null,
                      bold,
                    });
                  }
                }
              },
            };
          },
        };
      },
      getRowCount() {
        return maxR - minR + 1;
      },
      getColumnCount() {
        return maxC - minC + 1;
      },
    };
  };

  const worksheetProxy = {
    getRange(addr: string) {
      tickOp();
      const parsed = parseRangeRef(addr);
      if (!parsed) throw new Error(`Alamat range tidak valid: ${addr}`);
      return makeRangeProxy(
        parsed.start.row,
        parsed.start.col,
        parsed.end.row,
        parsed.end.col
      );
    },
    getCell(row: number, col: number) {
      tickOp();
      return makeRangeProxy(row, col, row, col);
    },
    getUsedRange() {
      tickOp();
      const rows = Math.max(1, grid.length);
      const cols = Math.max(1, ...grid.map((r) => r.length));
      return makeRangeProxy(0, 0, rows - 1, cols - 1);
    },
  };

  const workbookProxy = {
    getActiveWorksheet() {
      tickOp();
      return worksheetProxy;
    },
  };

  const safeConsole = {
    log: (...args: unknown[]) => {
      logs.push(args.map((a) => (typeof a === "object" ? JSON.stringify(a) : String(a))).join(" "));
    },
  };

  try {
    const jsCode = stripSimpleTsTypes(code);
    // Shadow dangerous globals explicitly
    const wrapped = `
      "use strict";
      ${jsCode}
      if (typeof main === "function") { main(workbook); }
    `;
    const fn = new Function(
      "workbook",
      "console",
      "fetch",
      "XMLHttpRequest",
      "WebSocket",
      "window",
      "document",
      "globalThis",
      "process",
      wrapped
    );
    fn(
      workbookProxy,
      safeConsole,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined
    );

    return { ok: true, grid, styles, mutations, logs, opsCount };
  } catch (err) {
    return {
      ok: false,
      grid,
      styles,
      mutations,
      logs,
      opsCount,
      error: err instanceof Error ? err.message : "Gagal menjalankan Office Script",
    };
  }
}

// =========================================================================
// GUIDED VBA BOUNDED AST INTERPRETER (Never native VBA, 100k iteration cap)
// =========================================================================

export interface VbaTraceStep {
  stepIndex: number;
  lineNumber: number;
  lineText: string;
  locals: Record<string, string | number | boolean>;
  touchedCell?: string;
  message?: string;
}

export interface GuidedVbaResult {
  ok: boolean;
  grid: CellValue[][];
  trace: VbaTraceStep[];
  messages: string[];
  iterations: number;
  error?: string;
}

const MAX_VBA_ITERATIONS = 100_000;

function evalVbaExpr(
  expr: string,
  locals: Record<string, string | number | boolean>,
  grid: CellValue[][]
): string | number | boolean {
  const trimmed = expr.trim();

  // String literal
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    return trimmed.slice(1, -1);
  }

  // Concatenation with &
  if (trimmed.includes("&")) {
    const parts = trimmed.split("&").map((p) => String(evalVbaExpr(p, locals, grid)));
    return parts.join("");
  }

  // Cells(r, c).Value
  const cellsMatch = /^Cells\(\s*([^,]+)\s*,\s*([^)]+)\s*\)(?:\.Value)?$/i.exec(trimmed);
  if (cellsMatch) {
    const r = Number(evalVbaExpr(cellsMatch[1], locals, grid)) - 1;
    const c = Number(evalVbaExpr(cellsMatch[2], locals, grid)) - 1;
    const val = grid[r]?.[c] ?? 0;
    return val === null ? 0 : val;
  }

  // Range("A1").Value
  const rangeMatch = /^Range\(\s*"([A-Za-z]+[0-9]+)"\s*\)(?:\.Value)?$/i.exec(trimmed);
  if (rangeMatch) {
    const p = parseRangeRef(rangeMatch[1]);
    if (!p) return 0;
    const val = grid[p.start.row]?.[p.start.col] ?? 0;
    return val === null ? 0 : val;
  }

  // Binary comparison
  for (const op of [">=", "<=", "<>", ">", "<", "="] as const) {
    const idx = trimmed.indexOf(op);
    if (idx > 0) {
      const l = evalVbaExpr(trimmed.slice(0, idx), locals, grid);
      const r = evalVbaExpr(trimmed.slice(idx + op.length), locals, grid);
      if (op === ">=") return Number(l) >= Number(r);
      if (op === "<=") return Number(l) <= Number(r);
      if (op === "<>") return l != r;
      if (op === ">") return Number(l) > Number(r);
      if (op === "<") return Number(l) < Number(r);
      if (op === "=") return l == r;
    }
  }

  // Simple arithmetic (+, -, *, /)
  for (const op of ["+", "-", "*", "/"] as const) {
    // Split on rightmost + or - outside parentheses
    let depth = 0;
    for (let i = trimmed.length - 1; i > 0; i--) {
      if (trimmed[i] === ")") depth++;
      else if (trimmed[i] === "(") depth--;
      else if (depth === 0 && trimmed[i] === op) {
        const l = Number(evalVbaExpr(trimmed.slice(0, i), locals, grid));
        const r = Number(evalVbaExpr(trimmed.slice(i + 1), locals, grid));
        if (op === "+") return l + r;
        if (op === "-") return l - r;
        if (op === "*") return l * r;
        if (op === "/") return r === 0 ? 0 : l / r;
      }
    }
  }

  if (/^-?[0-9]+(?:\.[0-9]+)?$/.test(trimmed)) return Number(trimmed);
  if (trimmed.toLowerCase() in locals) return locals[trimmed.toLowerCase()];
  return trimmed;
}

/**
 * Bounded Guided VBA Execution Trace interpreter (Sub/Dim/For/Next/If/Else/End If/Cells/Range/MsgBox).
 */
export function runGuidedVbaTrace(
  code: string,
  initialGrid: CellValue[][],
  maxIterations = MAX_VBA_ITERATIONS
): GuidedVbaResult {
  const grid: CellValue[][] = initialGrid.map((r) => [...r]);
  const lines = code.split(/\r?\n/);
  const locals: Record<string, string | number | boolean> = {};
  const trace: VbaTraceStep[] = [];
  const messages: string[] = [];
  let iterations = 0;

  const ensureCell = (r: number, c: number) => {
    while (grid.length <= r) grid.push([]);
    while (grid[r].length <= c) grid[r].push(null);
  };

  interface ForFrame {
    varName: string;
    endVal: number;
    stepVal: number;
    bodyStartLine: number;
  }

  const loopStack: ForFrame[] = [];
  let pc = 0;

  try {
    while (pc < lines.length) {
      iterations++;
      if (iterations > maxIterations) {
        throw new Error(
          `Batas iterasi VBA (${maxIterations.toLocaleString("id-ID")}) terlampaui — periksa kondisi For/Next.`
        );
      }

      const rawLine = lines[pc];
      const line = rawLine.replace(/'.*$/, "").trim();
      const lineNumber = pc + 1;

      if (!line || /^Sub\s+/i.test(line) || /^End\s+Sub$/i.test(line)) {
        pc++;
        continue;
      }

      // Dim x As Integer
      const dimMatch = /^Dim\s+([A-Za-z_][A-Za-z0-9_]*)/i.exec(line);
      if (dimMatch) {
        const key = dimMatch[1].toLowerCase();
        locals[key] = 0;
        if (trace.length < 300) {
          trace.push({ stepIndex: trace.length, lineNumber, lineText: rawLine.trim(), locals: { ...locals } });
        }
        pc++;
        continue;
      }

      // For i = start To end [Step s]
      const forMatch = /^For\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.+?)\s+To\s+(.+?)(?:\s+Step\s+(.+))?$/i.exec(
        line
      );
      if (forMatch) {
        const varName = forMatch[1].toLowerCase();
        const startVal = Number(evalVbaExpr(forMatch[2], locals, grid));
        const endVal = Number(evalVbaExpr(forMatch[3], locals, grid));
        const stepVal = forMatch[4] ? Number(evalVbaExpr(forMatch[4], locals, grid)) : 1;
        locals[varName] = startVal;
        loopStack.push({ varName, endVal, stepVal, bodyStartLine: pc + 1 });
        if (trace.length < 300) {
          trace.push({ stepIndex: trace.length, lineNumber, lineText: rawLine.trim(), locals: { ...locals } });
        }
        pc++;
        continue;
      }

      // Next [i]
      if (/^Next\b/i.test(line)) {
        const frame = loopStack[loopStack.length - 1];
        if (!frame) throw new Error(`Baris ${lineNumber}: 'Next' tanpa 'For' yang cocok.`);
        const nextVal = Number(locals[frame.varName]) + frame.stepVal;
        locals[frame.varName] = nextVal;
        const shouldContinue =
          frame.stepVal >= 0 ? nextVal <= frame.endVal : nextVal >= frame.endVal;
        if (shouldContinue) {
          pc = frame.bodyStartLine;
        } else {
          loopStack.pop();
          pc++;
        }
        continue;
      }

      // If <cond> Then
      const ifMatch = /^If\s+(.+?)\s+Then$/i.exec(line);
      if (ifMatch) {
        const cond = Boolean(evalVbaExpr(ifMatch[1], locals, grid));
        if (trace.length < 300) {
          trace.push({ stepIndex: trace.length, lineNumber, lineText: rawLine.trim(), locals: { ...locals } });
        }
        if (cond) {
          pc++;
        } else {
          // Jump to matching Else or End If
          let depth = 0;
          pc++;
          while (pc < lines.length) {
            const t = lines[pc].replace(/'.*$/, "").trim();
            if (/^If\s+.+\s+Then$/i.test(t)) depth++;
            else if (/^End\s+If$/i.test(t)) {
              if (depth === 0) {
                pc++;
                break;
              }
              depth--;
            } else if (/^Else$/i.test(t) && depth === 0) {
              pc++;
              break;
            }
            pc++;
          }
        }
        continue;
      }

      // Else (reached only if If branch ran -> skip to End If)
      if (/^Else$/i.test(line)) {
        let depth = 0;
        pc++;
        while (pc < lines.length) {
          const t = lines[pc].replace(/'.*$/, "").trim();
          if (/^If\s+.+\s+Then$/i.test(t)) depth++;
          else if (/^End\s+If$/i.test(t)) {
            if (depth === 0) {
              pc++;
              break;
            }
            depth--;
          }
          pc++;
        }
        continue;
      }

      if (/^End\s+If$/i.test(line)) {
        pc++;
        continue;
      }

      // MsgBox <expr>
      const msgMatch = /^MsgBox\s+(.+)$/i.exec(line);
      if (msgMatch) {
        const msg = String(evalVbaExpr(msgMatch[1], locals, grid));
        messages.push(msg);
        if (trace.length < 300) {
          trace.push({
            stepIndex: trace.length,
            lineNumber,
            lineText: rawLine.trim(),
            locals: { ...locals },
            message: msg,
          });
        }
        pc++;
        continue;
      }

      // Cells(r, c).Value = expr
      const cellsAssign = /^Cells\(\s*([^,]+)\s*,\s*([^)]+)\s*\)(?:\.Value)?\s*=\s*(.+)$/i.exec(line);
      if (cellsAssign) {
        const r = Number(evalVbaExpr(cellsAssign[1], locals, grid)) - 1;
        const c = Number(evalVbaExpr(cellsAssign[2], locals, grid)) - 1;
        const val = evalVbaExpr(cellsAssign[3], locals, grid);
        ensureCell(r, c);
        grid[r][c] = val;
        const addr = formatCellAddress(c, r);
        if (trace.length < 300) {
          trace.push({
            stepIndex: trace.length,
            lineNumber,
            lineText: rawLine.trim(),
            locals: { ...locals },
            touchedCell: addr,
          });
        }
        pc++;
        continue;
      }

      // Range("A1").Value = expr
      const rangeAssign = /^Range\(\s*"([A-Za-z]+[0-9]+)"\s*\)(?:\.Value)?\s*=\s*(.+)$/i.exec(line);
      if (rangeAssign) {
        const p = parseRangeRef(rangeAssign[1]);
        const val = evalVbaExpr(rangeAssign[2], locals, grid);
        if (p) {
          ensureCell(p.start.row, p.start.col);
          grid[p.start.row][p.start.col] = val;
        }
        if (trace.length < 300) {
          trace.push({
            stepIndex: trace.length,
            lineNumber,
            lineText: rawLine.trim(),
            locals: { ...locals },
            touchedCell: rangeAssign[1].toUpperCase(),
          });
        }
        pc++;
        continue;
      }

      // Variable assignment: x = expr
      const varAssign = /^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.+)$/.exec(line);
      if (varAssign) {
        const key = varAssign[1].toLowerCase();
        locals[key] = evalVbaExpr(varAssign[2], locals, grid);
        if (trace.length < 300) {
          trace.push({
            stepIndex: trace.length,
            lineNumber,
            lineText: rawLine.trim(),
            locals: { ...locals },
          });
        }
        pc++;
        continue;
      }

      pc++;
    }

    return { ok: true, grid, trace, messages, iterations };
  } catch (err) {
    return {
      ok: false,
      grid,
      trace,
      messages,
      iterations,
      error: err instanceof Error ? err.message : "Error eksekusi Guided VBA",
    };
  }
}
