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
const MAX_OFFICE_SCRIPT_LOOP_TICKS = 200_000;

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
 * Instruments JS loops (`while`, `for`, `do`) with a bounded `__barcellLoopTick()` guard
 * and blocks prototype-chain sandbox escapes outside string literals/comments so even
 * `while (true) {}` with zero range operations cannot hang execution.
 */
function instrumentOfficeScriptCode(jsCode: string): string {
  const forbiddenTokens = new Set(["constructor", "__proto__", "importScripts", "eval", "Function"]);

  const skipStringOrComment = (src: string, idx: number): number | null => {
    const ch = src[idx];
    const next = src[idx + 1];
    if (ch === "/" && next === "/") {
      let j = idx + 2;
      while (j < src.length && src[j] !== "\n") j++;
      return j;
    }
    if (ch === "/" && next === "*") {
      let j = idx + 2;
      while (j < src.length && !(src[j] === "*" && src[j + 1] === "/")) j++;
      return Math.min(src.length, j + 2);
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      const quote = ch;
      let j = idx + 1;
      while (j < src.length) {
        if (src[j] === "\\") {
          j += 2;
          continue;
        }
        if (src[j] === quote) return j + 1;
        j++;
      }
      return src.length;
    }
    return null;
  };

  const findMatchingParen = (src: string, openIdx: number): number => {
    let depth = 0;
    let i = openIdx;
    while (i < src.length) {
      const skipped = skipStringOrComment(src, i);
      if (skipped !== null) {
        i = skipped;
        continue;
      }
      if (src[i] === "(") depth++;
      else if (src[i] === ")") {
        depth--;
        if (depth === 0) return i;
      }
      i++;
    }
    return -1;
  };

  let out = "";
  let i = 0;
  while (i < jsCode.length) {
    const skipped = skipStringOrComment(jsCode, i);
    if (skipped !== null) {
      out += jsCode.slice(i, skipped);
      i = skipped;
      continue;
    }

    if (/[A-Za-z_$]/.test(jsCode[i])) {
      let j = i + 1;
      while (j < jsCode.length && /[A-Za-z0-9_$]/.test(jsCode[j])) j++;
      const ident = jsCode.slice(i, j);
      const prevCh = i > 0 ? jsCode[i - 1] : "";

      if (forbiddenTokens.has(ident)) {
        throw new Error(
          `Akses keamanan ditolak: identifier '${ident}' tidak diizinkan di sandbox Office Scripts.`
        );
      }

      if ((ident === "while" || ident === "for") && prevCh !== ".") {
        let ws = j;
        while (ws < jsCode.length && /\s/.test(jsCode[ws])) ws++;
        if (jsCode[ws] === "(") {
          const closeIdx = findMatchingParen(jsCode, ws);
          if (closeIdx !== -1) {
            const inner = jsCode.slice(ws + 1, closeIdx);
            if (ident === "while") {
              out += `while (__barcellLoopTick() && (${inner}))`;
              i = closeIdx + 1;
              continue;
            }
            // Split top-level ';' inside for(...) header
            const semis: number[] = [];
            let d = 0;
            let k = 0;
            while (k < inner.length) {
              const sk = skipStringOrComment(inner, k);
              if (sk !== null) {
                k = sk;
                continue;
              }
              if (inner[k] === "(" || inner[k] === "[" || inner[k] === "{") d++;
              else if (inner[k] === ")" || inner[k] === "]" || inner[k] === "}") d--;
              else if (d === 0 && inner[k] === ";") semis.push(k);
              k++;
            }
            if (semis.length === 2) {
              const init = inner.slice(0, semis[0]);
              const cond = inner.slice(semis[0] + 1, semis[1]).trim();
              const step = inner.slice(semis[1] + 1);
              const guardedCond = cond ? `__barcellLoopTick() && (${cond})` : "__barcellLoopTick()";
              out += `for (${init}; ${guardedCond}; ${step})`;
              i = closeIdx + 1;
              continue;
            }
            // for..of / for..in -> inject tick into body block if braced
            let bodyWs = closeIdx + 1;
            while (bodyWs < jsCode.length && /\s/.test(jsCode[bodyWs])) bodyWs++;
            if (jsCode[bodyWs] === "{") {
              out += `${jsCode.slice(i, bodyWs + 1)} __barcellLoopTick(); `;
              i = bodyWs + 1;
              continue;
            }
          }
        }
      }

      out += ident;
      i = j;
      continue;
    }

    out += jsCode[i++];
  }

  return out;
}

