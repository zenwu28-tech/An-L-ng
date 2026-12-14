import React, { useMemo, useRef, useState } from 'react';
import {
  GitBranch,
  Layers,
  Play,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  AnimationClipMeta,
  BehaviorData,
  BehaviorStateMachine,
  FsmConditionType,
  FsmStateNode,
  FsmTransition,
  GameplayGenreKitId,
} from '../types/engine';
import {
  GENRE_PLUGIN_KITS,
  createGenreStateMachineTemplate,
} from '../utils/physicsCore';

interface StateMachineModalProps {
  behavior: BehaviorData;
  clips: AnimationClipMeta[];
  activeGenreKit?: GameplayGenreKitId;
  onSave: (nextBehavior: BehaviorData) => void;
  onClose: () => void;
}

const STATE_KINDS: FsmStateNode['kind'][] = [
  'Idle',
  'Move',
  'Jump',
  'Attack',
  'Special',
  'Guard',
  'Hitstun',
  'Dead',
  'Custom',
];

const CONDITION_TYPES: { id: FsmConditionType; label: string; hint: string }[] = [
  { id: 'InputPressed', label: 'Input Pressed (Key)', hint: 'VD: J, K, SPACE, F' },
  { id: 'MotionCommand', label: 'Motion Command (M.U.G.E.N)', hint: 'VD: 236+J, 214+J, 623+J' },
  { id: 'Moving', label: 'Moving (Đang di chuyển)', hint: 'Velocity X/Y > 0' },
  { id: 'OnGround', label: 'On Ground (Chạm đất)', hint: 'Grounded / Z == 0' },
  { id: 'InAir', label: 'In Air (Trên không)', hint: 'Đang nhảy / Rơi' },
  { id: 'AnimFinished', label: 'Animation Finished', hint: 'Clip kết thúc' },
  { id: 'Guarding', label: 'Hold Back to Guard', hint: 'Giữ phím lùi khi đối diện địch' },
  { id: 'HitstunActive', label: 'Hitstun Active', hint: 'Đang bị choáng trúng đòn' },
  { id: 'HpBelowPercent', label: 'HP <= %', hint: 'Ngưỡng % HP Boss / Fighter' },
  { id: 'LocalVarCompare', label: 'Local Variable', hint: 'So sánh biến cục bộ' },
  { id: 'Always', label: 'Always (Tự động chuyển)', hint: 'Chuyển ngay theo priority' },
];

const KIND_BORDER: Record<FsmStateNode['kind'], string> = {
  Idle: 'border-sky-500/60 bg-sky-950/35',
  Move: 'border-emerald-500/60 bg-emerald-950/35',
  Jump: 'border-indigo-500/60 bg-indigo-950/35',
  Attack: 'border-rose-500/60 bg-rose-950/35',
  Special: 'border-amber-500/70 bg-amber-950/40',
  Guard: 'border-cyan-500/60 bg-cyan-950/35',
  Hitstun: 'border-orange-500/70 bg-orange-950/40',
  Dead: 'border-slate-600 bg-slate-900',
  Custom: 'border-violet-500/60 bg-violet-950/35',
};

