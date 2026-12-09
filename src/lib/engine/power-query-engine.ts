export type PowerQueryRow = Record<string, string | number | null>;

export interface PowerQueryTable {
  columns: string[];
  rows: PowerQueryRow[];
}

export type PowerQueryStep =
  | { id: string; type: "remove_top_rows"; count: number; label?: string }
  | { id: string; type: "promote_headers"; label?: string }
  | { id: string; type: "trim_clean"; columns?: string[]; label?: string }
  | { id: string; type: "remove_duplicates"; columns?: string[]; label?: string }
  | { id: string; type: "fill_down"; column: string; label?: string }
  | {
      id: string;
      type: "filter_rows";
      column: string;
      operator: "not_empty" | "equals" | "not_equals" | "gt" | "contains";
      value?: string | number;
      label?: string;
    }
  | {
      id: string;
      type: "replace_values";
      column: string;
      find: string;
      replace: string;
      label?: string;
    }
  | {
      id: string;
      type: "split_column";
      column: string;
      delimiter: string;
      newColumns: [string, string];
      label?: string;
    }
  | { id: string; type: "remove_columns"; columns: string[]; label?: string }
  | {
      id: string;
      type: "unpivot_columns";
      idColumns: string[];
      attributeName: string;
      valueName: string;
      label?: string;
    }
  | {
      id: string;
      type: "group_by";
      groupColumn: string;
      valueColumn: string;
      agg: "sum" | "count" | "avg";
      outputColumn: string;
      label?: string;
    }
  | {
      id: string;
      type: "sort_rows";
      column: string;
      direction: "asc" | "desc";
      label?: string;
    }
  | {
      id: string;
      type: "change_type_number";
      column: string;
      label?: string;
    };

function cloneTable(t: PowerQueryTable): PowerQueryTable {
  return {
    columns: [...t.columns],
    rows: t.rows.map((r) => ({ ...r })),
  };
}

