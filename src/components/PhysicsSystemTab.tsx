import React from 'react';
import { Box, CheckCircle2, Compass, Layers, Shield, Sparkles } from 'lucide-react';
import {
  EntityInstanceData,
  GameplayGenreKitId,
  GameplayPhysicsMode,
  MapData,
  PluginsConfigState,
} from '../types/engine';
import {
  GENRE_PLUGIN_KITS,
  getPhysicsDefaultsForMode,
  resolveMapPhysicsMode,
} from '../utils/physicsCore';

interface PhysicsSystemTabProps {
  currentMap: MapData;
  maps: MapData[];
  pluginsConfig: PluginsConfigState;
  onSelectMap: (mapId: string) => void;
  onUpdateMap: (mapId: string, updater: (m: MapData) => MapData) => void;
  onApplyGenreKit: (kitId: Exclude<GameplayGenreKitId, 'Custom'>) => void;
  onSelectEntity: (entityId: string) => void;
}

const PHYSICS_MODES: Array<{
  mode: GameplayPhysicsMode;
  label: string;
  desc: string;
}> = [
  {
    mode: 'TopDown2D',
    label: 'TopDown 2D',
    desc: 'Zero gravity XY navigation for Action RPG & Zelda-style exploration.',
  },
  {
    mode: 'SidePlatformer2D',
    label: 'Side Platformer 2D',
    desc: 'Gravity Y with solid tile collisions, coyote jump, and Run & Gun aiming.',
  },
  {
    mode: 'BeltScroller25D',
    label: '2.5D Belt-Scroller',
    desc: 'Ground depth plane + vertical Z-hop + Z-Lane hit tolerance (OpenBOR / Final Fight).',
  },
  {
    mode: 'ArenaFighter2D',
    label: '2D Arena Fighter',
    desc: 'High gravity, Arena Floor Y, and entity separation pushboxes (M.U.G.E.N / KOF).',
  },
];

