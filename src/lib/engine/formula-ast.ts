import { normalizeCellKey, parseCellAddress } from "./cell-coords";
import type { FormulaReferenceSpan } from "./types";

export type AstNode =
  | { type: "number"; value: number; start: number; end: number }
  | { type: "string"; value: string; start: number; end: number }
  | { type: "boolean"; value: boolean; start: number; end: number }
  | { type: "error"; code: string; start: number; end: number }
  | {
      type: "cell";
      sheet?: string;
      ref: string;
      spill?: boolean;
      start: number;
      end: number;
    }
  | {
      type: "range";
      sheet?: string;
      startRef: string;
      endRef: string;
      start: number;
      end: number;
    }
  | { type: "identifier"; name: string; start: number; end: number }
  | { type: "unary"; op: "+" | "-" | "%"; operand: AstNode; start: number; end: number }
  | {
      type: "binary";
      op: "+" | "-" | "*" | "/" | "^" | "&" | "=" | "<>" | "<" | ">" | "<=" | ">=";
      left: AstNode;
      right: AstNode;
      start: number;
      end: number;
    }
  | {
      type: "call";
      name: string;
      args: AstNode[];
      start: number;
      end: number;
    }
  | {
      type: "invoke";
      callee: AstNode;
      args: AstNode[];
      start: number;
      end: number;
    }
  | {
      type: "array";
      rows: AstNode[][];
      start: number;
      end: number;
    };

type TokenKind =
  | "NUMBER"
  | "STRING"
  | "BOOLEAN"
  | "ERROR"
  | "IDENT"
  | "SHEET_PREFIX"
  | "OP"
  | "LPAREN"
  | "RPAREN"
  | "LBRACE"
  | "RBRACE"
  | "COMMA"
  | "SEMICOLON"
  | "COLON"
  | "HASH"
  | "EOF";

interface Token {
  kind: TokenKind;
  value: string;
  start: number;
  end: number;
}

function tokenizeCanonicalFormula(formula: string): Token[] {
  const src = formula.startsWith("=") ? formula : `=${formula}`;
  const tokens: Token[] = [];
  let i = 1; // skip leading '='

  while (i < src.length) {
    const ch = src[i];

    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // String literal
    if (ch === '"') {
      const start = i;
      i++;
      let val = "";
      while (i < src.length) {
        if (src[i] === '"') {
          if (src[i + 1] === '"') {
            val += '"';
            i += 2;
            continue;
          }
          i++;
          break;
        }
        val += src[i++];
      }
      tokens.push({ kind: "STRING", value: val, start, end: i });
      continue;
    }

    // Quoted sheet name e.g. 'Data Penjualan'!A1
    if (ch === "'") {
      const start = i;
      i++;
      let name = "";
      while (i < src.length) {
        if (src[i] === "'" && src[i + 1] === "'") {
          name += "'";
          i += 2;
          continue;
        }
        if (src[i] === "'") {
          i++;
          break;
        }
        name += src[i++];
      }
      if (src[i] === "!") {
        i++;
        tokens.push({ kind: "SHEET_PREFIX", value: name, start, end: i });
        continue;
      }
      throw new Error(`Sheet reference tidak valid di posisi ${start}`);
    }

    // Error literal e.g. #N/A, #DIV/0!, #SPILL!
    if (ch === "#") {
      const start = i;
      const errMatch = /^#(?:N\/A|DIV\/0!|VALUE!|REF!|NAME\?|NUM!|NULL!|SPILL!|CALC!)/i.exec(
        src.slice(i)
      );
      if (errMatch) {
        i += errMatch[0].length;
        tokens.push({ kind: "ERROR", value: errMatch[0].toUpperCase(), start, end: i });
        continue;
      }
      i++;
      tokens.push({ kind: "HASH", value: "#", start, end: i });
      continue;
    }

    // Number literal
    if (/[0-9]/.test(ch) || (ch === "." && /[0-9]/.test(src[i + 1] ?? ""))) {
      const start = i;
      const numMatch = /^(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+)(?:[eE][+-]?[0-9]+)?/.exec(
        src.slice(i)
      );
      if (numMatch) {
        i += numMatch[0].length;
        tokens.push({ kind: "NUMBER", value: numMatch[0], start, end: i });
        continue;
      }
    }

    // Multi-char operators
    const two = src.slice(i, i + 2);
    if (two === "<>" || two === "<=" || two === ">=") {
      tokens.push({ kind: "OP", value: two, start: i, end: i + 2 });
      i += 2;
      continue;
    }

    if ("+-*/^&=<>%".includes(ch)) {
      tokens.push({ kind: "OP", value: ch, start: i, end: i + 1 });
      i++;
      continue;
    }

    if (ch === "(") {
      tokens.push({ kind: "LPAREN", value: ch, start: i, end: i + 1 });
      i++;
      continue;
    }
    if (ch === ")") {
      tokens.push({ kind: "RPAREN", value: ch, start: i, end: i + 1 });
      i++;
      continue;
    }
    if (ch === "{") {
      tokens.push({ kind: "LBRACE", value: ch, start: i, end: i + 1 });
      i++;
      continue;
    }
    if (ch === "}") {
      tokens.push({ kind: "RBRACE", value: ch, start: i, end: i + 1 });
      i++;
      continue;
    }
    if (ch === ",") {
      tokens.push({ kind: "COMMA", value: ch, start: i, end: i + 1 });
      i++;
      continue;
    }
    if (ch === ";") {
      tokens.push({ kind: "SEMICOLON", value: ch, start: i, end: i + 1 });
      i++;
      continue;
    }
    if (ch === ":") {
      tokens.push({ kind: "COLON", value: ch, start: i, end: i + 1 });
      i++;
      continue;
    }

    // Identifier, function name, cell reference, or unquoted sheet prefix
    if (/[A-Za-z_$]/.test(ch)) {
      const start = i;
      while (i < src.length && /[A-Za-z0-9_$.]/.test(src[i])) {
        i++;
      }
      const rawIdent = src.slice(start, i);
      if (src[i] === "!") {
        i++;
        tokens.push({ kind: "SHEET_PREFIX", value: rawIdent, start, end: i });
        continue;
      }
      const upper = rawIdent.toUpperCase();
      if (upper === "TRUE" || upper === "FALSE") {
        tokens.push({ kind: "BOOLEAN", value: upper, start, end: i });
      } else {
        tokens.push({ kind: "IDENT", value: rawIdent, start, end: i });
      }
      continue;
    }

    throw new Error(`Karakter tidak dikenal '${ch}' di posisi ${i}`);
  }

  tokens.push({ kind: "EOF", value: "", start: src.length, end: src.length });
  return tokens;
}

