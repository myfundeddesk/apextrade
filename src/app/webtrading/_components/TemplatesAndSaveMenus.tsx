'use client';

import React, { useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  FilePlus2,
  FolderOpen,
  Pause,
  Play,
  Plus,
  Rewind,
  Save,
  SkipForward,
  Trash2,
  X,
} from 'lucide-react';

export interface SavedChartLayout {
  id: string;
  name: string;
  layoutId: string;
  updatedAt: number;
  panes: { symbol: string; interval: string; chartType: number }[];
  chartState?: object | null;
}

export interface CustomIndicatorTemplate {
  id: string;
  name: string;
  template: object;
  createdAt: number;
}

export const BUILTIN_INDICATOR_PRESETS: {
  id: string;
  name: string;
  desc: string;
  studies: { name: string; forceOverlay?: boolean; inputs?: Record<string, unknown> }[];
}[] = [
  {
    id: 'ema-ribbon-rsi',
    name: 'EMA Ribbon + RSI',
    desc: 'EMA 20 / 50 / 200 + RSI (14)',
    studies: [
      { name: 'Moving Average Exponential', forceOverlay: true, inputs: { length: 20 } },
      { name: 'Moving Average Exponential', forceOverlay: true, inputs: { length: 50 } },
      { name: 'Moving Average Exponential', forceOverlay: true, inputs: { length: 200 } },
      { name: 'Relative Strength Index', forceOverlay: false, inputs: { length: 14 } },
    ],
  },
  {
    id: 'bollinger-macd',
    name: 'Bollinger + MACD',
    desc: 'Bollinger Bands (20, 2) + MACD',
    studies: [
      { name: 'Bollinger Bands', forceOverlay: true, inputs: { length: 20, mult: 2 } },
      { name: 'MACD', forceOverlay: false },
    ],
  },
  {
    id: 'atr-trend',
    name: 'ATR Bands + EMA 50',
    desc: 'Volatility bands + trend baseline',
    studies: [
      { name: 'Moving Average Exponential', forceOverlay: true, inputs: { length: 50 } },
      { name: 'Average True Range', forceOverlay: false, inputs: { length: 14 } },
    ],
  },
  {
    id: 'volume-clean',
    name: 'Clean Price Action',
    desc: 'Clear indicators, keep Volume only',
    studies: [{ name: 'Volume', forceOverlay: false }],
  },
];