/**
 * Executes a bounded Office Scripts subset against an isolated 2D grid proxy.
 * Strictly prohibits network/DOM globals, guards pure-JS infinite loops, and aborts above
 * 50,000 range operations (PRD.md §12).
 */
export function runOfficeScriptSandbox(
  code: string,
  initialGrid: CellValue[][],
  maxOps = MAX_OFFICE_SCRIPT_OPS,
  maxLoopTicks = MAX_OFFICE_SCRIPT_LOOP_TICKS
): OfficeScriptResult {
  const grid: CellValue[][] = initialGrid.map((r) => [...r]);
  const styles: Record<string, { fillColor?: string; bold?: boolean }> = {};
  const mutations: ScriptMutation[] = [];
  const logs: string[] = [];
  let opsCount = 0;
  let loopTicks = 0;

  const tickOp = () => {
    opsCount++;
    if (opsCount > maxOps) {
      throw new Error(
        `Batas keamanan terlampaui: lebih dari ${maxOps.toLocaleString("id-ID")} operasi range (kemungkinan infinite loop).`
      );
    }
  };

  const tickLoop = () => {
    loopTicks++;
    if (loopTicks > maxLoopTicks) {
      throw new Error(
        `Batas keamanan terlampaui: lebih dari ${maxLoopTicks.toLocaleString("id-ID")} iterasi loop (kemungkinan infinite loop).`
      );
    }
    return true;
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
    const jsCode = instrumentOfficeScriptCode(stripSimpleTsTypes(code));
    // Shadow dangerous globals explicitly
    const wrapped = `
      "use strict";
      ${jsCode}
      if (typeof main === "function") { main(workbook); }
    `;
    const fn = new Function(
      "workbook",
      "console",
      "__barcellLoopTick",
      "fetch",
      "XMLHttpRequest",
      "WebSocket",
      "window",
      "document",
      "globalThis",
      "process",
      "self",
      wrapped
    );
    fn(
      workbookProxy,
      safeConsole,
      tickLoop,
      undefined,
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

/**
 * Executes Office Scripts inside an isolated browser Web Worker with a hard wall-clock
 * watchdog (`timeoutMs`, default 3000ms) calling `worker.terminate()` on runaway scripts.
 * Gracefully falls back to bounded synchronous `runOfficeScriptSandbox` when `Worker` is unavailable.
 */
export function runOfficeScriptInWorker(
  code: string,
  initialGrid: CellValue[][],
  timeoutMs = 3000
): Promise<OfficeScriptResult> {
  if (
    typeof Worker === "undefined" ||
    typeof Blob === "undefined" ||
    typeof URL === "undefined" ||
    typeof URL.createObjectURL !== "function"
  ) {
    return Promise.resolve(runOfficeScriptSandbox(code, initialGrid));
  }

  let instrumented: string;
  try {
    instrumented = instrumentOfficeScriptCode(stripSimpleTsTypes(code));
  } catch (err) {
    return Promise.resolve({
      ok: false,
      grid: initialGrid.map((r) => [...r]),
      styles: {},
      mutations: [],
      logs: [],
      opsCount: 0,
      error: err instanceof Error ? err.message : "Gagal memvalidasi Office Script",
    });
  }

  const workerSource = `
    self.onmessage = function(evt) {
      const { jsCode, initialGrid, maxOps, maxLoopTicks } = evt.data;
      const grid = initialGrid.map((r) => r.slice());
      const styles = {};
      const mutations = [];
      const logs = [];
      let opsCount = 0;
      let loopTicks = 0;

      function colLabelToIndex(label) {
        const up = label.toUpperCase();
        let idx = 0;
        for (let i = 0; i < up.length; i++) idx = idx * 26 + (up.charCodeAt(i) - 64);
        return idx - 1;
      }
      function colIndexToLabel(index) {
        let n = Math.max(0, index) + 1;
        let out = "";
        while (n > 0) {
          const rem = (n - 1) % 26;
          out = String.fromCharCode(65 + rem) + out;
          n = Math.floor((n - 1) / 26);
        }
        return out;
      }
      function formatAddr(col, row) {
        return colIndexToLabel(col) + String(Math.max(0, row) + 1);
      }
      function parseCell(raw) {
        const m = /^\\$?([A-Za-z]{1,3})\\$?([1-9][0-9]*)$/.exec(String(raw).trim());
        if (!m) return null;
        return { col: colLabelToIndex(m[1]), row: parseInt(m[2], 10) - 1 };
      }
      function parseRange(raw) {
        const parts = String(raw).trim().split(":");
        const s = parseCell(parts[0]);
        const e = parts.length === 2 ? parseCell(parts[1]) : s;
        if (!s || !e) return null;
        return { start: s, end: e };
      }
      function tickOp() {
        opsCount++;
        if (opsCount > maxOps) {
          throw new Error("Batas keamanan terlampaui: lebih dari " + maxOps + " operasi range.");
        }
      }
      function tickLoop() {
        loopTicks++;
        if (loopTicks > maxLoopTicks) {
          throw new Error("Batas keamanan terlampaui: lebih dari " + maxLoopTicks + " iterasi loop (kemungkinan infinite loop).");
        }
        return true;
      }
      function ensureBounds(r, c) {
        while (grid.length <= r) grid.push([]);
        while (grid[r].length <= c) grid[r].push(null);
      }
      function makeRangeProxy(r1, c1, r2, c2) {
        const minR = Math.min(r1, r2), maxR = Math.max(r1, r2);
        const minC = Math.min(c1, c2), maxC = Math.max(c1, c2);
        return {
          getValues() {
            tickOp();
            const out = [];
            for (let r = minR; r <= maxR; r++) {
              const row = [];
              for (let c = minC; c <= maxC; c++) row.push(grid[r]?.[c] ?? null);
              out.push(row);
            }
            return out;
          },
          getValue() { tickOp(); return grid[minR]?.[minC] ?? null; },
          setValues(values) {
            for (let dr = 0; dr < values.length; dr++) {
              for (let dc = 0; dc < (values[dr]?.length ?? 0); dc++) {
                tickOp();
                const tr = minR + dr, tc = minC + dc;
                ensureBounds(tr, tc);
                grid[tr][tc] = values[dr][dc];
                mutations.push({ address: formatAddr(tc, tr), value: values[dr][dc] });
              }
            }
          },
          setValue(val) {
            for (let r = minR; r <= maxR; r++) {
              for (let c = minC; c <= maxC; c++) {
                tickOp();
                ensureBounds(r, c);
                grid[r][c] = val;
                mutations.push({ address: formatAddr(c, r), value: val });
              }
            }
          },
          getFormat() {
            return {
              getFill() {
                return {
                  setColor(color) {
                    for (let r = minR; r <= maxR; r++) {
                      for (let c = minC; c <= maxC; c++) {
                        tickOp();
                        const addr = formatAddr(c, r);
                        styles[addr] = Object.assign({}, styles[addr] || {}, { fillColor: color });
                        mutations.push({ address: addr, value: grid[r]?.[c] ?? null, fillColor: color });
                      }
                    }
                  }
                };
              },
              getFont() {
                return {
                  setBold(bold) {
                    for (let r = minR; r <= maxR; r++) {
                      for (let c = minC; c <= maxC; c++) {
                        tickOp();
                        const addr = formatAddr(c, r);
                        styles[addr] = Object.assign({}, styles[addr] || {}, { bold: Boolean(bold) });
                        mutations.push({ address: addr, value: grid[r]?.[c] ?? null, bold: Boolean(bold) });
                      }
                    }
                  }
                };
              }
            };
          },
          getRowCount() { return maxR - minR + 1; },
          getColumnCount() { return maxC - minC + 1; }
        };
      }
      const wsProxy = {
        getRange(addr) {
          tickOp();
          const p = parseRange(addr);
          if (!p) throw new Error("Alamat range tidak valid: " + addr);
          return makeRangeProxy(p.start.row, p.start.col, p.end.row, p.end.col);
        },
        getCell(r, c) { tickOp(); return makeRangeProxy(r, c, r, c); },
        getUsedRange() {
          tickOp();
          const rows = Math.max(1, grid.length);
          const cols = Math.max(1, ...grid.map((r) => r.length));
          return makeRangeProxy(0, 0, rows - 1, cols - 1);
        }
      };
      const wbProxy = { getActiveWorksheet() { tickOp(); return wsProxy; } };
      const safeConsole = {
        log() {
          const arr = Array.prototype.slice.call(arguments);
          logs.push(arr.map((a) => (typeof a === "object" ? JSON.stringify(a) : String(a))).join(" "));
        }
      };
      try {
        const fn = new Function(
          "workbook", "console", "__barcellLoopTick",
          "fetch", "XMLHttpRequest", "WebSocket", "self", "globalThis", "postMessage", "importScripts",
          '"use strict";\\n' + jsCode + '\\nif (typeof main === "function") { main(workbook); }'
        );
        fn(wbProxy, safeConsole, tickLoop, undefined, undefined, undefined, undefined, undefined, undefined, undefined);
        self.postMessage({ ok: true, grid, styles, mutations, logs, opsCount });
      } catch (err) {
        self.postMessage({
          ok: false, grid, styles, mutations, logs, opsCount,
          error: err && err.message ? String(err.message) : "Gagal menjalankan Office Script"
        });
      }
    };
  `;

  return new Promise<OfficeScriptResult>((resolve) => {
    const blob = new Blob([workerSource], { type: "application/javascript" });
    const url = URL.createObjectURL(blob);
    const worker = new Worker(url);
    let settled = false;

    const cleanup = () => {
      URL.revokeObjectURL(url);
    };

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      worker.terminate();
      cleanup();
      resolve({
        ok: false,
        grid: initialGrid.map((r) => [...r]),
        styles: {},
        mutations: [],
        logs: [],
        opsCount: 0,
        error: `Batas waktu Web Worker (${timeoutMs} ms) terlampaui — eksekusi dihentikan otomatis agar tab tetap responsif.`,
      });
    }, timeoutMs);

    worker.onmessage = (e: MessageEvent<OfficeScriptResult>) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      worker.terminate();
      cleanup();
      resolve(e.data);
    };

    worker.onerror = (e: ErrorEvent) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      worker.terminate();
      cleanup();
      resolve({
        ok: false,
        grid: initialGrid.map((r) => [...r]),
        styles: {},
        mutations: [],
        logs: [],
        opsCount: 0,
        error: e.message || "Error eksekusi Web Worker Office Scripts",
      });
    };

    worker.postMessage({
      jsCode: instrumented,
      initialGrid,
      maxOps: MAX_OFFICE_SCRIPT_OPS,
      maxLoopTicks: MAX_OFFICE_SCRIPT_LOOP_TICKS,
    });
  });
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

