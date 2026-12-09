import type { ArgSeparator } from "./types";

function isDigit(ch: string | undefined): boolean {
  return ch !== undefined && ch >= "0" && ch <= "9";
}

function isIdentChar(ch: string | undefined): boolean {
  if (!ch) return false;
  return (
    (ch >= "A" && ch <= "Z") ||
    (ch >= "a" && ch <= "z") ||
    (ch >= "0" && ch <= "9") ||
    ch === "_" ||
    ch === "$"
  );
}

/**
 * Translates a canonical Excel formula (',' arg separator, '.' decimal)
 * to the user's preferred regional format without mutating string literals
 * or array constants ({1,2;3,4}), and without breaking function names containing dots (e.g. NETWORKDAYS.INTL).
 */
export function canonicalToLocalized(input: string, sep: ArgSeparator): string {
  if (!input || sep === ",") return input;
  if (!input.startsWith("=")) return input;

  let out = "";
  let inString = false;
  let braceDepth = 0;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];

    if (inString) {
      out += ch;
      if (ch === '"') {
        if (input[i + 1] === '"') {
          out += '"';
          i++;
        } else {
          inString = false;
        }
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }

    if (ch === "{") {
      braceDepth++;
      out += ch;
      continue;
    }

    if (ch === "}") {
      braceDepth = Math.max(0, braceDepth - 1);
      out += ch;
      continue;
    }

    if (braceDepth > 0) {
      out += ch;
      continue;
    }

    if (ch === ",") {
      out += ";";
      continue;
    }

    // Decimal dot inside numeric literal only:
    // Not preceded by a letter/underscore/$ (which would be a function or sheet name like NETWORKDAYS.INTL or Sheet.1!A1)
    if (ch === ".") {
      const prev = input[i - 1];
      const next = input[i + 1];
      const prevIsNumberPart = isDigit(prev);
      const prevIsDelimiter = !isIdentChar(prev) && prev !== "!" && prev !== "'";
      if (isDigit(next) && (prevIsNumberPart || prevIsDelimiter)) {
        // Also ensure we are not inside an identifier ending in digits like A1.5 or Sheet1.2
        let scanBack = i - 1;
        while (scanBack >= 0 && isDigit(input[scanBack])) {
          scanBack--;
        }
        const beforeDigits = scanBack >= 0 ? input[scanBack] : undefined;
        const precededByAlpha =
          beforeDigits !== undefined &&
          ((beforeDigits >= "A" && beforeDigits <= "Z") ||
            (beforeDigits >= "a" && beforeDigits <= "z") ||
            beforeDigits === "_" ||
            beforeDigits === "$");
        if (!precededByAlpha) {
          out += ",";
          continue;
        }
      }
    }

    out += ch;
  }

  return out;
}

/**
 * Translates a localized Excel formula (';' arg separator, ',' decimal)
 * back into canonical form (',' arg separator, '.' decimal).
 * Safe on incomplete/unbalanced syntax and preserves string literals & array constants.
 */
export function localizeToCanonical(input: string, sep: ArgSeparator): string {
  if (!input || sep === ",") return input;
  if (!input.startsWith("=")) return input;

  let out = "";
  let inString = false;
  let braceDepth = 0;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];

    if (inString) {
      out += ch;
      if (ch === '"') {
        if (input[i + 1] === '"') {
          out += '"';
          i++;
        } else {
          inString = false;
        }
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }

    if (ch === "{") {
      braceDepth++;
      out += ch;
      continue;
    }

    if (ch === "}") {
      braceDepth = Math.max(0, braceDepth - 1);
      out += ch;
      continue;
    }

    if (braceDepth > 0) {
      out += ch;
      continue;
    }

    if (ch === ";") {
      out += ",";
      continue;
    }

    // In semicolon locale, ',' inside numeric literals is a decimal mark
    if (ch === ",") {
      const prev = input[i - 1];
      const next = input[i + 1];
      const prevIsNumberPart = isDigit(prev);
      const prevIsDelimiter = !isIdentChar(prev) && prev !== "!" && prev !== "'";
      if (isDigit(next) && (prevIsNumberPart || prevIsDelimiter)) {
        let scanBack = i - 1;
        while (scanBack >= 0 && isDigit(input[scanBack])) {
          scanBack--;
        }
        const beforeDigits = scanBack >= 0 ? input[scanBack] : undefined;
        const precededByAlpha =
          beforeDigits !== undefined &&
          ((beforeDigits >= "A" && beforeDigits <= "Z") ||
            (beforeDigits >= "a" && beforeDigits <= "z") ||
            beforeDigits === "_" ||
            beforeDigits === "$");
        if (!precededByAlpha) {
          out += ".";
          continue;
        }
      }
    }

    out += ch;
  }

  return out;
}

