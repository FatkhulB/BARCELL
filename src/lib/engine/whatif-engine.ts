export interface GoalSeekResult {
  converged: boolean;
  solutionX: number;
  achievedY: number;
  iterations: number;
  history: Array<{ iter: number; x: number; y: number }>;
}

/**
 * Numerical Goal Seek solver (secant + bounded step damping) mirroring Excel's What-If Goal Seek.
 */
export function solveGoalSeek(
  fn: (x: number) => number,
  targetY: number,
  initialGuess: number,
  tolerance = 1e-4,
  maxIterations = 80
): GoalSeekResult {
  let x0 = initialGuess;
  let x1 = initialGuess === 0 ? 1 : initialGuess * 1.05;
  let y0 = fn(x0);
  let y1 = fn(x1);
  const history: Array<{ iter: number; x: number; y: number }> = [
    { iter: 0, x: x0, y: y0 },
  ];

  for (let i = 1; i <= maxIterations; i++) {
    const err1 = y1 - targetY;
    history.push({ iter: i, x: x1, y: y1 });
    if (Math.abs(err1) <= tolerance) {
      return {
        converged: true,
        solutionX: x1,
        achievedY: y1,
        iterations: i,
        history,
      };
    }

    const denom = y1 - y0;
    if (Math.abs(denom) < 1e-12) {
      x1 = x1 + 1;
      y1 = fn(x1);
      continue;
    }

    const nextX = x1 - (err1 * (x1 - x0)) / denom;
    x0 = x1;
    y0 = y1;
    x1 = nextX;
    y1 = fn(x1);
  }

  return {
    converged: Math.abs(y1 - targetY) <= tolerance,
    solutionX: x1,
    achievedY: y1,
    iterations: maxIterations,
    history,
  };
}

export function calcMonthlyPmt(
  annualRate: number,
  years: number,
  principal: number
): number {
  const r = annualRate / 12;
  const n = years * 12;
  if (n <= 0) return 0;
  if (r === 0) return principal / n;
  const pvif = Math.pow(1 + r, n);
  return (principal * r * pvif) / (pvif - 1);
}

export interface SensitivityGridResult {
  rowValues: number[];
  colValues: number[];
  matrix: number[][];
  min: number;
  max: number;
}

/**
 * Generates a 2-variable What-If Data Table matrix (e.g., Interest Rate x Tenor or Price x Volume).
 */
export function buildSensitivityTable(
  rowValues: number[],
  colValues: number[],
  evaluator: (rowVal: number, colVal: number) => number
): SensitivityGridResult {
  let min = Infinity;
  let max = -Infinity;
  const matrix = rowValues.map((rv) =>
    colValues.map((cv) => {
      const val = evaluator(rv, cv);
      if (val < min) min = val;
      if (val > max) max = val;
      return val;
    })
  );
  return {
    rowValues,
    colValues,
    matrix,
    min: Number.isFinite(min) ? min : 0,
    max: Number.isFinite(max) ? max : 0,
  };
}