/**
 * Strips VBA comments (`'...`) without truncating apostrophes inside quoted string literals.
 */
function stripVbaComment(rawLine: string): string {
  let inStr = false;
  for (let i = 0; i < rawLine.length; i++) {
    const ch = rawLine[i];
    if (inStr) {
      if (ch === '"') {
        if (rawLine[i + 1] === '"') {
          i++;
          continue;
        }
        inStr = false;
      }
    } else if (ch === '"') {
      inStr = true;
    } else if (ch === "'") {
      return rawLine.slice(0, i).trim();
    }
  }
  return rawLine.trim();
}

type VbaToken =
  | { kind: "NUM"; val: number }
  | { kind: "STR"; val: string }
  | { kind: "IDENT"; val: string }
  | { kind: "OP"; val: string }
  | { kind: "LPAREN" }
  | { kind: "RPAREN" }
  | { kind: "COMMA" }
  | { kind: "DOT" }
  | { kind: "EOF" };

function tokenizeVbaExpr(expr: string): VbaToken[] {
  const tokens: VbaToken[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '"') {
      i++;
      let s = "";
      while (i < expr.length) {
        if (expr[i] === '"') {
          if (expr[i + 1] === '"') {
            s += '"';
            i += 2;
            continue;
          }
          i++;
          break;
        }
        s += expr[i++];
      }
      tokens.push({ kind: "STR", val: s });
      continue;
    }
    if (/[0-9]/.test(ch) || (ch === "." && /[0-9]/.test(expr[i + 1] ?? ""))) {
      const m = /^(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+)/.exec(expr.slice(i));
      if (m) {
        tokens.push({ kind: "NUM", val: Number(m[0]) });
        i += m[0].length;
        continue;
      }
    }
    const two = expr.slice(i, i + 2);
    if (two === ">=" || two === "<=" || two === "<>") {
      tokens.push({ kind: "OP", val: two });
      i += 2;
      continue;
    }
    if ("+-*/&=<>" .includes(ch)) {
      tokens.push({ kind: "OP", val: ch });
      i++;
      continue;
    }
    if (ch === "(") {
      tokens.push({ kind: "LPAREN" });
      i++;
      continue;
    }
    if (ch === ")") {
      tokens.push({ kind: "RPAREN" });
      i++;
      continue;
    }
    if (ch === ",") {
      tokens.push({ kind: "COMMA" });
      i++;
      continue;
    }
    if (ch === ".") {
      tokens.push({ kind: "DOT" });
      i++;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i + 1;
      while (j < expr.length && /[A-Za-z0-9_]/.test(expr[j])) j++;
      tokens.push({ kind: "IDENT", val: expr.slice(i, j) });
      i = j;
      continue;
    }
    i++;
  }
  tokens.push({ kind: "EOF" });
  return tokens;
}

