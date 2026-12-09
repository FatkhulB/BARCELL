"use client";

import React, { useEffect, useState } from "react";
import type { FormulaReferenceSpan } from "@/lib/engine/types";

interface ConnectorPath {
  id: string;
  d: string;
  colorVar: string;
  dashArray: string;
  badgeX: number;
  badgeY: number;
  slot: number;
  label: string;
  isDependent?: boolean;
}

const REF_COLOR_VARS: Record<number, string> = {
  1: "var(--color-ref-1)",
  2: "var(--color-ref-2)",
  3: "var(--color-ref-3)",
  4: "var(--color-ref-4)",
  5: "var(--color-ref-5)",
  6: "var(--color-ref-6)",
};

const REF_DASH_PATTERNS: Record<number, string> = {
  1: "",
  2: "6 3",
  3: "2 2",
  4: "8 3 2 3",
  5: "4 4",
  6: "10 2 2 2",
};

interface SvgDataFlowOverlayProps {
  containerRef: React.RefObject<HTMLDivElement | null>;
  activeSheet: string;
  activeCell: string;
  references: FormulaReferenceSpan[];
  overflowCount: number;
  dependents?: Array<{ sheet: string; address: string }>;
  showDependents?: boolean;
  revision: number;
}

export function SvgDataFlowOverlay({
  containerRef,
  activeSheet,
  activeCell,
  references,
  overflowCount,
  dependents = [],
  showDependents = false,
  revision,
}: SvgDataFlowOverlayProps) {
  const [paths, setPaths] = useState<ConnectorPath[]>([]);
  const [svgSize, setSvgSize] = useState({ width: 0, height: 0 });
  const [crossSheetRefs, setCrossSheetRefs] = useState<FormulaReferenceSpan[]>([]);
  const [layoutTick, setLayoutTick] = useState(0);

  // Re-measure connectors whenever split-screen panel or window resizes
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const bump = () => setLayoutTick((t) => t + 1);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(bump) : null;
    ro?.observe(container);
    window.addEventListener("resize", bump);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", bump);
    };
  }, [containerRef]);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      const container = containerRef.current;
      if (!container) return;

      const cRect = container.getBoundingClientRect();
      setSvgSize({
        width: container.scrollWidth,
        height: container.scrollHeight,
      });

      const getBox = (addr: string) => {
        const el = container.querySelector<HTMLElement>(`[data-cell-addr="${addr}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return {
          left: r.left - cRect.left + container.scrollLeft,
          top: r.top - cRect.top + container.scrollTop,
          right: r.right - cRect.left + container.scrollLeft,
          bottom: r.bottom - cRect.top + container.scrollTop,
          cx: r.left - cRect.left + container.scrollLeft + r.width / 2,
          cy: r.top - cRect.top + container.scrollTop + r.height / 2,
        };
      };

      const targetBox = getBox(activeCell);
      if (!targetBox) {
        setPaths([]);
        return;
      }

      const nextPaths: ConnectorPath[] = [];
      const otherSheet: FormulaReferenceSpan[] = [];

      // Deduplicate by slot for crisp visual flow
      const seenSlots = new Set<number>();

      if (!showDependents) {
        for (const ref of references) {
          if (seenSlots.has(ref.slot)) continue;
          seenSlots.add(ref.slot);

          if (ref.sheet !== activeSheet) {
            otherSheet.push(ref);
            continue;
          }

          const startBox = getBox(ref.start);
          const endBox = getBox(ref.end) ?? startBox;
          if (!startBox || !endBox) continue;

          const srcX = (startBox.left + endBox.right) / 2;
          const srcY = (startBox.top + endBox.bottom) / 2;
          const dstX = targetBox.cx;
          const dstY = targetBox.cy;

          // Smooth curved bezier offset by slot so overlapping arcs separate nicely
          const midX = (srcX + dstX) / 2;
          const midY = (srcY + dstY) / 2;
          const bend = (ref.slot % 2 === 0 ? 1 : -1) * (18 + ref.slot * 5);
          const ctrlX = midX + (Math.abs(dstY - srcY) > 20 ? bend : 0);
          const ctrlY = midY + (Math.abs(dstX - srcX) > 20 ? bend : -22);

          nextPaths.push({
            id: `prec-${ref.slot}-${ref.ref}`,
            d: `M ${srcX} ${srcY} Q ${ctrlX} ${ctrlY} ${dstX} ${dstY}`,
            colorVar: REF_COLOR_VARS[ref.slot] ?? "var(--color-ref-1)",
            dashArray: REF_DASH_PATTERNS[ref.slot] ?? "",
            badgeX: (srcX + ctrlX) / 2,
            badgeY: (srcY + ctrlY) / 2,
            slot: ref.slot,
            label: `[${ref.slot}]`,
          });
        }
      } else {
        dependents.slice(0, 6).forEach((dep, idx) => {
          if (dep.sheet !== activeSheet) return;
          const depBox = getBox(dep.address);
          if (!depBox) return;
          const slot = ((idx % 6) + 1) as 1 | 2 | 3 | 4 | 5 | 6;
          const midX = (targetBox.cx + depBox.cx) / 2;
          const midY = (targetBox.cy + depBox.cy) / 2 - 20;
          nextPaths.push({
            id: `dep-${dep.address}`,
            d: `M ${targetBox.cx} ${targetBox.cy} Q ${midX} ${midY} ${depBox.cx} ${depBox.cy}`,
            colorVar: REF_COLOR_VARS[slot],
            dashArray: REF_DASH_PATTERNS[slot],
            badgeX: midX,
            badgeY: midY,
            slot,
            label: `→`,
            isDependent: true,
          });
        });
      }

      setCrossSheetRefs(otherSheet);
      setPaths(nextPaths);
    });

    return () => cancelAnimationFrame(raf);
  }, [activeCell, activeSheet, containerRef, dependents, layoutTick, references, revision, showDependents]);

  return (
    <>
      <svg
        aria-hidden="true"
        width={svgSize.width}
        height={svgSize.height}
        className="pointer-events-none absolute top-0 left-0 z-20 overflow-visible"
      >
        <defs>
          {[1, 2, 3, 4, 5, 6].map((slot) => (
            <marker
              key={slot}
              id={`barcell-arrow-${slot}`}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill={REF_COLOR_VARS[slot]} />
            </marker>
          ))}
        </defs>

        {paths.map((p) => (
          <g key={p.id}>
            <path
              d={p.d}
              fill="none"
              stroke={p.colorVar}
              strokeWidth="2.2"
              strokeOpacity="0.85"
              strokeDasharray={p.dashArray || "6 4"}
              markerEnd={`url(#barcell-arrow-${p.slot})`}
              className="connector-flow"
            />
            <circle cx={p.badgeX} cy={p.badgeY} r="9" fill={p.colorVar} />
            <text
              x={p.badgeX}
              y={p.badgeY + 3.5}
              textAnchor="middle"
              fontSize="9"
              fontWeight="700"
              fill="#FFFFFF"
              className="tabular-cell"
            >
              {p.isDependent ? "→" : p.slot}
            </text>
          </g>
        ))}
      </svg>

      {/* Cross-sheet & overflow indicator pills */}
      {(crossSheetRefs.length > 0 || overflowCount > 0) && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-2 bottom-2 z-30 flex flex-wrap gap-1.5"
        >
          {crossSheetRefs.map((r) => (
            <span
              key={r.ref}
              className="tabular-cell rounded-full border bg-[var(--color-card)]/95 px-2 py-0.5 text-[11px] font-semibold shadow-sm"
              style={{
                borderColor: REF_COLOR_VARS[r.slot],
                color: REF_COLOR_VARS[r.slot],
              }}
            >
              [{r.slot}] {r.ref} (lintas sheet)
            </span>
          ))}
          {overflowCount > 0 && (
            <span className="tabular-cell rounded-full border border-[var(--color-border)] bg-[var(--color-card)]/95 px-2 py-0.5 text-[11px] font-semibold text-[var(--color-muted-foreground)] shadow-sm">
              +{overflowCount} referensi lainnya
            </span>
          )}
        </div>
      )}
    </>
  );
}