class FormulaParser {
  private pos = 0;
  constructor(private readonly tokens: Token[]) {}

  private peek(offset = 0): Token {
    return this.tokens[this.pos + offset] ?? this.tokens[this.tokens.length - 1];
  }

  private consume(): Token {
    return this.tokens[this.pos++];
  }

  parse(): AstNode {
    const expr = this.parseComparison();
    if (this.peek().kind !== "EOF") {
      throw new Error(`Token tak terduga '${this.peek().value}'`);
    }
    return expr;
  }

  private parseComparison(): AstNode {
    let left = this.parseConcat();
    while (
      this.peek().kind === "OP" &&
      ["=", "<>", "<", ">", "<=", ">="].includes(this.peek().value)
    ) {
      const op = this.consume().value as "=" | "<>" | "<" | ">" | "<=" | ">=";
      const right = this.parseConcat();
      left = { type: "binary", op, left, right, start: left.start, end: right.end };
    }
    return left;
  }

  private parseConcat(): AstNode {
    let left = this.parseAdditive();
    while (this.peek().kind === "OP" && this.peek().value === "&") {
      this.consume();
      const right = this.parseAdditive();
      left = { type: "binary", op: "&", left, right, start: left.start, end: right.end };
    }
    return left;
  }

  private parseAdditive(): AstNode {
    let left = this.parseMultiplicative();
    while (this.peek().kind === "OP" && (this.peek().value === "+" || this.peek().value === "-")) {
      const op = this.consume().value as "+" | "-";
      const right = this.parseMultiplicative();
      left = { type: "binary", op, left, right, start: left.start, end: right.end };
    }
    return left;
  }

  private parseMultiplicative(): AstNode {
    let left = this.parsePower();
    while (this.peek().kind === "OP" && (this.peek().value === "*" || this.peek().value === "/")) {
      const op = this.consume().value as "*" | "/";
      const right = this.parsePower();
      left = { type: "binary", op, left, right, start: left.start, end: right.end };
    }
    return left;
  }