export function IndicatorTemplatesPopover({
  customTemplates,
  onSaveCurrent,
  onApplyCustom,
  onDeleteCustom,
  onApplyPreset,
  onClose,
}: {
  customTemplates: CustomIndicatorTemplate[];
  onSaveCurrent: (name: string) => void;
  onApplyCustom: (tpl: CustomIndicatorTemplate) => void;
  onDeleteCustom: (id: string) => void;
  onApplyPreset: (presetId: string) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);

  return (
    <div className="w-[264px] max-w-[calc(100vw-20px)] px-2 py-1.5 space-y-1 text-[#171614] dark:text-[#F4F2EC]">
      <div className="px-1.5 py-1 flex items-center justify-between">
        <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#7C776D] dark:text-[#9E9A90]">
          Indicator templates
        </span>
        {!creating && (
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#947840] dark:text-[#D8BE86] hover:underline"
          >
            <Plus className="w-3 h-3" /> Save
          </button>
        )}
      </div>

      {creating && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const clean = name.trim();
            if (!clean) return;
            onSaveCurrent(clean);
            setName('');
            setCreating(false);
            onClose();
          }}
          className="px-1.5 pb-2 flex gap-1.5"
        >
          <input
            type="text"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Template name..."
            className="flex-1 min-w-0 h-[30px] px-2 rounded-md border border-[#CFC8B8] dark:border-[#2E2E38] bg-[#EFECE4] dark:bg-[#0A0A0C] text-[12px] outline-none focus:border-[#947840] dark:focus:border-[#C8AC70]"
          />
          <button
            type="submit"
            className="h-[30px] px-2.5 rounded-md bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] text-[11.5px] font-bold shrink-0"
          >
            Save
          </button>
        </form>
      )}

      <div className="space-y-0.5">
        {BUILTIN_INDICATOR_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => {
              onApplyPreset(p.id);
              onClose();
            }}
            className="w-full px-2 py-2 rounded-md text-left hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] transition-colors"
          >
            <div className="text-[12.5px] font-semibold">{p.name}</div>
            <div className="text-[10.5px] text-[#7C776D] dark:text-[#9E9A90]">{p.desc}</div>
          </button>
        ))}
      </div>

      {customTemplates.length > 0 && (
        <div className="pt-1.5 mt-1 border-t border-[#E2DDD2] dark:border-[#24242C] space-y-0.5">
          <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#7C776D] dark:text-[#9E9A90]">
            Saved templates
          </div>
          {customTemplates.map((tpl) => (
            <div
              key={tpl.id}
              className="flex items-center gap-1 rounded-md hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] pr-1"
            >
              <button
                type="button"
                onClick={() => {
                  onApplyCustom(tpl);
                  onClose();
                }}
                className="flex-1 min-w-0 px-2 py-2 text-left text-[12.5px] font-medium truncate"
              >
                {tpl.name}
              </button>
              <button
                type="button"
                aria-label={`Delete ${tpl.name}`}
                onClick={() => onDeleteCustom(tpl.id)}
                className="w-6 h-6 rounded grid place-items-center text-[#7C776D] hover:text-[#F23645]"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function SaveLayoutPopover({
  activeLayoutName,
  autosave,
  savedLayouts,
  onSaveNow,
  onToggleAutosave,
  onRename,
  onMakeCopy,
  onNewLayout,
  onLoadLayout,
  onDeleteLayout,
  onClose,
}: {
  activeLayoutName: string;
  autosave: boolean;
  savedLayouts: SavedChartLayout[];
  onSaveNow: () => void;
  onToggleAutosave: () => void;
  onRename: (nextName: string) => void;
  onMakeCopy: () => void;
  onNewLayout: () => void;
  onLoadLayout: (layout: SavedChartLayout) => void;
  onDeleteLayout: (id: string) => void;
  onClose: () => void;
}) {
  const [renaming, setRenaming] = useState(false);
  const [draftName, setDraftName] = useState(activeLayoutName);

  return (
    <div className="w-[260px] max-w-[calc(100vw-20px)] px-2 py-1.5 space-y-1 text-[#171614] dark:text-[#F4F2EC]">
      <button
        type="button"
        onClick={() => {
          onSaveNow();
          onClose();
        }}
        className="w-full h-[34px] px-2 rounded-md flex items-center gap-2.5 text-left hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20]"
      >
        <Save className="w-4 h-4 text-[#947840] dark:text-[#D8BE86] shrink-0" />
        <span className="flex-1 text-[12.5px] font-semibold">Save layout</span>
        <span className="text-[10.5px] font-mono text-[#7C776D] dark:text-[#9E9A90]">Ctrl+S</span>
      </button>

      <div className="h-[34px] px-2 flex items-center justify-between">
        <span className="inline-flex items-center gap-2.5 text-[12.5px]">
          <Cloud className="w-4 h-4 text-[#7C776D] dark:text-[#9E9A90]" />
          <span>Autosave</span>
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={autosave}
          onClick={onToggleAutosave}
          className={`relative w-[34px] h-[19px] rounded-full transition-colors ${
            autosave ? 'bg-[#947840] dark:bg-[#C8AC70]' : 'bg-[#D4CEC2] dark:bg-[#3A3A44]'
          }`}
        >
          <span
            className={`absolute top-[2.5px] left-[2.5px] w-[14px] h-[14px] rounded-full shadow-sm transition-transform ${
              autosave
                ? 'translate-x-[15px] bg-[#FCFBFA] dark:bg-[#0A0A0C]'
                : 'translate-x-0 bg-white dark:bg-[#1A1A20]'
            }`}
          />
        </button>
      </div>

      <div className="my-1 border-t border-[#E2DDD2] dark:border-[#24242C]" />

      {renaming ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (draftName.trim()) onRename(draftName.trim());
            setRenaming(false);
            onClose();
          }}
          className="px-1.5 py-1 flex gap-1.5"
        >
          <input
            type="text"
            autoFocus
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            className="flex-1 min-w-0 h-[30px] px-2 rounded-md border border-[#CFC8B8] dark:border-[#2E2E38] bg-[#EFECE4] dark:bg-[#0A0A0C] text-[12px] outline-none focus:border-[#947840] dark:focus:border-[#C8AC70]"
          />
          <button
            type="submit"
            className="w-[30px] h-[30px] rounded-md bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E] grid place-items-center"
            aria-label="Confirm rename"
          >
            <Check className="w-3.5 h-3.5" />
          </button>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => {
            setDraftName(activeLayoutName);
            setRenaming(true);
          }}
          className="w-full h-[32px] px-2 rounded-md flex items-center gap-2.5 text-left text-[12.5px] hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20]"
        >
          <span className="w-4 text-center font-mono text-[11px] text-[#7C776D]">Aa</span>
          <span>Rename &ldquo;{activeLayoutName}&rdquo;</span>
        </button>
      )}

      <button
        type="button"
        onClick={() => {
          onMakeCopy();
          onClose();
        }}
        className="w-full h-[32px] px-2 rounded-md flex items-center gap-2.5 text-left text-[12.5px] hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20]"
      >
        <Copy className="w-4 h-4 text-[#7C776D] dark:text-[#9E9A90]" />
        <span>Make a copy…</span>
      </button>

      <button
        type="button"
        onClick={() => {
          onNewLayout();
          onClose();
        }}
        className="w-full h-[32px] px-2 rounded-md flex items-center gap-2.5 text-left text-[12.5px] hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20]"
      >
        <FilePlus2 className="w-4 h-4 text-[#7C776D] dark:text-[#9E9A90]" />
        <span>Create new layout</span>
      </button>

      {savedLayouts.length > 0 && (
        <>
          <div className="my-1 border-t border-[#E2DDD2] dark:border-[#24242C]" />
          <div className="px-2 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-[#7C776D] dark:text-[#9E9A90] flex items-center gap-1.5">
            <FolderOpen className="w-3 h-3" /> Load layout
          </div>
          <div className="max-h-[168px] overflow-y-auto space-y-0.5">
            {savedLayouts.map((lay) => (
              <div
                key={lay.id}
                className="flex items-center gap-1 rounded-md hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] pr-1"
              >
                <button
                  type="button"
                  onClick={() => {
                    onLoadLayout(lay);
                    onClose();
                  }}
                  className="flex-1 min-w-0 px-2 py-1.5 text-left"
                >
                  <div className="text-[12px] font-semibold truncate">{lay.name}</div>
                  <div className="text-[10px] font-mono text-[#7C776D] dark:text-[#9E9A90]">
                    {lay.layoutId} · {new Date(lay.updatedAt).toLocaleDateString()}
                  </div>
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${lay.name}`}
                  onClick={() => onDeleteLayout(lay.id)}
                  className="w-6 h-6 rounded grid place-items-center text-[#7C776D] hover:text-[#F23645]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export function BarReplayControls({
  open,
  active,
  playing,
  speedMs,
  selecting,
  onSelectBar,
  onTogglePlay,
  onStep,
  onSpeedChange,
  onClose,
}: {
  open: boolean;
  active: boolean;
  playing: boolean;
  speedMs: number;
  selecting: boolean;
  onSelectBar: () => void;
  onTogglePlay: () => void;
  onStep: () => void;
  onSpeedChange: (ms: number) => void;
  onClose: () => void;
}) {
  if (!open) return null;
  const speeds = [
    { label: '0.5×', ms: 2000 },
    { label: '1×', ms: 1000 },
    { label: '2×', ms: 500 },
    { label: '5×', ms: 200 },
  ];

  return (
    <div className="fixed bottom-[86px] md:bottom-[50px] left-1/2 -translate-x-1/2 z-[720] h-[42px] px-2 rounded-full bg-[#FCFBFA]/95 dark:bg-[#131317]/95 backdrop-blur-xl border border-[#947840]/35 dark:border-[#C8AC70]/40 shadow-[0_12px_36px_rgba(0,0,0,0.45)] flex items-center gap-1 text-[12px] text-[#171614] dark:text-[#F4F2EC]">
      <button
        type="button"
        onClick={onSelectBar}
        title="Click a bar on the chart to jump replay there"
        className={`h-[30px] px-2.5 rounded-full inline-flex items-center gap-1.5 font-semibold transition-colors ${
          selecting
            ? 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E]'
            : 'hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20]'
        }`}
      >
        <Rewind className="w-3.5 h-3.5" />
        <span className="whitespace-nowrap">{selecting ? 'Click bar…' : 'Jump to bar'}</span>
      </button>

      <span className="w-px h-5 bg-[#E2DDD2] dark:bg-[#24242C]" />

      <button
        type="button"
        disabled={!active}
        onClick={onTogglePlay}
        title={playing ? 'Pause replay' : 'Play replay'}
        aria-label={playing ? 'Pause replay' : 'Play replay'}
        className="w-[30px] h-[30px] rounded-full grid place-items-center bg-[#947840]/14 dark:bg-[#C8AC70]/18 text-[#947840] dark:text-[#D8BE86] hover:bg-[#947840] hover:text-white dark:hover:bg-[#C8AC70] dark:hover:text-[#0B0B0E] disabled:opacity-35 transition-colors"
      >
        {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
      </button>

      <button
        type="button"
        disabled={!active}
        onClick={onStep}
        title="Step forward one bar"
        aria-label="Step forward"
        className="w-[30px] h-[30px] rounded-full grid place-items-center hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20] disabled:opacity-35 transition-colors"
      >
        <SkipForward className="w-3.5 h-3.5" />
      </button>

      <span className="w-px h-5 bg-[#E2DDD2] dark:bg-[#24242C]" />

      <div className="flex items-center gap-0.5">
        {speeds.map((sp) => (
          <button
            key={sp.ms}
            type="button"
            onClick={() => onSpeedChange(sp.ms)}
            className={`h-[26px] px-2 rounded-full font-mono text-[10.5px] font-bold transition-colors ${
              speedMs === sp.ms
                ? 'bg-[#947840] dark:bg-[#C8AC70] text-[#FCFBFA] dark:text-[#0B0B0E]'
                : 'text-[#5F5B52] dark:text-[#9E9A90] hover:bg-[#EFECE4] dark:hover:bg-[#1A1A20]'
            }`}
          >
            {sp.label}
          </button>
        ))}
      </div>

      <span className="w-px h-5 bg-[#E2DDD2] dark:bg-[#24242C]" />

      <button
        type="button"
        onClick={onClose}
        title="Exit Bar Replay and return to live market"
        aria-label="Exit replay"
        className="w-[28px] h-[28px] rounded-full grid place-items-center text-[#7C776D] hover:bg-[#F23645]/15 hover:text-[#F23645] transition-colors"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
