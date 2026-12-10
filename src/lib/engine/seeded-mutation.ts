import { cloneWorkbook } from "./grader";
import type { WorkbookSnapshot } from "./types";

function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Deterministic PRNG (mulberry32) used to mutate Personal Readiness Mock Exam datasets
 * so every exam run gives fresh numbers while remaining 100% reproducible by seed.
 */
export function createSeededRng(seed: string): () => number {
  let a = hashSeed(seed);
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface MutatedExamTask {
  workbook: WorkbookSnapshot;
  scaleFactor: number;
  seed: string;
}

/**
 * Mutates numeric input cells (non-header, non-formula) in a workbook using a deterministic seed.
 * Rounding preserves clean Indonesian business increments (Rp 500 or integers).
 */
export function mutateExamWorkbook(
  base: WorkbookSnapshot,
  seed: string,
  excludeCells: Set<string> = new Set()
): MutatedExamTask {
  const rng = createSeededRng(seed);
  const scaleFactor = 0.85 + rng() * 0.35; // [0.85, 1.20]
  const copy = cloneWorkbook(base);

  for (const sheet of copy.sheets) {
    for (const [addr, cell] of Object.entries(sheet.cells)) {
      if (cell.header || excludeCells.has(addr) || excludeCells.has(`${sheet.name}!${addr}`)) {
        continue;
      }
      if (typeof cell.raw !== "number") continue;

      const jitter = 0.92 + rng() * 0.16;
      const rawScaled = cell.raw * scaleFactor * jitter;

      if (cell.format === "date" && cell.raw > 20000) {
        // Shift Excel date serial numbers by a realistic window (±28 days) instead of multiplying
        const dayDelta = Math.round((rng() - 0.5) * 56) || 7;
        cell.raw = Math.max(1, Math.round(cell.raw + dayDelta));
      } else if (cell.format === "currency_idr" && Math.abs(cell.raw) >= 1000) {
        const sign = cell.raw < 0 ? -1 : 1;
        cell.raw = sign * Math.max(500, Math.round(Math.abs(rawScaled) / 500) * 500);
      } else if (cell.format === "percent") {
        // Keep realistic percentages cleanly rounded to 1%
        cell.raw = Math.max(0.02, Math.min(0.35, Math.round(cell.raw * (0.9 + rng() * 0.2) * 100) / 100));
      } else if (Number.isInteger(cell.raw) && cell.raw > 0) {
        cell.raw = Math.max(1, Math.round(rawScaled));
      } else if (Number.isInteger(cell.raw) && cell.raw < 0) {
        cell.raw = -Math.max(1, Math.round(Math.abs(rawScaled)));
      }
    }
  }

  return { workbook: copy, scaleFactor, seed };
}
