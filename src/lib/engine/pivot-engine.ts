export type PivotAgg = "sum" | "count" | "avg" | "min" | "max" | "distinct_count";
export type PivotShowAs = "normal" | "pct_grand" | "pct_row" | "pct_col" | "running_total";

export interface PivotValueSpec {
  field: string;
  agg: PivotAgg;
  showAs: PivotShowAs;
  label?: string;
}

export interface PivotConfig {
  rows: string[];
  columns: string[];
  values: PivotValueSpec[];
  filters: Record<string, string[]>; // field -> allowed string values (empty = all)
}

export type TabularRow = Record<string, string | number | boolean | null>;

export interface PivotResult {
  rowHeaders: string[];
  colHeaders: string[];
  matrix: number[][]; // [rowIdx][colIdx]
  rowTotals: number[];
  colTotals: number[];
  grandTotal: number;
  filteredRowCount: number;
  chartSeries: Array<{ label: string; value: number }>;
  displayFormat: "number" | "percent";
}

function aggregateValues(items: TabularRow[], field: string, agg: PivotAgg): number {
  if (items.length === 0) return 0;
  if (agg === "count") return items.length;
  if (agg === "distinct_count") {
    return new Set(items.map((r) => String(r[field] ?? ""))).size;
  }
  const nums = items
    .map((r) => Number(r[field]))
    .filter((n) => Number.isFinite(n));
  if (nums.length === 0) return 0;
  if (agg === "sum") return nums.reduce((a, b) => a + b, 0);
  if (agg === "avg") return nums.reduce((a, b) => a + b, 0) / nums.length;
  if (agg === "min") return Math.min(...nums);
  if (agg === "max") return Math.max(...nums);
  return 0;
}

export function computePivotTable(
  dataset: TabularRow[],
  config: PivotConfig
): PivotResult {
  // 1. Apply slicers & filters
  const filtered = dataset.filter((row) => {
    for (const [field, allowed] of Object.entries(config.filters)) {
      if (allowed.length === 0) continue;
      if (!allowed.includes(String(row[field] ?? ""))) return false;
    }
    return true;
  });

  const activeVal: PivotValueSpec = config.values[0] ?? {
    field: Object.keys(dataset[0] ?? {})[0] ?? "",
    agg: "count",
    showAs: "normal",
  };

  const makeKey = (row: TabularRow, fields: string[]): string => {
    if (fields.length === 0) return "Total";
    return fields.map((f) => String(row[f] ?? "(Kosong)")).join(" / ");
  };

  const rowKeySet = new Set<string>();
  const colKeySet = new Set<string>();
  const buckets = new Map<string, TabularRow[]>();
  const rowBuckets = new Map<string, TabularRow[]>();
  const colBuckets = new Map<string, TabularRow[]>();

  for (const row of filtered) {
    const rk = makeKey(row, config.rows);
    const ck = makeKey(row, config.columns);
    rowKeySet.add(rk);
    colKeySet.add(ck);
    const bk = `${rk}|||${ck}`;
    const arr = buckets.get(bk);
    if (arr) arr.push(row);
    else buckets.set(bk, [row]);

    const rArr = rowBuckets.get(rk);
    if (rArr) rArr.push(row);
    else rowBuckets.set(rk, [row]);

    const cArr = colBuckets.get(ck);
    if (cArr) cArr.push(row);
    else colBuckets.set(ck, [row]);
  }

  const rowHeaders = Array.from(rowKeySet).sort((a, b) => a.localeCompare(b));
  const colHeaders = Array.from(colKeySet).sort((a, b) => a.localeCompare(b));

  const rawMatrix: number[][] = rowHeaders.map((rk) =>
    colHeaders.map((ck) => {
      const items = buckets.get(`${rk}|||${ck}`) ?? [];
      return aggregateValues(items, activeVal.field, activeVal.agg);
    })
  );

  // Aggregate underlying filtered buckets directly so avg / min / max / distinct_count totals are mathematically exact!
  const rowTotals = rowHeaders.map((rk) =>
    aggregateValues(rowBuckets.get(rk) ?? [], activeVal.field, activeVal.agg)
  );
  const colTotals = colHeaders.map((ck) =>
    aggregateValues(colBuckets.get(ck) ?? [], activeVal.field, activeVal.agg)
  );
  const grandTotal = aggregateValues(filtered, activeVal.field, activeVal.agg);

  // Sum-based denominators for % Show Values As calculations
  const rawRowSums = rawMatrix.map((r) => r.reduce((a, b) => a + b, 0));
  const rawColSums = colHeaders.map((_, ci) =>
    rawMatrix.reduce((acc, row) => acc + (row[ci] ?? 0), 0)
  );
  const rawGrandSum = rawRowSums.reduce((a, b) => a + b, 0);

  // Apply Show Values As
  let matrix = rawMatrix.map((r) => [...r]);
  let displayFormat: "number" | "percent" = "number";

  if (activeVal.showAs === "pct_grand") {
    displayFormat = "percent";
    matrix = rawMatrix.map((r) =>
      r.map((v) => (rawGrandSum === 0 ? 0 : v / rawGrandSum))
    );
  } else if (activeVal.showAs === "pct_row") {
    displayFormat = "percent";
    matrix = rawMatrix.map((r, ri) =>
      r.map((v) => (rawRowSums[ri] === 0 ? 0 : v / rawRowSums[ri]))
    );
  } else if (activeVal.showAs === "pct_col") {
    displayFormat = "percent";
    matrix = rawMatrix.map((r) =>
      r.map((v, ci) => (rawColSums[ci] === 0 ? 0 : v / rawColSums[ci]))
    );
  } else if (activeVal.showAs === "running_total") {
    matrix = rawMatrix.map((r) => [...r]);
    for (let ci = 0; ci < colHeaders.length; ci++) {
      let run = 0;
      for (let ri = 0; ri < rowHeaders.length; ri++) {
        run += rawMatrix[ri][ci];
        matrix[ri][ci] = run;
      }
    }
  }

  const chartSeries = rowHeaders.map((label, ri) => ({
    label,
    value:
      displayFormat === "percent"
        ? (rawRowSums[ri] / (rawGrandSum || 1)) * 100
        : rowTotals[ri],
  }));

  return {
    rowHeaders,
    colHeaders,
    matrix,
    rowTotals,
    colTotals,
    grandTotal,
    filteredRowCount: filtered.length,
    chartSeries,
    displayFormat,
  };
}