  private parsePower(): AstNode {
    let left = this.parseUnary();
    while (this.peek().kind === "OP" && this.peek().value === "^") {
      this.consume();
      const right = this.parseUnary();
      left = { type: "binary", op: "^", left, right, start: left.start, end: right.end };
    }
    return left;
  }

  private parseUnary(): AstNode {
    if (this.peek().kind === "OP" && (this.peek().value === "+" || this.peek().value === "-")) {
      const tok = this.consume();
      const operand = this.parseUnary();
      return {
        type: "unary",
        op: tok.value as "+" | "-",
        operand,
        start: tok.start,
        end: operand.end,
      };
    }
    let node = this.parsePostfix();
    while (this.peek().kind === "OP" && this.peek().value === "%") {
      const pct = this.consume();
      node = { type: "unary", op: "%", operand: node, start: node.start, end: pct.end };
    }
    return node;
  }

  private parsePostfix(): AstNode {
    let node = this.parsePrimary();
    // Support immediate invocation such as LAMBDA(x, x*2)(5)
    while (this.peek().kind === "LPAREN") {
      this.consume();
      const args: AstNode[] = [];
      if (this.peek().kind !== "RPAREN") {
        while (true) {
          if (this.peek().kind === "COMMA") {
            args.push({
              type: "identifier",
              name: "__OMITTED__",
              start: this.peek().start,
              end: this.peek().end,
            });
          } else {
            args.push(this.parseComparison());
          }
          if (this.peek().kind === "COMMA") {
            this.consume();
            if (this.peek().kind === "RPAREN") {
              args.push({
                type: "identifier",
                name: "__OMITTED__",
                start: this.peek().start,
                end: this.peek().end,
              });
              break;
            }
          } else {
            break;
          }
        }
      }
      if (this.peek().kind !== "RPAREN") {
        throw new Error("Kurung tutup ')' hilang pada pemanggilan fungsi");
      }
      const close = this.consume();
      node = { type: "invoke", callee: node, args, start: node.start, end: close.end };
    }
    return node;
  }

  private parsePrimary(): AstNode {
    const tok = this.peek();

    if (tok.kind === "NUMBER") {
      this.consume();
      return { type: "number", value: parseFloat(tok.value), start: tok.start, end: tok.end };
    }

    if (tok.kind === "STRING") {
      this.consume();
      return { type: "string", value: tok.value, start: tok.start, end: tok.end };
    }

    if (tok.kind === "BOOLEAN") {
      this.consume();
      return { type: "boolean", value: tok.value === "TRUE", start: tok.start, end: tok.end };
    }

    if (tok.kind === "ERROR") {
      this.consume();
      return { type: "error", code: tok.value, start: tok.start, end: tok.end };
    }

    if (tok.kind === "LPAREN") {
      this.consume();
      const inner = this.parseComparison();
      if (this.peek().kind !== "RPAREN") {
        throw new Error("Kurung tutup ')' tidak seimbang");
      }
      this.consume();
      return inner;
    }

    if (tok.kind === "LBRACE") {
      return this.parseArrayLiteral();
    }

    if (tok.kind === "SHEET_PREFIX") {
      const sheetTok = this.consume();
      const firstTok = this.consume();
      if (firstTok.kind !== "IDENT") {
        throw new Error(`Referensi sel diharapkan setelah '${sheetTok.value}!'`);
      }
      if (this.peek().kind === "COLON") {
        this.consume();
        const secondTok = this.consume();
        return {
          type: "range",
          sheet: sheetTok.value,
          startRef: firstTok.value,
          endRef: secondTok.value,
          start: sheetTok.start,
          end: secondTok.end,
        };
      }
      let spill = false;
      let end = firstTok.end;
      if (this.peek().kind === "HASH") {
        spill = true;
        end = this.consume().end;
      }
      return {
        type: "cell",
        sheet: sheetTok.value,
        ref: firstTok.value,
        spill,
        start: sheetTok.start,
        end,
      };
    }

    if (tok.kind === "IDENT") {
      const ident = this.consume();

      // Function call: NAME(...)
      if (this.peek().kind === "LPAREN") {
        this.consume();
        const args: AstNode[] = [];
        if (this.peek().kind !== "RPAREN") {
          while (true) {
            if (this.peek().kind === "COMMA") {
              args.push({
                type: "identifier",
                name: "__OMITTED__",
                start: this.peek().start,
                end: this.peek().end,
              });
            } else {
              args.push(this.parseComparison());
            }
            if (this.peek().kind === "COMMA") {
              this.consume();
              if (this.peek().kind === "RPAREN") {
                args.push({
                  type: "identifier",
                  name: "__OMITTED__",
                  start: this.peek().start,
                  end: this.peek().end,
                });
                break;
              }
            } else {
              break;
            }
          }
        }
        if (this.peek().kind !== "RPAREN") {
          throw new Error(`Kurung tutup ')' hilang pada fungsi ${ident.value}`);
        }
        const close = this.consume();
        return {
          type: "call",
          name: ident.value.toUpperCase(),
          args,
          start: ident.start,
          end: close.end,
        };
      }

      // Range ref A1:B5 or A:A
      if (this.peek().kind === "COLON") {
        this.consume();
        const second = this.consume();
        return {
          type: "range",
          startRef: ident.value,
          endRef: second.value,
          start: ident.start,
          end: second.end,
        };
      }

      // Cell ref A1 or A1#
      if (parseCellAddress(ident.value)) {
        let spill = false;
        let end = ident.end;
        if (this.peek().kind === "HASH") {
          spill = true;
          end = this.consume().end;
        }
        return {
          type: "cell",
          ref: ident.value,
          spill,
          start: ident.start,
          end,
        };
      }

      // Named variable (for LET / LAMBDA)
      return {
        type: "identifier",
        name: ident.value,
        start: ident.start,
        end: ident.end,
      };
    }

    throw new Error(`Ekspresi tidak valid di posisi ${tok.start}`);
  }

