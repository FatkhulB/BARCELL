import { parseCellAddress, colLabelToIndex, formatCellAddress } from "./cell-coords";
import type { AstNode } from "./formula-ast";
import type { CellValue } from "./types";

export const EXCEL_365_FUNCTIONS = new Set([
  "XLOOKUP",
  "XMATCH",
  "FILTER",
  "SORT",
  "SORTBY",
  "UNIQUE",
  "SEQUENCE",
  "TEXTSPLIT",
  "TEXTBEFORE",
  "TEXTAFTER",
  "VSTACK",
  "HSTACK",
  "TAKE",
  "DROP",
  "LET",
  "LAMBDA",
  // Excel 2019+ functions missing from HyperFormula v3 default registry:
  "IFS",
  "SWITCH",
  "TEXTJOIN",
  "AVERAGEIF",
  "AVERAGEIFS",
]);

export type EvalValue =
  | { kind: "scalar"; value: CellValue }
  | { kind: "matrix"; data: CellValue[][] }
  | { kind: "lambda"; params: string[]; body: AstNode; closure: Map<string, EvalValue> }
  | { kind: "error"; code: string };

export interface EvalContext {
  activeSheet: string;
  getCellValue: (sheet: string, col: number, row: number) => CellValue;
  getSpillMatrix: (sheet: string, addr: string) => CellValue[][] | null;
  getSheetDimensions: (sheet: string) => { rows: number; cols: number };
  evalClassicScalar?: (canonicalExpr: string, sheet: string) => CellValue;
  env: Map<string, EvalValue>;
  depth: number;
}

export function isErrorString(val: CellValue): val is string {
  return typeof val === "string" && /^#[A-Z0-9/]+[!?]?$/i.test(val);
}

export function astUsesExcel365(node: AstNode): boolean {
  switch (node.type) {
    case "cell":
      return Boolean(node.spill);
    case "call":
      if (EXCEL_365_FUNCTIONS.has(node.name.toUpperCase())) return true;
      return node.args.some(astUsesExcel365);
    case "invoke":
      return true;
    case "unary":
      return astUsesExcel365(node.operand);
    case "binary":
      return astUsesExcel365(node.left) || astUsesExcel365(node.right);
    case "array":
      return node.rows.some((r) => r.some(astUsesExcel365));
    default:
      return false;
  }
}

function toScalar(v: EvalValue): CellValue {
  if (v.kind === "error") return v.code;
  if (v.kind === "scalar") return v.value;
  if (v.kind === "matrix") return v.data[0]?.[0] ?? null;
  return "#CALC!";
}

function toMatrix(v: EvalValue): CellValue[][] {
  if (v.kind === "matrix") return v.data;
  if (v.kind === "scalar") return [[v.value]];
  if (v.kind === "error") return [[v.code]];
  return [["#CALC!"]];
}

function toNumber(val: CellValue): number | null {
  if (typeof val === "number") return Number.isFinite(val) ? val : null;
  if (typeof val === "boolean") return val ? 1 : 0;
  if (val === null || val === "") return 0;
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (!trimmed) return 0;
    const n = Number(trimmed);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function toText(val: CellValue): string {
  if (val === null || val === undefined) return "";
  if (typeof val === "boolean") return val ? "TRUE" : "FALSE";
  return String(val);
}

function toBool(val: CellValue): boolean | null {
  if (typeof val === "boolean") return val;
  if (typeof val === "number") return val !== 0;
  if (val === null || val === "") return false;
  if (typeof val === "string") {
    const up = val.toUpperCase().trim();
    if (up === "TRUE") return true;
    if (up === "FALSE") return false;
  }
  return null;
}

function excelEqual(a: CellValue, b: CellValue): boolean {
  if (a === null && b === null) return true;
  if (a === null && b === "") return true;
  if (a === "" && b === null) return true;
  if (typeof a === "string" && typeof b === "string") {
    return a.toLowerCase() === b.toLowerCase();
  }
  if (typeof a === "number" && typeof b === "number") {
    return Math.abs(a - b) < 1e-10;
  }
  return a === b;
}

function excelCompare(a: CellValue, b: CellValue): number {
  const rank = (v: CellValue): number => {
    if (v === null || v === "") return 3;
    if (typeof v === "number") return 0;
    if (typeof v === "string") return 1;
    if (typeof v === "boolean") return 2;
    return 3;
  };
  const ra = rank(a);
  const rb = rank(b);
  if (ra !== rb) return ra - rb;
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (typeof a === "string" && typeof b === "string") {
    return a.toLowerCase().localeCompare(b.toLowerCase());
  }
  if (typeof a === "boolean" && typeof b === "boolean") return Number(a) - Number(b);
  return 0;
}

function wildcardToRegex(pattern: string): RegExp {
  let out = "^";
  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i];
    if (ch === "~" && i + 1 < pattern.length) {
      out += pattern[++i].replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    } else if (ch === "*") {
      out += ".*";
    } else if (ch === "?") {
      out += ".";
    } else {
      out += ch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    }
  }
  out += "$";
  return new RegExp(out, "i");
}

