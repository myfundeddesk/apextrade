'use client';

import React from 'react';
import { Info } from 'lucide-react';

export interface LayoutDef {
  id: string;
  count: number; // 1..8 charts
  label: string;
  cols: number;
  rows: number;
  templateCols?: string;
  areas: string[]; // CSS grid-template-areas rows using pane letters a..h
}

export interface LayoutSyncOptions {
  symbol: boolean;
  interval: boolean;
  crosshair: boolean;
  time: boolean;
  dateRange: boolean;
}

export const DEFAULT_SYNC_OPTIONS: LayoutSyncOptions = {
  symbol: false,
  interval: false,
  crosshair: true,
  time: false,
  dateRange: false,
};

// Complete 42-layout Exness / TradingView grid matrix (rows 1 through 8)
export const CHART_LAYOUTS: LayoutDef[] = [
  // Row 1 (1 layout)
  { id: '1', count: 1, label: 'Single chart', cols: 1, rows: 1, areas: ['a'] },

  // Row 2 (2 layouts)
  { id: '2-v', count: 2, label: '2 vertical', cols: 2, rows: 1, areas: ['a b'] },
  { id: '2-h', count: 2, label: '2 horizontal', cols: 1, rows: 2, areas: ['a', 'b'] },

  // Row 3 (6 layouts)
  { id: '3-cols', count: 3, label: '3 columns', cols: 3, rows: 1, areas: ['a b c'] },
  { id: '3-rows', count: 3, label: '3 rows', cols: 1, rows: 3, areas: ['a', 'b', 'c'] },
  { id: '3-l1-r2', count: 3, label: '1 left, 2 right', cols: 2, rows: 2, areas: ['a b', 'a c'] },
  { id: '3-l2-r1', count: 3, label: '2 left, 1 right', cols: 2, rows: 2, areas: ['a c', 'b c'] },
  { id: '3-t1-b2', count: 3, label: '1 top, 2 bottom', cols: 2, rows: 2, areas: ['a a', 'b c'] },
  { id: '3-t2-b1', count: 3, label: '2 top, 1 bottom', cols: 2, rows: 2, areas: ['a b', 'c c'] },

  // Row 4 (10 layouts)
  { id: '4', count: 4, label: '2×2 grid', cols: 2, rows: 2, areas: ['a b', 'c d'] },
  { id: '4-rows', count: 4, label: '4 rows', cols: 1, rows: 4, areas: ['a', 'b', 'c', 'd'] },
  { id: '4-cols', count: 4, label: '4 columns', cols: 4, rows: 1, areas: ['a b c d'] },
  { id: '4-l1-r3', count: 4, label: '1 left, 3 right', cols: 2, rows: 3, areas: ['a b', 'a c', 'a d'] },
  { id: '4-t1-b3', count: 4, label: '1 top, 3 bottom', cols: 3, rows: 2, areas: ['a a a', 'b c d'] },
  { id: '4-t3-b1', count: 4, label: '3 top, 1 bottom', cols: 3, rows: 2, areas: ['a b c', 'd d d'] },
  { id: '4-l3-r1', count: 4, label: '3 left, 1 right', cols: 2, rows: 3, areas: ['a d', 'b d', 'c d'] },
  { id: '4-l1-m2-r1', count: 4, label: '1 left, 1 top-right, 2 bottom-right', cols: 3, rows: 2, areas: ['a b b', 'a c d'] },
  { id: '4-t1-m2-b1', count: 4, label: '1 top, 2 middle, 1 bottom', cols: 2, rows: 3, areas: ['a a', 'b c', 'd d'] },
  { id: '4-t2-b2-split', count: 4, label: '2 top, 1 left-bot, 1 right-bot', cols: 3, rows: 2, areas: ['a b b', 'c c d'] },

  // Row 5 (10 layouts)
  { id: '5-l1-r2x2', count: 5, label: '1 left, 2×2 right', cols: 3, rows: 2, areas: ['a b c', 'a d e'] },
  { id: '5-cols', count: 5, label: '5 columns', cols: 5, rows: 1, areas: ['a b c d e'] },
  { id: '5-rows', count: 5, label: '5 rows', cols: 1, rows: 5, areas: ['a', 'b', 'c', 'd', 'e'] },
  { id: '5-t2-b3', count: 5, label: '2 top, 3 bottom', cols: 6, rows: 2, areas: ['a a a b b b', 'c c d d e e'] },
  { id: '5-t3-b2', count: 5, label: '3 top, 2 bottom', cols: 6, rows: 2, areas: ['a a b b c c', 'd d d e e e'] },
  { id: '5-l2-r3', count: 5, label: '2 left, 3 right', cols: 2, rows: 6, areas: ['a c', 'a c', 'a d', 'b d', 'b e', 'b e'] },
  { id: '5-l3-r2', count: 5, label: '3 left, 2 right', cols: 2, rows: 6, areas: ['a d', 'a d', 'b d', 'b e', 'c e', 'c e'] },
  { id: '5-t1-b4', count: 5, label: '1 top, 4 bottom', cols: 4, rows: 2, areas: ['a a a a', 'b c d e'] },
  { id: '5-t4-b1', count: 5, label: '4 top, 1 bottom', cols: 4, rows: 2, areas: ['a b c d', 'e e e e'] },
  { id: '5-2x2-r1', count: 5, label: '2×2 left, 1 right', cols: 3, rows: 2, areas: ['a b e', 'c d e'] },

  // Row 6 (6 layouts)
  { id: '6-3x2', count: 6, label: '3×2 grid', cols: 3, rows: 2, areas: ['a b c', 'd e f'] },
  { id: '6-2x3', count: 6, label: '2×3 grid', cols: 2, rows: 3, areas: ['a b', 'c d', 'e f'] },
  { id: '6-cols', count: 6, label: '6 columns', cols: 6, rows: 1, areas: ['a b c d e f'] },
  { id: '6-rows', count: 6, label: '6 rows', cols: 1, rows: 6, areas: ['a', 'b', 'c', 'd', 'e', 'f'] },
  { id: '6-l1-r5', count: 6, label: '1 left, 2+3 right', cols: 12, rows: 2, templateCols: '4fr 1fr 1fr 1fr 1fr 1fr 1fr', areas: ['a b b b c c c', 'a d d e e f f'] },
  { id: '6-t1-b5', count: 6, label: '1 top, 5 bottom', cols: 5, rows: 2, areas: ['a a a a a', 'b c d e f'] },

  // Row 7 (3 layouts)
  { id: '7-l1-r2x3', count: 7, label: '1 left, 3×2 right', cols: 4, rows: 2, areas: ['a b c d', 'a e f g'] },
  { id: '7-t3-b4', count: 7, label: '3 top, 4 bottom', cols: 12, rows: 2, areas: ['a a a a b b b b c c c c', 'd d d e e e f f f g g g'] },
  { id: '7-t1-b3x2', count: 7, label: '1 top, 3×2 bottom', cols: 3, rows: 3, areas: ['a a a', 'b c d', 'e f g'] },

  // Row 8 (4 layouts)
  { id: '8-4x2', count: 8, label: '4×2 grid', cols: 4, rows: 2, areas: ['a b c d', 'e f g h'] },
  { id: '8-2x4', count: 8, label: '2×4 grid', cols: 2, rows: 4, areas: ['a b', 'c d', 'e f', 'g h'] },
  { id: '8-cols', count: 8, label: '8 columns', cols: 8, rows: 1, areas: ['a b c d e f g h'] },
  { id: '8-rows', count: 8, label: '8 rows', cols: 1, rows: 8, areas: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] },
];

