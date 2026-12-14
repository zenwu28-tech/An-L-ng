import React, { useEffect, useRef, useState } from 'react';
import {
  Crosshair,
  Grid,
  Keyboard,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import {
  GameSystemConfig,
  HotkeyActionId,
  HudConfig,
  HudWidgetId,
  HudWidgetLayout,
  Sprite2DAsset,
  SystemUiConfig,
  TermTypeConfig,
} from '../types/engine';
import { INITIAL_GAME_SYSTEM, resolveHudConfig } from '../data/initialProject';
import { CustomHudOverlay } from './InGameOverlays';

interface HudDesignerPanelProps {
  gameSystem: GameSystemConfig;
  systemUi: SystemUiConfig;
  terms: TermTypeConfig['terms'];
  sprites: Sprite2DAsset[];
  onChangeGameSystem: (next: GameSystemConfig) => void;
}

const WIDGET_ORDER: HudWidgetId[] = [
  'avatar',
  'hpBar',
  'mpBar',
  'skillBar',
  'goldBadge',
  'quickMenuBtn',
];

const ICON_GLYPHS = ['🔥', '✦', '⚡', '⚔', '🛡', '❄', '🌿', '💥'];

function formatKeyLabel(code: string, key: string): string {
  if (code.startsWith('Digit')) return code.replace('Digit', '');
  if (code.startsWith('Key')) return code.replace('Key', '');
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'Shift';
  if (code === 'Space') return 'Space';
  if (code === 'Escape') return 'Esc';
  if (code.startsWith('Arrow')) return code.replace('Arrow', '');
  return key.length === 1 ? key.toUpperCase() : key;
}

export const HudDesignerPanel: React.FC<HudDesignerPanelProps> = ({
  gameSystem,
  systemUi,
  terms,
  sprites,
  onChangeGameSystem,
}) => {
  const hud = resolveHudConfig(gameSystem.hud);
  const [subTab, setSubTab] = useState<'layout' | 'skills' | 'hotkeys'>('layout');
  const [selectedWidgetId, setSelectedWidgetId] = useState<HudWidgetId>('hpBar');
  const [capturingTarget, setCapturingTarget] = useState<
    | { kind: 'action'; actionId: HotkeyActionId }
    | { kind: 'slot'; slotIndex: number }
    | null
  >(null);

  const canvasBoxRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    id: HudWidgetId;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    scale: number;
  } | null>(null);

  const updateHud = (patch: Partial<HudConfig>) => {
    onChangeGameSystem({
      ...gameSystem,
      hud: { ...hud, ...patch },
    });
  };

  const updateWidget = (id: HudWidgetId, patch: Partial<HudWidgetLayout>) => {
    updateHud({
      presetName: 'Custom',
      widgets: {
        ...hud.widgets,
        [id]: { ...hud.widgets[id], ...patch },
      },
    });
  };

  // Dragging widgets inside 800x544 design stage
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const dx = (e.clientX - drag.startClientX) / drag.scale;
      const dy = (e.clientY - drag.startClientY) / drag.scale;
      let nextX = drag.origX + dx;
      let nextY = drag.origY + dy;
      if (hud.snapToGrid) {
        const g = Math.max(2, hud.gridSize);
        nextX = Math.round(nextX / g) * g;
        nextY = Math.round(nextY / g) * g;
      } else {
        nextX = Math.round(nextX);
        nextY = Math.round(nextY);
      }
      const widget = hud.widgets[drag.id];
      nextX = Math.max(0, Math.min(800 - Math.min(widget.width, 60), nextX));
      nextY = Math.max(0, Math.min(544 - Math.min(widget.height, 24), nextY));
      updateWidget(drag.id, { x: nextX, y: nextY });
    };
    const onUp = () => {
      dragRef.current = null;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  });

  // Key capture listener for Hotkey Binding
  useEffect(() => {
    if (!capturingTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape' && capturingTarget.kind === 'slot') {
        setCapturingTarget(null);
        return;
      }
      const keyLabel = formatKeyLabel(e.code, e.key);
      if (capturingTarget.kind === 'action') {
        const nextHotkeys = hud.hotkeys.map((hk) =>
          hk.actionId === capturingTarget.actionId
            ? { ...hk, keyCode: e.code, keyLabel }
            : hk
        );
        const menuHk = nextHotkeys.find((h) => h.actionId === 'open_menu');
        onChangeGameSystem({
          ...gameSystem,
          menuKey: menuHk?.keyCode === 'Escape' ? 'Escape' : 'M',
          hud: { ...hud, hotkeys: nextHotkeys },
        });
      } else {
        const nextSlots = hud.skillSlots.map((sl) =>
          sl.slotIndex === capturingTarget.slotIndex
            ? { ...sl, hotkeyCode: e.code, hotkeyLabel: keyLabel }
            : sl
        );
        updateHud({ skillSlots: nextSlots });
      }
      setCapturingTarget(null);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [capturingTarget, hud, gameSystem]);

  const applyPreset = (preset: 'ActionRPG' | 'BottomCenter' | 'MinimalTop') => {
    const base = resolveHudConfig(INITIAL_GAME_SYSTEM.hud);
    if (preset === 'ActionRPG') {
      updateHud({ ...base, presetName: 'ActionRPG' });
      return;
    }
    if (preset === 'BottomCenter') {
      updateHud({
        presetName: 'BottomCenter',
        widgets: {
          ...hud.widgets,
          avatar: { ...hud.widgets.avatar, x: 224, y: 464, width: 64, height: 64, styleVariant: 'Circle' },
          hpBar: { ...hud.widgets.hpBar, x: 296, y: 444, width: 280, height: 20, styleVariant: 'Beveled' },
          mpBar: { ...hud.widgets.mpBar, x: 296, y: 468, width: 280, height: 14, styleVariant: 'Flat' },
          skillBar: { ...hud.widgets.skillBar, x: 296, y: 486, styleVariant: 'Horizontal' },
          goldBadge: { ...hud.widgets.goldBadge, x: 16, y: 16, width: 150, height: 36 },
          quickMenuBtn: { ...hud.widgets.quickMenuBtn, x: 708, y: 16 },
        },
      });
      return;
    }
    // MinimalTop
    updateHud({
      presetName: 'MinimalTop',
      widgets: {
        ...hud.widgets,
        avatar: { ...hud.widgets.avatar, x: 16, y: 12, width: 48, height: 48, styleVariant: 'RoundedSquare' },
        hpBar: { ...hud.widgets.hpBar, x: 72, y: 14, width: 170, height: 18, styleVariant: 'Segmented' },
        mpBar: { ...hud.widgets.mpBar, x: 72, y: 36, width: 150, height: 14, styleVariant: 'Flat' },
        skillBar: { ...hud.widgets.skillBar, x: 736, y: 260, styleVariant: 'Vertical' },
        goldBadge: { ...hud.widgets.goldBadge, x: 556, y: 12 },
        quickMenuBtn: { ...hud.widgets.quickMenuBtn, x: 708, y: 12 },
      },
    });
  };

  // Detect duplicate keyCodes across actions and skill slots
  const keyCounts: Record<string, number> = {};
  hud.hotkeys.forEach((h) => {
    keyCounts[h.keyCode] = (keyCounts[h.keyCode] ?? 0) + 1;
  });
  hud.skillSlots.forEach((s) => {
    keyCounts[s.hotkeyCode] = (keyCounts[s.hotkeyCode] ?? 0) + 1;
  });

  const sel = hud.widgets[selectedWidgetId];

  const handleWidgetMouseDown = (id: HudWidgetId, e: React.MouseEvent) => {
    const box = canvasBoxRef.current;
    if (!box) return;
    const rect = box.getBoundingClientRect();
    const scale = rect.width > 0 ? rect.width / 800 : 1;
    dragRef.current = {
      id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: hud.widgets[id].x,
      origY: hud.widgets[id].y,
      scale,
    };
  };

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-[#080D1A] text-xs">
      {/* Top Sub-Tab Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#0F172A] px-5 py-2.5">
        <div className="flex items-center gap-2">
          {(
            [
              { id: 'layout', label: 'HUD Layout & Drag Position', Icon: Crosshair },
              { id: 'skills', label: 'Skill Buttons / Slots', Icon: Sparkles },
              { id: 'hotkeys', label: 'Hotkey Bindings', Icon: Keyboard },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                subTab === id
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-800 bg-[#131B2E] text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-slate-200">
            <input
              type="checkbox"
              checked={hud.enabled}
              onChange={(e) => updateHud({ enabled: e.target.checked })}
              className="accent-blue-500"
            />
            Enable Custom In-Game HUD
          </label>
        </div>
      </div>

      {subTab === 'layout' && (
        <div className="flex min-h-0 flex-1 overflow-hidden">
          {/* Center Interactive Drag-and-Drop HUD Canvas */}
          <div className="flex flex-1 flex-col overflow-auto p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-slate-400">Presets:</span>
                {(
                  [
                    ['ActionRPG', 'Action RPG Classic'],
                    ['BottomCenter', 'Bottom Center'],
                    ['MinimalTop', 'Minimal + Vertical Skills'],
                  ] as const
                ).map(([key, lbl]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => applyPreset(key)}
                    className={`rounded border px-2.5 py-1 text-[11px] font-medium ${
                      hud.presetName === key
                        ? 'border-blue-500 bg-blue-600/20 text-blue-300'
                        : 'border-slate-700 bg-[#131B2E] text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-3">
                <label className="flex cursor-pointer items-center gap-1.5 text-slate-300">
                  <input
                    type="checkbox"
                    checked={hud.snapToGrid}
                    onChange={(e) => updateHud({ snapToGrid: e.target.checked })}
                    className="accent-blue-500"
                  />
                  <Grid className="h-3.5 w-3.5 text-sky-400" />
                  Snap {hud.gridSize}px
                </label>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                  {sel.label}: ({sel.x}, {sel.y}) · {sel.width}x{sel.height}
                </span>
              </div>
            </div>

            {/* 800x544 Interactive Stage */}
            <div className="flex flex-1 items-center justify-center">
              <div
                ref={canvasBoxRef}
                style={{ aspectRatio: '800 / 544' }}
                className="relative w-full max-w-[800px] overflow-hidden rounded-lg border-2 border-slate-700 bg-[#14261f] shadow-2xl"
              >
                {/* Simulated Game Scene Backdrop */}
                <div
                  aria-hidden="true"
                  style={{
                    backgroundImage:
                      'radial-gradient(circle at 45% 48%, rgba(56,189,248,0.12), transparent 55%), repeating-linear-gradient(0deg, rgba(255,255,255,0.03) 0 1px, transparent 1px 32px), repeating-linear-gradient(90deg, rgba(255,255,255,0.03) 0 1px, transparent 1px 32px)',
                  }}
                  className="pointer-events-none absolute inset-0"
                />
                <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-center">
                  <div className="rounded border border-slate-700/60 bg-slate-950/60 px-3 py-1.5 text-[11px] text-slate-300">
                    Drag Avatar, HP/MP Bars, Skill Bar, or Menu Button to position HUD (800×544)
                  </div>
                </div>

                <CustomHudOverlay
                  hud={hud}
                  gameSystem={gameSystem}
                  systemUi={systemUi}
                  terms={terms}
                  sprites={sprites}
                  hp={gameSystem.characters[0]?.hp ?? 100}
                  maxHp={gameSystem.characters[0]?.maxHp ?? 120}
                  mp={gameSystem.characters[0]?.mp ?? 45}
                  maxMp={gameSystem.characters[0]?.maxMp ?? 45}
                  gold={150}
                  mapName="Forest Clearing"
                  timerVisible
                  timerSeconds={125}
                  dashUnlocked
                  dashCd={0}
                  designMode
                  selectedWidgetId={selectedWidgetId}
                  onSelectWidget={setSelectedWidgetId}
                  onWidgetMouseDown={handleWidgetMouseDown}
                />
              </div>
            </div>
          </div>

          {/* Right Widget Inspector */}
          <aside className="w-80 shrink-0 overflow-y-auto border-l border-slate-800 bg-[#131B2E] p-4 space-y-4">
            <div>
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                HUD Widgets
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {WIDGET_ORDER.map((id) => {
                  const w = hud.widgets[id];
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setSelectedWidgetId(id)}
                      className={`flex items-center justify-between rounded border px-2 py-1.5 text-left text-[11px] font-medium ${
                        selectedWidgetId === id
                          ? 'border-blue-500 bg-blue-600/20 text-blue-200'
                          : 'border-slate-800 bg-[#0F172A] text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <span className="truncate">{w.label}</span>
                      <span className={`h-2 w-2 rounded-full ${w.visible ? 'bg-emerald-400' : 'bg-slate-600'}`} />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3 border-t border-slate-800 pt-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-100">{sel.label}</span>
                <label className="flex items-center gap-1.5 text-slate-300">
                  <input
                    type="checkbox"
                    checked={sel.visible}
                    onChange={(e) => updateWidget(sel.id, { visible: e.target.checked })}
                    className="accent-blue-500"
                  />
                  Visible
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-slate-400">Pos X (px)</label>
                  <input
                    type="number"
                    value={sel.x}
                    onChange={(e) => updateWidget(sel.id, { x: Number(e.target.value) || 0 })}
                    className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 font-mono tabular-nums text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Pos Y (px)</label>
                  <input
                    type="number"
                    value={sel.y}
                    onChange={(e) => updateWidget(sel.id, { y: Number(e.target.value) || 0 })}
                    className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 font-mono tabular-nums text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Width (px)</label>
                  <input
                    type="number"
                    min={24}
                    value={sel.width}
                    onChange={(e) =>
                      updateWidget(sel.id, { width: Math.max(24, Number(e.target.value) || 24) })
                    }
                    className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 font-mono tabular-nums text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Height (px)</label>
                  <input
                    type="number"
                    min={10}
                    value={sel.height}
                    onChange={(e) =>
                      updateWidget(sel.id, { height: Math.max(10, Number(e.target.value) || 10) })
                    }
                    className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 font-mono tabular-nums text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-slate-400">Quick Anchor Snap</label>
                <div className="grid grid-cols-4 gap-1">
                  {(
                    [
                      ['TL', 16, 16],
                      ['TR', Math.max(0, 800 - sel.width - 16), 16],
                      ['BL', 16, Math.max(0, 544 - sel.height - 16)],
                      ['BC', Math.round((800 - sel.width) / 2), Math.max(0, 544 - sel.height - 16)],
                    ] as const
                  ).map(([lbl, ax, ay]) => (
                    <button
                      key={lbl}
                      type="button"
                      onClick={() => updateWidget(sel.id, { x: ax, y: ay })}
                      className="rounded border border-slate-700 bg-[#0F172A] py-1 font-mono text-[10px] text-slate-300 hover:bg-slate-800"
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              {sel.id === 'avatar' && (
                <div>
                  <label className="mb-1 block text-slate-400">Avatar Frame Shape</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['RoundedSquare', 'Circle'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => updateWidget('avatar', { styleVariant: st })}
                        className={`rounded border py-1.5 text-[11px] font-medium ${
                          sel.styleVariant === st
                            ? 'border-blue-500 bg-blue-600/20 text-blue-200'
                            : 'border-slate-700 bg-[#0F172A] text-slate-300'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {(sel.id === 'hpBar' || sel.id === 'mpBar') && (
                <div>
                  <label className="mb-1 block text-slate-400">Bar Visual Style</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['Flat', 'Segmented', 'Beveled'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => updateWidget(sel.id, { styleVariant: st })}
                        className={`rounded border py-1 text-[11px] font-medium ${
                          sel.styleVariant === st
                            ? 'border-blue-500 bg-blue-600/20 text-blue-200'
                            : 'border-slate-700 bg-[#0F172A] text-slate-300'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {sel.id === 'skillBar' && (
                <div>
                  <label className="mb-1 block text-slate-400">Skill Bar Orientation</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['Horizontal', 'Vertical'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => updateWidget('skillBar', { styleVariant: st })}
                        className={`rounded border py-1.5 text-[11px] font-medium ${
                          sel.styleVariant === st
                            ? 'border-blue-500 bg-blue-600/20 text-blue-200'
                            : 'border-slate-700 bg-[#0F172A] text-slate-300'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['fillColor', 'Fill / Accent'],
                    ['bgColor', 'Background'],
                    ['borderColor', 'Border'],
                    ['textColor', 'Text Color'],
                  ] as const
                ).map(([field, label]) => (
                  <div key={field}>
                    <label className="mb-1 block text-[11px] text-slate-400">{label}</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={sel[field]}
                        onChange={(e) => updateWidget(sel.id, { [field]: e.target.value })}
                        className="h-7 w-8 cursor-pointer rounded border border-slate-700 bg-transparent"
                      />
                      <span className="font-mono text-[10px] text-slate-400">{sel[field]}</span>
                    </div>
                  </div>
                ))}
              </div>

              <label className="flex items-center gap-2 text-slate-200">
                <input
                  type="checkbox"
                  checked={sel.showText}
                  onChange={(e) => updateWidget(sel.id, { showText: e.target.checked })}
                  className="accent-blue-500"
                />
                Show Label / Numeric Value
              </label>

              <div className="border-t border-slate-800 pt-2">
                <label className="mb-1 block text-slate-400">
                  Global HUD Opacity ({hud.opacity}%)
                </label>
                <input
                  type="range"
                  min={30}
                  max={100}
                  value={hud.opacity}
                  onChange={(e) => updateHud({ opacity: Number(e.target.value) })}
                  className="w-full accent-blue-500"
                />
              </div>
            </div>
          </aside>
        </div>
      )}

      {subTab === 'skills' && (
        <div className="flex-1 overflow-y-auto p-6">
          <div className="mx-auto max-w-3xl space-y-4 rounded-lg border border-slate-800 bg-[#131B2E] p-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  Skill Buttons & Action Slots Bar
                </h2>
                <p className="text-xs text-slate-400">
                  Assign skills from Game System → Skill to clickable HUD buttons and bind hotkeys
                </p>
              </div>
              <button
                type="button"
                disabled={hud.skillSlots.length >= 8}
                onClick={() => {
                  const idx = hud.skillSlots.length;
                  const firstSkill = gameSystem.skills[idx % Math.max(1, gameSystem.skills.length)];
                  updateHud({
                    skillSlots: [
                      ...hud.skillSlots,
                      {
                        slotIndex: idx,
                        skillId: firstSkill?.id ?? '',
                        label: firstSkill?.name.split(' ')[0] ?? `Slot ${idx + 1}`,
                        hotkeyCode: `Digit${idx + 1}`,
                        hotkeyLabel: String(idx + 1),
                        accentColor: '#38bdf8',
                        iconSymbol: ICON_GLYPHS[idx % ICON_GLYPHS.length],
                      },
                    ],
                  });
                }}
                className="flex items-center gap-1 rounded bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Skill Slot
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 rounded border border-slate-800 bg-[#0F172A] p-3">
              <div>
                <label className="mb-1 block text-slate-400">
                  Slot Size ({hud.skillSlotSize}px)
                </label>
                <input
                  type="range"
                  min={34}
                  max={68}
                  value={hud.skillSlotSize}
                  onChange={(e) => updateHud({ skillSlotSize: Number(e.target.value) })}
                  className="w-full accent-blue-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-400">
                  Slot Gap ({hud.skillSlotGap}px)
                </label>
                <input
                  type="range"
                  min={2}
                  max={16}
                  value={hud.skillSlotGap}
                  onChange={(e) => updateHud({ skillSlotGap: Number(e.target.value) })}
                  className="w-full accent-blue-500"
                />
              </div>
              <div className="space-y-1">
                <label className="flex items-center gap-2 text-slate-300">
                  <input
                    type="checkbox"
                    checked={hud.showHotkeyBadges}
                    onChange={(e) => updateHud({ showHotkeyBadges: e.target.checked })}
                    className="accent-blue-500"
                  />
                  Show Hotkey Badge
                </label>
                <label className="flex items-center gap-2 text-slate-300">
                  <input
                    type="checkbox"
                    checked={hud.showSkillMpCost}
                    onChange={(e) => updateHud({ showSkillMpCost: e.target.checked })}
                    className="accent-blue-500"
                  />
                  Show MP Cost
                </label>
                <label className="flex items-center gap-2 text-slate-300">
                  <input
                    type="checkbox"
                    checked={hud.showSkillCooldowns}
                    onChange={(e) => updateHud({ showSkillCooldowns: e.target.checked })}
                    className="accent-blue-500"
                  />
                  Show Cooldown Timer
                </label>
              </div>
            </div>

            <div className="space-y-2.5">
              {hud.skillSlots.map((slot, idx) => {
                const isListening =
                  capturingTarget?.kind === 'slot' &&
                  capturingTarget.slotIndex === slot.slotIndex;
                const hasConflict = (keyCounts[slot.hotkeyCode] ?? 0) > 1;
                return (
                  <div
                    key={slot.slotIndex}
                    className="flex flex-wrap items-center gap-3 rounded border border-slate-800 bg-[#0F172A] p-3"
                  >
                    <span className="w-12 font-mono text-[11px] text-slate-400">
                      Slot #{idx + 1}
                    </span>

                    <select
                      value={slot.iconSymbol}
                      onChange={(e) =>
                        updateHud({
                          skillSlots: hud.skillSlots.map((s) =>
                            s.slotIndex === slot.slotIndex
                              ? { ...s, iconSymbol: e.target.value }
                              : s
                          ),
                        })
                      }
                      className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-sm"
                    >
                      {ICON_GLYPHS.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>

                    <select
                      value={slot.skillId}
                      onChange={(e) => {
                        const sk = gameSystem.skills.find((x) => x.id === e.target.value);
                        updateHud({
                          skillSlots: hud.skillSlots.map((s) =>
                            s.slotIndex === slot.slotIndex
                              ? {
                                  ...s,
                                  skillId: e.target.value,
                                  label: sk?.name.split(' ')[0] ?? s.label,
                                }
                              : s
                          ),
                        });
                      }}
                      className="min-w-[160px] flex-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-100"
                    >
                      {gameSystem.skills.length === 0 ? (
                        <option value="">-- No skills defined --</option>
                      ) : (
                        gameSystem.skills.map((sk) => (
                          <option key={sk.id} value={sk.id}>
                            {sk.name} ({sk.mpCost} MP · {sk.cooldown}s)
                          </option>
                        ))
                      )}
                    </select>

                    <input
                      type="text"
                      value={slot.label}
                      onChange={(e) =>
                        updateHud({
                          skillSlots: hud.skillSlots.map((s) =>
                            s.slotIndex === slot.slotIndex ? { ...s, label: e.target.value } : s
                          ),
                        })
                      }
                      placeholder="Btn label"
                      className="w-24 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-100"
                    />

                    <input
                      type="color"
                      value={slot.accentColor}
                      onChange={(e) =>
                        updateHud({
                          skillSlots: hud.skillSlots.map((s) =>
                            s.slotIndex === slot.slotIndex
                              ? { ...s, accentColor: e.target.value }
                              : s
                          ),
                        })
                      }
                      className="h-7 w-8 cursor-pointer rounded border border-slate-700 bg-transparent"
                    />

                    <button
                      type="button"
                      onClick={() =>
                        setCapturingTarget({ kind: 'slot', slotIndex: slot.slotIndex })
                      }
                      className={`min-w-[92px] rounded border px-2.5 py-1 font-mono text-[11px] font-semibold ${
                        isListening
                          ? 'animate-pulse border-amber-400 bg-amber-500/20 text-amber-200'
                          : hasConflict
                            ? 'border-red-500/60 bg-red-500/15 text-red-300'
                            : 'border-slate-700 bg-slate-900 text-sky-300 hover:border-blue-500'
                      }`}
                    >
                      {isListening ? 'Press Key...' : `[${slot.hotkeyLabel}]`}
                    </button>

                    <button
                      type="button"
                      disabled={hud.skillSlots.length <= 1}
                      onClick={() => {
                        const filtered = hud.skillSlots
                          .filter((s) => s.slotIndex !== slot.slotIndex)
                          .map((s, newIdx) => ({ ...s, slotIndex: newIdx }));
                        updateHud({ skillSlots: filtered });
                      }}
                      className="rounded p-1.5 text-slate-400 hover:bg-red-500/10 hover:text-red-400 disabled:opacity-30"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {subTab === 'hotkeys' && (
        <div className="flex-1 overflow-y-auto p-6">
          <div className="mx-auto max-w-3xl space-y-4 rounded-lg border border-slate-800 bg-[#131B2E] p-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  Hotkey Binding Manager (Gameplay & Quick Menus)
                </h2>
                <p className="text-xs text-slate-400">
                  Click any key button and press a keyboard key to rebind instantly in Playtest
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  updateHud({
                    hotkeys: JSON.parse(JSON.stringify(INITIAL_GAME_SYSTEM.hud!.hotkeys)),
                  })
                }
                className="flex items-center gap-1.5 rounded border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Defaults
              </button>
            </div>

            <div className="divide-y divide-slate-800 rounded border border-slate-800 bg-[#0F172A]">
              {hud.hotkeys.map((hk) => {
                const isListening =
                  capturingTarget?.kind === 'action' &&
                  capturingTarget.actionId === hk.actionId;
                const hasConflict = (keyCounts[hk.keyCode] ?? 0) > 1;
                return (
                  <div
                    key={hk.actionId}
                    className="flex items-center justify-between gap-4 px-4 py-3"
                  >
                    <div>
                      <div className="flex items-center gap-2 font-medium text-slate-100">
                        <span>{hk.label}</span>
                        {hasConflict && (
                          <span className="flex items-center gap-1 text-[10px] text-amber-400">
                            <AlertTriangle className="h-3 w-3" />
                            Duplicate Key
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400">{hk.description}</div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] text-slate-500">{hk.keyCode}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setCapturingTarget({ kind: 'action', actionId: hk.actionId })
                        }
                        className={`min-w-[110px] rounded border px-3 py-1.5 font-mono text-xs font-semibold transition-colors ${
                          isListening
                            ? 'animate-pulse border-amber-400 bg-amber-500/20 text-amber-200'
                            : hasConflict
                              ? 'border-amber-500/60 bg-amber-500/10 text-amber-300'
                              : 'border-slate-700 bg-slate-900 text-sky-300 hover:border-blue-500'
                        }`}
                      >
                        {isListening ? 'Press any key...' : hk.keyLabel}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