function matchesCriteria(value: CellValue, criteria: CellValue): boolean {
  if (typeof criteria === "string") {
    const opMatch = /^(<=|>=|<>|<|>|=)(.*)$/.exec(criteria);
    if (opMatch) {
      const [, op, rhsRaw] = opMatch;
      const rhsNum = rhsRaw.trim() !== "" && Number.isFinite(Number(rhsRaw)) ? Number(rhsRaw) : null;
      const lhsNum = typeof value === "number" ? value : null;
      if (rhsNum !== null && lhsNum !== null) {
        if (op === "=") return Math.abs(lhsNum - rhsNum) < 1e-10;
        if (op === "<>") return Math.abs(lhsNum - rhsNum) >= 1e-10;
        if (op === "<") return lhsNum < rhsNum;
        if (op === "<=") return lhsNum <= rhsNum;
        if (op === ">") return lhsNum > rhsNum;
        if (op === ">=") return lhsNum >= rhsNum;
      }
      const cmp = excelCompare(value, rhsRaw);
      if (op === "=") return cmp === 0;
      if (op === "<>") return cmp !== 0;
      if (op === "<") return cmp < 0;
      if (op === "<=") return cmp <= 0;
      if (op === ">") return cmp > 0;
      if (op === ">=") return cmp >= 0;
    }
    if (criteria.includes("*") || criteria.includes("?")) {
      return wildcardToRegex(criteria).test(toText(value));
    }
  }
  return excelEqual(value, criteria);
}

function broadcastBinary(
  op: "+" | "-" | "*" | "/" | "^" | "&" | "=" | "<>" | "<" | ">" | "<=" | ">=",
  leftVal: EvalValue,
  rightVal: EvalValue
): EvalValue {
  if (leftVal.kind === "error") return leftVal;
  if (rightVal.kind === "error") return rightVal;

  const applyScalar = (a: CellValue, b: CellValue): CellValue => {
    if (isErrorString(a)) return a;
    if (isErrorString(b)) return b;

    if (op === "&") return toText(a) + toText(b);
    if (op === "=") return excelEqual(a, b);
    if (op === "<>") return !excelEqual(a, b);
    if (op === "<") return excelCompare(a, b) < 0;
    if (op === "<=") return excelCompare(a, b) <= 0;
    if (op === ">") return excelCompare(a, b) > 0;
    if (op === ">=") return excelCompare(a, b) >= 0;

    const na = toNumber(a);
    const nb = toNumber(b);
    if (na === null || nb === null) return "#VALUE!";
    if (op === "+") return na + nb;
    if (op === "-") return na - nb;
    if (op === "*") return na * nb;
    if (op === "/") return nb === 0 ? "#DIV/0!" : na / nb;
    if (op === "^") return Math.pow(na, nb);
    return "#VALUE!";
  };

  if (leftVal.kind === "scalar" && rightVal.kind === "scalar") {
    const res = applyScalar(leftVal.value, rightVal.value);
    return isErrorString(res) ? { kind: "error", code: res } : { kind: "scalar", value: res };
  }

  const lm = toMatrix(leftVal);
  const rm = toMatrix(rightVal);
  const rows = Math.max(lm.length, rm.length);
  const cols = Math.max(lm[0]?.length ?? 1, rm[0]?.length ?? 1);
  const out: CellValue[][] = [];
  for (let r = 0; r < rows; r++) {
    const row: CellValue[] = [];
    for (let c = 0; c < cols; c++) {
      const lv = lm[Math.min(r, lm.length - 1)]?.[Math.min(c, (lm[0]?.length ?? 1) - 1)] ?? null;
      const rv = rm[Math.min(r, rm.length - 1)]?.[Math.min(c, (rm[0]?.length ?? 1) - 1)] ?? null;
      row.push(applyScalar(lv, rv));
    }
    out.push(row);
  }
  return { kind: "matrix", data: out };
}

function flattenValues(vals: EvalValue[]): CellValue[] {
  const out: CellValue[] = [];
  for (const v of vals) {
    if (v.kind === "scalar") out.push(v.value);
    else if (v.kind === "error") out.push(v.code);
    else if (v.kind === "matrix") {
      for (const row of v.data) {
        for (const cell of row) out.push(cell);
      }
    }
  }
  return out;
}