export const PhysicsSystemTab: React.FC<PhysicsSystemTabProps> = ({
  currentMap,
  maps,
  pluginsConfig,
  onSelectMap,
  onUpdateMap,
  onApplyGenreKit,
  onSelectEntity,
}) => {
  const activeMode = resolveMapPhysicsMode(currentMap);
  const patchPhysics = (patch: Partial<MapData['physics']>) => {
    onUpdateMap(currentMap.id, (m) => ({
      ...m,
      physics: {
        ...m.physics,
        ...patch,
      },
    }));
  };

  const applyModeDefaults = (nextMode: GameplayPhysicsMode) => {
    const defaults = getPhysicsDefaultsForMode(nextMode);
    patchPhysics({
      mode: nextMode,
      gravityX: defaults.gravityX,
      gravityY: defaults.gravityY,
      airDrag: defaults.airDrag,
      zLaneThickness: defaults.zLaneThickness,
      floorY: defaults.floorY,
      enablePushboxes: defaults.enablePushboxes,
    });
  };

  const updateEntityPhysics = (
    ent: EntityInstanceData,
    patch: Partial<EntityInstanceData['physicsOverride']>
  ) => {
    onUpdateMap(currentMap.id, (m) => ({
      ...m,
      entities: m.entities.map((e) =>
        e.instanceId !== ent.instanceId
          ? e
          : { ...e, physicsOverride: { ...e.physicsOverride, ...patch } }
      ),
    }));
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#080D1A] p-6 text-xs">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Header & Map Selector */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-800 bg-[#131B2E] px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              Physics Engine &amp; 2D / 2.5D Simulation Rules
            </h2>
            <p className="text-slate-400">
              Configure gravity, Z-Lane depth thickness, arena floor, pushboxes, and genre presets per scene
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-slate-400">Target Scene:</span>
            <select
              value={currentMap.id}
              onChange={(e) => onSelectMap(e.target.value)}
              className="rounded border border-slate-700 bg-[#0F172A] px-3 py-1.5 text-slate-100"
            >
              {maps.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.id})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 1. Gameplay Physics Modes */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="space-y-4 rounded-lg border border-slate-800 bg-[#131B2E] p-5 lg:col-span-2">
            <div className="flex items-center gap-2 font-semibold text-slate-100">
              <Compass className="h-4 w-4 text-sky-400" />
              Scene Physics Mode ({currentMap.name})
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {PHYSICS_MODES.map((item) => {
                const selected = activeMode === item.mode;
                return (
                  <button
                    key={item.mode}
                    type="button"
                    onClick={() => applyModeDefaults(item.mode)}
                    className={`rounded border p-3 text-left transition-colors ${
                      selected
                        ? 'border-blue-500 bg-blue-600/15 text-slate-100'
                        : 'border-slate-800 bg-[#0F172A] text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between font-semibold">
                      <span>{item.label}</span>
                      {selected && <CheckCircle2 className="h-3.5 w-3.5 text-blue-400" />}
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">{item.desc}</p>
                  </button>
                );
              })}
            </div>

            {/* Numeric Physics Controls */}
            <div className="grid grid-cols-2 gap-3 border-t border-slate-800 pt-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-slate-400">Gravity X (px/s²)</label>
                <input
                  type="number"
                  value={currentMap.physics.gravityX}
                  onChange={(e) => patchPhysics({ gravityX: Number(e.target.value) || 0 })}
                  className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-400">Gravity Y / Z (px/s²)</label>
                <input
                  type="number"
                  value={currentMap.physics.gravityY}
                  onChange={(e) => patchPhysics({ gravityY: Number(e.target.value) || 0 })}
                  className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-400">Z-Lane Tolerance (px)</label>
                <input
                  type="number"
                  min={8}
                  max={120}
                  value={currentMap.physics.zLaneThickness ?? 26}
                  onChange={(e) =>
                    patchPhysics({ zLaneThickness: Math.max(8, Number(e.target.value) || 26) })
                  }
                  className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-400">Air Drag (0.5 - 1.0)</label>
                <input
                  type="number"
                  step={0.01}
                  min={0.5}
                  max={1}
                  value={currentMap.physics.airDrag ?? 0.95}
                  onChange={(e) =>
                    patchPhysics({
                      airDrag: Math.max(0.1, Math.min(1, Number(e.target.value) || 0.95)),
                    })
                  }
                  className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-400">Arena Floor Y (0=Tiles)</label>
                <input
                  type="number"
                  min={0}
                  value={currentMap.physics.floorY ?? 0}
                  onChange={(e) =>
                    patchPhysics({ floorY: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
                />
              </div>
              <div className="flex items-end pb-1">
                <label className="flex cursor-pointer items-center gap-2 rounded border border-slate-700 bg-[#0F172A] px-3 py-1.5 text-slate-200 w-full">
                  <input
                    type="checkbox"
                    checked={Boolean(currentMap.physics.enablePushboxes)}
                    onChange={(e) => patchPhysics({ enablePushboxes: e.target.checked })}
                    className="accent-blue-500"
                  />
                  <span>Fighter Pushboxes</span>
                </label>
              </div>
            </div>
          </div>

          {/* 2. Genre Kit Physics Presets */}
          <div className="space-y-3 rounded-lg border border-slate-800 bg-[#131B2E] p-5">
            <div className="flex items-center gap-2 font-semibold text-slate-100">
              <Sparkles className="h-4 w-4 text-violet-400" />
              Gameplay Genre Kits
            </div>
            <p className="text-[11px] text-slate-400">
              Applies tuned scene physics &amp; modular combat templates. Active kit:{' '}
              <span className="font-mono text-slate-200">
                {pluginsConfig.activeGenreKit ?? 'Custom'}
              </span>
            </p>
            <div className="space-y-2">
              {GENRE_PLUGIN_KITS.map((kit) => {
                const isKitActive = pluginsConfig.activeGenreKit === kit.kitId;
                return (
                  <button
                    key={kit.kitId}
                    type="button"
                    onClick={() => onApplyGenreKit(kit.kitId)}
                    className={`w-full rounded border px-3 py-2 text-left transition-colors ${
                      isKitActive
                        ? 'border-violet-500 bg-violet-600/15 text-slate-100'
                        : 'border-slate-800 bg-[#0F172A] text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between font-medium">
                      <span>{kit.name}</span>
                      <span className="font-mono text-[10px] text-slate-400">
                        {kit.physicsMode}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      {kit.parityStatus === 'Core Parity' ? 'Web + Native core parity' : 'Web full · Native partial'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 3. Entity Colliders on Current Map */}
        <div className="rounded-lg border border-slate-800 bg-[#131B2E] p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2 font-semibold text-slate-100">
              <Box className="h-4 w-4 text-emerald-400" />
              Scene Entity Physics Bodies ({currentMap.entities.length})
            </div>
            <span className="font-mono text-[11px] text-slate-400">
              Solid · Static · Collider Bounds
            </span>
          </div>

          {currentMap.entities.length === 0 ? (
            <div className="rounded border border-dashed border-slate-800 bg-[#0F172A] p-6 text-center text-slate-400">
              No entities placed in {currentMap.name} yet. Switch to Workspace &rarr; Event Mode to place entities.
            </div>
          ) : (
            <div className="divide-y divide-slate-800 rounded border border-slate-800 bg-[#0F172A]">
              {currentMap.entities.map((ent) => (
                <div
                  key={ent.instanceId}
                  className="grid grid-cols-1 gap-3 px-3.5 py-2.5 sm:grid-cols-6 sm:items-center"
                >
                  <button
                    type="button"
                    onClick={() => onSelectEntity(ent.instanceId)}
                    className="text-left font-medium text-slate-100 hover:text-blue-400 sm:col-span-2"
                  >
                    <div>{ent.name}</div>
                    <div className="font-mono text-[10px] text-slate-400">{ent.instanceId}</div>
                  </button>
                  <select
                    value={ent.physicsOverride.colliderType}
                    onChange={(e) =>
                      updateEntityPhysics(ent, {
                        colliderType: e.target.value as 'AABB' | 'Circle',
                      })
                    }
                    className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-100"
                  >
                    <option value="AABB">AABB Box</option>
                    <option value="Circle">Circle</option>
                  </select>
                  <div className="flex items-center gap-1.5 font-mono">
                    <input
                      type="number"
                      min={4}
                      value={ent.physicsOverride.width}
                      onChange={(e) =>
                        updateEntityPhysics(ent, { width: Math.max(4, Number(e.target.value) || 28) })
                      }
                      className="w-16 rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-slate-100"
                      title="Collider Width"
                    />
                    <span className="text-slate-500">x</span>
                    <input
                      type="number"
                      min={4}
                      value={ent.physicsOverride.height}
                      onChange={(e) =>
                        updateEntityPhysics(ent, { height: Math.max(4, Number(e.target.value) || 28) })
                      }
                      className="w-16 rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-slate-100"
                      title="Collider Height"
                    />
                  </div>
                  <label className="flex items-center gap-1.5 text-slate-300">
                    <input
                      type="checkbox"
                      checked={ent.physicsOverride.isSolid}
                      onChange={(e) => updateEntityPhysics(ent, { isSolid: e.target.checked })}
                      className="accent-blue-500"
                    />
                    <Shield className="h-3 w-3 text-slate-400" />
                    Solid
                  </label>
                  <label className="flex items-center gap-1.5 text-slate-300">
                    <input
                      type="checkbox"
                      checked={ent.physicsOverride.isStatic}
                      onChange={(e) => updateEntityPhysics(ent, { isStatic: e.target.checked })}
                      className="accent-blue-500"
                    />
                    <Layers className="h-3 w-3 text-slate-400" />
                    Static
                  </label>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
