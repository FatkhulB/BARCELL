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