/**
 * Quote-aware recursive-descent VBA expression evaluator supporting:
 * strings with operators/quotes, `&` concatenation, parentheses, unary `+/-`,
 * proper arithmetic precedence (`* /` before `+ -`), comparisons, `And`/`Or`/`Not`,
 * `Cells(r, c).Value`, `Range("A1").Value`, `True`/`False`, and local variables.
 */
export function evalVbaExpr(
  expr: string,
  locals: Record<string, string | number | boolean>,
  grid: CellValue[][]
): string | number | boolean {
  const tokens = tokenizeVbaExpr(expr.trim());
  let pos = 0;

  const peek = (): VbaToken => tokens[pos] ?? { kind: "EOF" };
  const next = (): VbaToken => tokens[pos++] ?? { kind: "EOF" };

  const parseOr = (): string | number | boolean => {
    let left = parseAnd();
    while (peek().kind === "IDENT" && (peek() as { kind: "IDENT"; val: string }).val.toLowerCase() === "or") {
      next();
      const right = parseAnd();
      left = Boolean(left) || Boolean(right);
    }
    return left;
  };

  const parseAnd = (): string | number | boolean => {
    let left = parseNot();
    while (peek().kind === "IDENT" && (peek() as { kind: "IDENT"; val: string }).val.toLowerCase() === "and") {
      next();
      const right = parseNot();
      left = Boolean(left) && Boolean(right);
    }
    return left;
  };

  const parseNot = (): string | number | boolean => {
    if (peek().kind === "IDENT" && (peek() as { kind: "IDENT"; val: string }).val.toLowerCase() === "not") {
      next();
      return !Boolean(parseNot());
    }
    return parseComparison();
  };

  const parseComparison = (): string | number | boolean => {
    let left = parseConcat();
    while (
      peek().kind === "OP" &&
      [">=", "<=", "<>", ">", "<", "="].includes((peek() as { kind: "OP"; val: string }).val)
    ) {
      const op = (next() as { kind: "OP"; val: string }).val;
      const right = parseConcat();
      if (op === ">=") left = Number(left) >= Number(right);
      else if (op === "<=") left = Number(left) <= Number(right);
      else if (op === ">") left = Number(left) > Number(right);
      else if (op === "<") left = Number(left) < Number(right);
      else if (op === "<>") {
        left =
          typeof left === "string" && typeof right === "string"
            ? left.toLowerCase() !== right.toLowerCase()
            : left != right;
      } else if (op === "=") {
        left =
          typeof left === "string" && typeof right === "string"
            ? left.toLowerCase() === right.toLowerCase()
            : left == right;
      }
    }
    return left;
  };

  const parseConcat = (): string | number | boolean => {
    let left = parseAdditive();
    while (peek().kind === "OP" && (peek() as { kind: "OP"; val: string }).val === "&") {
      next();
      const right = parseAdditive();
      left = `${String(left)}${String(right)}`;
    }
    return left;
  };

  const parseAdditive = (): string | number | boolean => {
    let left = parseMultiplicative();
    while (
      peek().kind === "OP" &&
      ((peek() as { kind: "OP"; val: string }).val === "+" ||
        (peek() as { kind: "OP"; val: string }).val === "-")
    ) {
      const op = (next() as { kind: "OP"; val: string }).val;
      const right = parseMultiplicative();
      left = op === "+" ? Number(left) + Number(right) : Number(left) - Number(right);
    }
    return left;
  };

  const parseMultiplicative = (): string | number | boolean => {
    let left = parseUnary();
    while (
      peek().kind === "OP" &&
      ((peek() as { kind: "OP"; val: string }).val === "*" ||
        (peek() as { kind: "OP"; val: string }).val === "/")
    ) {
      const op = (next() as { kind: "OP"; val: string }).val;
      const right = parseUnary();
      left =
        op === "*"
          ? Number(left) * Number(right)
          : Number(right) === 0
            ? 0
            : Number(left) / Number(right);
    }
    return left;
  };

  const parseUnary = (): string | number | boolean => {
    if (
      peek().kind === "OP" &&
      ((peek() as { kind: "OP"; val: string }).val === "+" ||
        (peek() as { kind: "OP"; val: string }).val === "-")
    ) {
      const op = (next() as { kind: "OP"; val: string }).val;
      const operand = parseUnary();
      return op === "-" ? -Number(operand) : +Number(operand);
    }
    return parsePrimary();
  };

  const consumeOptionalDotValue = () => {
    if (peek().kind === "DOT") {
      next();
      if (peek().kind === "IDENT") next();
    }
  };

  const parsePrimary = (): string | number | boolean => {
    const tok = peek();
    if (tok.kind === "NUM") {
      next();
      return tok.val;
    }
    if (tok.kind === "STR") {
      next();
      return tok.val;
    }
    if (tok.kind === "LPAREN") {
      next();
      const val = parseOr();
      if (peek().kind === "RPAREN") next();
      return val;
    }
    if (tok.kind === "IDENT") {
      next();
      const lower = tok.val.toLowerCase();
      if (lower === "true") return true;
      if (lower === "false") return false;

      // Cells(r, c)[.Value]
      if (lower === "cells" && peek().kind === "LPAREN") {
        next();
        const rVal = Number(parseOr()) - 1;
        if (peek().kind === "COMMA") next();
        const cVal = Number(parseOr()) - 1;
        if (peek().kind === "RPAREN") next();
        consumeOptionalDotValue();
        const cellVal = grid[rVal]?.[cVal] ?? 0;
        return cellVal === null ? 0 : cellVal;
      }

      // Range("A1")[.Value]
      if (lower === "range" && peek().kind === "LPAREN") {
        next();
        const addrArg = String(parseOr());
        if (peek().kind === "RPAREN") next();
        consumeOptionalDotValue();
        const p = parseRangeRef(addrArg);
        if (!p) return 0;
        const cellVal = grid[p.start.row]?.[p.start.col] ?? 0;
        return cellVal === null ? 0 : cellVal;
      }

      if (lower in locals) return locals[lower];
      return tok.val;
    }
    return 0;
  };

  return parseOr();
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
      const line = stripVbaComment(rawLine);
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
            const t = stripVbaComment(lines[pc]);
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
          const t = stripVbaComment(lines[pc]);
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