export function evaluateAstNode(node: AstNode, ctx: EvalContext): EvalValue {
  if (ctx.depth > 64) return { kind: "error", code: "#CALC!" };
  const nextCtx: EvalContext = { ...ctx, depth: ctx.depth + 1 };

  switch (node.type) {
    case "number":
      return { kind: "scalar", value: node.value };
    case "string":
      return { kind: "scalar", value: node.value };
    case "boolean":
      return { kind: "scalar", value: node.value };
    case "error":
      return { kind: "error", code: node.code };

    case "identifier": {
      if (node.name === "__OMITTED__") return { kind: "scalar", value: null };
      const bound = ctx.env.get(node.name.toUpperCase());
      if (bound) return bound;
      return { kind: "error", code: "#NAME?" };
    }

    case "cell": {
      const sheet = node.sheet ?? ctx.activeSheet;
      const parsed = parseCellAddress(node.ref);
      if (!parsed) return { kind: "error", code: "#REF!" };
      if (node.spill) {
        const addr = formatCellAddress(parsed.col, parsed.row);
        const spill = ctx.getSpillMatrix(sheet, addr);
        if (spill) return { kind: "matrix", data: spill };
      }
      const val = ctx.getCellValue(sheet, parsed.col, parsed.row);
      if (isErrorString(val)) return { kind: "error", code: val };
      return { kind: "scalar", value: val };
    }

    case "range": {
      const sheet = node.sheet ?? ctx.activeSheet;
      const dims = ctx.getSheetDimensions(sheet);

      // Handle full-column refs like A:A or A:C
      const colOnlyStart = /^\$?([A-Za-z]{1,3})$/.exec(node.startRef);
      const colOnlyEnd = /^\$?([A-Za-z]{1,3})$/.exec(node.endRef);
      if (colOnlyStart && colOnlyEnd) {
        const c1 = colLabelToIndex(colOnlyStart[1]);
        const c2 = colLabelToIndex(colOnlyEnd[1]);
        const minC = Math.min(c1, c2);
        const maxC = Math.max(c1, c2);
        const data: CellValue[][] = [];
        for (let r = 0; r < dims.rows; r++) {
          const row: CellValue[] = [];
          for (let c = minC; c <= maxC; c++) {
            row.push(ctx.getCellValue(sheet, c, r));
          }
          data.push(row);
        }
        return { kind: "matrix", data };
      }

      const start = parseCellAddress(node.startRef);
      const end = parseCellAddress(node.endRef);
      if (!start || !end) return { kind: "error", code: "#REF!" };
      const minR = Math.min(start.row, end.row);
      const maxR = Math.max(start.row, end.row);
      const minC = Math.min(start.col, end.col);
      const maxC = Math.max(start.col, end.col);
      const data: CellValue[][] = [];
      for (let r = minR; r <= maxR; r++) {
        const row: CellValue[] = [];
        for (let c = minC; c <= maxC; c++) {
          row.push(ctx.getCellValue(sheet, c, r));
        }
        data.push(row);
      }
      return { kind: "matrix", data };
    }

    case "array": {
      const data = node.rows.map((r) => r.map((item) => toScalar(evaluateAstNode(item, nextCtx))));
      return { kind: "matrix", data };
    }

    case "unary": {
      const v = evaluateAstNode(node.operand, nextCtx);
      if (v.kind === "error") return v;
      const apply = (x: CellValue): CellValue => {
        const n = toNumber(x);
        if (n === null) return "#VALUE!";
        if (node.op === "-") return -n;
        if (node.op === "%") return n / 100;
        return n;
      };
      if (v.kind === "scalar") {
        const r = apply(v.value);
        return isErrorString(r) ? { kind: "error", code: r } : { kind: "scalar", value: r };
      }
      if (v.kind === "matrix") {
        return { kind: "matrix", data: v.data.map((row) => row.map(apply)) };
      }
      return { kind: "error", code: "#VALUE!" };
    }

    case "binary": {
      const left = evaluateAstNode(node.left, nextCtx);
      const right = evaluateAstNode(node.right, nextCtx);
      return broadcastBinary(node.op, left, right);
    }

    case "invoke": {
      const callee = evaluateAstNode(node.callee, nextCtx);
      if (callee.kind !== "lambda") return { kind: "error", code: "#VALUE!" };
      if (node.args.length !== callee.params.length) return { kind: "error", code: "#VALUE!" };
      const callEnv = new Map(callee.closure);
      for (let i = 0; i < callee.params.length; i++) {
        callEnv.set(callee.params[i], evaluateAstNode(node.args[i], nextCtx));
      }
      return evaluateAstNode(callee.body, { ...nextCtx, env: callEnv });
    }

    case "call":
      return evaluateFunctionCall(node.name.toUpperCase(), node.args, nextCtx);
  }
}

function findMatchIndex(
  lookupVal: CellValue,
  arr: CellValue[],
  matchMode: number,
  searchMode: number
): number {
  const indices: number[] = [];
  if (searchMode === -1) {
    for (let i = arr.length - 1; i >= 0; i--) indices.push(i);
  } else {
    for (let i = 0; i < arr.length; i++) indices.push(i);
  }

  if (matchMode === 0) {
    for (const i of indices) {
      if (excelEqual(arr[i], lookupVal)) return i;
    }
    return -1;
  }

  if (matchMode === 2) {
    const rx = wildcardToRegex(toText(lookupVal));
    for (const i of indices) {
      if (rx.test(toText(arr[i]))) return i;
    }
    return -1;
  }

  if (matchMode === -1) {
    // Exact match or next smaller
    let bestIdx = -1;
    let bestVal: CellValue = null;
    for (const i of indices) {
      const cur = arr[i];
      if (cur === null || cur === "") continue;
      const cmp = excelCompare(cur, lookupVal);
      if (cmp === 0) return i;
      if (cmp < 0 && (bestIdx === -1 || excelCompare(cur, bestVal) > 0)) {
        bestIdx = i;
        bestVal = cur;
      }
    }
    return bestIdx;
  }

  if (matchMode === 1) {
    // Exact match or next larger
    let bestIdx = -1;
    let bestVal: CellValue = null;
    for (const i of indices) {
      const cur = arr[i];
      if (cur === null || cur === "") continue;
      const cmp = excelCompare(cur, lookupVal);
      if (cmp === 0) return i;
      if (cmp > 0 && (bestIdx === -1 || excelCompare(cur, bestVal) < 0)) {
        bestIdx = i;
        bestVal = cur;
      }
    }
    return bestIdx;
  }

  return -1;
}

