import React, { useEffect, useState } from 'react';
import {
  Bot,
  Camera,
  CloudFog,
  Coins,
  Crosshair,
  Grid3x3,
  Layers,
  Music,
  Play,
  Plus,
  ShieldAlert,
  SlidersHorizontal,
  Square,
  Sun,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  AnimationClipMeta,
  AudioAssetEntry,
  AutoScrollDirection,
  EnemyAiConfig,
  EnemyAiPreset,
  EnemyTacticStyle,
  EnemyTypeRole,
  EntityInstanceData,
  ForegroundFogConfig,
  GameplayPhysicsMode,
  LootDropEntry,
  LootDropTable,
  MapCameraConfig,
  MapData,
  MapLightingConfig,
  MapScrollLoopMode,
  ParallaxLayerConfig,
  ParticlePresetConfig,
  PointLightConfig,
  SceneAudioConfig,
  Sprite2DAsset,
  TilesetData,
} from '../types/engine';
import { mergeWeatherPresets } from '../utils/environmentPresets';
import {
  DEFAULT_ENEMY_AI,
  DEFAULT_LOOT_TABLE,
  DEFAULT_MAP_AUDIO,
  DEFAULT_MAP_CAMERA,
  DEFAULT_POINT_LIGHT,
  resolveFogLayer,
  resolveMapAudio,
  resolveMapCamera,
  resolveMapLighting,
} from '../data/initialProject';
import { webAudioManager } from '../utils/audioManager';
import {
  ENEMY_TACTIC_OPTIONS,
  ENEMY_TYPE_OPTIONS,
  ENEMY_TYPE_PROFILES,
  applyEnemyTypeProfile,
  resolveEnemyAiSettings,
} from '../utils/tacticalAi';
import { BUILTIN_STATUS_EFFECTS } from '../utils/statusEffects';
import { apiFetch } from '../utils/apiClient';
import { nextAvailableMapId } from '../utils/mapHelpers';
import { StatusEffectConfig, SkillStatusApplication } from '../types/engine';

interface ObjectPropertiesModalProps {
  entity: EntityInstanceData;
  sprites: Sprite2DAsset[];
  clips?: AnimationClipMeta[];
  availableTags: string[];
  statusEffects?: StatusEffectConfig[];
  onSave: (updated: EntityInstanceData) => void;
  onClose: () => void;
}