  private parseArrayLiteral(): AstNode {
    const open = this.consume();
    const rows: AstNode[][] = [];
    let currentRow: AstNode[] = [];
    if (this.peek().kind !== "RBRACE") {
      while (true) {
        currentRow.push(this.parseComparison());
        if (this.peek().kind === "COMMA") {
          this.consume();
        } else if (this.peek().kind === "SEMICOLON") {
          this.consume();
          rows.push(currentRow);
          currentRow = [];
        } else {
          break;
        }
      }
      rows.push(currentRow);
    }
    if (this.peek().kind !== "RBRACE") {
      throw new Error("Kurung kurawal array '}' hilang");
    }
    const close = this.consume();
    return { type: "array", rows, start: open.start, end: close.end };
  }
}

export function parseFormulaAst(canonicalFormula: string): {
  ast: AstNode | null;
  error?: string;
} {
  if (!canonicalFormula.trim().startsWith("=")) {
    return { ast: null, error: "Bukan rumus (tidak diawali '=')" };
  }
  try {
    const tokens = tokenizeCanonicalFormula(canonicalFormula.trim());
    const parser = new FormulaParser(tokens);
    return { ast: parser.parse() };
  } catch (err) {
    return {
      ast: null,
      error: err instanceof Error ? err.message : "Sintaks rumus tidak valid",
    };
  }
}

export function extractFormulaReferences(
  canonicalFormula: string,
  activeSheet: string
): { refs: FormulaReferenceSpan[]; overflowCount: number } {
  const { ast } = parseFormulaAst(canonicalFormula);
  if (!ast) return { refs: [], overflowCount: 0 };

  const rawRefs: Array<{
    key: string;
    ref: string;
    sheet: string;
    start: string;
    end: string;
    spanStart: number;
    spanEnd: number;
  }> = [];

  const walk = (node: AstNode): void => {
    switch (node.type) {
      case "cell": {
        const sheet = node.sheet ?? activeSheet;
        const norm = normalizeCellKey(node.ref);
        rawRefs.push({
          key: `${sheet}!${norm}`,
          ref: node.sheet ? `${node.sheet}!${node.ref}` : node.ref,
          sheet,
          start: norm,
          end: norm,
          spanStart: node.start,
          spanEnd: node.end,
        });
        break;
      }
      case "range": {
        const sheet = node.sheet ?? activeSheet;
        const startNorm = normalizeCellKey(node.startRef);
        const endNorm = normalizeCellKey(node.endRef);
        rawRefs.push({
          key: `${sheet}!${startNorm}:${endNorm}`,
          ref: node.sheet
            ? `${node.sheet}!${node.startRef}:${node.endRef}`
            : `${node.startRef}:${node.endRef}`,
          sheet,
          start: startNorm,
          end: endNorm,
          spanStart: node.start,
          spanEnd: node.end,
        });
        break;
      }
      case "unary":
        walk(node.operand);
        break;
      case "binary":
        walk(node.left);
        walk(node.right);
        break;
      case "call":
        node.args.forEach(walk);
        break;
      case "invoke":
        walk(node.callee);
        node.args.forEach(walk);
        break;
      case "array":
        node.rows.forEach((row) => row.forEach(walk));
        break;
      default:
        break;
    }
  };

  walk(ast);

  const slotByKey = new Map<string, 1 | 2 | 3 | 4 | 5 | 6>();
  const uniqueOrder: string[] = [];
  const refs: FormulaReferenceSpan[] = [];

  for (const r of rawRefs) {
    if (!slotByKey.has(r.key)) {
      if (uniqueOrder.length >= 6) {
        if (!uniqueOrder.includes(r.key)) uniqueOrder.push(r.key);
        continue;
      }
      uniqueOrder.push(r.key);
      slotByKey.set(r.key, uniqueOrder.length as 1 | 2 | 3 | 4 | 5 | 6);
    }
    const slot = slotByKey.get(r.key);
    if (slot) {
      refs.push({
        ref: r.ref,
        sheet: r.sheet,
        start: r.start,
        end: r.end,
        spanStart: r.spanStart,
        spanEnd: r.spanEnd,
        slot,
      });
    }
  }

  return {
    refs,
    overflowCount: Math.max(0, uniqueOrder.length - 6),
  };
}