export const PANE_AREA_NAMES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;

export function getLayoutDef(id: string): LayoutDef {
  return CHART_LAYOUTS.find((l) => l.id === id) || CHART_LAYOUTS[0];
}

export function getLayoutGridStyle(layout: LayoutDef): React.CSSProperties {
  return {
    display: 'grid',
    gridTemplateColumns: layout.templateCols || `repeat(${layout.cols}, minmax(0, 1fr))`,
    gridTemplateRows: `repeat(${layout.rows}, minmax(0, 1fr))`,
    gridTemplateAreas: layout.areas.map((r) => `"${r}"`).join(' '),
  };
}

function LayoutSchematicIcon({
  layout,
  active,
}: {
  layout: LayoutDef;
  active: boolean;
}) {
  const letters = PANE_AREA_NAMES.slice(0, layout.count);
  return (
    <span
      style={{
        display: 'grid',
        gridTemplateColumns: layout.templateCols || `repeat(${layout.cols}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${layout.rows}, minmax(0, 1fr))`,
        gridTemplateAreas: layout.areas.map((r) => `"${r}"`).join(' '),
        gap: '1px',
      }}
      className="w-[18px] h-[16px] shrink-0"
    >
      {letters.map((letter) => (
        <span
          key={letter}
          style={{ gridArea: letter }}
          className={`rounded-[1px] border transition-colors ${
            active
              ? 'border-[#947840] bg-[#947840]/20 dark:border-[#D8BE86] dark:bg-[#C8AC70]/25'
              : 'border-[#7C776D]/75 dark:border-[#9E9A90]/65 bg-transparent group-hover/lay:border-[#171614] dark:group-hover/lay:border-[#F4F2EC]'
          }`}
        />
      ))}
    </span>
  );
}

