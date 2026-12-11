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

          const boxLeft = Math.min(startBox.left, endBox.left);
          const boxRight = Math.max(startBox.right, endBox.right);
          const boxTop = Math.min(startBox.top, endBox.top);
          const boxBottom = Math.max(startBox.bottom, endBox.bottom);
          const srcCx = (boxLeft + boxRight) / 2;
          const srcCy = (boxTop + boxBottom) / 2;
          const sameColumn = Math.abs(targetBox.cx - srcCx) < 42;

          let srcX: number;
          let srcY: number;
          let dstX: number;
          let dstY: number;
          let ctrlX: number;
          let ctrlY: number;

          if (sameColumn) {
            // Route along left lane of the column so numbers/labels stay completely unobscured
            srcX = boxLeft + 12;
            srcY = srcCy;
            dstX = targetBox.left + 12;
            dstY = targetBox.cy;
            const laneShift = 18 + ref.slot * 7;
            ctrlX = Math.max(46, Math.min(srcX, dstX) - laneShift);
            ctrlY = (srcY + dstY) / 2;
          } else {
            const goingRight = targetBox.cx >= srcCx;
            srcX = goingRight ? boxRight - 4 : boxLeft + 4;
            srcY = srcCy;
            dstX = goingRight ? targetBox.left + 3 : targetBox.right - 3;
            dstY = targetBox.cy;
            const midX = (srcX + dstX) / 2;
            const midY = (srcY + dstY) / 2;
            const bend = (ref.slot % 2 === 0 ? 1 : -1) * (16 + ref.slot * 4);
            ctrlX = midX + (Math.abs(dstY - srcY) > 20 ? bend : 0);
            ctrlY = midY + (Math.abs(dstX - srcX) > 20 ? bend : -20);
          }

          // Quadratic Bezier point at t=0.5 sits cleanly along the arc rather than on text
          const badgeX = 0.25 * srcX + 0.5 * ctrlX + 0.25 * dstX;
          const badgeY = 0.25 * srcY + 0.5 * ctrlY + 0.25 * dstY;

          nextPaths.push({
            id: `prec-${ref.slot}-${ref.ref}`,
            d: `M ${srcX} ${srcY} Q ${ctrlX} ${ctrlY} ${dstX} ${dstY}`,
            colorVar: REF_COLOR_VARS[ref.slot] ?? "var(--color-ref-1)",
            dashArray: REF_DASH_PATTERNS[ref.slot] ?? "",
            badgeX,
            badgeY,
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
        className="pointer-events-none absolute top-0 left-0 z-[12] overflow-visible"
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
            <circle
              cx={p.badgeX}
              cy={p.badgeY}
              r="7.5"
              fill={p.colorVar}
              fillOpacity="0.94"
              stroke="#FFFFFF"
              strokeWidth="1.5"
            />
            <text
              x={p.badgeX}
              y={p.badgeY + 3}
              textAnchor="middle"
              fontSize="8"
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
          className="pointer-events-none absolute bottom-2 left-12 z-[15] flex flex-wrap gap-1.5"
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