export const StateMachineModal: React.FC<StateMachineModalProps> = ({
  behavior,
  clips,
  activeGenreKit,
  onSave,
  onClose,
}) => {
  const [fsm, setFsm] = useState<BehaviorStateMachine>(() =>
    behavior.stateMachine
      ? JSON.parse(JSON.stringify(behavior.stateMachine))
      : createGenreStateMachineTemplate(activeGenreKit ?? 'ActionRPG_Zelda')
  );
  const [selectedStateId, setSelectedStateId] = useState<string>(
    () =>
      behavior.stateMachine?.entryStateId ??
      behavior.stateMachine?.states[0]?.id ??
      'st_idle'
  );
  const [templateChoice, setTemplateChoice] = useState<GameplayGenreKitId>(
    activeGenreKit && activeGenreKit !== 'Custom' ? activeGenreKit : 'Fighter_MUGEN'
  );
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    stateId: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const selectedState = useMemo(
    () => fsm.states.find((s) => s.id === selectedStateId) ?? fsm.states[0] ?? null,
    [fsm.states, selectedStateId]
  );

  const updateState = (stateId: string, patch: Partial<FsmStateNode>) => {
    setFsm((prev) => ({
      ...prev,
      states: prev.states.map((s) => (s.id === stateId ? { ...s, ...patch } : s)),
    }));
  };

  const handleAddState = () => {
    const idx = fsm.states.length + 1;
    const newId = `st_${Date.now().toString(36)}_${idx}`;
    const newNode: FsmStateNode = {
      id: newId,
      name: `State ${idx}`,
      kind: 'Custom',
      x: 160 + ((idx * 48) % 360),
      y: 120 + ((idx * 36) % 240),
      clipId: clips[0]?.clipId,
      moveSpeedScale: 1,
      loops: true,
      transitions: [],
    };
    setFsm((prev) => ({ ...prev, states: [...prev.states, newNode] }));
    setSelectedStateId(newId);
  };

  const handleDeleteState = (stateId: string) => {
    if (fsm.states.length <= 1) return;
    const remaining = fsm.states
      .filter((s) => s.id !== stateId)
      .map((s) => ({
        ...s,
        transitions: s.transitions.filter((tr) => tr.toStateId !== stateId),
      }));
    const nextEntry =
      fsm.entryStateId === stateId ? remaining[0]?.id ?? '' : fsm.entryStateId;
    setFsm((prev) => ({
      ...prev,
      entryStateId: nextEntry,
      states: remaining,
    }));
    setSelectedStateId(remaining[0]?.id ?? '');
  };

  const handleAddTransition = () => {
    if (!selectedState || fsm.states.length === 0) return;
    const target =
      fsm.states.find((s) => s.id !== selectedState.id) ?? fsm.states[0];
    const tr: FsmTransition = {
      id: `tr_${Date.now().toString(36)}`,
      toStateId: target.id,
      conditionType: 'InputPressed',
      param: 'J',
      priority: 5,
    };
    updateState(selectedState.id, {
      transitions: [...(selectedState.transitions ?? []), tr],
    });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const { stateId, startX, startY, origX, origY } = dragRef.current;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    updateState(stateId, {
      x: Math.max(12, Math.min(720, Math.round(origX + dx))),
      y: Math.max(12, Math.min(440, Math.round(origY + dy))),
    });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleLoadTemplate = () => {
    const nextFsm = createGenreStateMachineTemplate(templateChoice);
    setFsm(nextFsm);
    setSelectedStateId(nextFsm.entryStateId);
  };

  const handleApplySave = () => {
    onSave({
      ...behavior,
      stateMachine: fsm,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="flex h-[88vh] w-full max-w-6xl flex-col rounded-lg border border-slate-700 bg-[#0F172A] text-xs shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#131B2E] px-5 py-3">
          <div className="flex items-center gap-2.5">
            <GitBranch className="h-4 w-4 text-sky-400" />
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                Visual State Machine (FSM) — {behavior.name}
              </h2>
              <p className="text-[11px] text-slate-400">
                Trình biên tập Luật chơi &amp; Trạng thái trực quan (PGMMV / M.U.G.E.N StateDef) · Kéo node để sắp xếp
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 rounded border border-slate-700 bg-[#0B1120] px-2.5 py-1.5 text-slate-200">
              <input
                type="checkbox"
                checked={fsm.enabled}
                onChange={(e) =>
                  setFsm((prev) => ({ ...prev, enabled: e.target.checked }))
                }
                className="accent-sky-500"
              />
              Enable FSM Runtime
            </label>

            <select
              value={templateChoice}
              onChange={(e) => setTemplateChoice(e.target.value as GameplayGenreKitId)}
              className="rounded border border-slate-700 bg-[#0B1120] px-2 py-1.5 text-slate-100"
            >
              {GENRE_PLUGIN_KITS.map((k) => (
                <option key={k.kitId} value={k.kitId}>
                  Template: {k.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleLoadTemplate}
              className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded border border-amber-500/40 bg-amber-600/20 px-2.5 py-1.5 font-medium text-amber-200 hover:bg-amber-600/35"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Load Template
            </button>

            <button
              type="button"
              onClick={handleAddState}
              className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded bg-blue-600 px-2.5 py-1.5 font-medium text-white hover:bg-blue-500"
            >
              <Plus className="h-3.5 w-3.5" />
              Add State
            </button>

            <button
              type="button"
              onClick={onClose}
              className="rounded p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Main 2-Pane Split */}
        <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-12">
          {/* Left: Interactive FSM Graph Canvas */}
          <div
            ref={canvasRef}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            className="relative min-h-[360px] overflow-auto border-b border-slate-800 bg-[#080D1A] lg:col-span-7 lg:border-r lg:border-b-0"
            style={{
              backgroundImage:
                'radial-gradient(circle, rgba(148,163,184,0.14) 1px, transparent 1px)',
              backgroundSize: '20px 20px',
            }}
          >
            <div className="relative h-[520px] min-w-[820px]">
              {/* SVG Transition Edges */}
              <svg className="pointer-events-none absolute inset-0 h-full w-full">
                <defs>
                  <marker
                    id="fsm-arrow"
                    markerWidth="8"
                    markerHeight="8"
                    refX="7"
                    refY="4"
                    orient="auto"
                  >
                    <path d="M0,1 L7,4 L0,7 Z" fill="#38bdf8" />
                  </marker>
                </defs>
                {fsm.states.flatMap((fromNode) =>
                  (fromNode.transitions ?? []).map((tr, trIdx) => {
                    const toNode = fsm.states.find((s) => s.id === tr.toStateId);
                    if (!toNode) return null;
                    const x1 = fromNode.x + 88;
                    const y1 = fromNode.y + 34;
                    const x2 = toNode.x + 88;
                    const y2 = toNode.y + 34;
                    const mx = (x1 + x2) / 2;
                    const my = (y1 + y2) / 2 - 16 - (trIdx % 3) * 12;
                    const label =
                      tr.param && tr.param.trim()
                        ? `${tr.conditionType}:${tr.param}`
                        : tr.conditionType;
                    return (
                      <g key={tr.id}>
                        <path
                          d={`M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`}
                          fill="none"
                          stroke={
                            fromNode.id === selectedState?.id ? '#38bdf8' : '#475569'
                          }
                          strokeWidth={fromNode.id === selectedState?.id ? 2 : 1.3}
                          markerEnd="url(#fsm-arrow)"
                        />
                        <text
                          x={mx}
                          y={my + 2}
                          textAnchor="middle"
                          fill="#cbd5e1"
                          fontSize="10"
                          fontFamily="monospace"
                        >
                          {label}
                        </text>
                      </g>
                    );
                  })
                )}
              </svg>

              {/* Draggable State Nodes */}
              {fsm.states.map((node) => {
                const isSel = node.id === selectedState?.id;
                const isEntry = node.id === fsm.entryStateId;
                return (
                  <div
                    key={node.id}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setSelectedStateId(node.id);
                      dragRef.current = {
                        stateId: node.id,
                        startX: e.clientX,
                        startY: e.clientY,
                        origX: node.x,
                        origY: node.y,
                      };
                    }}
                    style={{ left: node.x, top: node.y }}
                    className={`absolute w-44 cursor-grab select-none rounded-lg border p-2.5 shadow-lg active:cursor-grabbing ${
                      KIND_BORDER[node.kind] ?? KIND_BORDER.Custom
                    } ${isSel ? 'ring-2 ring-sky-400' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate font-semibold text-slate-100">
                        {node.name}
                      </span>
                      <span className="font-mono text-[10px] text-slate-300">
                        {node.kind}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between font-mono text-[10px] text-slate-400">
                      <span className="truncate">
                        {node.clipId ? `Clip: ${node.clipId}` : 'No clip'}
                      </span>
                      <span className="tabular-nums">
                        {node.transitions?.length ?? 0} out
                      </span>
                    </div>
                    {isEntry && (
                      <div className="mt-1.5 flex items-center gap-1 font-mono text-[10px] font-semibold text-emerald-300">
                        <Play className="h-2.5 w-2.5" /> ENTRY STATE
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Selected State & Transitions Inspector */}
          <div className="flex flex-col overflow-y-auto bg-[#131B2E] p-4 lg:col-span-5">
            {selectedState ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <div>
                    <div className="text-sm font-semibold text-slate-100">
                      {selectedState.name}
                    </div>
                    <div className="font-mono text-[10px] text-slate-400">
                      ID: {selectedState.id}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {fsm.entryStateId !== selectedState.id && (
                      <button
                        type="button"
                        onClick={() =>
                          setFsm((prev) => ({
                            ...prev,
                            entryStateId: selectedState.id,
                          }))
                        }
                        className="rounded border border-emerald-500/40 bg-emerald-600/20 px-2 py-1 text-[11px] font-medium text-emerald-200 hover:bg-emerald-600/35"
                      >
                        Set Entry
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={fsm.states.length <= 1}
                      onClick={() => handleDeleteState(selectedState.id)}
                      className="rounded border border-slate-700 p-1 text-red-400 hover:border-red-600 disabled:opacity-40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">
                      State Name
                    </label>
                    <input
                      type="text"
                      value={selectedState.name}
                      onChange={(e) =>
                        updateState(selectedState.id, { name: e.target.value })
                      }
                      className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1.5 text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">
                      State Kind
                    </label>
                    <select
                      value={selectedState.kind}
                      onChange={(e) =>
                        updateState(selectedState.id, {
                          kind: e.target.value as FsmStateNode['kind'],
                        })
                      }
                      className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1.5 text-slate-100"
                    >
                      {STATE_KINDS.map((k) => (
                        <option key={k} value={k}>
                          {k}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">
                      Director Animation Clip
                    </label>
                    <select
                      value={selectedState.clipId ?? ''}
                      onChange={(e) =>
                        updateState(selectedState.id, {
                          clipId: e.target.value || undefined,
                        })
                      }
                      className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1.5 text-slate-100"
                    >
                      <option value="">(Keep Current Clip)</option>
                      {clips.map((c) => (
                        <option key={c.clipId} value={c.clipId}>
                          {c.name} ({c.clipId})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">
                      Move Speed Scale
                    </label>
                    <input
                      type="number"
                      step={0.1}
                      min={0}
                      max={3}
                      value={selectedState.moveSpeedScale ?? 1}
                      onChange={(e) =>
                        updateState(selectedState.id, {
                          moveSpeedScale: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1.5 font-mono tabular-nums text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">
                      OnEnter Jump/VZ Impulse
                    </label>
                    <input
                      type="number"
                      step={20}
                      value={selectedState.vzImpulse ?? 0}
                      onChange={(e) =>
                        updateState(selectedState.id, {
                          vzImpulse: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1.5 font-mono tabular-nums text-slate-100"
                    />
                  </div>
                  <div className="flex flex-col justify-end gap-1.5 pb-0.5">
                    <label className="flex items-center gap-1.5 text-slate-200">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedState.canGuard)}
                        onChange={(e) =>
                          updateState(selectedState.id, {
                            canGuard: e.target.checked,
                          })
                        }
                        className="accent-cyan-500"
                      />
                      Can Guard (Block Hits)
                    </label>
                    <label className="flex items-center gap-1.5 text-slate-200">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedState.grantInvuln)}
                        onChange={(e) =>
                          updateState(selectedState.id, {
                            grantInvuln: e.target.checked,
                          })
                        }
                        className="accent-amber-500"
                      />
                      Invulnerable (i-Frames)
                    </label>
                  </div>
                </div>

                {/* Transitions List */}
                <div className="space-y-2 rounded border border-slate-800 bg-[#0F172A] p-3">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-semibold text-slate-200">
                      <Layers className="h-3.5 w-3.5 text-sky-400" />
                      Outgoing Transitions ({selectedState.transitions?.length ?? 0})
                    </span>
                    <button
                      type="button"
                      onClick={handleAddTransition}
                      className="flex items-center gap-1 rounded bg-sky-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-sky-500"
                    >
                      <Plus className="h-3 w-3" />
                      Add Rule
                    </button>
                  </div>

                  {(selectedState.transitions ?? []).length === 0 ? (
                    <div className="py-3 text-center text-[11px] text-slate-500">
                      Chưa có rule chuyển trạng thái. Bấm &quot;Add Rule&quot; để nối sang State khác.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {(selectedState.transitions ?? []).map((tr) => (
                        <div
                          key={tr.id}
                          className="space-y-2 rounded border border-slate-800 bg-[#131B2E] p-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <select
                              value={tr.toStateId}
                              onChange={(e) =>
                                updateState(selectedState.id, {
                                  transitions: selectedState.transitions.map((item) =>
                                    item.id === tr.id
                                      ? { ...item, toStateId: e.target.value }
                                      : item
                                  ),
                                })
                              }
                              className="flex-1 rounded border border-slate-700 bg-[#0F172A] px-2 py-1 font-medium text-sky-200"
                            >
                              {fsm.states.map((s) => (
                                <option key={s.id} value={s.id}>
                                  → {s.name}
                                </option>
                              ))}
                            </select>
                            <input
                              type="number"
                              title="Priority"
                              value={tr.priority ?? 1}
                              onChange={(e) =>
                                updateState(selectedState.id, {
                                  transitions: selectedState.transitions.map((item) =>
                                    item.id === tr.id
                                      ? { ...item, priority: Number(e.target.value) || 0 }
                                      : item
                                  ),
                                })
                              }
                              className="w-14 rounded border border-slate-700 bg-[#0F172A] px-1.5 py-1 text-center font-mono tabular-nums text-slate-200"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateState(selectedState.id, {
                                  transitions: selectedState.transitions.filter(
                                    (item) => item.id !== tr.id
                                  ),
                                })
                              }
                              className="text-slate-400 hover:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <select
                              value={tr.conditionType}
                              onChange={(e) =>
                                updateState(selectedState.id, {
                                  transitions: selectedState.transitions.map((item) =>
                                    item.id === tr.id
                                      ? {
                                          ...item,
                                          conditionType: e.target.value as FsmConditionType,
                                        }
                                      : item
                                  ),
                                })
                              }
                              className="rounded border border-slate-700 bg-[#0F172A] px-2 py-1 text-slate-100"
                            >
                              {CONDITION_TYPES.map((ct) => (
                                <option key={ct.id} value={ct.id}>
                                  {ct.label}
                                </option>
                              ))}
                            </select>
                            <input
                              type="text"
                              placeholder="Param (VD: 236+J or K)"
                              value={tr.param ?? ''}
                              onChange={(e) =>
                                updateState(selectedState.id, {
                                  transitions: selectedState.transitions.map((item) =>
                                    item.id === tr.id
                                      ? { ...item, param: e.target.value }
                                      : item
                                  ),
                                })
                              }
                              className="rounded border border-slate-700 bg-[#0F172A] px-2 py-1 font-mono text-slate-100"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="text-slate-400">Select a State node to inspect.</div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-800 bg-[#131B2E] px-5 py-3">
          <span className="text-[11px] text-slate-400">
            Motion Syntax: <span className="font-mono text-slate-200">236+J</span> (↓↘→ + Attack) ·{' '}
            <span className="font-mono text-slate-200">214+J</span> (↓↙← + Attack) ·{' '}
            <span className="font-mono text-slate-200">623+J</span> (→↓↘ + Attack)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-slate-700 px-3 py-1.5 text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApplySave}
              className="rounded bg-blue-600 px-4 py-1.5 font-semibold text-white hover:bg-blue-500"
            >
              Save Visual FSM
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