export function applyPowerQueryStep(
  input: PowerQueryTable,
  step: PowerQueryStep
): PowerQueryTable {
  const table = cloneTable(input);

  switch (step.type) {
    case "remove_top_rows": {
      return {
        columns: table.columns,
        rows: table.rows.slice(Math.max(0, step.count)),
      };
    }

    case "promote_headers": {
      if (table.rows.length === 0) return table;
      const firstRow = table.rows[0];
      const newCols = table.columns.map((oldCol, idx) => {
        const candidate = String(firstRow[oldCol] ?? "").trim();
        return candidate || `Column${idx + 1}`;
      });
      const newRows = table.rows.slice(1).map((r) => {
        const next: PowerQueryRow = {};
        table.columns.forEach((oldCol, idx) => {
          next[newCols[idx]] = r[oldCol] ?? null;
        });
        return next;
      });
      return { columns: newCols, rows: newRows };
    }

    case "trim_clean": {
      const targetCols = step.columns?.length ? step.columns : table.columns;
      return {
        columns: table.columns,
        rows: table.rows.map((r) => {
          const next = { ...r };
          for (const col of targetCols) {
            const v = next[col];
            if (typeof v === "string") {
              next[col] = v
                .replace(/[\u0000-\u001F\u007F]/g, "")
                .trim()
                .replace(/\s+/g, " ");
            }
          }
          return next;
        }),
      };
    }

    case "remove_duplicates": {
      const keys = step.columns?.length ? step.columns : table.columns;
      const seen = new Set<string>();
      const out: PowerQueryRow[] = [];
      for (const r of table.rows) {
        const sig = JSON.stringify(keys.map((k) => r[k] ?? null));
        if (!seen.has(sig)) {
          seen.add(sig);
          out.push(r);
        }
      }
      return { columns: table.columns, rows: out };
    }

    case "fill_down": {
      let lastVal: string | number | null = null;
      const out = table.rows.map((r) => {
        const next = { ...r };
        const cur = next[step.column];
        if (cur !== null && cur !== undefined && String(cur).trim() !== "") {
          lastVal = cur;
        } else if (lastVal !== null) {
          next[step.column] = lastVal;
        }
        return next;
      });
      return { columns: table.columns, rows: out };
    }

    case "filter_rows": {
      const out = table.rows.filter((r) => {
        const v = r[step.column];
        if (step.operator === "not_empty") {
          return v !== null && v !== undefined && String(v).trim() !== "";
        }
        if (step.operator === "equals") {
          return String(v ?? "").toLowerCase() === String(step.value ?? "").toLowerCase();
        }
        if (step.operator === "not_equals") {
          return String(v ?? "").toLowerCase() !== String(step.value ?? "").toLowerCase();
        }
        if (step.operator === "contains") {
          return String(v ?? "").toLowerCase().includes(String(step.value ?? "").toLowerCase());
        }
        if (step.operator === "gt") {
          return Number(v) > Number(step.value ?? 0);
        }
        return true;
      });
      return { columns: table.columns, rows: out };
    }

    case "replace_values": {
      const out = table.rows.map((r) => {
        const next = { ...r };
        const cur = next[step.column];
        if (typeof cur === "string") {
          next[step.column] = cur.split(step.find).join(step.replace);
        }
        return next;
      });
      return { columns: table.columns, rows: out };
    }

    case "change_type_number": {
      const out = table.rows.map((r) => {
        const next = { ...r };
        const cur = next[step.column];
        if (typeof cur === "string") {
          const cleaned = cur.replace(/[^0-9.-]/g, "");
          const n = Number(cleaned);
          next[step.column] = Number.isFinite(n) && cleaned !== "" ? n : null;
        }
        return next;
      });
      return { columns: table.columns, rows: out };
    }

    case "split_column": {
      const idx = table.columns.indexOf(step.column);
      if (idx === -1) return table;
      const newCols = [
        ...table.columns.slice(0, idx),
        step.newColumns[0],
        step.newColumns[1],
        ...table.columns.slice(idx + 1),
      ];
      const newRows = table.rows.map((r) => {
        const parts = String(r[step.column] ?? "").split(step.delimiter);
        const next: PowerQueryRow = {};
        for (const col of newCols) {
          if (col === step.newColumns[0]) next[col] = (parts[0] ?? "").trim();
          else if (col === step.newColumns[1]) next[col] = (parts.slice(1).join(step.delimiter) ?? "").trim();
          else next[col] = r[col] ?? null;
        }
        return next;
      });
      return { columns: newCols, rows: newRows };
    }

    case "remove_columns": {
      const drop = new Set(step.columns);
      const newCols = table.columns.filter((c) => !drop.has(c));
      const newRows = table.rows.map((r) => {
        const next: PowerQueryRow = {};
        for (const c of newCols) next[c] = r[c] ?? null;
        return next;
      });
      return { columns: newCols, rows: newRows };
    }

    case "unpivot_columns": {
      const idSet = new Set(step.idColumns);
      const valueCols = table.columns.filter((c) => !idSet.has(c));
      const newCols = [...step.idColumns, step.attributeName, step.valueName];
      const newRows: PowerQueryRow[] = [];
      for (const r of table.rows) {
        for (const vc of valueCols) {
          const next: PowerQueryRow = {};
          for (const idc of step.idColumns) next[idc] = r[idc] ?? null;
          next[step.attributeName] = vc;
          next[step.valueName] = r[vc] ?? null;
          newRows.push(next);
        }
      }
      return { columns: newCols, rows: newRows };
    }

    case "group_by": {
      const map = new Map<string, number[]>();
      for (const r of table.rows) {
        const k = String(r[step.groupColumn] ?? "(Kosong)");
        const num = Number(r[step.valueColumn]);
        const arr = map.get(k) ?? [];
        if (Number.isFinite(num)) arr.push(num);
        else arr.push(0);
        map.set(k, arr);
      }
      const newCols = [step.groupColumn, step.outputColumn];
      const newRows: PowerQueryRow[] = [];
      for (const [k, nums] of map.entries()) {
        let aggVal = 0;
        if (step.agg === "count") aggVal = nums.length;
        else if (step.agg === "sum") aggVal = nums.reduce((a, b) => a + b, 0);
        else if (step.agg === "avg") aggVal = nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0;
        newRows.push({
          [step.groupColumn]: k,
          [step.outputColumn]: Math.round(aggVal * 100) / 100,
        });
      }
      return { columns: newCols, rows: newRows };
    }

    case "sort_rows": {
      const dir = step.direction === "desc" ? -1 : 1;
      const sorted = [...table.rows].sort((a, b) => {
        const va = a[step.column];
        const vb = b[step.column];
        if (typeof va === "number" && typeof vb === "number") return (va - vb) * dir;
        return String(va ?? "").localeCompare(String(vb ?? "")) * dir;
      });
      return { columns: table.columns, rows: sorted };
    }
  }
}

