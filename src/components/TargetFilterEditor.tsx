import React from 'react';
import {
  TargetCategory,
  TargetFilterConfig,
  TargetSelectionMode,
} from '../types/engine';
import { resolveTargetFilter } from '../utils/combatSystem';

interface TargetFilterEditorProps {
  value?: Partial<TargetFilterConfig>;
  onChange: (next: TargetFilterConfig) => void;
  showRange?: boolean;
  title?: string;
}

const CATEGORIES: TargetCategory[] = ['Enemy', 'Player', 'Object'];

export const TargetFilterEditor: React.FC<TargetFilterEditorProps> = ({
  value,
  onChange,
  showRange = false,
  title = 'Target Selection Filter',
}) => {
  const filter = resolveTargetFilter(value);

  const toggleCategory = (cat: TargetCategory) => {
    const exists = filter.categories.includes(cat);
    const nextCats = exists
      ? filter.categories.filter((c) => c !== cat)
      : [...filter.categories, cat];
    onChange({
      ...filter,
      categories: nextCats.length > 0 ? nextCats : ['Enemy'],
    });
  };

  return (
    <div className="space-y-2.5 rounded border border-slate-800 bg-[#0B1120] p-2.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium text-slate-200">{title}</span>
        <span className="font-mono tabular-nums text-[11px] text-slate-400">
          {filter.categories.join(' / ')} · Max {filter.maxTargets}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {CATEGORIES.map((cat) => {
          const checked = filter.categories.includes(cat);
          return (
            <label
              key={cat}
              className="flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-300"
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() => toggleCategory(cat)}
                className="accent-blue-500"
              />
              {cat}
            </label>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-[11px] text-slate-400">Selection Mode</label>
          <select
            value={filter.selectionMode}
            onChange={(e) =>
              onChange({
                ...filter,
                selectionMode: e.target.value as TargetSelectionMode,
              })
            }
            className="w-full rounded border border-slate-700 bg-[#131B2E] px-2 py-1 text-[11px] text-slate-100"
          >
            <option value="AllInBounds">All Valid Targets</option>
            <option value="Nearest">Nearest First</option>
            <option value="ByEntityId">Specific Entity ID</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] text-slate-400">Max Targets</label>
          <input
            type="number"
            min={1}
            max={32}
            value={filter.maxTargets}
            onChange={(e) =>
              onChange({
                ...filter,
                maxTargets: Math.max(1, Math.min(32, Number(e.target.value) || 1)),
              })
            }
            className="w-full rounded border border-slate-700 bg-[#131B2E] px-2 py-1 font-mono tabular-nums text-[11px] text-slate-100"
          />
        </div>

        {filter.selectionMode === 'ByEntityId' ? (
          <div>
            <label className="mb-1 block text-[11px] text-slate-400">Entity ID</label>
            <input
              type="text"
              value={filter.targetEntityId ?? ''}
              onChange={(e) =>
                onChange({ ...filter, targetEntityId: e.target.value })
              }
              placeholder="ent_slime_01"
              className="w-full rounded border border-slate-700 bg-[#131B2E] px-2 py-1 font-mono text-[11px] text-slate-100"
            />
          </div>
        ) : showRange ? (
          <div>
            <label className="mb-1 block text-[11px] text-slate-400">Range (px)</label>
            <input
              type="number"
              min={16}
              max={640}
              value={filter.rangePx ?? 120}
              onChange={(e) =>
                onChange({
                  ...filter,
                  rangePx: Math.max(16, Number(e.target.value) || 120),
                })
              }
              className="w-full rounded border border-slate-700 bg-[#131B2E] px-2 py-1 font-mono tabular-nums text-[11px] text-slate-100"
            />
          </div>
        ) : (
          <div className="flex items-end text-[11px] text-slate-500">
            Bounds capped at {filter.maxTargets}
          </div>
        )}
      </div>
    </div>
  );
};