export interface FormulaAstInspection {
  valid: boolean;
  functions: string[];
  numericLiterals: number[];
  maxIfDepth: number;
  hasVlookupApproxTrap: boolean;
  volatileFunctions: string[];
  references: string[];
  error?: string;
}

const VOLATILE_FNS = new Set(["INDIRECT", "OFFSET", "RAND", "RANDBETWEEN", "NOW", "TODAY"]);

export function inspectFormulaAst(canonicalFormula: string): FormulaAstInspection {
  const { ast, error } = parseFormulaAst(canonicalFormula);
  if (!ast) {
    return {
      valid: false,
      functions: [],
      numericLiterals: [],
      maxIfDepth: 0,
      hasVlookupApproxTrap: false,
      volatileFunctions: [],
      references: [],
      error,
    };
  }

  const functions = new Set<string>();
  const numericLiterals: number[] = [];
  const volatileFunctions = new Set<string>();
  const references = new Set<string>();
  let maxIfDepth = 0;
  let hasVlookupApproxTrap = false;

  const walk = (node: AstNode, ifDepth: number): void => {
    switch (node.type) {
      case "number":
        numericLiterals.push(node.value);
        break;
      case "cell":
        references.add(node.sheet ? `${node.sheet}!${node.ref}` : node.ref);
        break;
      case "range":
        references.add(
          node.sheet
            ? `${node.sheet}!${node.startRef}:${node.endRef}`
            : `${node.startRef}:${node.endRef}`
        );
        break;
      case "unary":
        walk(node.operand, ifDepth);
        break;
      case "binary":
        walk(node.left, ifDepth);
        walk(node.right, ifDepth);
        break;
      case "call": {
        const fn = node.name.toUpperCase();
        functions.add(fn);
        if (VOLATILE_FNS.has(fn)) volatileFunctions.add(fn);

        const nextIfDepth = fn === "IF" ? ifDepth + 1 : ifDepth;
        if (nextIfDepth > maxIfDepth) maxIfDepth = nextIfDepth;

        if (fn === "VLOOKUP") {
          if (node.args.length < 4) {
            hasVlookupApproxTrap = true;
          } else {
            const fourth = node.args[3];
            if (
              (fourth.type === "boolean" && fourth.value === true) ||
              (fourth.type === "number" && fourth.value !== 0) ||
              (fourth.type === "identifier" && fourth.name === "__OMITTED__")
            ) {
              hasVlookupApproxTrap = true;
            }
          }
        }

        for (const arg of node.args) {
          walk(arg, nextIfDepth);
        }
        break;
      }
      case "invoke":
        walk(node.callee, ifDepth);
        node.args.forEach((arg) => walk(arg, ifDepth));
        break;
      case "array":
        node.rows.forEach((row) => row.forEach((cell) => walk(cell, ifDepth)));
        break;
      default:
        break;
    }
  };

  walk(ast, 0);

  return {
    valid: true,
    functions: Array.from(functions),
    numericLiterals,
    maxIfDepth,
    hasVlookupApproxTrap,
    volatileFunctions: Array.from(volatileFunctions),
    references: Array.from(references),
  };
}