function evaluateFunctionCall(name: string, args: AstNode[], ctx: EvalContext): EvalValue {
  // Special lazy / binding forms first
  if (name === "LET") {
    if (args.length < 3 || args.length % 2 === 0) {
      return { kind: "error", code: "#VALUE!" };
    }
    const localEnv = new Map(ctx.env);
    for (let i = 0; i < args.length - 1; i += 2) {
      const nameNode = args[i];
      if (nameNode.type !== "identifier") return { kind: "error", code: "#NAME?" };
      const val = evaluateAstNode(args[i + 1], { ...ctx, env: localEnv });
      localEnv.set(nameNode.name.toUpperCase(), val);
    }
    return evaluateAstNode(args[args.length - 1], { ...ctx, env: localEnv });
  }

  if (name === "LAMBDA") {
    if (args.length < 1) return { kind: "error", code: "#VALUE!" };
    const params: string[] = [];
    for (let i = 0; i < args.length - 1; i++) {
      const p = args[i];
      if (p.type !== "identifier") return { kind: "error", code: "#VALUE!" };
      params.push(p.name.toUpperCase());
    }
    return {
      kind: "lambda",
      params,
      body: args[args.length - 1],
      closure: new Map(ctx.env),
    };
  }

  if (name === "IF") {
    if (args.length < 2) return { kind: "error", code: "#VALUE!" };
    const cond = evaluateAstNode(args[0], ctx);
    if (cond.kind === "error") return cond;
    const b = toBool(toScalar(cond));
    if (b === null) return { kind: "error", code: "#VALUE!" };
    if (b) return evaluateAstNode(args[1], ctx);
    return args[2] ? evaluateAstNode(args[2], ctx) : { kind: "scalar", value: false };
  }

  if (name === "IFS") {
    if (args.length < 2 || args.length % 2 !== 0) return { kind: "error", code: "#VALUE!" };
    for (let i = 0; i < args.length; i += 2) {
      const c = evaluateAstNode(args[i], ctx);
      if (c.kind === "error") return c;
      if (toBool(toScalar(c))) return evaluateAstNode(args[i + 1], ctx);
    }
    return { kind: "error", code: "#N/A" };
  }

  if (name === "SWITCH") {
    if (args.length < 3) return { kind: "error", code: "#VALUE!" };
    const exprVal = toScalar(evaluateAstNode(args[0], ctx));
    const hasDefault = args.length % 2 === 0;
    const pairEnd = hasDefault ? args.length - 1 : args.length;
    for (let i = 1; i < pairEnd; i += 2) {
      const candVal = toScalar(evaluateAstNode(args[i], ctx));
      if (excelEqual(exprVal, candVal)) {
        return evaluateAstNode(args[i + 1], ctx);
      }
    }
    if (hasDefault) return evaluateAstNode(args[args.length - 1], ctx);
    return { kind: "error", code: "#N/A" };
  }

  if (name === "IFERROR") {
    if (args.length < 2) return { kind: "error", code: "#VALUE!" };
    const primary = evaluateAstNode(args[0], ctx);
    if (primary.kind === "error") return evaluateAstNode(args[1], ctx);
    if (primary.kind === "scalar" && isErrorString(primary.value)) {
      return evaluateAstNode(args[1], ctx);
    }
    return primary;
  }

  if (name === "IFNA") {
    if (args.length < 2) return { kind: "error", code: "#VALUE!" };
    const primary = evaluateAstNode(args[0], ctx);
    if (primary.kind === "error" && primary.code === "#N/A") {
      return evaluateAstNode(args[1], ctx);
    }
    if (primary.kind === "scalar" && primary.value === "#N/A") {
      return evaluateAstNode(args[1], ctx);
    }
    return primary;
  }

  // Check if name is a LET-bound LAMBDA variable!
  const boundLambda = ctx.env.get(name);
  if (boundLambda && boundLambda.kind === "lambda") {
    if (args.length !== boundLambda.params.length) return { kind: "error", code: "#VALUE!" };
    const callEnv = new Map(boundLambda.closure);
    for (let i = 0; i < boundLambda.params.length; i++) {
      callEnv.set(boundLambda.params[i], evaluateAstNode(args[i], ctx));
    }
    return evaluateAstNode(boundLambda.body, { ...ctx, env: callEnv });
  }

  // Eagerly evaluate arguments for all other functions
  const evalArgs = args.map((a) => evaluateAstNode(a, ctx));

  // === EXCEL 365 MODERN FUNCTIONS ===
  if (name === "XLOOKUP") {
    if (evalArgs.length < 3) return { kind: "error", code: "#VALUE!" };
    const lookupVal = toScalar(evalArgs[0]);
    if (isErrorString(lookupVal)) return { kind: "error", code: lookupVal };
    const lookupMat = toMatrix(evalArgs[1]);
    const returnMat = toMatrix(evalArgs[2]);
    const hasNotFound =
      args[3] && !(args[3].type === "identifier" && args[3].name === "__OMITTED__");
    const matchMode =
      evalArgs[4] && toScalar(evalArgs[4]) !== null ? Number(toScalar(evalArgs[4])) : 0;
    const searchMode =
      evalArgs[5] && toScalar(evalArgs[5]) !== null ? Number(toScalar(evalArgs[5])) : 1;

    const isHorizontal = lookupMat.length === 1 && (lookupMat[0]?.length ?? 0) > 1;
    const flatLookup = isHorizontal ? lookupMat[0] : lookupMat.map((r) => r[0] ?? null);
    const idx = findMatchIndex(lookupVal, flatLookup, matchMode, searchMode);

    if (idx === -1) {
      if (hasNotFound) return evalArgs[3];
      return { kind: "error", code: "#N/A" };
    }

    if (isHorizontal) {
      if (returnMat.length === 1) {
        return { kind: "scalar", value: returnMat[0]?.[idx] ?? null };
      }
      return { kind: "matrix", data: returnMat.map((row) => [row[idx] ?? null]) };
    }

    const foundRow = returnMat[idx];
    if (!foundRow) return { kind: "error", code: "#REF!" };
    if (foundRow.length === 1) return { kind: "scalar", value: foundRow[0] ?? null };
    return { kind: "matrix", data: [foundRow] };
  }

  if (name === "XMATCH") {
    if (evalArgs.length < 2) return { kind: "error", code: "#VALUE!" };
    const lookupVal = toScalar(evalArgs[0]);
    if (isErrorString(lookupVal)) return { kind: "error", code: lookupVal };
    const lookupMat = toMatrix(evalArgs[1]);
    const matchMode =
      evalArgs[2] && toScalar(evalArgs[2]) !== null ? Number(toScalar(evalArgs[2])) : 0;
    const searchMode =
      evalArgs[3] && toScalar(evalArgs[3]) !== null ? Number(toScalar(evalArgs[3])) : 1;
    const flat =
      lookupMat.length === 1 && (lookupMat[0]?.length ?? 0) > 1
        ? lookupMat[0]
        : lookupMat.map((r) => r[0] ?? null);
    const idx = findMatchIndex(lookupVal, flat, matchMode, searchMode);
    if (idx === -1) return { kind: "error", code: "#N/A" };
    return { kind: "scalar", value: idx + 1 };
  }

  if (name === "FILTER") {
    if (evalArgs.length < 2) return { kind: "error", code: "#VALUE!" };
    const arr = toMatrix(evalArgs[0]);
    const inc = toMatrix(evalArgs[1]);
    const result: CellValue[][] = [];
    for (let r = 0; r < arr.length; r++) {
      const flag = inc[r]?.[0] ?? false;
      if (toBool(flag)) result.push([...arr[r]]);
    }
    if (result.length === 0) {
      if (evalArgs[2]) return evalArgs[2];
      return { kind: "error", code: "#CALC!" };
    }
    return { kind: "matrix", data: result };
  }

  if (name === "SORT") {
    if (evalArgs.length < 1) return { kind: "error", code: "#VALUE!" };
    const arr = toMatrix(evalArgs[0]).map((r) => [...r]);
    const sortIndex =
      evalArgs[1] && toScalar(evalArgs[1]) !== null ? Number(toScalar(evalArgs[1])) : 1;
    const sortOrder =
      evalArgs[2] && toScalar(evalArgs[2]) !== null ? Number(toScalar(evalArgs[2])) : 1;
    const colIdx = sortIndex - 1;
    if (colIdx < 0 || colIdx >= (arr[0]?.length ?? 0)) {
      return { kind: "error", code: "#VALUE!" };
    }
    arr.sort((a, b) => excelCompare(a[colIdx] ?? null, b[colIdx] ?? null) * (sortOrder < 0 ? -1 : 1));
    return { kind: "matrix", data: arr };
  }

  if (name === "SORTBY") {
    if (evalArgs.length < 2) return { kind: "error", code: "#VALUE!" };
    const arr = toMatrix(evalArgs[0]);
    const byArr = toMatrix(evalArgs[1]).map((r) => r[0] ?? null);
    const order =
      evalArgs[2] && toScalar(evalArgs[2]) !== null ? Number(toScalar(evalArgs[2])) : 1;
    if (arr.length !== byArr.length) return { kind: "error", code: "#VALUE!" };
    const paired = arr.map((row, idx) => ({ row: [...row], key: byArr[idx] }));
    paired.sort((a, b) => excelCompare(a.key, b.key) * (order < 0 ? -1 : 1));
    return { kind: "matrix", data: paired.map((p) => p.row) };
  }

  if (name === "UNIQUE") {
    if (evalArgs.length < 1) return { kind: "error", code: "#VALUE!" };
    const arr = toMatrix(evalArgs[0]);
    const exactlyOnce = evalArgs[2] ? Boolean(toBool(toScalar(evalArgs[2]))) : false;
    const counts = new Map<string, { row: CellValue[]; count: number }>();
    for (const row of arr) {
      const key = JSON.stringify(row.map((c) => (typeof c === "string" ? c.toLowerCase() : c)));
      const existing = counts.get(key);
      if (existing) existing.count++;
      else counts.set(key, { row: [...row], count: 1 });
    }
    const out: CellValue[][] = [];
    for (const entry of counts.values()) {
      if (!exactlyOnce || entry.count === 1) out.push(entry.row);
    }
    if (out.length === 0) return { kind: "error", code: "#CALC!" };
    return { kind: "matrix", data: out };
  }

  if (name === "SEQUENCE") {
    if (evalArgs.length < 1) return { kind: "error", code: "#VALUE!" };
    const rows = Math.floor(toNumber(toScalar(evalArgs[0])) ?? 0);
    const cols = evalArgs[1] ? Math.floor(toNumber(toScalar(evalArgs[1])) ?? 1) : 1;
    const start = evalArgs[2] ? (toNumber(toScalar(evalArgs[2])) ?? 1) : 1;
    const step = evalArgs[3] ? (toNumber(toScalar(evalArgs[3])) ?? 1) : 1;
    if (rows <= 0 || cols <= 0 || rows * cols > 5000) return { kind: "error", code: "#CALC!" };
    const data: CellValue[][] = [];
    let cur = start;
    for (let r = 0; r < rows; r++) {
      const row: CellValue[] = [];
      for (let c = 0; c < cols; c++) {
        row.push(cur);
        cur += step;
      }
      data.push(row);
    }
    return { kind: "matrix", data };
  }

  if (name === "TEXTSPLIT") {
    if (evalArgs.length < 2) return { kind: "error", code: "#VALUE!" };
    const text = toText(toScalar(evalArgs[0]));
    const colDelim = toText(toScalar(evalArgs[1]));
    const rowDelim = evalArgs[2] ? toText(toScalar(evalArgs[2])) : "";
    const rowParts = rowDelim ? text.split(rowDelim) : [text];
    const data = rowParts.map((rp) => (colDelim ? rp.split(colDelim) : [rp]));
    const maxCols = Math.max(...data.map((r) => r.length));
    const padded = data.map((r) => {
      const copy: CellValue[] = [...r];
      while (copy.length < maxCols) copy.push("#N/A");
      return copy;
    });
    return { kind: "matrix", data: padded };
  }

  if (name === "TEXTBEFORE" || name === "TEXTAFTER") {
    if (evalArgs.length < 2) return { kind: "error", code: "#VALUE!" };
    const text = toText(toScalar(evalArgs[0]));
    const delim = toText(toScalar(evalArgs[1]));
    if (!delim) return { kind: "error", code: "#VALUE!" };
    let instanceNum = 1;
    if (evalArgs.length >= 3) {
      const rawInst = toScalar(evalArgs[2]);
      if (rawInst !== null && rawInst !== "") {
        const parsed = toNumber(rawInst);
        if (parsed === null || Math.trunc(parsed) === 0) {
          return { kind: "error", code: "#VALUE!" };
        }
        instanceNum = Math.trunc(parsed);
      }
    }

    const matches: number[] = [];
    let pos = 0;
    while (pos <= text.length) {
      const found = text.indexOf(delim, pos);
      if (found === -1) break;
      matches.push(found);
      pos = found + delim.length;
    }

    const matchIdx =
      instanceNum > 0
        ? matches[instanceNum - 1]
        : matches[matches.length + instanceNum];
    if (matchIdx === undefined) return { kind: "error", code: "#N/A" };

    return {
      kind: "scalar",
      value: name === "TEXTBEFORE" ? text.slice(0, matchIdx) : text.slice(matchIdx + delim.length),
    };
  }

  if (name === "VSTACK") {
    if (evalArgs.length < 1) return { kind: "error", code: "#VALUE!" };
    const mats = evalArgs.map(toMatrix);
    const maxCols = Math.max(...mats.map((m) => m[0]?.length ?? 1));
    const out: CellValue[][] = [];
    for (const m of mats) {
      for (const r of m) {
        const copy = [...r];
        while (copy.length < maxCols) copy.push("#N/A");
        out.push(copy);
      }
    }
    return { kind: "matrix", data: out };
  }

  if (name === "HSTACK") {
    if (evalArgs.length < 1) return { kind: "error", code: "#VALUE!" };
    const mats = evalArgs.map(toMatrix);
    const maxRows = Math.max(...mats.map((m) => m.length));
    const out: CellValue[][] = [];
    for (let r = 0; r < maxRows; r++) {
      const row: CellValue[] = [];
      for (const m of mats) {
        const w = m[0]?.length ?? 1;
        if (r < m.length) row.push(...m[r]);
        else for (let c = 0; c < w; c++) row.push("#N/A");
      }
      out.push(row);
    }
    return { kind: "matrix", data: out };
  }

  if (name === "TAKE") {
    if (evalArgs.length < 2) return { kind: "error", code: "#VALUE!" };
    const arr = toMatrix(evalArgs[0]);
    const rowsArg = toScalar(evalArgs[1]) !== null ? Math.trunc(Number(toScalar(evalArgs[1]))) : arr.length;
    const colsArg = evalArgs[2] && toScalar(evalArgs[2]) !== null ? Math.trunc(Number(toScalar(evalArgs[2]))) : (arr[0]?.length ?? 0);
    const slicedRows = rowsArg >= 0 ? arr.slice(0, rowsArg) : arr.slice(Math.max(0, arr.length + rowsArg));
    const sliced = slicedRows.map((r) =>
      colsArg >= 0 ? r.slice(0, colsArg) : r.slice(Math.max(0, r.length + colsArg))
    );
    if (sliced.length === 0 || (sliced[0]?.length ?? 0) === 0) return { kind: "error", code: "#CALC!" };
    return { kind: "matrix", data: sliced };
  }

  if (name === "DROP") {
    if (evalArgs.length < 2) return { kind: "error", code: "#VALUE!" };
    const arr = toMatrix(evalArgs[0]);
    const rowsArg = toScalar(evalArgs[1]) !== null ? Math.trunc(Number(toScalar(evalArgs[1]))) : 0;
    const colsArg = evalArgs[2] && toScalar(evalArgs[2]) !== null ? Math.trunc(Number(toScalar(evalArgs[2]))) : 0;
    const slicedRows =
      rowsArg >= 0 ? arr.slice(rowsArg) : arr.slice(0, Math.max(0, arr.length + rowsArg));
    const sliced = slicedRows.map((r) =>
      colsArg >= 0 ? r.slice(colsArg) : r.slice(0, Math.max(0, r.length + colsArg))
    );
    if (sliced.length === 0 || (sliced[0]?.length ?? 0) === 0) return { kind: "error", code: "#CALC!" };
    return { kind: "matrix", data: sliced };
  }

  // === COMMON CLASSIC FUNCTIONS NEEDED INSIDE NESTED E365 FORMULAS (e.g. SUM(FILTER(...)), TRIM inside XLOOKUP) ===
  if (name === "SUM") {
    let sum = 0;
    for (const v of flattenValues(evalArgs)) {
      if (isErrorString(v)) return { kind: "error", code: v };
      if (typeof v === "number") sum += v;
    }
    return { kind: "scalar", value: sum };
  }

  if (name === "AVERAGE") {
    let sum = 0;
    let count = 0;
    for (const v of flattenValues(evalArgs)) {
      if (isErrorString(v)) return { kind: "error", code: v };
      if (typeof v === "number") {
        sum += v;
        count++;
      }
    }
    return count === 0 ? { kind: "error", code: "#DIV/0!" } : { kind: "scalar", value: sum / count };
  }

  if (name === "COUNT") {
    let count = 0;
    for (const v of flattenValues(evalArgs)) {
      if (typeof v === "number") count++;
    }
    return { kind: "scalar", value: count };
  }

  if (name === "COUNTA") {
    let count = 0;
    for (const v of flattenValues(evalArgs)) {
      if (v !== null && v !== "") count++;
    }
    return { kind: "scalar", value: count };
  }

  if (name === "ROWS") {
    return { kind: "scalar", value: toMatrix(evalArgs[0]).length };
  }

  if (name === "COLUMNS") {
    return { kind: "scalar", value: toMatrix(evalArgs[0])[0]?.length ?? 0 };
  }

  if (name === "MIN" || name === "MAX") {
    const nums = flattenValues(evalArgs).filter((v): v is number => typeof v === "number");
    if (nums.length === 0) return { kind: "scalar", value: 0 };
    return { kind: "scalar", value: name === "MIN" ? Math.min(...nums) : Math.max(...nums) };
  }

  if (name === "ROUND") {
    const n = toNumber(toScalar(evalArgs[0]));
    const d = toNumber(toScalar(evalArgs[1] ?? { kind: "scalar", value: 0 })) ?? 0;
    if (n === null) return { kind: "error", code: "#VALUE!" };
    const f = Math.pow(10, Math.trunc(d));
    return { kind: "scalar", value: Math.round(n * f) / f };
  }

  if (name === "ABS") {
    const n = toNumber(toScalar(evalArgs[0]));
    return n === null ? { kind: "error", code: "#VALUE!" } : { kind: "scalar", value: Math.abs(n) };
  }

  if (name === "AND") {
    for (const v of flattenValues(evalArgs)) {
      if (isErrorString(v)) return { kind: "error", code: v };
      const b = toBool(v);
      if (b === false) return { kind: "scalar", value: false };
    }
    return { kind: "scalar", value: true };
  }

  if (name === "OR") {
    for (const v of flattenValues(evalArgs)) {
      if (isErrorString(v)) return { kind: "error", code: v };
      const b = toBool(v);
      if (b === true) return { kind: "scalar", value: true };
    }
    return { kind: "scalar", value: false };
  }

  if (name === "NOT") {
    const b = toBool(toScalar(evalArgs[0]));
    return b === null ? { kind: "error", code: "#VALUE!" } : { kind: "scalar", value: !b };
  }

  if (name === "TRIM") {
    const s = toText(toScalar(evalArgs[0]));
    return { kind: "scalar", value: s.trim().replace(/\s+/g, " ") };
  }

  if (name === "UPPER") return { kind: "scalar", value: toText(toScalar(evalArgs[0])).toUpperCase() };
  if (name === "LOWER") return { kind: "scalar", value: toText(toScalar(evalArgs[0])).toLowerCase() };
  if (name === "PROPER") {
    const s = toText(toScalar(evalArgs[0]));
    return {
      kind: "scalar",
      value: s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()),
    };
  }
  if (name === "LEN") return { kind: "scalar", value: toText(toScalar(evalArgs[0])).length };
  if (name === "LEFT") {
    const s = toText(toScalar(evalArgs[0]));
    const n = evalArgs[1] ? Math.max(0, Math.trunc(toNumber(toScalar(evalArgs[1])) ?? 1)) : 1;
    return { kind: "scalar", value: s.slice(0, n) };
  }
  if (name === "RIGHT") {
    const s = toText(toScalar(evalArgs[0]));
    const n = evalArgs[1] ? Math.max(0, Math.trunc(toNumber(toScalar(evalArgs[1])) ?? 1)) : 1;
    return { kind: "scalar", value: n === 0 ? "" : s.slice(-n) };
  }
  if (name === "MID") {
    const s = toText(toScalar(evalArgs[0]));
    const start = Math.max(1, Math.trunc(toNumber(toScalar(evalArgs[1])) ?? 1));
    const count = Math.max(0, Math.trunc(toNumber(toScalar(evalArgs[2])) ?? 0));
    return { kind: "scalar", value: s.slice(start - 1, start - 1 + count) };
  }
  if (name === "SUBSTITUTE") {
    const s = toText(toScalar(evalArgs[0]));
    const oldTxt = toText(toScalar(evalArgs[1]));
    const newTxt = toText(toScalar(evalArgs[2]));
    return { kind: "scalar", value: oldTxt ? s.split(oldTxt).join(newTxt) : s };
  }
  if (name === "TEXTJOIN") {
    const delim = toText(toScalar(evalArgs[0]));
    const ignoreEmpty = Boolean(toBool(toScalar(evalArgs[1])));
    const items = flattenValues(evalArgs.slice(2))
      .map((v) => toText(v))
      .filter((t) => !ignoreEmpty || t !== "");
    return { kind: "scalar", value: items.join(delim) };
  }
  if (name === "VALUE") {
    const raw = toText(toScalar(evalArgs[0])).replace(/,/g, "").trim();
    const n = Number(raw);
    return Number.isFinite(n) ? { kind: "scalar", value: n } : { kind: "error", code: "#VALUE!" };
  }
  if (name === "SUMIF") {
    const range = flattenValues([evalArgs[0]]);
    const criteria = toScalar(evalArgs[1]);
    const sumRange = evalArgs[2] ? flattenValues([evalArgs[2]]) : range;
    let total = 0;
    for (let i = 0; i < range.length; i++) {
      if (matchesCriteria(range[i], criteria) && typeof sumRange[i] === "number") {
        total += sumRange[i] as number;
      }
    }
    return { kind: "scalar", value: total };
  }
  if (name === "COUNTIF") {
    const range = flattenValues([evalArgs[0]]);
    const criteria = toScalar(evalArgs[1]);
    let count = 0;
    for (const v of range) if (matchesCriteria(v, criteria)) count++;
    return { kind: "scalar", value: count };
  }
  if (name === "AVERAGEIF") {
    const range = flattenValues([evalArgs[0]]);
    const criteria = toScalar(evalArgs[1]);
    const avgRange = evalArgs[2] ? flattenValues([evalArgs[2]]) : range;
    let sum = 0;
    let count = 0;
    for (let i = 0; i < range.length; i++) {
      if (matchesCriteria(range[i], criteria) && typeof avgRange[i] === "number") {
        sum += avgRange[i] as number;
        count++;
      }
    }
    return count === 0 ? { kind: "error", code: "#DIV/0!" } : { kind: "scalar", value: sum / count };
  }
  if (name === "AVERAGEIFS") {
    if (evalArgs.length < 3 || evalArgs.length % 2 === 0) {
      return { kind: "error", code: "#VALUE!" };
    }
    const avgRange = flattenValues([evalArgs[0]]);
    const pairCount = (evalArgs.length - 1) / 2;
    const critRanges: CellValue[][] = [];
    const crits: CellValue[] = [];
    for (let p = 0; p < pairCount; p++) {
      critRanges.push(flattenValues([evalArgs[1 + p * 2]]));
      crits.push(toScalar(evalArgs[2 + p * 2]));
    }
    let sum = 0;
    let count = 0;
    for (let i = 0; i < avgRange.length; i++) {
      let ok = true;
      for (let p = 0; p < pairCount; p++) {
        if (!matchesCriteria(critRanges[p][i] ?? null, crits[p])) {
          ok = false;
          break;
        }
      }
      if (ok && typeof avgRange[i] === "number") {
        sum += avgRange[i] as number;
        count++;
      }
    }
    return count === 0 ? { kind: "error", code: "#DIV/0!" } : { kind: "scalar", value: sum / count };
  }
  if (name === "SUMIFS") {
    if (evalArgs.length < 3 || evalArgs.length % 2 === 0) {
      return { kind: "error", code: "#VALUE!" };
    }
    const sumRange = flattenValues([evalArgs[0]]);
    const pairCount = (evalArgs.length - 1) / 2;
    const critRanges: CellValue[][] = [];
    const crits: CellValue[] = [];
    for (let p = 0; p < pairCount; p++) {
      critRanges.push(flattenValues([evalArgs[1 + p * 2]]));
      crits.push(toScalar(evalArgs[2 + p * 2]));
    }
    let sum = 0;
    for (let i = 0; i < sumRange.length; i++) {
      let ok = true;
      for (let p = 0; p < pairCount; p++) {
        if (!matchesCriteria(critRanges[p][i] ?? null, crits[p])) {
          ok = false;
          break;
        }
      }
      if (ok && typeof sumRange[i] === "number") {
        sum += sumRange[i] as number;
      }
    }
    return { kind: "scalar", value: sum };
  }
  if (name === "COUNTIFS") {
    if (evalArgs.length < 2 || evalArgs.length % 2 !== 0) {
      return { kind: "error", code: "#VALUE!" };
    }
    const pairCount = evalArgs.length / 2;
    const critRanges: CellValue[][] = [];
    const crits: CellValue[] = [];
    for (let p = 0; p < pairCount; p++) {
      critRanges.push(flattenValues([evalArgs[p * 2]]));
      crits.push(toScalar(evalArgs[1 + p * 2]));
    }
    const len = critRanges[0]?.length ?? 0;
    let count = 0;
    for (let i = 0; i < len; i++) {
      let ok = true;
      for (let p = 0; p < pairCount; p++) {
        if (!matchesCriteria(critRanges[p][i] ?? null, crits[p])) {
          ok = false;
          break;
        }
      }
      if (ok) count++;
    }
    return { kind: "scalar", value: count };
  }
  if (name === "INDEX") {
    const mat = toMatrix(evalArgs[0]);
    const r = Math.trunc(toNumber(toScalar(evalArgs[1])) ?? 1) - 1;
    const c = evalArgs[2] ? Math.trunc(toNumber(toScalar(evalArgs[2])) ?? 1) - 1 : 0;
    if (r < 0 || r >= mat.length || c < 0 || c >= (mat[0]?.length ?? 0)) {
      return { kind: "error", code: "#REF!" };
    }
    return { kind: "scalar", value: mat[r][c] ?? null };
  }
  if (name === "MATCH") {
    const lookupVal = toScalar(evalArgs[0]);
    const mat = toMatrix(evalArgs[1]);
    const matchType = evalArgs[2] ? Math.trunc(toNumber(toScalar(evalArgs[2])) ?? 1) : 1;
    const flat = mat.length === 1 && (mat[0]?.length ?? 0) > 1 ? mat[0] : mat.map((r) => r[0] ?? null);
    const mappedMode = matchType === 0 ? 0 : matchType === 1 ? -1 : 1;
    const idx = findMatchIndex(lookupVal, flat, mappedMode, 1);
    return idx === -1 ? { kind: "error", code: "#N/A" } : { kind: "scalar", value: idx + 1 };
  }
  if (name === "VLOOKUP") {
    const lookupVal = toScalar(evalArgs[0]);
    const table = toMatrix(evalArgs[1]);
    const colIdx = Math.trunc(toNumber(toScalar(evalArgs[2])) ?? 0) - 1;
    const approx = evalArgs[3] ? Boolean(toBool(toScalar(evalArgs[3]))) : true;
    if (colIdx < 0 || colIdx >= (table[0]?.length ?? 0)) return { kind: "error", code: "#REF!" };
    const keys = table.map((r) => r[0] ?? null);
    const idx = findMatchIndex(lookupVal, keys, approx ? -1 : 0, 1);
    return idx === -1 ? { kind: "error", code: "#N/A" } : { kind: "scalar", value: table[idx][colIdx] ?? null };
  }
  if (name === "PMT") {
    const rate = toNumber(toScalar(evalArgs[0])) ?? 0;
    const nper = toNumber(toScalar(evalArgs[1])) ?? 0;
    const pv = toNumber(toScalar(evalArgs[2])) ?? 0;
    const fv = evalArgs[3] ? (toNumber(toScalar(evalArgs[3])) ?? 0) : 0;
    const type = evalArgs[4] ? (toNumber(toScalar(evalArgs[4])) ?? 0) : 0;
    if (nper <= 0) return { kind: "error", code: "#NUM!" };
    if (rate === 0) return { kind: "scalar", value: -(pv + fv) / nper };
    const pvif = Math.pow(1 + rate, nper);
    let pmt = (rate * (pv * pvif + fv)) / (pvif - 1);
    if (type === 1) pmt /= 1 + rate;
    return { kind: "scalar", value: -pmt };
  }

  return { kind: "error", code: "#NAME?" };
}