export function formatSyntaxSignature(signatureCanonical: string, sep: ArgSeparator): string {
  if (sep === ",") return signatureCanonical;
  return signatureCanonical.replace(/,\s*/g, "; ");
}

/**
 * Localizes canonical Excel formulas embedded inside Indonesian prose hints/instructions
 * (e.g. `Gunakan =XLOOKUP(A2, B2:B5, C2:C5)` or `Sintaks: LET(sub, B2*C2, sub*0.9)`)
 * without mutating ordinary Indonesian prose commas outside formulas.
 */
export function localizeEmbeddedFormulas(text: string, sep: ArgSeparator): string {
  if (!text || sep === ",") return text;
  if (text.trim().startsWith("=")) return canonicalToLocalized(text, sep);

  let out = "";
  let i = 0;

  while (i < text.length) {
    const ch = text[i];
    const prev = i > 0 ? text[i - 1] : "";

    // Case 1: Inline formula starting with '=' (e.g., =SUM(A1,B1), =-PMT($F$2/12, C2*12, B2))
    const canStartFormula =
      ch === "=" &&
      (i === 0 || /[\s`("':]/.test(prev)) &&
      i + 1 < text.length &&
      /[A-Za-z0-9_($\-❬]/.test(text[i + 1]);

    if (canStartFormula) {
      let j = i + 1;
      let parenDepth = 0;
      let inStr = false;
      let inPlaceholder = false;

      while (j < text.length) {
        const c = text[j];
        if (inStr) {
          if (c === '"') {
            if (text[j + 1] === '"') {
              j += 2;
              continue;
            }
            inStr = false;
          }
          j++;
          continue;
        }
        if (inPlaceholder) {
          if (c === "❭") inPlaceholder = false;
          j++;
          continue;
        }
        if (c === '"') {
          inStr = true;
          j++;
          continue;
        }
        if (c === "❬") {
          inPlaceholder = true;
          j++;
          continue;
        }
        if (c === "(") {
          parenDepth++;
          j++;
          continue;
        }
        if (c === ")") {
          if (parenDepth === 0) break;
          parenDepth--;
          j++;
          continue;
        }
        if (c === "`" || c === "\n") break;

        // At top-level (parenDepth === 0), stop on sentence-ending period or whitespace leading into prose
        if (parenDepth === 0) {
          if (c === "." && (j + 1 >= text.length || /\s/.test(text[j + 1]))) break;
          if (/\s/.test(c)) {
            // Allow spaces inside top-level formula only around operators (+-*/^&=<>), otherwise prose starts
            let k = j;
            while (k < text.length && /\s/.test(text[k])) k++;
            const nextNonWs = text[k] ?? "";
            const prevNonWs = text[j - 1] ?? "";
            const opChars = "+-*/^&=<>,";
            if (!opChars.includes(nextNonWs) && !opChars.includes(prevNonWs)) {
              break;
            }
          }
        }
        j++;
      }

      const span = text.slice(i, j);
      out += canonicalToLocalized(span, sep);
      i = j;
      continue;
    }

    // Case 2: Standalone function call syntax without leading '=' (e.g., LET(a, b, c), IF(x>0, 0.1, 0))
    const fnCallMatch = /^([A-Z][A-Z0-9_.]{1,20})\(/.exec(text.slice(i));
    if (fnCallMatch && (i === 0 || /[\s`("':-]/.test(prev))) {
      let j = i + fnCallMatch[0].length;
      let parenDepth = 1;
      let inStr = false;
      while (j < text.length && parenDepth > 0) {
        const c = text[j];
        if (inStr) {
          if (c === '"') {
            if (text[j + 1] === '"') {
              j += 2;
              continue;
            }
            inStr = false;
          }
        } else if (c === '"') {
          inStr = true;
        } else if (c === "(") {
          parenDepth++;
        } else if (c === ")") {
          parenDepth--;
        }
        j++;
      }
      if (parenDepth === 0) {
        const span = text.slice(i, j);
        out += canonicalToLocalized(`=${span}`, sep).slice(1);
        i = j;
        continue;
      }
    }

    out += ch;
    i++;
  }

  return out;
}