export function runPowerQueryPipeline(
  source: PowerQueryTable,
  steps: PowerQueryStep[],
  upToStepIndex?: number
): PowerQueryTable {
  const limit =
    upToStepIndex === undefined
      ? steps.length
      : Math.max(0, Math.min(steps.length, upToStepIndex + 1));
  let cur = cloneTable(source);
  for (let i = 0; i < limit; i++) {
    cur = applyPowerQueryStep(cur, steps[i]);
  }
  return cur;
}

export function generatePowerQueryMCode(
  sourceName: string,
  steps: PowerQueryStep[]
): string {
  const sourceComma = steps.length > 0 ? "," : "";
  const lines: string[] = [
    "let",
    `    Source = Excel.CurrentWorkbook(){[Name="${sourceName}"]}[Content]${sourceComma}`,
  ];
  let prevVar = "Source";

  steps.forEach((step, idx) => {
    const varName = `#"Step ${idx + 1} - ${step.type}"`;
    let expr = prevVar;
    switch (step.type) {
      case "remove_top_rows":
        expr = `Table.Skip(${prevVar}, ${step.count})`;
        break;
      case "promote_headers":
        expr = `Table.PromoteHeaders(${prevVar}, [PromoteAllScalars=true])`;
        break;
      case "trim_clean":
        expr = `Table.TransformColumns(${prevVar}, {}, Text.Trim)`;
        break;
      case "remove_duplicates":
        expr = step.columns?.length
          ? `Table.Distinct(${prevVar}, {${step.columns.map((c) => `"${c}"`).join(", ")}})`
          : `Table.Distinct(${prevVar})`;
        break;
      case "fill_down":
        expr = `Table.FillDown(${prevVar}, {"${step.column}"})`;
        break;
      case "filter_rows": {
        const valLiteral =
          typeof step.value === "number"
            ? String(step.value)
            : `"${String(step.value ?? "").replace(/"/g, '""')}"`;
        if (step.operator === "not_empty") {
          expr = `Table.SelectRows(${prevVar}, each [${step.column}] <> null and [${step.column}] <> "")`;
        } else if (step.operator === "equals") {
          expr = `Table.SelectRows(${prevVar}, each [${step.column}] = ${valLiteral})`;
        } else if (step.operator === "not_equals") {
          expr = `Table.SelectRows(${prevVar}, each [${step.column}] <> ${valLiteral})`;
        } else if (step.operator === "gt") {
          expr = `Table.SelectRows(${prevVar}, each [${step.column}] > ${Number(step.value ?? 0)})`;
        } else if (step.operator === "contains") {
          expr = `Table.SelectRows(${prevVar}, each Text.Contains(Text.From([${step.column}]), ${valLiteral}))`;
        }
        break;
      }
      case "replace_values":
        expr = `Table.ReplaceValue(${prevVar}, "${step.find}", "${step.replace}", Replacer.ReplaceText, {"${step.column}"})`;
        break;
      case "change_type_number":
        expr = `Table.TransformColumnTypes(${prevVar}, {{"${step.column}", type number}})`;
        break;
      case "split_column":
        expr = `Table.SplitColumn(${prevVar}, "${step.column}", Splitter.SplitTextByDelimiter("${step.delimiter}", QuoteStyle.Csv), {"${step.newColumns[0]}", "${step.newColumns[1]}"})`;
        break;
      case "remove_columns":
        expr = `Table.RemoveColumns(${prevVar}, {${step.columns.map((c) => `"${c}"`).join(", ")}})`;
        break;
      case "unpivot_columns":
        expr = `Table.UnpivotOtherColumns(${prevVar}, {${step.idColumns.map((c) => `"${c}"`).join(", ")}}, "${step.attributeName}", "${step.valueName}")`;
        break;
      case "group_by":
        expr = `Table.Group(${prevVar}, {"${step.groupColumn}"}, {{"${step.outputColumn}", each List.${step.agg === "sum" ? "Sum" : step.agg === "avg" ? "Average" : "Count"}([${step.valueColumn}]), type number}})`;
        break;
      case "sort_rows":
        expr = `Table.Sort(${prevVar}, {{"${step.column}", Order.${step.direction === "desc" ? "Descending" : "Ascending"}}})`;
        break;
    }
    const comma = idx < steps.length - 1 ? "," : "";
    lines.push(`    ${varName} = ${expr}${comma}`);
    prevVar = varName;
  });

  lines.push("in", `    ${prevVar}`);
  return lines.join("\n");
}