export const ObjectPropertiesModal: React.FC<ObjectPropertiesModalProps> = ({
  entity,
  sprites,
  clips = [],
  availableTags,
  statusEffects = BUILTIN_STATUS_EFFECTS,
  onSave,
  onClose,
}) => {
  const [draft, setDraft] = useState<EntityInstanceData>(() => ({
    ...entity,
    tags: [...entity.tags],
    physicsOverride: { ...entity.physicsOverride },
    initialLocalVars: { ...entity.initialLocalVars },
  }));
  const [newVarKey, setNewVarKey] = useState('');
  const [newVarVal, setNewVarVal] = useState('0');

  const toggleTag = (tag: string) => {
    setDraft((prev) => ({
      ...prev,
      tags: prev.tags.includes(tag)
        ? prev.tags.filter((t) => t !== tag)
        : [...prev.tags, tag],
    }));
  };

  const handleAddVar = () => {
    const key = newVarKey.trim();
    if (!key) return;
    const num = Number(newVarVal);
    setDraft((prev) => ({
      ...prev,
      initialLocalVars: {
        ...prev.initialLocalVars,
        [key]: Number.isNaN(num) ? newVarVal : num,
      },
    }));
    setNewVarKey('');
    setNewVarVal('0');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(draft);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <form
        onSubmit={handleSubmit}
        className="flex max-h-[85vh] w-full max-w-xl flex-col rounded-lg border border-slate-700 bg-[#131B2E] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              Object Properties
            </h2>
            <p className="font-mono text-[11px] text-slate-400">
              {entity.instanceId} · {entity.prefabId}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-slate-400">Object Name</label>
              <input
                type="text"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-slate-400">Sprite2D Asset</label>
              <select
                value={draft.spriteId ?? ''}
                onChange={(e) => setDraft({ ...draft, spriteId: e.target.value })}
                className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-slate-100"
              >
                <option value="">None (Solid Shape)</option>
                {sprites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.id})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-3">
            <div>
              <label className="mb-1 block text-slate-400">Pixel X</label>
              <input
                type="number"
                value={draft.x}
                onChange={(e) => setDraft({ ...draft, x: Number(e.target.value) || 0 })}
                className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-slate-400">Pixel Y</label>
              <input
                type="number"
                value={draft.y}
                onChange={(e) => setDraft({ ...draft, y: Number(e.target.value) || 0 })}
                className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-slate-400">Z-Order</label>
              <input
                type="number"
                value={draft.layerOrder}
                onChange={(e) =>
                  setDraft({ ...draft, layerOrder: Number(e.target.value) || 0 })
                }
                className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-slate-400">Y-Sort Foot Offset</label>
              <input
                type="number"
                value={draft.footOffset ?? 0}
                onChange={(e) =>
                  setDraft({ ...draft, footOffset: Number(e.target.value) || 0 })
                }
                className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
              />
            </div>
          </div>

          <div className="space-y-3 rounded border border-slate-800 bg-[#0F172A] p-3">
            <div className="font-medium text-slate-200">PhysicsBody2D & Collider</div>
            <div className="grid grid-cols-4 gap-2">
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Shape</label>
                <select
                  value={draft.physicsOverride.colliderType}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      physicsOverride: {
                        ...draft.physicsOverride,
                        colliderType: e.target.value as 'AABB' | 'Circle',
                      },
                    })
                  }
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-100"
                >
                  <option value="AABB">AABB</option>
                  <option value="Circle">Circle</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Width</label>
                <input
                  type="number"
                  value={draft.physicsOverride.width}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      physicsOverride: {
                        ...draft.physicsOverride,
                        width: Math.max(4, Number(e.target.value) || 4),
                      },
                    })
                  }
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Height</label>
                <input
                  type="number"
                  value={draft.physicsOverride.height}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      physicsOverride: {
                        ...draft.physicsOverride,
                        height: Math.max(4, Number(e.target.value) || 4),
                      },
                    })
                  }
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Radius</label>
                <input
                  type="number"
                  value={draft.physicsOverride.radius}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      physicsOverride: {
                        ...draft.physicsOverride,
                        radius: Math.max(2, Number(e.target.value) || 2),
                      },
                    })
                  }
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <label className="flex items-center gap-1.5 text-slate-300">
                <input
                  type="checkbox"
                  checked={draft.physicsOverride.isSolid}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      physicsOverride: {
                        ...draft.physicsOverride,
                        isSolid: e.target.checked,
                      },
                    })
                  }
                  className="accent-blue-500"
                />
                Solid Collision
              </label>
              <label className="flex items-center gap-1.5 text-slate-300">
                <input
                  type="checkbox"
                  checked={draft.physicsOverride.isStatic}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      physicsOverride: {
                        ...draft.physicsOverride,
                        isStatic: e.target.checked,
                      },
                    })
                  }
                  className="accent-blue-500"
                />
                Static Body
              </label>
              <label className="flex items-center gap-1.5 text-slate-300">
                <input
                  type="checkbox"
                  checked={Boolean(draft.physicsOverride.groundShadow)}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      physicsOverride: {
                        ...draft.physicsOverride,
                        groundShadow: e.target.checked,
                      },
                    })
                  }
                  className="accent-blue-500"
                />
                2.5D Shadow
              </label>
              <label className="flex items-center gap-1.5 text-slate-300">
                <input
                  type="checkbox"
                  checked={Boolean(draft.physicsOverride.pushable)}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      physicsOverride: {
                        ...draft.physicsOverride,
                        pushable: e.target.checked,
                      },
                    })
                  }
                  className="accent-blue-500"
                />
                Fighter Pushbox
              </label>
              <label className="flex items-center gap-1.5 text-slate-300">
                <input
                  type="checkbox"
                  checked={Boolean(draft.physicsOverride.canGuardBack)}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      physicsOverride: {
                        ...draft.physicsOverride,
                        canGuardBack: e.target.checked,
                      },
                    })
                  }
                  className="accent-cyan-500"
                />
                Hold-Back Guard
              </label>
            </div>

            <div className="grid grid-cols-4 gap-2 border-t border-slate-800/70 pt-2.5">
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Jump Speed</label>
                <input
                  type="number"
                  step={10}
                  min={0}
                  value={draft.physicsOverride.jumpSpeed ?? 440}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      physicsOverride: {
                        ...draft.physicsOverride,
                        jumpSpeed: Math.max(0, Number(e.target.value) || 0),
                      },
                    })
                  }
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Coyote (s)</label>
                <input
                  type="number"
                  step={0.02}
                  min={0}
                  max={0.5}
                  value={draft.physicsOverride.coyoteTime ?? 0.12}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      physicsOverride: {
                        ...draft.physicsOverride,
                        coyoteTime: Math.max(0, Number(e.target.value) || 0),
                      },
                    })
                  }
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Jump Buf (s)</label>
                <input
                  type="number"
                  step={0.02}
                  min={0}
                  max={0.5}
                  value={draft.physicsOverride.jumpBuffer ?? 0.12}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      physicsOverride: {
                        ...draft.physicsOverride,
                        jumpBuffer: Math.max(0, Number(e.target.value) || 0),
                      },
                    })
                  }
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Air Jumps</label>
                <input
                  type="number"
                  min={0}
                  max={5}
                  value={draft.physicsOverride.maxAirJumps ?? 0}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      physicsOverride: {
                        ...draft.physicsOverride,
                        maxAirJumps: Math.max(0, Number(e.target.value) || 0),
                      },
                    })
                  }
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                />
              </div>
            </div>
          </div>

          <div className="space-y-3 rounded border border-slate-800 bg-[#0F172A] p-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-medium text-slate-200">
                <Sun className="h-3.5 w-3.5 text-amber-400" />
                2D Point Light Emitter (Torch / Glow)
              </span>
              <label className="flex items-center gap-1.5 text-slate-200">
                <input
                  type="checkbox"
                  checked={Boolean(draft.pointLight?.enabled)}
                  onChange={(e) => {
                    const base: PointLightConfig = draft.pointLight ?? {
                      ...DEFAULT_POINT_LIGHT,
                      color: '#fb923c',
                    };
                    setDraft({
                      ...draft,
                      pointLight: { ...base, enabled: e.target.checked },
                    });
                  }}
                  className="accent-amber-500"
                />
                Enabled
              </label>
            </div>
            {draft.pointLight?.enabled && (
              <div className="grid grid-cols-4 gap-2 pt-1">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">Color</label>
                  <input
                    type="color"
                    value={draft.pointLight.color}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        pointLight: { ...draft.pointLight!, color: e.target.value },
                      })
                    }
                    className="h-7 w-full cursor-pointer rounded border border-slate-700 bg-transparent"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">Radius (px)</label>
                  <input
                    type="number"
                    min={16}
                    max={480}
                    value={draft.pointLight.radius}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        pointLight: {
                          ...draft.pointLight!,
                          radius: Math.max(16, Number(e.target.value) || 64),
                        },
                      })
                    }
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">Intensity</label>
                  <input
                    type="number"
                    step={0.05}
                    min={0.1}
                    max={1.5}
                    value={draft.pointLight.intensity}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        pointLight: {
                          ...draft.pointLight!,
                          intensity: Math.max(0.1, Math.min(1.5, Number(e.target.value) || 0.8)),
                        },
                      })
                    }
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">Flicker Spd</label>
                  <input
                    type="number"
                    step={0.5}
                    min={0}
                    max={25}
                    value={draft.pointLight.flickerSpeed}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        pointLight: {
                          ...draft.pointLight!,
                          flickerSpeed: Math.max(0, Number(e.target.value) || 0),
                        },
                      })
                    }
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">Flicker Amt</label>
                  <input
                    type="number"
                    step={0.02}
                    min={0}
                    max={0.5}
                    value={draft.pointLight.flickerAmount}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        pointLight: {
                          ...draft.pointLight!,
                          flickerAmount: Math.max(0, Math.min(0.5, Number(e.target.value) || 0)),
                        },
                      })
                    }
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">Offset X</label>
                  <input
                    type="number"
                    value={draft.pointLight.offsetX}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        pointLight: {
                          ...draft.pointLight!,
                          offsetX: Number(e.target.value) || 0,
                        },
                      })
                    }
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">Offset Y</label>
                  <input
                    type="number"
                    value={draft.pointLight.offsetY}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        pointLight: {
                          ...draft.pointLight!,
                          offsetY: Number(e.target.value) || 0,
                        },
                      })
                    }
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Enemy AI Behavior Presets */}
          <div className="space-y-3 rounded border border-slate-800 bg-[#0F172A] p-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-medium text-slate-200">
                <Crosshair className="h-3.5 w-3.5 text-rose-400" />
                Enemy AI Presets & Pathfinding
              </span>
              <label className="flex items-center gap-1.5 text-slate-200">
                <input
                  type="checkbox"
                  checked={Boolean(draft.enemyAi?.enabled)}
                  onChange={(e) => {
                    const base: EnemyAiConfig = draft.enemyAi ?? { ...DEFAULT_ENEMY_AI };
                    setDraft({
                      ...draft,
                      enemyAi: { ...base, enabled: e.target.checked },
                    });
                  }}
                  className="accent-rose-500"
                />
                Kích hoạt AI
              </label>
            </div>

            {draft.enemyAi?.enabled && (() => {
              const resolvedAi = resolveEnemyAiSettings(draft.enemyAi);
              const typeDesc = ENEMY_TYPE_PROFILES[resolvedAi.enemyType]?.description ?? '';
              return (
              <div className="space-y-2.5 pt-1">
                <div className="grid grid-cols-1 gap-2 rounded border border-rose-500/20 bg-slate-900/70 p-2 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-[11px] text-rose-300">
                      Loại Enemy (Enemy Type)
                    </label>
                    <select
                      value={resolvedAi.enemyType}
                      onChange={(e) => {
                        const nextType = e.target.value as EnemyTypeRole;
                        setDraft({
                          ...draft,
                          enemyAi: applyEnemyTypeProfile(draft.enemyAi!, nextType),
                        });
                      }}
                      className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-slate-100"
                    >
                      {ENEMY_TYPE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-amber-300">
                      Chiến thuật (Tactic)
                    </label>
                    <select
                      value={resolvedAi.tactic}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          enemyAi: {
                            ...draft.enemyAi!,
                            tactic: e.target.value as EnemyTacticStyle,
                          },
                        })
                      }
                      className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-slate-100"
                    >
                      {ENEMY_TACTIC_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-col justify-end text-[11px] text-slate-400">
                    <span>{typeDesc}</span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">AI Preset</label>
                    <select
                      value={draft.enemyAi.preset}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          enemyAi: {
                            ...draft.enemyAi!,
                            preset: e.target.value as EnemyAiPreset,
                          },
                        })
                      }
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-100"
                    >
                      <option value="Chase">Chase (Đuổi theo A*)</option>
                      <option value="Patrol">Patrol (Tuần tra tự động)</option>
                      <option value="RangedKite">Ranged Kite (Thả diều & Bắn đạn)</option>
                      <option value="BossPhase">Boss Phase (Cuồng nộ theo % HP)</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">Tầm nhìn (Vision px)</label>
                    <input
                      type="number"
                      value={draft.enemyAi.visionRange}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          enemyAi: {
                            ...draft.enemyAi!,
                            visionRange: Math.max(32, Number(e.target.value) || 160),
                          },
                        })
                      }
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">Tốc độ chạy (px/s)</label>
                    <input
                      type="number"
                      value={draft.enemyAi.moveSpeed}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          enemyAi: {
                            ...draft.enemyAi!,
                            moveSpeed: Math.max(10, Number(e.target.value) || 75),
                          },
                        })
                      }
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                    />
                  </div>
                </div>

                {/* Smart Enemy Combat Reactions */}
                <div className="space-y-2 rounded border border-slate-800 bg-slate-900/60 p-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-sky-300">
                      Phản ứng thông minh (Smart Reactions)
                    </span>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-200">
                      <label className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={resolvedAi.dodgeOnAttack}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              enemyAi: {
                                ...draft.enemyAi!,
                                dodgeOnAttack: e.target.checked,
                              },
                            })
                          }
                          className="accent-sky-500"
                        />
                        Né đòn / Né đạn
                      </label>
                      <label className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={resolvedAi.counterOnHit}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              enemyAi: {
                                ...draft.enemyAi!,
                                counterOnHit: e.target.checked,
                              },
                            })
                          }
                          className="accent-amber-500"
                        />
                        Phản kích khi trúng đòn
                      </label>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Hồi chiêu né (s)</label>
                      <input
                        type="number"
                        step={0.2}
                        value={resolvedAi.evadeCooldown}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            enemyAi: {
                              ...draft.enemyAi!,
                              evadeCooldown: Math.max(0.6, Number(e.target.value) || 2.4),
                            },
                          })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono tabular-nums text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Rút lui HP ≤ (%)</label>
                      <input
                        type="number"
                        min={0}
                        max={75}
                        value={resolvedAi.retreatLowHpPercent}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            enemyAi: {
                              ...draft.enemyAi!,
                              retreatLowHpPercent: Math.max(0, Math.min(75, Number(e.target.value) || 0)),
                            },
                          })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono tabular-nums text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Gọi đồng đội (px)</label>
                      <input
                        type="number"
                        min={0}
                        step={10}
                        value={resolvedAi.callForHelpRadius}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            enemyAi: {
                              ...draft.enemyAi!,
                              callForHelpRadius: Math.max(0, Number(e.target.value) || 0),
                            },
                          })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono tabular-nums text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Báo hiệu đòn (s)</label>
                      <input
                        type="number"
                        step={0.05}
                        min={0}
                        max={1}
                        value={resolvedAi.telegraphSeconds}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            enemyAi: {
                              ...draft.enemyAi!,
                              telegraphSeconds: Math.max(0, Math.min(1, Number(e.target.value) || 0)),
                            },
                          })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono tabular-nums text-slate-100"
                      />
                    </div>
                  </div>
                </div>

                {draft.enemyAi.preset === 'Chase' && (
                  <div className="grid grid-cols-2 gap-2 rounded bg-slate-900/60 p-2 border border-slate-800">
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Thuật toán tìm đường</label>
                      <select
                        value={draft.enemyAi.chaseMethod}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            enemyAi: {
                              ...draft.enemyAi!,
                              chaseMethod: e.target.value as 'Direct' | 'AStar',
                            },
                          })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-100"
                      >
                        <option value="AStar">A* Pathfinding (Tránh tường & vật cản)</option>
                        <option value="Direct">Direct Vector (Đâm thẳng)</option>
                      </select>
                    </div>
                    <div className="flex items-center text-[11px] text-slate-400 pt-3">
                      A* tìm đường vòng qua chướng ngại vật mượt mà với 60 FPS
                    </div>
                  </div>
                )}

                {draft.enemyAi.preset === 'Patrol' && (
                  <div className="grid grid-cols-2 gap-2 rounded bg-slate-900/60 p-2 border border-slate-800">
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Bán kính tuần tra (px)</label>
                      <input
                        type="number"
                        value={draft.enemyAi.patrolRadius}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            enemyAi: {
                              ...draft.enemyAi!,
                              patrolRadius: Math.max(16, Number(e.target.value) || 96),
                            },
                          })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Nghỉ giữa lượt (giây)</label>
                      <input
                        type="number"
                        step={0.1}
                        value={draft.enemyAi.patrolWaitSeconds}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            enemyAi: {
                              ...draft.enemyAi!,
                              patrolWaitSeconds: Math.max(0.1, Number(e.target.value) || 1.2),
                            },
                          })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                      />
                    </div>
                  </div>
                )}

                {draft.enemyAi.preset === 'RangedKite' && (
                  <div className="grid grid-cols-4 gap-2 rounded bg-slate-900/60 p-2 border border-slate-800">
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Cự ly lùi (Min px)</label>
                      <input
                        type="number"
                        value={draft.enemyAi.kiteMinDistance}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            enemyAi: {
                              ...draft.enemyAi!,
                              kiteMinDistance: Math.max(30, Number(e.target.value) || 100),
                            },
                          })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Cự ly đuổi (Max px)</label>
                      <input
                        type="number"
                        value={draft.enemyAi.kiteMaxDistance}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            enemyAi: {
                              ...draft.enemyAi!,
                              kiteMaxDistance: Math.max(50, Number(e.target.value) || 190),
                            },
                          })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Hồi chiêu (s)</label>
                      <input
                        type="number"
                        step={0.2}
                        value={draft.enemyAi.rangedAttackCooldown}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            enemyAi: {
                              ...draft.enemyAi!,
                              rangedAttackCooldown: Math.max(0.4, Number(e.target.value) || 2.0),
                            },
                          })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Tốc độ đạn (px/s)</label>
                      <input
                        type="number"
                        value={draft.enemyAi.projectileSpeed}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            enemyAi: {
                              ...draft.enemyAi!,
                              projectileSpeed: Math.max(50, Number(e.target.value) || 240),
                            },
                          })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                      />
                    </div>
                  </div>
                )}

                {draft.enemyAi.preset === 'BossPhase' && (
                  <div className="grid grid-cols-4 gap-2 rounded bg-slate-900/60 p-2 border border-slate-800">
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Ngưỡng HP (%)</label>
                      <input
                        type="number"
                        min={10}
                        max={90}
                        value={draft.enemyAi.bossPhaseThresholdHpPercent}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            enemyAi: {
                              ...draft.enemyAi!,
                              bossPhaseThresholdHpPercent: Math.max(10, Math.min(90, Number(e.target.value) || 50)),
                            },
                          })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Tăng tốc Phase 2</label>
                      <input
                        type="number"
                        step={0.1}
                        value={draft.enemyAi.bossPhase2SpeedMultiplier}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            enemyAi: {
                              ...draft.enemyAi!,
                              bossPhase2SpeedMultiplier: Math.max(1.0, Number(e.target.value) || 1.4),
                            },
                          })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Tăng sát thương</label>
                      <input
                        type="number"
                        step={0.1}
                        value={draft.enemyAi.bossPhase2AttackBuff}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            enemyAi: {
                              ...draft.enemyAi!,
                              bossPhase2AttackBuff: Math.max(1.0, Number(e.target.value) || 1.5),
                            },
                          })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Màu hào quang</label>
                      <input
                        type="color"
                        value={draft.enemyAi.bossPhase2AuraColor}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            enemyAi: {
                              ...draft.enemyAi!,
                              bossPhase2AuraColor: e.target.value,
                            },
                          })
                        }
                        className="h-7 w-full cursor-pointer rounded border border-slate-700 bg-transparent"
                      />
                    </div>
                  </div>
                )}
                {/* Director Combat & VFX Clip Integration */}
                <div className="grid grid-cols-2 gap-2 rounded border border-slate-800 bg-slate-900/60 p-2 sm:grid-cols-4">
                  <div className="col-span-2 sm:col-span-1">
                    <label className="mb-1 block text-[11px] text-slate-400">
                      Attack Clip (Director)
                    </label>
                    <select
                      value={draft.enemyAi.attackClipId ?? ''}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          enemyAi: {
                            ...draft.enemyAi!,
                            attackClipId: e.target.value || undefined,
                          },
                        })
                      }
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-100"
                    >
                      <option value="">(None / Contact only)</option>
                      {clips.map((c) => (
                        <option key={c.clipId} value={c.clipId}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {draft.enemyAi.preset === 'BossPhase' ? (
                    <div className="col-span-2 sm:col-span-1">
                      <label className="mb-1 block text-[11px] text-slate-400">
                        Phase 2 Enrage Clip
                      </label>
                      <select
                        value={draft.enemyAi.phase2ClipId ?? ''}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            enemyAi: {
                              ...draft.enemyAi!,
                              phase2ClipId: e.target.value || undefined,
                            },
                          })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-100"
                      >
                        <option value="">(None)</option>
                        {clips.map((c) => (
                          <option key={c.clipId} value={c.clipId}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div className="col-span-2 sm:col-span-1 flex items-end pb-1 text-[10px] text-slate-400">
                      Tái sử dụng Hitbox & VFX từ Director Clip
                    </div>
                  )}

                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">
                      Tầm đánh Clip (px)
                    </label>
                    <input
                      type="number"
                      min={16}
                      value={draft.enemyAi.meleeRangePx ?? 48}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          enemyAi: {
                            ...draft.enemyAi!,
                            meleeRangePx: Math.max(16, Number(e.target.value) || 48),
                          },
                        })
                      }
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">
                      Cooldown đòn (s)
                    </label>
                    <input
                      type="number"
                      min={0.3}
                      step={0.1}
                      value={draft.enemyAi.meleeCooldown ?? 1.4}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          enemyAi: {
                            ...draft.enemyAi!,
                            meleeCooldown: Math.max(0.3, Number(e.target.value) || 1.4),
                          },
                        })
                      }
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                    />
                  </div>
                </div>

                {/* Enemy On-Hit Status Effects */}
                <div className="space-y-2 rounded border border-slate-800 bg-slate-900/60 p-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-violet-300">
                      On-Hit Status Effects (Gây trạng thái khi đánh trúng)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const catalog = statusEffects.length > 0 ? statusEffects : BUILTIN_STATUS_EFFECTS;
                        const first = catalog[0] ?? BUILTIN_STATUS_EFFECTS[0];
                        const current = draft.enemyAi?.onHitStatusEffects ?? [];
                        const nextApp: SkillStatusApplication = {
                          statusId: first.id,
                          chancePercent: 50,
                          durationTurns: first.durationTurns,
                          stacks: 1,
                        };
                        setDraft({
                          ...draft,
                          enemyAi: {
                            ...draft.enemyAi!,
                            onHitStatusEffects: [...current, nextApp],
                          },
                        });
                      }}
                      className="rounded border border-violet-500/40 bg-violet-500/15 px-2 py-0.5 text-[10px] font-medium text-violet-200 hover:bg-violet-500/25"
                    >
                      + Add Status Trigger
                    </button>
                  </div>
                  {(draft.enemyAi.onHitStatusEffects ?? []).length === 0 ? (
                    <div className="text-[10px] text-slate-500">
                      Không có hiệu ứng trạng thái đi kèm đòn đánh.
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {(draft.enemyAi.onHitStatusEffects ?? []).map((app, sIdx) => {
                        const catalog = statusEffects.length > 0 ? statusEffects : BUILTIN_STATUS_EFFECTS;
                        return (
                          <div key={sIdx} className="grid grid-cols-12 items-center gap-1.5 text-[11px]">
                            <select
                              value={app.statusId}
                              onChange={(e) => {
                                const chosen = catalog.find((s) => s.id === e.target.value);
                                const next = (draft.enemyAi?.onHitStatusEffects ?? []).map((row, idx) =>
                                  idx === sIdx
                                    ? {
                                        ...row,
                                        statusId: e.target.value,
                                        durationTurns: chosen?.durationTurns ?? row.durationTurns,
                                      }
                                    : row
                                );
                                setDraft({
                                  ...draft,
                                  enemyAi: { ...draft.enemyAi!, onHitStatusEffects: next },
                                });
                              }}
                              className="col-span-5 rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-slate-100"
                            >
                              {catalog.map((s) => (
                                <option key={s.id} value={s.id}>
                                  [{s.badge}] {s.name}
                                </option>
                              ))}
                            </select>
                            <div className="col-span-3 flex items-center gap-1">
                              <input
                                type="number"
                                min={1}
                                max={100}
                                value={app.chancePercent}
                                onChange={(e) => {
                                  const next = (draft.enemyAi?.onHitStatusEffects ?? []).map((row, idx) =>
                                    idx === sIdx
                                      ? { ...row, chancePercent: Math.max(1, Math.min(100, Number(e.target.value) || 1)) }
                                      : row
                                  );
                                  setDraft({
                                    ...draft,
                                    enemyAi: { ...draft.enemyAi!, onHitStatusEffects: next },
                                  });
                                }}
                                title="Chance %"
                                className="w-full rounded border border-slate-700 bg-slate-950 px-1.5 py-1 font-mono text-slate-100"
                              />
                              <span className="text-[10px] text-slate-400">%</span>
                            </div>
                            <div className="col-span-3 flex items-center gap-1">
                              <input
                                type="number"
                                min={1}
                                max={20}
                                value={app.durationTurns ?? 3}
                                onChange={(e) => {
                                  const next = (draft.enemyAi?.onHitStatusEffects ?? []).map((row, idx) =>
                                    idx === sIdx
                                      ? { ...row, durationTurns: Math.max(1, Number(e.target.value) || 1) }
                                      : row
                                  );
                                  setDraft({
                                    ...draft,
                                    enemyAi: { ...draft.enemyAi!, onHitStatusEffects: next },
                                  });
                                }}
                                title="Duration (Turns)"
                                className="w-full rounded border border-slate-700 bg-slate-950 px-1.5 py-1 font-mono text-slate-100"
                              />
                              <span className="text-[10px] text-slate-400">t</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const next = (draft.enemyAi?.onHitStatusEffects ?? []).filter((_, idx) => idx !== sIdx);
                                setDraft({
                                  ...draft,
                                  enemyAi: { ...draft.enemyAi!, onHitStatusEffects: next },
                                });
                              }}
                              className="col-span-1 text-center text-slate-500 hover:text-red-400"
                              title="Remove"
                            >
                              ×
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
              );
            })()}
          </div>

          {/* Loot & Drop Table */}
          <div className="space-y-3 rounded border border-slate-800 bg-[#0F172A] p-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-medium text-slate-200">
                <Coins className="h-3.5 w-3.5 text-amber-400" />
                Loot & Drop Table (Tỷ lệ rớt Vàng & Vật phẩm)
              </span>
              <button
                type="button"
                onClick={() => {
                  const currentTable: LootDropTable = draft.lootTable ?? { ...DEFAULT_LOOT_TABLE };
                  const newEntry: LootDropEntry = {
                    itemId: `item_drop_${Date.now() % 1000}`,
                    itemName: 'Vật phẩm mới',
                    chancePercent: 50,
                    minQty: 1,
                    maxQty: 1,
                  };
                  setDraft({
                    ...draft,
                    lootTable: {
                      ...currentTable,
                      drops: [...currentTable.drops, newEntry],
                    },
                  });
                }}
                className="flex items-center gap-1 rounded bg-slate-800 px-2 py-1 text-[11px] text-amber-300 hover:bg-slate-700"
              >
                <Plus className="h-3 w-3" />
                Thêm Drop Item
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Tỷ lệ rớt Vàng (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={draft.lootTable?.goldChancePercent ?? 80}
                  onChange={(e) => {
                    const current = draft.lootTable ?? { ...DEFAULT_LOOT_TABLE };
                    setDraft({
                      ...draft,
                      lootTable: {
                        ...current,
                        goldChancePercent: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                      },
                    });
                  }}
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Vàng tối thiểu</label>
                <input
                  type="number"
                  min={0}
                  value={draft.lootTable?.goldMin ?? 10}
                  onChange={(e) => {
                    const current = draft.lootTable ?? { ...DEFAULT_LOOT_TABLE };
                    setDraft({
                      ...draft,
                      lootTable: {
                        ...current,
                        goldMin: Math.max(0, Number(e.target.value) || 0),
                      },
                    });
                  }}
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Vàng tối đa</label>
                <input
                  type="number"
                  min={0}
                  value={draft.lootTable?.goldMax ?? 30}
                  onChange={(e) => {
                    const current = draft.lootTable ?? { ...DEFAULT_LOOT_TABLE };
                    setDraft({
                      ...draft,
                      lootTable: {
                        ...current,
                        goldMax: Math.max(0, Number(e.target.value) || 0),
                      },
                    });
                  }}
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                />
              </div>
            </div>

            {/* List of item drops */}
            {draft.lootTable && draft.lootTable.drops.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <div className="grid grid-cols-12 gap-1 text-[10px] uppercase tracking-wider text-slate-400 px-1">
                  <div className="col-span-4">Vật phẩm (Tên/ID)</div>
                  <div className="col-span-3">Tỷ lệ rơi (%)</div>
                  <div className="col-span-2">Min Qty</div>
                  <div className="col-span-2">Max Qty</div>
                  <div className="col-span-1 text-center">Xóa</div>
                </div>
                {draft.lootTable.drops.map((drop, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-1.5 items-center bg-slate-900/60 p-1.5 rounded border border-slate-800">
                    <input
                      type="text"
                      value={drop.itemName}
                      onChange={(e) => {
                        const nextDrops = [...draft.lootTable!.drops];
                        nextDrops[idx] = { ...nextDrops[idx], itemName: e.target.value };
                        setDraft({ ...draft, lootTable: { ...draft.lootTable!, drops: nextDrops } });
                      }}
                      className="col-span-4 rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-slate-100 text-[11px]"
                    />
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={drop.chancePercent}
                      onChange={(e) => {
                        const nextDrops = [...draft.lootTable!.drops];
                        nextDrops[idx] = { ...nextDrops[idx], chancePercent: Math.max(1, Math.min(100, Number(e.target.value) || 1)) };
                        setDraft({ ...draft, lootTable: { ...draft.lootTable!, drops: nextDrops } });
                      }}
                      className="col-span-3 rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-slate-100 text-[11px] font-mono tabular-nums"
                    />
                    <input
                      type="number"
                      min={1}
                      value={drop.minQty}
                      onChange={(e) => {
                        const nextDrops = [...draft.lootTable!.drops];
                        nextDrops[idx] = { ...nextDrops[idx], minQty: Math.max(1, Number(e.target.value) || 1) };
                        setDraft({ ...draft, lootTable: { ...draft.lootTable!, drops: nextDrops } });
                      }}
                      className="col-span-2 rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-slate-100 text-[11px] font-mono tabular-nums"
                    />
                    <input
                      type="number"
                      min={1}
                      value={drop.maxQty}
                      onChange={(e) => {
                        const nextDrops = [...draft.lootTable!.drops];
                        nextDrops[idx] = { ...nextDrops[idx], maxQty: Math.max(1, Number(e.target.value) || 1) };
                        setDraft({ ...draft, lootTable: { ...draft.lootTable!, drops: nextDrops } });
                      }}
                      className="col-span-2 rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-slate-100 text-[11px] font-mono tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const nextDrops = draft.lootTable!.drops.filter((_, i) => i !== idx);
                        setDraft({ ...draft, lootTable: { ...draft.lootTable!, drops: nextDrops } });
                      }}
                      className="col-span-1 flex justify-center text-slate-400 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2 rounded border border-slate-800 bg-[#0F172A] p-3">
            <div className="font-medium text-slate-200">Entity Tags</div>
            <div className="flex flex-wrap gap-1.5">
              {Array.from(new Set([...availableTags, ...draft.tags])).map((tag) => {
                const active = draft.tags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      active
                        ? 'bg-blue-600 text-white'
                        : 'border border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2 rounded border border-slate-800 bg-[#0F172A] p-3">
            <div className="font-medium text-slate-200">Initial Local Variables</div>
            <div className="space-y-1.5">
              {Object.entries(draft.initialLocalVars).map(([k, v]) => (
                <div key={k} className="flex items-center gap-2">
                  <span className="w-32 font-mono text-slate-300">{k}</span>
                  <input
                    type="text"
                    value={String(v)}
                    onChange={(e) => {
                      const num = Number(e.target.value);
                      setDraft({
                        ...draft,
                        initialLocalVars: {
                          ...draft.initialLocalVars,
                          [k]:
                            e.target.value.trim() !== '' && !Number.isNaN(num)
                              ? num
                              : e.target.value,
                        },
                      });
                    }}
                    className="flex-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-slate-100"
                  />
                </div>
              ))}
            </div>
            <div className="flex items-center gap-2 pt-1">
              <input
                type="text"
                value={newVarKey}
                onChange={(e) => setNewVarKey(e.target.value)}
                placeholder="Variable key..."
                className="w-32 rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-slate-100"
              />
              <input
                type="text"
                value={newVarVal}
                onChange={(e) => setNewVarVal(e.target.value)}
                placeholder="Value"
                className="flex-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-slate-100"
              />
              <button
                type="button"
                onClick={handleAddVar}
                className="rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-slate-200 hover:bg-slate-700"
              >
                Add
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-800 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded bg-blue-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
          >
            Apply Properties
          </button>
        </div>
      </form>
    </div>
  );
};

interface MapPropertiesModalProps {
  map: MapData;
  activeFolderName?: string;
  particlePresets?: ParticlePresetConfig[];
  tilesets?: TilesetData[];
  onSave: (updated: Partial<MapData>) => void;
  onClose: () => void;
}

export const MapPropertiesModal: React.FC<MapPropertiesModalProps> = ({
  map,
  activeFolderName = 'NewProject',
  particlePresets = [],
  tilesets = [],
  onSave,
  onClose,
}) => {
  const [section, setSection] = useState<'general' | 'camera' | 'parallax' | 'lighting' | 'audio'>('general');
  const [name, setName] = useState(map.name);
  const [widthCols, setWidthCols] = useState(String(map.width));
  const [heightRows, setHeightRows] = useState(String(map.height));
  const [tileSizePx, setTileSizePx] = useState(String(map.tileSize));
  const [tilesetId, setTilesetId] = useState(map.tilesetId ?? '');
  const [physicsMode, setPhysicsMode] = useState<GameplayPhysicsMode>(
    map.physics.mode ?? 'TopDown2D'
  );
  const [gravityX, setGravityX] = useState(String(map.physics.gravityX));
  const [gravityY, setGravityY] = useState(String(map.physics.gravityY));
  const [zLaneThickness, setZLaneThickness] = useState(
    String(map.physics.zLaneThickness ?? 26)
  );
  const [airDrag, setAirDrag] = useState(String(map.physics.airDrag ?? 0.95));
  const [floorY, setFloorY] = useState(String(map.physics.floorY ?? 0));
  const [enablePushboxes, setEnablePushboxes] = useState<boolean>(
    Boolean(map.physics.enablePushboxes)
  );
  const [bgColor, setBgColor] = useState(map.backgroundColor ?? '#0f1624');
  const [ySortEnabled, setYSortEnabled] = useState<boolean>(map.ySortEnabled ?? true);
  const [weatherPresetId, setWeatherPresetId] = useState(map.weatherPresetId ?? '');
  const [camera, setCamera] = useState<MapCameraConfig>(() => resolveMapCamera(map.camera));
  const [sceneAudio, setSceneAudio] = useState<SceneAudioConfig>(() => resolveMapAudio(map.audio));
  const [parallaxLayers, setParallaxLayers] = useState<ParallaxLayerConfig[]>(() =>
    JSON.parse(JSON.stringify(map.parallaxLayers ?? []))
  );
  const [fogLayer, setFogLayer] = useState<ForegroundFogConfig>(() =>
    resolveFogLayer(map.fogLayer)
  );
  const [lighting, setLighting] = useState<MapLightingConfig>(() =>
    resolveMapLighting(map.lighting)
  );
  const [audioTracks, setAudioTracks] = useState<AudioAssetEntry[]>([]);
  const [previewingPath, setPreviewingPath] = useState<string | null>(
    () => webAudioManager.getStatus().currentPreviewPath
  );

  useEffect(() => {
    webAudioManager.setActiveFolder(activeFolderName);
    const unsub = webAudioManager.subscribe(() => {
      setPreviewingPath(webAudioManager.getStatus().currentPreviewPath);
    });
    apiFetch(`/api/projects/${encodeURIComponent(activeFolderName)}/audio-files`)
      .then((res) => (res.ok ? res.json() : { files: [] }))
      .then((data) => {
        if (Array.isArray(data?.files)) setAudioTracks(data.files as AudioAssetEntry[]);
      })
      .catch(() => {});
    return () => {
      unsub();
      webAudioManager.stopPreview();
    };
  }, [activeFolderName]);

  const patchCamera = (patch: Partial<MapCameraConfig>) =>
    setCamera((prev) => ({ ...prev, ...patch }));

  const patchAudio = (patch: Partial<SceneAudioConfig>) =>
    setSceneAudio((prev) => ({ ...prev, ...patch }));

  const handleAddParallax = () => {
    const idx = parallaxLayers.length + 1;
    setParallaxLayers((prev) => [
      ...prev,
      {
        id: `px_${Date.now().toString(36).slice(-4)}`,
        name: `Layer ${idx}`,
        enabled: true,
        style: idx % 2 === 0 ? 'Clouds' : 'Forest',
        colorA: '#0b1623',
        colorB: '#16352e',
        scrollX: 0.35,
        scrollY: 0.15,
        autoScrollX: 8,
        autoScrollY: 0,
        opacity: 0.55,
        yOffset: 0,
        heightScale: 1.0,
      },
    ]);
  };

  const handleClose = () => {
    webAudioManager.stopPreview();
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    webAudioManager.stopPreview();
    onSave({
      name: name.trim() || map.name,
      width: Math.max(4, Math.min(120, Number(widthCols) || map.width)),
      height: Math.max(4, Math.min(120, Number(heightRows) || map.height)),
      tileSize: Math.max(16, Math.min(64, Number(tileSizePx) || map.tileSize)),
      tilesetId,
      backgroundColor: bgColor,
      ySortEnabled,
      physics: {
        gravityX: Number(gravityX) || 0,
        gravityY: Number(gravityY) || 0,
        mode: physicsMode,
        zLaneThickness: Math.max(8, Number(zLaneThickness) || 26),
        airDrag: Math.max(0.1, Math.min(1, Number(airDrag) || 0.95)),
        floorY: Math.max(0, Number(floorY) || 0),
        enablePushboxes,
      },
      camera: resolveMapCamera(camera),
      audio: resolveMapAudio(sceneAudio),
      parallaxLayers,
      fogLayer: resolveFogLayer(fogLayer),
      lighting: resolveMapLighting(lighting),
      weatherPresetId,
    });
    onClose();
  };

  const bgmOptions = audioTracks.filter((t) => t.category === 'bgm');
  const bgsOptions = audioTracks.filter((t) => t.category === 'bgs');

  const previewScaleW = 240;
  const previewScaleH = Math.round((previewScaleW * 544) / 800);
  const dzW = Math.min(previewScaleW, Math.round((camera.deadzoneWidth / 800) * previewScaleW));
  const dzH = Math.min(previewScaleH, Math.round((camera.deadzoneHeight / 544) * previewScaleH));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <form
        onSubmit={handleSubmit}
        className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-lg border border-slate-700 bg-[#131B2E] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">Scene / Map Properties</h2>
            <p className="font-mono text-[11px] text-slate-400">
              {map.id} · {map.width}x{map.height} tiles ({map.tileSize}px)
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="flex overflow-x-auto border-b border-slate-800 bg-[#0F172A] px-4 pt-2 text-xs">
          <button
            type="button"
            onClick={() => setSection('general')}
            className={`flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 font-medium whitespace-nowrap transition-colors ${
              section === 'general'
                ? 'border-blue-500 text-blue-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            General
          </button>
          <button
            type="button"
            onClick={() => setSection('camera')}
            className={`flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 font-medium whitespace-nowrap transition-colors ${
              section === 'camera'
                ? 'border-blue-500 text-blue-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Camera className="h-3.5 w-3.5" />
            Camera
          </button>
          <button
            type="button"
            onClick={() => setSection('parallax')}
            className={`flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 font-medium whitespace-nowrap transition-colors ${
              section === 'parallax'
                ? 'border-cyan-500 text-cyan-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <CloudFog className="h-3.5 w-3.5" />
            Parallax & Fog
          </button>
          <button
            type="button"
            onClick={() => setSection('lighting')}
            className={`flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 font-medium whitespace-nowrap transition-colors ${
              section === 'lighting'
                ? 'border-amber-500 text-amber-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sun className="h-3.5 w-3.5" />
            2D Lighting
          </button>
          <button
            type="button"
            onClick={() => setSection('audio')}
            className={`flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 font-medium whitespace-nowrap transition-colors ${
              section === 'audio'
                ? 'border-emerald-500 text-emerald-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Music className="h-3.5 w-3.5" />
            Audio
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 text-xs">
          {section === 'general' ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-slate-400">Scene / Map Name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Assigned Tileset</label>
                  <select
                    value={tilesetId}
                    onChange={(e) => setTilesetId(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-slate-100"
                  >
                    <option value="">None (Unbound)</option>
                    {tilesets.map((ts) => (
                      <option key={ts.id} value={ts.id}>
                        {ts.name} ({ts.id})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-slate-400">Width (Tiles)</label>
                  <input
                    type="number"
                    min={4}
                    max={120}
                    value={widthCols}
                    onChange={(e) => setWidthCols(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Height (Tiles)</label>
                  <input
                    type="number"
                    min={4}
                    max={120}
                    value={heightRows}
                    onChange={(e) => setHeightRows(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Tile Size (px)</label>
                  <input
                    type="number"
                    min={16}
                    max={64}
                    step={8}
                    value={tileSizePx}
                    onChange={(e) => setTileSizePx(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
                  />
                </div>
              </div>
              <div className="rounded border border-slate-800 bg-[#0F172A] p-3 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-slate-400">2D / 2.5D Physics Mode</label>
                    <select
                      value={physicsMode}
                      onChange={(e) => {
                        const nextMode = e.target.value as GameplayPhysicsMode;
                        setPhysicsMode(nextMode);
                        if (nextMode === 'TopDown2D') setGravityY('0');
                        else if (nextMode === 'SidePlatformer2D' && (Number(gravityY) || 0) === 0)
                          setGravityY('1150');
                        else if (nextMode === 'BeltScroller25D' && (Number(gravityY) || 0) === 0)
                          setGravityY('1150');
                        else if (nextMode === 'ArenaFighter2D') {
                          if ((Number(gravityY) || 0) === 0) setGravityY('1350');
                          setEnablePushboxes(true);
                        }
                      }}
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                    >
                      <option value="TopDown2D">TopDown 2D (Action RPG / Zelda)</option>
                      <option value="SidePlatformer2D">Side Platformer 2D (Castlevania / Contra)</option>
                      <option value="BeltScroller25D">2.5D Belt-Scroller (Final Fight / OpenBOR)</option>
                      <option value="ArenaFighter2D">2D Arena Fighter (KOF / M.U.G.E.N)</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">Z-Lane Hit Tolerance (px)</label>
                    <input
                      type="number"
                      min={8}
                      max={120}
                      value={zLaneThickness}
                      onChange={(e) => setZLaneThickness(e.target.value)}
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="mb-1 block text-slate-400">Gravity X (px/s²)</label>
                    <input
                      type="number"
                      value={gravityX}
                      onChange={(e) => setGravityX(e.target.value)}
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">Gravity Y / Z (px/s²)</label>
                    <input
                      type="number"
                      value={gravityY}
                      onChange={(e) => setGravityY(e.target.value)}
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">Arena Floor Y (0=Tiles)</label>
                    <input
                      type="number"
                      min={0}
                      value={floorY}
                      onChange={(e) => setFloorY(e.target.value)}
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <label className="flex items-center gap-2 text-slate-200">
                    <input
                      type="checkbox"
                      checked={enablePushboxes}
                      onChange={(e) => setEnablePushboxes(e.target.checked)}
                      className="accent-sky-500"
                    />
                    Enable Fighter Pushboxes (Entity Separation)
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-400">Air Drag:</span>
                    <input
                      type="number"
                      step={0.01}
                      min={0.5}
                      max={1}
                      value={airDrag}
                      onChange={(e) => setAirDrag(e.target.value)}
                      className="w-20 rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                    />
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-slate-400">Viewport Background</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={bgColor}
                      onChange={(e) => setBgColor(e.target.value)}
                      className="h-8 w-12 cursor-pointer rounded border border-slate-700 bg-transparent"
                    />
                    <span className="font-mono text-slate-300">{bgColor}</span>
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Ambient Weather Particles</label>
                  <select
                    value={weatherPresetId}
                    onChange={(e) => setWeatherPresetId(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-slate-100"
                  >
                    <option value="">None (Clear)</option>
                    {mergeWeatherPresets(particlePresets)
                      .filter((p) => p.category === 'weather' || p.emitterMode === 'area_fullscreen')
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                  </select>
                </div>
              </div>
              <div className="rounded border border-slate-800 bg-[#0F172A] p-3">
                <label className="flex items-center gap-2 font-medium text-slate-200">
                  <input
                    type="checkbox"
                    checked={ySortEnabled}
                    onChange={(e) => setYSortEnabled(e.target.checked)}
                    className="accent-blue-500"
                  />
                  <Layers className="h-3.5 w-3.5 text-blue-400" />
                  Enable Y-Sorting (Interleave Entities & YSort Tile Layers by Foot Depth)
                </label>
                <p className="mt-1 pl-6 text-[11px] text-slate-400">
                  Characters walk naturally behind roofs, tree canopies, and tall walls marked as YSort in Left Dock.
                </p>
              </div>
              <div className="rounded border border-slate-800 bg-[#0F172A] p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-200">
                    Side Auto-Rolling (Horizontal / Vertical / 2-Direction)
                  </span>
                  <span className="font-mono text-[10px] text-cyan-400">
                    {camera.autoScrollMode === 'both'
                      ? '2-Direction'
                      : camera.autoScrollMode === 'horizontal'
                        ? 'Horizontal'
                        : camera.autoScrollMode === 'vertical'
                          ? 'Vertical'
                          : 'Off'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">Auto-Roll Direction</label>
                    <select
                      value={camera.autoScrollMode ?? 'none'}
                      onChange={(e) =>
                        patchCamera({ autoScrollMode: e.target.value as AutoScrollDirection })
                      }
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                    >
                      <option value="none">Off (Normal Camera)</option>
                      <option value="horizontal">Horizontal (Left / Right)</option>
                      <option value="vertical">Vertical (Up / Down)</option>
                      <option value="both">2-Direction (Horizontal + Vertical)</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">Map Edge Wrap / Loop</label>
                    <select
                      value={camera.scrollLoopMode ?? 'none'}
                      onChange={(e) =>
                        patchCamera({ scrollLoopMode: e.target.value as MapScrollLoopMode })
                      }
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                    >
                      <option value="none">None (Stop at Map Bounds)</option>
                      <option value="horizontal">Loop Horizontally</option>
                      <option value="vertical">Loop Vertically</option>
                      <option value="both">Loop 2-Direction (Both)</option>
                    </select>
                  </div>
                </div>
                {(camera.autoScrollMode ?? 'none') !== 'none' && (
                  <div className="grid grid-cols-2 gap-2.5 pt-0.5">
                    {(camera.autoScrollMode === 'horizontal' || camera.autoScrollMode === 'both') && (
                      <div>
                        <label className="mb-1 block text-[11px] text-slate-400">Roll Speed X (px/s)</label>
                        <input
                          type="number"
                          step={4}
                          value={camera.autoScrollSpeedX ?? 48}
                          onChange={(e) =>
                            patchCamera({ autoScrollSpeedX: Number(e.target.value) || 0 })
                          }
                          className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                        />
                      </div>
                    )}
                    {(camera.autoScrollMode === 'vertical' || camera.autoScrollMode === 'both') && (
                      <div>
                        <label className="mb-1 block text-[11px] text-slate-400">Roll Speed Y (px/s)</label>
                        <input
                          type="number"
                          step={4}
                          value={camera.autoScrollSpeedY ?? 36}
                          onChange={(e) =>
                            patchCamera({ autoScrollSpeedY: Number(e.target.value) || 0 })
                          }
                          className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : section === 'parallax' ? (
            <div className="space-y-4">
              <div className="rounded border border-slate-800 bg-[#0F172A] p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                    Parallax Background Layers
                  </span>
                  <button
                    type="button"
                    onClick={handleAddParallax}
                    className="flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-600/20 px-2.5 py-1 text-[11px] font-medium text-cyan-300 hover:bg-cyan-600/30"
                  >
                    <Plus className="h-3 w-3" /> Add Parallax Layer
                  </button>
                </div>

                {parallaxLayers.length === 0 && (
                  <div className="rounded border border-dashed border-slate-800 px-3 py-4 text-center text-slate-500">
                    No parallax backdrops configured. Add a layer for drifting clouds, mountains, or stars.
                  </div>
                )}

                <div className="space-y-2.5">
                  {parallaxLayers.map((px, idx) => (
                    <div
                      key={px.id}
                      className="rounded border border-slate-800 bg-[#131B2E] p-3 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <label className="flex items-center gap-2 font-medium text-slate-200">
                          <input
                            type="checkbox"
                            checked={px.enabled}
                            onChange={(e) =>
                              setParallaxLayers((prev) =>
                                prev.map((it, i) =>
                                  i === idx ? { ...it, enabled: e.target.checked } : it
                                )
                              )
                            }
                            className="accent-cyan-500"
                          />
                          <input
                            type="text"
                            value={px.name}
                            onChange={(e) =>
                              setParallaxLayers((prev) =>
                                prev.map((it, i) => (i === idx ? { ...it, name: e.target.value } : it))
                              )
                            }
                            className="w-36 rounded border border-slate-700 bg-[#0F172A] px-2 py-0.5 text-slate-100"
                          />
                        </label>
                        <div className="flex items-center gap-2">
                          <select
                            value={px.style}
                            onChange={(e) =>
                              setParallaxLayers((prev) =>
                                prev.map((it, i) =>
                                  i === idx
                                    ? {
                                        ...it,
                                        style: e.target.value as ParallaxLayerConfig['style'],
                                      }
                                    : it
                                )
                              )
                            }
                            className="rounded border border-slate-700 bg-[#0F172A] px-2 py-0.5 text-slate-100"
                          >
                            <option value="Forest">Forest Canopy</option>
                            <option value="Mountains">Mountain Ridges</option>
                            <option value="Clouds">Drifting Clouds</option>
                            <option value="Stars">Night Stars</option>
                            <option value="CavernMist">Cavern Pillars</option>
                          </select>
                          <button
                            type="button"
                            onClick={() =>
                              setParallaxLayers((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-rose-400"
                            title="Remove parallax layer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-5 gap-2">
                        <div>
                          <label className="mb-1 block text-[10px] text-slate-400">Sky/Top</label>
                          <input
                            type="color"
                            value={px.colorA}
                            onChange={(e) =>
                              setParallaxLayers((prev) =>
                                prev.map((it, i) =>
                                  i === idx ? { ...it, colorA: e.target.value } : it
                                )
                              )
                            }
                            className="h-7 w-full cursor-pointer rounded border border-slate-700 bg-transparent"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[10px] text-slate-400">Silhouette</label>
                          <input
                            type="color"
                            value={px.colorB}
                            onChange={(e) =>
                              setParallaxLayers((prev) =>
                                prev.map((it, i) =>
                                  i === idx ? { ...it, colorB: e.target.value } : it
                                )
                              )
                            }
                            className="h-7 w-full cursor-pointer rounded border border-slate-700 bg-transparent"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[10px] text-slate-400">Scroll X</label>
                          <input
                            type="number"
                            step={0.05}
                            value={px.scrollX}
                            onChange={(e) =>
                              setParallaxLayers((prev) =>
                                prev.map((it, i) =>
                                  i === idx ? { ...it, scrollX: Number(e.target.value) || 0 } : it
                                )
                              )
                            }
                            className="w-full rounded border border-slate-700 bg-[#0F172A] px-1.5 py-1 font-mono tabular-nums text-slate-100"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[10px] text-slate-400">Auto Drift</label>
                          <input
                            type="number"
                            value={px.autoScrollX}
                            onChange={(e) =>
                              setParallaxLayers((prev) =>
                                prev.map((it, i) =>
                                  i === idx
                                    ? { ...it, autoScrollX: Number(e.target.value) || 0 }
                                    : it
                                )
                              )
                            }
                            className="w-full rounded border border-slate-700 bg-[#0F172A] px-1.5 py-1 font-mono tabular-nums text-slate-100"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[10px] text-slate-400">Opacity</label>
                          <input
                            type="number"
                            step={0.05}
                            min={0.05}
                            max={1}
                            value={px.opacity}
                            onChange={(e) =>
                              setParallaxLayers((prev) =>
                                prev.map((it, i) =>
                                  i === idx
                                    ? {
                                        ...it,
                                        opacity: Math.max(
                                          0.05,
                                          Math.min(1, Number(e.target.value) || 0.5)
                                        ),
                                      }
                                    : it
                                )
                              )
                            }
                            className="w-full rounded border border-slate-700 bg-[#0F172A] px-1.5 py-1 font-mono tabular-nums text-slate-100"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Foreground Fog Layer */}
              <div className="rounded border border-slate-800 bg-[#0F172A] p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 font-semibold text-slate-200">
                    <input
                      type="checkbox"
                      checked={fogLayer.enabled}
                      onChange={(e) => setFogLayer({ ...fogLayer, enabled: e.target.checked })}
                      className="accent-cyan-500"
                    />
                    <CloudFog className="h-3.5 w-3.5 text-cyan-400" />
                    Foreground Atmosphere / Fog Overlay
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-slate-400">Fog Style</label>
                    <select
                      disabled={!fogLayer.enabled}
                      value={fogLayer.style}
                      onChange={(e) =>
                        setFogLayer({
                          ...fogLayer,
                          style: e.target.value as ForegroundFogConfig['style'],
                        })
                      }
                      className="w-full rounded border border-slate-700 bg-[#131B2E] px-2 py-1.5 text-slate-100 disabled:opacity-40"
                    >
                      <option value="Sunbeams">Forest Sunbeams</option>
                      <option value="DriftingMist">Drifting Valley Mist</option>
                      <option value="CaveVignette">Cave Edge Vignette</option>
                      <option value="RainHaze">Atmospheric Haze</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">Tint Color</label>
                    <input
                      type="color"
                      disabled={!fogLayer.enabled}
                      value={fogLayer.color}
                      onChange={(e) => setFogLayer({ ...fogLayer, color: e.target.value })}
                      className="h-8 w-full cursor-pointer rounded border border-slate-700 bg-transparent disabled:opacity-40"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="mb-1 block text-slate-400">
                      Opacity ({Math.round(fogLayer.opacity * 100)}%)
                    </label>
                    <input
                      type="range"
                      min={0.05}
                      max={0.8}
                      step={0.02}
                      disabled={!fogLayer.enabled}
                      value={fogLayer.opacity}
                      onChange={(e) =>
                        setFogLayer({ ...fogLayer, opacity: Number(e.target.value) })
                      }
                      className="w-full accent-cyan-500 disabled:opacity-40"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">Drift X (px/s)</label>
                    <input
                      type="number"
                      disabled={!fogLayer.enabled}
                      value={fogLayer.speedX}
                      onChange={(e) =>
                        setFogLayer({ ...fogLayer, speedX: Number(e.target.value) || 0 })
                      }
                      className="w-full rounded border border-slate-700 bg-[#131B2E] px-2 py-1 font-mono tabular-nums text-slate-100 disabled:opacity-40"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">Drift Y (px/s)</label>
                    <input
                      type="number"
                      disabled={!fogLayer.enabled}
                      value={fogLayer.speedY}
                      onChange={(e) =>
                        setFogLayer({ ...fogLayer, speedY: Number(e.target.value) || 0 })
                      }
                      className="w-full rounded border border-slate-700 bg-[#131B2E] px-2 py-1 font-mono tabular-nums text-slate-100 disabled:opacity-40"
                    />
                  </div>
                </div>
              </div>
            </div>
          ) : section === 'lighting' ? (
            <div className="space-y-4">
              <div className="rounded border border-slate-800 bg-[#0F172A] p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 font-semibold text-slate-200">
                    <input
                      type="checkbox"
                      checked={lighting.enabled}
                      onChange={(e) => setLighting({ ...lighting, enabled: e.target.checked })}
                      className="accent-amber-500"
                    />
                    <Sun className="h-3.5 w-3.5 text-amber-400" />
                    Enable Dynamic 2D Lighting & Darkness Lightmap
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="mb-1 block text-slate-400">Ambient Darkness</label>
                    <input
                      type="color"
                      disabled={!lighting.enabled}
                      value={lighting.ambientColor}
                      onChange={(e) => setLighting({ ...lighting, ambientColor: e.target.value })}
                      className="h-8 w-full cursor-pointer rounded border border-slate-700 bg-transparent disabled:opacity-40"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">
                      Darkness Alpha ({Math.round(lighting.ambientAlpha * 100)}%)
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={0.95}
                      step={0.05}
                      disabled={!lighting.enabled}
                      value={lighting.ambientAlpha}
                      onChange={(e) =>
                        setLighting({ ...lighting, ambientAlpha: Number(e.target.value) })
                      }
                      className="w-full accent-amber-500 disabled:opacity-40"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">Shader Bloom Mult</label>
                    <input
                      type="number"
                      step={0.1}
                      min={0.4}
                      max={2.2}
                      disabled={!lighting.enabled}
                      value={lighting.shaderGlowMultiplier}
                      onChange={(e) =>
                        setLighting({
                          ...lighting,
                          shaderGlowMultiplier: Math.max(
                            0.4,
                            Math.min(2.2, Number(e.target.value) || 1)
                          ),
                        })
                      }
                      className="w-full rounded border border-slate-700 bg-[#131B2E] px-2 py-1.5 font-mono tabular-nums text-slate-100 disabled:opacity-40"
                    />
                  </div>
                </div>
              </div>

              <div className="rounded border border-slate-800 bg-[#0F172A] p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 font-semibold text-slate-200">
                    <input
                      type="checkbox"
                      checked={lighting.playerLight.enabled}
                      disabled={!lighting.enabled}
                      onChange={(e) =>
                        setLighting({
                          ...lighting,
                          playerLight: { ...lighting.playerLight, enabled: e.target.checked },
                        })
                      }
                      className="accent-amber-500"
                    />
                    Player Lantern / Torch Aura
                  </label>
                </div>

                <div className="grid grid-cols-4 gap-2.5">
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">Light Color</label>
                    <input
                      type="color"
                      disabled={!lighting.enabled || !lighting.playerLight.enabled}
                      value={lighting.playerLight.color}
                      onChange={(e) =>
                        setLighting({
                          ...lighting,
                          playerLight: { ...lighting.playerLight, color: e.target.value },
                        })
                      }
                      className="h-8 w-full cursor-pointer rounded border border-slate-700 bg-transparent disabled:opacity-40"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">Radius (px)</label>
                    <input
                      type="number"
                      min={24}
                      max={480}
                      disabled={!lighting.enabled || !lighting.playerLight.enabled}
                      value={lighting.playerLight.radius}
                      onChange={(e) =>
                        setLighting({
                          ...lighting,
                          playerLight: {
                            ...lighting.playerLight,
                            radius: Math.max(24, Number(e.target.value) || 120),
                          },
                        })
                      }
                      className="w-full rounded border border-slate-700 bg-[#131B2E] px-2 py-1.5 font-mono tabular-nums text-slate-100 disabled:opacity-40"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">Intensity</label>
                    <input
                      type="number"
                      step={0.05}
                      min={0.1}
                      max={1.5}
                      disabled={!lighting.enabled || !lighting.playerLight.enabled}
                      value={lighting.playerLight.intensity}
                      onChange={(e) =>
                        setLighting({
                          ...lighting,
                          playerLight: {
                            ...lighting.playerLight,
                            intensity: Math.max(
                              0.1,
                              Math.min(1.5, Number(e.target.value) || 0.9)
                            ),
                          },
                        })
                      }
                      className="w-full rounded border border-slate-700 bg-[#131B2E] px-2 py-1.5 font-mono tabular-nums text-slate-100 disabled:opacity-40"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">Flicker Spd</label>
                    <input
                      type="number"
                      step={0.5}
                      min={0}
                      max={20}
                      disabled={!lighting.enabled || !lighting.playerLight.enabled}
                      value={lighting.playerLight.flickerSpeed}
                      onChange={(e) =>
                        setLighting({
                          ...lighting,
                          playerLight: {
                            ...lighting.playerLight,
                            flickerSpeed: Math.max(0, Number(e.target.value) || 0),
                          },
                        })
                      }
                      className="w-full rounded border border-slate-700 bg-[#131B2E] px-2 py-1.5 font-mono tabular-nums text-slate-100 disabled:opacity-40"
                    />
                  </div>
                </div>
                <p className="text-[11px] text-slate-400">
                  Tip: Entities with Point Light enabled and Particles with "Emit 2D Light" enabled automatically carve through ambient darkness.
                </p>
              </div>
            </div>
          ) : section === 'camera' ? (
            <div className="space-y-4">
              {/* Target & Bounds */}
              <div className="rounded border border-slate-800 bg-[#0F172A] p-3.5">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                    Camera Target & Bounds
                  </span>
                  <button
                    type="button"
                    onClick={() => setCamera({ ...DEFAULT_MAP_CAMERA, snapGridSize: map.tileSize })}
                    className="rounded border border-slate-700 px-2 py-0.5 text-[11px] text-slate-300 hover:bg-slate-800"
                  >
                    Reset Defaults
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-slate-400">Follow Mode</label>
                    <select
                      value={camera.followTarget}
                      onChange={(e) =>
                        patchCamera({ followTarget: e.target.value as 'player' | 'none' })
                      }
                      className="w-full rounded border border-slate-700 bg-[#131B2E] px-2.5 py-1.5 text-slate-100"
                    >
                      <option value="player">Follow Player</option>
                      <option value="none">Fixed View (No Follow)</option>
                    </select>
                  </div>
                  <label className="mt-5 flex items-center gap-2 text-slate-200">
                    <input
                      type="checkbox"
                      checked={camera.clampToMapBounds}
                      onChange={(e) => patchCamera({ clampToMapBounds: e.target.checked })}
                      className="accent-blue-500"
                    />
                    Clamp to Map Bounds
                  </label>
                </div>
              </div>

              {/* Side Auto-Rolling (Vertical / Horizontal / 2-Direction) & Seamless Loop */}
              <div className="rounded border border-slate-800 bg-[#0F172A] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                    Side Auto-Rolling &amp; Map Scroll Loop
                  </span>
                  <div className="flex gap-1">
                    {(
                      [
                        { id: 'none', label: 'Off' },
                        { id: 'horizontal', label: 'Horizontal' },
                        { id: 'vertical', label: 'Vertical' },
                        { id: 'both', label: '2-Direction' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => patchCamera({ autoScrollMode: opt.id })}
                        className={`rounded border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                          (camera.autoScrollMode ?? 'none') === opt.id
                            ? 'border-cyan-500 bg-cyan-500/20 text-cyan-200'
                            : 'border-slate-700 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="mb-1 flex items-center justify-between text-slate-400">
                      <span>Horizontal Roll X (px/s)</span>
                      <div className="flex gap-1">
                        {[-80, -48, 48, 80].map((v) => (
                          <button
                            key={v}
                            type="button"
                            disabled={
                              camera.autoScrollMode !== 'horizontal' &&
                              camera.autoScrollMode !== 'both'
                            }
                            onClick={() => patchCamera({ autoScrollSpeedX: v })}
                            className="rounded border border-slate-700 px-1 py-0.2 font-mono text-[9px] text-slate-300 hover:bg-slate-800 disabled:opacity-35"
                          >
                            {v > 0 ? `+${v}` : v}
                          </button>
                        ))}
                      </div>
                    </div>
                    <input
                      type="number"
                      step={4}
                      disabled={
                        camera.autoScrollMode !== 'horizontal' &&
                        camera.autoScrollMode !== 'both'
                      }
                      value={camera.autoScrollSpeedX ?? 48}
                      onChange={(e) =>
                        patchCamera({ autoScrollSpeedX: Number(e.target.value) || 0 })
                      }
                      className="w-full rounded border border-slate-700 bg-[#131B2E] px-2.5 py-1.5 font-mono tabular-nums text-slate-100 disabled:opacity-40"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between text-slate-400">
                      <span>Vertical Roll Y (px/s)</span>
                      <div className="flex gap-1">
                        {[-60, -36, 36, 60].map((v) => (
                          <button
                            key={v}
                            type="button"
                            disabled={
                              camera.autoScrollMode !== 'vertical' &&
                              camera.autoScrollMode !== 'both'
                            }
                            onClick={() => patchCamera({ autoScrollSpeedY: v })}
                            className="rounded border border-slate-700 px-1 py-0.2 font-mono text-[9px] text-slate-300 hover:bg-slate-800 disabled:opacity-35"
                          >
                            {v > 0 ? `+${v}` : v}
                          </button>
                        ))}
                      </div>
                    </div>
                    <input
                      type="number"
                      step={4}
                      disabled={
                        camera.autoScrollMode !== 'vertical' &&
                        camera.autoScrollMode !== 'both'
                      }
                      value={camera.autoScrollSpeedY ?? 36}
                      onChange={(e) =>
                        patchCamera({ autoScrollSpeedY: Number(e.target.value) || 0 })
                      }
                      className="w-full rounded border border-slate-700 bg-[#131B2E] px-2.5 py-1.5 font-mono tabular-nums text-slate-100 disabled:opacity-40"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:items-center">
                  <div>
                    <label className="mb-1 block text-slate-400">Map Seamless Wrap / Loop</label>
                    <select
                      value={camera.scrollLoopMode ?? 'none'}
                      onChange={(e) =>
                        patchCamera({ scrollLoopMode: e.target.value as MapScrollLoopMode })
                      }
                      className="w-full rounded border border-slate-700 bg-[#131B2E] px-2.5 py-1.5 text-slate-100"
                    >
                      <option value="none">No Loop (Clamp at Edges)</option>
                      <option value="horizontal">Loop Horizontally (Seamless X)</option>
                      <option value="vertical">Loop Vertically (Seamless Y)</option>
                      <option value="both">Loop 2-Direction (Seamless X + Y)</option>
                    </select>
                  </div>
                  <label className="mt-4 flex items-center gap-2 text-slate-200">
                    <input
                      type="checkbox"
                      checked={camera.constrainPlayerInAutoScroll !== false}
                      onChange={(e) =>
                        patchCamera({ constrainPlayerInAutoScroll: e.target.checked })
                      }
                      className="accent-cyan-500"
                    />
                    Keep Player Inside Rolling View
                  </label>
                </div>
              </div>

              {/* Deadzone */}
              <div className="rounded border border-slate-800 bg-[#0F172A] p-3.5">
                <div className="mb-2.5 flex items-center justify-between">
                  <label className="flex items-center gap-2 font-semibold text-slate-200">
                    <input
                      type="checkbox"
                      checked={camera.deadzoneEnabled}
                      onChange={(e) => patchCamera({ deadzoneEnabled: e.target.checked })}
                      className="accent-blue-500"
                    />
                    Camera Deadzone
                  </label>
                  <span className="font-mono text-[11px] text-slate-400">
                    {camera.deadzoneEnabled
                      ? `${camera.deadzoneWidth} × ${camera.deadzoneHeight} px`
                      : 'Disabled (Locked Center)'}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
                  <div className="space-y-2.5">
                    <div>
                      <div className="mb-1 flex justify-between text-slate-400">
                        <span>Deadzone Width (px)</span>
                        <span className="font-mono text-slate-200">{camera.deadzoneWidth}px</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="range"
                          min={0}
                          max={400}
                          step={4}
                          disabled={!camera.deadzoneEnabled}
                          value={camera.deadzoneWidth}
                          onChange={(e) =>
                            patchCamera({ deadzoneWidth: Math.max(0, Number(e.target.value) || 0) })
                          }
                          className="w-full accent-blue-500 disabled:opacity-40"
                        />
                        <input
                          type="number"
                          min={0}
                          max={800}
                          disabled={!camera.deadzoneEnabled}
                          value={camera.deadzoneWidth}
                          onChange={(e) =>
                            patchCamera({ deadzoneWidth: Math.max(0, Number(e.target.value) || 0) })
                          }
                          className="w-16 rounded border border-slate-700 bg-[#131B2E] px-2 py-1 font-mono tabular-nums text-slate-100 disabled:opacity-40"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="mb-1 flex justify-between text-slate-400">
                        <span>Deadzone Height (px)</span>
                        <span className="font-mono text-slate-200">{camera.deadzoneHeight}px</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="range"
                          min={0}
                          max={300}
                          step={4}
                          disabled={!camera.deadzoneEnabled}
                          value={camera.deadzoneHeight}
                          onChange={(e) =>
                            patchCamera({ deadzoneHeight: Math.max(0, Number(e.target.value) || 0) })
                          }
                          className="w-full accent-blue-500 disabled:opacity-40"
                        />
                        <input
                          type="number"
                          min={0}
                          max={544}
                          disabled={!camera.deadzoneEnabled}
                          value={camera.deadzoneHeight}
                          onChange={(e) =>
                            patchCamera({ deadzoneHeight: Math.max(0, Number(e.target.value) || 0) })
                          }
                          className="w-16 rounded border border-slate-700 bg-[#131B2E] px-2 py-1 font-mono tabular-nums text-slate-100 disabled:opacity-40"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Mini Deadzone & Snap Grid Diagram */}
                  <div
                    className="relative mx-auto overflow-hidden rounded border border-slate-700 bg-[#080D1A]"
                    style={{ width: previewScaleW, height: previewScaleH }}
                    title="800×544 Camera Viewport Preview"
                  >
                    {camera.snapToGridEnabled && (
                      <div
                        className="pointer-events-none absolute inset-0 opacity-35"
                        style={{
                          backgroundImage:
                            'linear-gradient(to right, rgba(56,189,248,0.28) 1px, transparent 1px), linear-gradient(to bottom, rgba(56,189,248,0.28) 1px, transparent 1px)',
                          backgroundSize: `${Math.max(4, Math.round((camera.snapGridSize / 800) * previewScaleW))}px ${Math.max(4, Math.round((camera.snapGridSize / 800) * previewScaleW))}px`,
                        }}
                      />
                    )}
                    {camera.deadzoneEnabled ? (
                      <div
                        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 border border-dashed border-amber-400/90 bg-amber-400/10"
                        style={{ width: Math.max(6, dzW), height: Math.max(6, dzH) }}
                      />
                    ) : (
                      <div className="absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border border-amber-400/70" />
                    )}
                    <div
                      className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-sm bg-sky-400 shadow"
                      style={{
                        left: `calc(50% + ${Math.round((camera.lookAheadX / 800) * previewScaleW)}px)`,
                        top: `calc(50% + ${Math.round((camera.lookAheadY / 544) * previewScaleH)}px)`,
                      }}
                    />
                    {(camera.autoScrollMode ?? 'none') !== 'none' && (
                      <span className="absolute right-1.5 top-1 rounded bg-cyan-500/20 px-1.5 py-0.5 font-mono text-[9px] text-cyan-300 border border-cyan-500/40">
                        {camera.autoScrollMode === 'horizontal'
                          ? `ROLL X ${(camera.autoScrollSpeedX ?? 48) >= 0 ? '→' : '←'}`
                          : camera.autoScrollMode === 'vertical'
                            ? `ROLL Y ${(camera.autoScrollSpeedY ?? 36) >= 0 ? '↓' : '↑'}`
                            : `ROLL 2D ${(camera.autoScrollSpeedX ?? 48) >= 0 ? '→' : '←'}${(camera.autoScrollSpeedY ?? 36) >= 0 ? '↓' : '↑'}`}
                      </span>
                    )}
                    <span className="absolute bottom-1 left-1.5 font-mono text-[9px] text-slate-400">
                      800×544 View
                    </span>
                  </div>
                </div>
              </div>

              {/* Follow Smoothing */}
              <div className="rounded border border-slate-800 bg-[#0F172A] p-3.5">
                <div className="mb-2.5 flex items-center justify-between">
                  <label className="flex items-center gap-2 font-semibold text-slate-200">
                    <input
                      type="checkbox"
                      checked={camera.smoothingEnabled}
                      onChange={(e) => patchCamera({ smoothingEnabled: e.target.checked })}
                      className="accent-blue-500"
                    />
                    Follow Smoothing
                  </label>
                  <div className="flex gap-1">
                    {[
                      { label: 'Cinematic', val: 3 },
                      { label: 'Smooth', val: 8 },
                      { label: 'Snappy', val: 16 },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        disabled={!camera.smoothingEnabled}
                        onClick={() => patchCamera({ smoothingSpeed: preset.val })}
                        className={`rounded border px-1.5 py-0.5 text-[10px] transition-colors disabled:opacity-40 ${
                          Math.abs(camera.smoothingSpeed - preset.val) < 0.1
                            ? 'border-blue-500 bg-blue-600/20 text-blue-300'
                            : 'border-slate-700 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mb-3">
                  <div className="mb-1 flex justify-between text-slate-400">
                    <span>Damping / Lerp Speed (higher = faster catch-up)</span>
                    <span className="font-mono text-slate-200">{camera.smoothingSpeed}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={0.5}
                      max={25}
                      step={0.5}
                      disabled={!camera.smoothingEnabled}
                      value={camera.smoothingSpeed}
                      onChange={(e) =>
                        patchCamera({ smoothingSpeed: Math.max(0.5, Number(e.target.value) || 0.5) })
                      }
                      className="w-full accent-blue-500 disabled:opacity-40"
                    />
                    <input
                      type="number"
                      min={0.5}
                      max={50}
                      step={0.5}
                      disabled={!camera.smoothingEnabled}
                      value={camera.smoothingSpeed}
                      onChange={(e) =>
                        patchCamera({ smoothingSpeed: Math.max(0.5, Number(e.target.value) || 0.5) })
                      }
                      className="w-16 rounded border border-slate-700 bg-[#131B2E] px-2 py-1 font-mono tabular-nums text-slate-100 disabled:opacity-40"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-slate-400">Look-Ahead X (px)</label>
                    <input
                      type="number"
                      min={-160}
                      max={160}
                      value={camera.lookAheadX}
                      onChange={(e) => patchCamera({ lookAheadX: Number(e.target.value) || 0 })}
                      className="w-full rounded border border-slate-700 bg-[#131B2E] px-2.5 py-1 font-mono tabular-nums text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">Look-Ahead Y (px)</label>
                    <input
                      type="number"
                      min={-160}
                      max={160}
                      value={camera.lookAheadY}
                      onChange={(e) => patchCamera({ lookAheadY: Number(e.target.value) || 0 })}
                      className="w-full rounded border border-slate-700 bg-[#131B2E] px-2.5 py-1 font-mono tabular-nums text-slate-100"
                    />
                  </div>
                </div>
              </div>

              {/* Snap-to-Grid Constraints */}
              <div className="rounded border border-slate-800 bg-[#0F172A] p-3.5">
                <div className="mb-2.5 flex items-center justify-between">
                  <label className="flex items-center gap-2 font-semibold text-slate-200">
                    <input
                      type="checkbox"
                      checked={camera.snapToGridEnabled}
                      onChange={(e) => patchCamera({ snapToGridEnabled: e.target.checked })}
                      className="accent-blue-500"
                    />
                    <Grid3x3 className="h-3.5 w-3.5 text-sky-400" />
                    Snap-to-Grid Constraints
                  </label>
                  <div className="flex gap-1">
                    {[8, 16, map.tileSize, 64]
                      .filter((v, idx, arr) => arr.indexOf(v) === idx)
                      .map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          disabled={!camera.snapToGridEnabled}
                          onClick={() => patchCamera({ snapGridSize: sz })}
                          className={`rounded border px-1.5 py-0.5 font-mono text-[10px] transition-colors disabled:opacity-40 ${
                            camera.snapGridSize === sz
                              ? 'border-sky-500 bg-sky-500/20 text-sky-300'
                              : 'border-slate-700 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {sz === map.tileSize ? `${sz}px Tile` : `${sz}px`}
                        </button>
                      ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-slate-400">Snap Grid Step (px)</label>
                    <input
                      type="number"
                      min={1}
                      max={256}
                      disabled={!camera.snapToGridEnabled}
                      value={camera.snapGridSize}
                      onChange={(e) =>
                        patchCamera({ snapGridSize: Math.max(1, Number(e.target.value) || 1) })
                      }
                      className="w-full rounded border border-slate-700 bg-[#131B2E] px-2.5 py-1.5 font-mono tabular-nums text-slate-100 disabled:opacity-40"
                    />
                  </div>
                  <label className="mt-5 flex items-center gap-2 text-slate-200">
                    <input
                      type="checkbox"
                      checked={camera.pixelPerfect}
                      onChange={(e) => patchCamera({ pixelPerfect: e.target.checked })}
                      className="accent-blue-500"
                    />
                    Pixel-Perfect Rounding
                  </label>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Auto BGM */}
              <div className="rounded border border-slate-800 bg-[#0F172A] p-3.5">
                <div className="mb-3 flex items-center justify-between">
                  <label className="flex items-center gap-2 font-semibold text-slate-200">
                    <input
                      type="checkbox"
                      checked={sceneAudio.autoPlayBgm}
                      onChange={(e) => patchAudio({ autoPlayBgm: e.target.checked })}
                      className="accent-emerald-500"
                    />
                    <Music className="h-3.5 w-3.5 text-emerald-400" />
                    Auto-Play BGM on Scene Enter
                  </label>
                  <button
                    type="button"
                    onClick={() => setSceneAudio({ ...DEFAULT_MAP_AUDIO })}
                    className="rounded border border-slate-700 px-2 py-0.5 text-[11px] text-slate-300 hover:bg-slate-800"
                  >
                    Reset Audio
                  </button>
                </div>

                <div className="space-y-3">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-[180px_1fr_auto]">
                    <select
                      disabled={!sceneAudio.autoPlayBgm}
                      value={bgmOptions.some((t) => t.relativePath === sceneAudio.bgmPath) ? sceneAudio.bgmPath : '__custom'}
                      onChange={(e) => {
                        if (e.target.value !== '__custom') {
                          patchAudio({ bgmPath: e.target.value });
                        }
                      }}
                      className="rounded border border-slate-700 bg-[#131B2E] px-2 py-1.5 text-slate-100 disabled:opacity-40"
                    >
                      {bgmOptions.map((t) => (
                        <option key={t.relativePath} value={t.relativePath}>
                          {t.fileName}
                        </option>
                      ))}
                      {!bgmOptions.some((t) => t.relativePath === sceneAudio.bgmPath) && (
                        <option value="__custom">Custom Path</option>
                      )}
                    </select>
                    <input
                      type="text"
                      disabled={!sceneAudio.autoPlayBgm}
                      value={sceneAudio.bgmPath}
                      onChange={(e) => patchAudio({ bgmPath: e.target.value })}
                      placeholder="assets/audio/bgm/forest_theme.wav"
                      className="rounded border border-slate-700 bg-[#131B2E] px-2.5 py-1.5 font-mono text-slate-100 disabled:opacity-40"
                    />
                    <button
                      type="button"
                      disabled={!sceneAudio.bgmPath.trim()}
                      onClick={() => {
                        if (previewingPath === sceneAudio.bgmPath) {
                          webAudioManager.stopPreview();
                        } else {
                          webAudioManager.previewTrack(sceneAudio.bgmPath, true, sceneAudio.bgmVolume);
                        }
                      }}
                      className={`flex items-center gap-1 rounded border px-2.5 py-1.5 font-medium transition-colors disabled:opacity-40 ${
                        previewingPath === sceneAudio.bgmPath
                          ? 'border-rose-500/40 bg-rose-600/20 text-rose-300'
                          : 'border-emerald-500/40 bg-emerald-600/20 text-emerald-300 hover:bg-emerald-600/30'
                      }`}
                    >
                      {previewingPath === sceneAudio.bgmPath ? (
                        <>
                          <Square className="h-3 w-3" /> Stop
                        </>
                      ) : (
                        <>
                          <Play className="h-3 w-3" /> Test
                        </>
                      )}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="mb-1 flex justify-between text-slate-400">
                        <span>BGM Volume</span>
                        <span className="font-mono text-slate-200">
                          {Math.round(sceneAudio.bgmVolume * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        disabled={!sceneAudio.autoPlayBgm}
                        value={sceneAudio.bgmVolume}
                        onChange={(e) => patchAudio({ bgmVolume: Number(e.target.value) })}
                        className="w-full accent-emerald-500 disabled:opacity-40"
                      />
                    </div>
                    <div>
                      <div className="mb-1 flex justify-between text-slate-400">
                        <span>Fade-In Duration</span>
                        <span className="font-mono text-slate-200">
                          {sceneAudio.fadeInSeconds.toFixed(1)}s
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={4}
                        step={0.2}
                        disabled={!sceneAudio.autoPlayBgm}
                        value={sceneAudio.fadeInSeconds}
                        onChange={(e) => patchAudio({ fadeInSeconds: Number(e.target.value) })}
                        className="w-full accent-emerald-500 disabled:opacity-40"
                      />
                    </div>
                  </div>

                  <label className="flex items-center gap-2 text-slate-300">
                    <input
                      type="checkbox"
                      checked={sceneAudio.fadeOutBgmOnExit}
                      onChange={(e) => patchAudio({ fadeOutBgmOnExit: e.target.checked })}
                      className="accent-emerald-500"
                    />
                    Stop / fade out previous BGM when transitioning if target scene has no BGM
                  </label>
                </div>
              </div>

              {/* Ambient BGS */}
              <div className="rounded border border-slate-800 bg-[#0F172A] p-3.5">
                <div className="mb-3 flex items-center justify-between">
                  <label className="flex items-center gap-2 font-semibold text-slate-200">
                    <input
                      type="checkbox"
                      checked={sceneAudio.autoPlayBgs}
                      onChange={(e) => patchAudio({ autoPlayBgs: e.target.checked })}
                      className="accent-sky-500"
                    />
                    <Volume2 className="h-3.5 w-3.5 text-sky-400" />
                    Auto-Play Ambient BGS (Wind / Water / Cavern)
                  </label>
                </div>

                <div className="space-y-3">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-[180px_1fr_auto]">
                    <select
                      disabled={!sceneAudio.autoPlayBgs}
                      value={bgsOptions.some((t) => t.relativePath === sceneAudio.bgsPath) ? sceneAudio.bgsPath : '__custom'}
                      onChange={(e) => {
                        if (e.target.value !== '__custom') {
                          patchAudio({ bgsPath: e.target.value });
                        }
                      }}
                      className="rounded border border-slate-700 bg-[#131B2E] px-2 py-1.5 text-slate-100 disabled:opacity-40"
                    >
                      {bgsOptions.map((t) => (
                        <option key={t.relativePath} value={t.relativePath}>
                          {t.fileName}
                        </option>
                      ))}
                      {!bgsOptions.some((t) => t.relativePath === sceneAudio.bgsPath) && (
                        <option value="__custom">Custom Path</option>
                      )}
                    </select>
                    <input
                      type="text"
                      disabled={!sceneAudio.autoPlayBgs}
                      value={sceneAudio.bgsPath}
                      onChange={(e) => patchAudio({ bgsPath: e.target.value })}
                      placeholder="assets/audio/bgs/forest_wind.wav"
                      className="rounded border border-slate-700 bg-[#131B2E] px-2.5 py-1.5 font-mono text-slate-100 disabled:opacity-40"
                    />
                    <button
                      type="button"
                      disabled={!sceneAudio.bgsPath.trim()}
                      onClick={() => {
                        if (previewingPath === sceneAudio.bgsPath) {
                          webAudioManager.stopPreview();
                        } else {
                          webAudioManager.previewTrack(sceneAudio.bgsPath, true, sceneAudio.bgsVolume);
                        }
                      }}
                      className={`flex items-center gap-1 rounded border px-2.5 py-1.5 font-medium transition-colors disabled:opacity-40 ${
                        previewingPath === sceneAudio.bgsPath
                          ? 'border-rose-500/40 bg-rose-600/20 text-rose-300'
                          : 'border-sky-500/40 bg-sky-600/20 text-sky-300 hover:bg-sky-600/30'
                      }`}
                    >
                      {previewingPath === sceneAudio.bgsPath ? (
                        <>
                          <Square className="h-3 w-3" /> Stop
                        </>
                      ) : (
                        <>
                          <Play className="h-3 w-3" /> Test
                        </>
                      )}
                    </button>
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between text-slate-400">
                      <span>Ambient BGS Volume</span>
                      <span className="font-mono text-slate-200">
                        {Math.round(sceneAudio.bgsVolume * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      disabled={!sceneAudio.autoPlayBgs}
                      value={sceneAudio.bgsVolume}
                      onChange={(e) => patchAudio({ bgsVolume: Number(e.target.value) })}
                      className="w-full accent-sky-500 disabled:opacity-40"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-800 px-5 py-3">
          <button
            type="button"
            onClick={handleClose}
            className="rounded px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded bg-blue-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
          >
            Save Map Settings
          </button>
        </div>
      </form>
    </div>
  );
};

interface CreateMapModalProps {
  existingMaps: MapData[];
  tilesets: TilesetData[];
  onCreate: (opts: {
    id: string;
    name: string;
    width: number;
    height: number;
    tileSize: number;
    tilesetId: string;
    physicsMode: GameplayPhysicsMode;
    backgroundColor: string;
  }) => void;
  onClose: () => void;
}

export const CreateMapModal: React.FC<CreateMapModalProps> = ({
  existingMaps,
  tilesets,
  onCreate,
  onClose,
}) => {
  const defaultId = nextAvailableMapId(existingMaps);
  const [id, setId] = useState(defaultId);
  const [name, setName] = useState(`Scene ${existingMaps.length + 1}`);
  const [width, setWidth] = useState(25);
  const [height, setHeight] = useState(17);
  const [tileSize, setTileSize] = useState(32);
  const [tilesetId, setTilesetId] = useState(tilesets[0]?.id ?? '');
  const [physicsMode, setPhysicsMode] = useState<GameplayPhysicsMode>('TopDown2D');
  const [backgroundColor, setBackgroundColor] = useState('#0f1624');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreate({
      id: id.trim() || defaultId,
      name: name.trim() || `Scene ${existingMaps.length + 1}`,
      width,
      height,
      tileSize,
      tilesetId,
      physicsMode,
      backgroundColor,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <form
        onSubmit={handleSubmit}
        className="flex w-full max-w-md flex-col rounded-lg border border-slate-700 bg-[#131B2E] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">Create New Map</h2>
            <p className="text-[11px] text-slate-400">
              Adds a new tile scene into data/maps/&lt;id&gt;.json
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3.5 p-5 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-slate-400">Map ID</label>
              <input
                type="text"
                value={id}
                onChange={(e) => setId(e.target.value)}
                className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-slate-400">Map Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-slate-400">Width (Tiles)</label>
              <input
                type="number"
                min={4}
                max={120}
                value={width}
                onChange={(e) => setWidth(Math.max(4, Math.min(120, Number(e.target.value) || 25)))}
                className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-slate-400">Height (Tiles)</label>
              <input
                type="number"
                min={4}
                max={120}
                value={height}
                onChange={(e) => setHeight(Math.max(4, Math.min(120, Number(e.target.value) || 17)))}
                className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-slate-400">Tile Size (px)</label>
              <input
                type="number"
                min={16}
                max={64}
                step={8}
                value={tileSize}
                onChange={(e) => setTileSize(Math.max(16, Math.min(64, Number(e.target.value) || 32)))}
                className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-slate-400">Physics Mode</label>
              <select
                value={physicsMode}
                onChange={(e) => setPhysicsMode(e.target.value as GameplayPhysicsMode)}
                className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-slate-100"
              >
                <option value="TopDown2D">TopDown 2D (Action RPG)</option>
                <option value="SidePlatformer2D">Side Platformer 2D</option>
                <option value="BeltScroller25D">2.5D Belt-Scroller</option>
                <option value="ArenaFighter2D">2D Arena Fighter</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-slate-400">Tileset</label>
              <select
                value={tilesetId}
                onChange={(e) => setTilesetId(e.target.value)}
                className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-slate-100"
              >
                <option value="">None (Blank Tileset)</option>
                {tilesets.map((ts) => (
                  <option key={ts.id} value={ts.id}>
                    {ts.name} ({ts.id})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between rounded border border-slate-800 bg-[#0F172A] px-3 py-2">
            <span className="text-slate-400">Viewport Background Color</span>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={backgroundColor}
                onChange={(e) => setBackgroundColor(e.target.value)}
                className="h-7 w-10 cursor-pointer rounded border border-slate-700 bg-transparent"
              />
              <span className="font-mono text-slate-300">{backgroundColor}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-800 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded bg-blue-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
          >
            Create Map
          </button>
        </div>
      </form>
    </div>
  );
};