const SYNC_ITEMS: {
  key: keyof LayoutSyncOptions;
  label: string;
  tip: string;
}[] = [
  { key: 'symbol', label: 'Symbol', tip: 'Changing symbol updates every pane in this layout' },
  { key: 'interval', label: 'Interval', tip: 'Changing timeframe updates every pane in this layout' },
  { key: 'crosshair', label: 'Crosshair', tip: 'Sync hovered time cursor across all visible charts' },
  { key: 'time', label: 'Time', tip: 'Scroll charts together to the same time window' },
  { key: 'dateRange', label: 'Date range', tip: 'Mirror the exact visible date range across panes' },
];

export function LayoutPickerPopover({
  layoutId,
  sync,
  onSelectLayout,
  onToggleSync,
}: {
  layoutId: string;
  sync: LayoutSyncOptions;
  onSelectLayout: (id: string) => void;
  onToggleSync: (key: keyof LayoutSyncOptions) => void;
}) {
  const rows = [1, 2, 3, 4, 5, 6, 7, 8];

  return (
    <div className="px-3 py-2 w-[312px] max-w-[calc(100vw-20px)] text-[#171614] dark:text-[#F4F2EC]">
      {/* Rows 1..8 */}
      <div className="divide-y divide-[#E2DDD2]/80 dark:divide-[#24242C]">
        {rows.map((cnt) => {
          const items = CHART_LAYOUTS.filter((l) => l.count === cnt);
          return (
            <div key={cnt} className="py-1.5 flex items-center gap-2.5">
              <span className="w-3 text-[11px] font-mono text-[#7C776D] dark:text-[#9E9A90] tabular-nums shrink-0">
                {cnt}
              </span>
              <div className="flex flex-wrap items-center gap-1">
                {items.map((lay) => {
                  const active = lay.id === layoutId;
                  return (
                    <button
                      key={lay.id}
                      type="button"
                      title={`${cnt} chart${cnt > 1 ? 's' : ''} — ${lay.label}`}
                      aria-label={lay.label}
                      aria-pressed={active}
                      onClick={() => onSelectLayout(lay.id)}
                      className={`group/lay w-[24px] h-[24px] rounded-[4px] grid place-items-center transition-colors ${
                        active
                          ? 'bg-[#947840]/14 dark:bg-[#C8AC70]/18 ring-1 ring-[#947840]/50 dark:ring-[#C8AC70]/60'
                          : 'hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20]'
                      }`}
                    >
                      <LayoutSchematicIcon layout={lay} active={active} />
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* SYNC IN LAYOUT section (exact Exness layout sync switches) */}
      <div className="mt-2 pt-2.5 border-t border-[#E2DDD2] dark:border-[#24242C]">
        <div className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#7C776D] dark:text-[#9E9A90] mb-2">
          Sync in layout
        </div>
        <div className="space-y-2">
          {SYNC_ITEMS.map((item) => {
            const on = sync[item.key];
            return (
              <div key={item.key} className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#171614] dark:text-[#E5E2D9]">
                  <span>{item.label}</span>
                  <span
                    title={item.tip}
                    className="inline-flex text-[#7C776D] dark:text-[#9E9A90] cursor-help"
                  >
                    <Info className="w-3.5 h-3.5" />
                  </span>
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  aria-label={`Sync ${item.label}`}
                  onClick={() => onToggleSync(item.key)}
                  className={`relative w-[34px] h-[19px] rounded-full transition-colors shrink-0 ${
                    on
                      ? 'bg-[#947840] dark:bg-[#C8AC70]'
                      : 'bg-[#D4CEC2] dark:bg-[#3A3A44]'
                  }`}
                >
                  <span
                    className={`absolute top-[2.5px] left-[2.5px] w-[14px] h-[14px] rounded-full shadow-sm transition-transform ${
                      on
                        ? 'translate-x-[15px] bg-[#FCFBFA] dark:bg-[#0A0A0C]'
                        : 'translate-x-0 bg-white dark:bg-[#1A1A20]'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** Active chart layout icon for top toolbar trigger */
export function ActiveLayoutIcon({ layoutId }: { layoutId: string }) {
  const lay = getLayoutDef(layoutId);
  return <LayoutSchematicIcon layout={lay} active={false} />;
}
