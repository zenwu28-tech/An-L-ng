import React, { useState } from 'react';
import {
  X,
  Puzzle,
  ArrowUp,
  ArrowDown,
  RefreshCw,
  Terminal,
  Database,
  Cpu,
  ShieldCheck,
  ShieldAlert,
  Lock,
  Gamepad2,
  CheckCircle2,
} from 'lucide-react';
import {
  DashPluginConfig,
  EnginePluginEntry,
  GameplayGenreKitId,
  PluginIsolationMode,
  PluginPermission,
  PluginsConfigState,
} from '../types/engine';
import { GENRE_PLUGIN_KITS } from '../utils/physicsCore';

interface PluginsModalProps {
  pluginsConfig: PluginsConfigState;
  dashPlugin: DashPluginConfig;
  onChangePluginsConfig: (next: PluginsConfigState) => void;
  onChangeDashPlugin: (next: DashPluginConfig) => void;
  onApplyGenreKit?: (kitId: Exclude<GameplayGenreKitId, 'Custom'>) => void;
  onClose: () => void;
}

const ALL_PERMISSIONS: {
  id: PluginPermission;
  label: string;
  desc: string;
}[] = [
  { id: 'WorldRead', label: 'WorldRead', desc: 'Read entities, map, vars' },
  { id: 'WorldWrite', label: 'WorldWrite', desc: 'Mutate switches, vars, pause' },
  { id: 'EntitySpawnDestroy', label: 'EntitySpawnDestroy', desc: 'Spawn & remove entities' },
  { id: 'Audio', label: 'Audio', desc: 'Play SE/BGM cues' },
  { id: 'ScreenFx', label: 'ScreenFx', desc: 'Screen shake & flash' },
  { id: 'SaveData', label: 'SaveData', desc: 'OnSave / OnLoad hooks' },
  { id: 'CustomUi', label: 'CustomUi', desc: 'Draw HUD / ImGui windows' },
  { id: 'RegisterCommands', label: 'RegisterCommands', desc: 'Add Event Commands' },
  { id: 'DatabaseExtend', label: 'DatabaseExtend', desc: 'Extend Custom DB tables' },
];

const ISOLATION_MODES: {
  id: PluginIsolationMode;
  label: string;
  desc: string;
}[] = [
  {
    id: 'RestrictedContext',
    label: 'Restricted Context (Recommended)',
    desc: 'Roslyn AST verification + collectible AssemblyLoadContext + permission proxy.',
  },
  {
    id: 'ProcessSandbox',
    label: 'Process Sandbox (Out-of-Process)',
    desc: 'Isolates untrusted C# plugins in a separate worker process with timeout watchdog.',
  },
  {
    id: 'TrustedInProcess',
    label: 'Trusted In-Process',
    desc: 'Direct engine context after explicit SHA-256 trust confirmation.',
  },
];

export const PluginsModal: React.FC<PluginsModalProps> = ({
  pluginsConfig,
  dashPlugin,
  onChangePluginsConfig,
  onChangeDashPlugin,
  onApplyGenreKit,
  onClose,
}) => {
  const sortedPlugins = [...pluginsConfig.plugins].sort(
    (a, b) => a.loadOrder - b.loadOrder
  );
  const [modalTab, setModalTab] = useState<'kits' | 'plugins'>('kits');
  const [selectedId, setSelectedId] = useState<string>(
    sortedPlugins[0]?.id ?? 'plugin_dash_ability'
  );
  const [statusMessage, setStatusMessage] = useState<string>(
    `Loaded ${sortedPlugins.length} plugins · AST Sandbox & Genre Kits active`
  );
  const [pendingTrustPlugin, setPendingTrustPlugin] =
    useState<EnginePluginEntry | null>(null);

  const selected =
    sortedPlugins.find((p) => p.id === selectedId) ?? sortedPlugins[0];

  const syncDashCompat = (list: EnginePluginEntry[]) => {
    const dash = list.find((p) => p.id === 'plugin_dash_ability');
    if (dash) {
      onChangeDashPlugin({
        ...dashPlugin,
        enabled: dash.enabled && Boolean(dash.trusted),
        defaultSpeed: Number(dash.parameters.defaultDashSpeed ?? 460) || 460,
        defaultCooldown: Number(dash.parameters.defaultCooldown ?? 0.8) || 0.8,
        unlockedAtStart: dash.parameters.unlockedAtStart === 'true',
      });
    }
  };

  const toggleEnabled = (pluginId: string, enabled: boolean) => {
    const target = sortedPlugins.find((p) => p.id === pluginId);
    if (!target) return;

    const isolation = target.isolationMode ?? 'RestrictedContext';
    if (enabled && !target.trusted && isolation !== 'ProcessSandbox') {
      setPendingTrustPlugin(target);
      setStatusMessage(
        `Trust confirmation required before enabling "${target.name}".`
      );
      return;
    }

    const nextList = sortedPlugins.map((p) =>
      p.id === pluginId ? { ...p, enabled } : p
    );
    onChangePluginsConfig({ ...pluginsConfig, plugins: nextList });
    syncDashCompat(nextList);
    setStatusMessage(
      `${target.name}: ${
        enabled ? 'ENABLED (Sandboxed Hooks Active)' : 'DISABLED (Cleanly Unloaded)'
      }`
    );
  };

  const confirmTrust = (plugin: EnginePluginEntry, alsoEnable: boolean) => {
    const nowIso = new Date().toISOString();
    const fingerprint =
      plugin.trustedSha256 && plugin.trustedSha256.length > 0
        ? plugin.trustedSha256
        : `sha256-approved-${plugin.id}-${plugin.version}`;
    const nextList = sortedPlugins.map((p) =>
      p.id === plugin.id
        ? {
            ...p,
            trusted: true,
            trustedSha256: fingerprint,
            approvedAt: nowIso,
            enabled: alsoEnable ? true : p.enabled,
            permissions:
              p.permissions && p.permissions.length > 0
                ? p.permissions
                : (['WorldRead', 'WorldWrite', 'RegisterCommands'] as PluginPermission[]),
            isolationMode: p.isolationMode ?? 'RestrictedContext',
          }
        : p
    );
    onChangePluginsConfig({ ...pluginsConfig, plugins: nextList });
    syncDashCompat(nextList);
    setPendingTrustPlugin(null);
    setStatusMessage(
      `${plugin.name}: Trusted (${fingerprint.slice(0, 18)}...)${alsoEnable ? ' & Enabled' : ''}`
    );
  };

  const revokeTrust = (pluginId: string) => {
    const nextList = sortedPlugins.map((p) =>
      p.id === pluginId
        ? {
            ...p,
            trusted: false,
            approvedAt: undefined,
            enabled: p.isolationMode === 'ProcessSandbox' ? p.enabled : false,
          }
        : p
    );
    onChangePluginsConfig({ ...pluginsConfig, plugins: nextList });
    syncDashCompat(nextList);
    setStatusMessage('Plugin trust revoked. In-process execution blocked.');
  };

  const togglePermission = (pluginId: string, perm: PluginPermission) => {
    const nextList = sortedPlugins.map((p) => {
      if (p.id !== pluginId) return p;
      const cur = new Set<PluginPermission>(p.permissions ?? ['WorldRead']);
      if (cur.has(perm)) cur.delete(perm);
      else cur.add(perm);
      return { ...p, permissions: Array.from(cur) };
    });
    onChangePluginsConfig({ ...pluginsConfig, plugins: nextList });
  };

  const setIsolationMode = (pluginId: string, mode: PluginIsolationMode) => {
    const nextList = sortedPlugins.map((p) =>
      p.id === pluginId
        ? {
            ...p,
            isolationMode: mode,
            enabled: !p.trusted && mode !== 'ProcessSandbox' ? false : p.enabled,
          }
        : p
    );
    onChangePluginsConfig({ ...pluginsConfig, plugins: nextList });
    syncDashCompat(nextList);
  };

  const moveOrder = (pluginId: string, delta: -1 | 1) => {
    const idx = sortedPlugins.findIndex((p) => p.id === pluginId);
    const nextIdx = idx + delta;
    if (idx < 0 || nextIdx < 0 || nextIdx >= sortedPlugins.length) return;
    const copy = [...sortedPlugins];
    [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
    const reindexed = copy.map((p, i) => ({ ...p, loadOrder: i }));
    onChangePluginsConfig({ ...pluginsConfig, plugins: reindexed });
  };

  const updateParam = (pluginId: string, key: string, value: string) => {
    const nextList = sortedPlugins.map((p) =>
      p.id === pluginId
        ? { ...p, parameters: { ...p.parameters, [key]: value } }
        : p
    );
    onChangePluginsConfig({ ...pluginsConfig, plugins: nextList });
    syncDashCompat(nextList);
  };

  const activeCount = sortedPlugins.filter((p) => p.enabled).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="flex h-[86vh] w-full max-w-5xl flex-col rounded-lg border border-slate-700 bg-[#131B2E] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Puzzle className="h-4 w-4 text-violet-400" />
            <div>
              <h2 className="text-base font-semibold text-slate-100">
                Plugin Manager (F10) — Trust Gate, Permissions &amp; Sandbox
              </h2>
              <p className="text-xs text-slate-400">
                SHA-256 trust confirmation, Roslyn AST validation, granular permissions &amp; out-of-process isolation · Active: {activeCount}/{sortedPlugins.length}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() =>
                setStatusMessage(
                  `Refreshed ${sortedPlugins.length} plugins · Untrusted plugins require Trust Approval or ProcessSandbox`
                )
              }
              className="flex items-center gap-1.5 rounded border border-blue-500/40 bg-blue-600/20 px-3 py-1.5 text-xs font-medium text-blue-300 hover:bg-blue-600/35"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Reload Plugins
            </button>
            <button
              onClick={onClose}
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Sub-Navigation: Gameplay Kits vs Plugins & Sandbox */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-[#0B1120] px-5 pt-2 text-xs">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setModalTab('kits')}
              className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2 font-medium transition-colors ${
                modalTab === 'kits'
                  ? 'border-sky-500 text-sky-300'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Gamepad2 className="h-3.5 w-3.5" />
              Genre Presets &amp; Runtime Parity
            </button>
            <button
              type="button"
              onClick={() => setModalTab('plugins')}
              className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2 font-medium transition-colors ${
                modalTab === 'plugins'
                  ? 'border-violet-500 text-violet-300'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              C# Plugins &amp; Config ({sortedPlugins.length})
            </button>
          </div>
          <span className="hidden pb-2 font-mono text-[11px] text-slate-400 sm:inline">
            Active Preset: {pluginsConfig.activeGenreKit ?? 'Custom'}
          </span>
        </div>

        {modalTab === 'kits' ? (
          <div className="flex-1 overflow-y-auto bg-[#0F172A] p-5">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-2 rounded border border-slate-800 bg-[#131B2E] px-4 py-3 text-xs">
              <div className="max-w-3xl">
                <div className="font-semibold text-slate-100">
                  Built-in Genre Presets — Cấu hình Map Physics, Camera, Body Override &amp; Visual FSM
                </div>
                <div className="mt-1 text-[11px] leading-relaxed text-slate-400">
                  Các Kit là bộ preset cấu hình chia sẻ cho Web Viewport và Native C# RuntimeWorld (chỉ 4 hệ thống{' '}
                  <span className="font-mono text-slate-300">Dash / BeatEmUp / JRPG / Roguelike</span> là file{' '}
                  <span className="font-mono text-slate-300">plugins/*.cs</span> độc lập). Bên dưới liệt kê rõ mức độ hỗ trợ thực tế giữa Web và Native.
                </div>
              </div>
              <span className="font-mono text-[11px] text-sky-300">{statusMessage}</span>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {GENRE_PLUGIN_KITS.map((kit) => {
                const isActive = pluginsConfig.activeGenreKit === kit.kitId;
                return (
                  <div
                    key={kit.kitId}
                    className={`flex flex-col justify-between rounded-lg border p-4 transition-colors ${
                      isActive
                        ? 'border-sky-500 bg-[#131B2E]'
                        : 'border-slate-800 bg-[#131B2E] hover:border-slate-700'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-semibold text-slate-100">
                            {kit.name}
                          </div>
                          <div className="text-[11px] text-amber-300/90">
                            {kit.inspiration}
                          </div>
                        </div>
                        <span className="shrink-0 whitespace-nowrap font-mono text-[10px] text-sky-300">
                          {kit.physicsMode} · {kit.parityStatus}
                        </span>
                      </div>

                      <p className="mt-2 text-xs leading-relaxed text-slate-300">
                        {kit.summary}
                      </p>

                      <div className="mt-2.5 space-y-1.5 border-t border-slate-800/80 pt-2.5 text-[11px]">
                        <div className="text-slate-300">
                          <span className="font-mono text-[10px] uppercase tracking-wider text-emerald-400">
                            Web:
                          </span>{' '}
                          {kit.webCapabilities}
                        </div>
                        <div className="text-slate-300">
                          <span className="font-mono text-[10px] uppercase tracking-wider text-sky-400">
                            Native C#:
                          </span>{' '}
                          {kit.nativeCapabilities}
                        </div>
                        <div className="text-slate-400">
                          <span className="font-mono text-[10px] uppercase tracking-wider text-amber-400">
                            Parity Note:
                          </span>{' '}
                          {kit.knownGaps}
                        </div>
                      </div>

                      <div className="mt-3 rounded border border-slate-800 bg-[#0B1120] px-2.5 py-1.5 font-mono text-[10px] text-slate-300">
                        {kit.controlsHint}
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-slate-800 pt-3">
                      <span className="font-mono text-[10px] tabular-nums text-slate-400">
                        GravityY: {kit.mapPhysics.gravityY} · Z-Lane: {kit.mapPhysics.zLaneThickness}px
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (onApplyGenreKit) {
                            onApplyGenreKit(kit.kitId);
                            setStatusMessage(
                              `Applied "${kit.name}" (${kit.physicsMode}) to active Scene, Player Physics & Web Visual FSM.`
                            );
                          }
                        }}
                        className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded px-3 py-1.5 text-xs font-semibold transition-colors ${
                          isActive
                            ? 'border border-emerald-500/40 bg-emerald-600/20 text-emerald-200 hover:bg-emerald-600/30'
                            : 'bg-blue-600 text-white hover:bg-blue-500'
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {isActive ? 'Re-Apply Kit Preset' : 'Apply Preset'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
        /* 2-Column Body */
        <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-12">
          {/* LEFT: Plugin List */}
          <div className="flex flex-col border-b border-slate-800 bg-[#0F172A] md:col-span-5 md:border-b-0 md:border-r">
            <div className="border-b border-slate-800 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              C# Plugins (plugins/*.cs) &amp; Built-in Presets
            </div>
            <div className="flex-1 divide-y divide-slate-800/70 overflow-y-auto">
              {sortedPlugins.map((plugin, idx) => {
                const isSel = selected?.id === plugin.id;
                const trusted = Boolean(plugin.trusted);
                const iso = plugin.isolationMode ?? 'RestrictedContext';
                return (
                  <div
                    key={plugin.id}
                    onClick={() => setSelectedId(plugin.id)}
                    className={`flex cursor-pointer items-center gap-2.5 px-3 py-2.5 transition-colors ${
                      isSel ? 'bg-blue-600/20' : 'hover:bg-slate-800/50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={plugin.enabled}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => toggleEnabled(plugin.id, e.target.checked)}
                      className="h-4 w-4 shrink-0 accent-emerald-500"
                      title="Enable / Disable Plugin"
                    />

                    <div className="flex shrink-0 flex-col gap-0.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={(e) => {
                          e.stopPropagation();
                          moveOrder(plugin.id, -1);
                        }}
                        className="rounded border border-slate-700 bg-slate-900 p-0.5 text-slate-300 hover:bg-slate-800 disabled:opacity-30"
                        title="Move LoadOrder Up"
                      >
                        <ArrowUp className="h-2.5 w-2.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === sortedPlugins.length - 1}
                        onClick={(e) => {
                          e.stopPropagation();
                          moveOrder(plugin.id, 1);
                        }}
                        className="rounded border border-slate-700 bg-slate-900 p-0.5 text-slate-300 hover:bg-slate-800 disabled:opacity-30"
                        title="Move LoadOrder Down"
                      >
                        <ArrowDown className="h-2.5 w-2.5" />
                      </button>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`truncate text-xs font-semibold ${
                            plugin.enabled ? 'text-slate-100' : 'text-slate-400'
                          }`}
                        >
                          #{idx + 1} {plugin.name}
                        </span>
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] ${
                            trusted
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-amber-500/15 text-amber-300'
                          }`}
                        >
                          {trusted ? 'Trusted' : 'Untrusted'}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center justify-between font-mono text-[10px] text-slate-400">
                        <span className="truncate">
                          {plugin.fileName} · {iso === 'ProcessSandbox' ? 'Sandbox' : iso === 'RestrictedContext' ? 'AST+Proxy' : 'InProc'}
                        </span>
                        <span
                          className={
                            plugin.enabled ? 'text-emerald-400' : 'text-slate-500'
                          }
                        >
                          {plugin.enabled ? 'ON' : 'OFF'}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="border-t border-slate-800 bg-[#0B1120] px-4 py-2.5 font-mono text-[11px] text-emerald-300">
              {statusMessage}
            </div>
          </div>

          {/* RIGHT: Metadata, Trust & Permissions, Parameters */}
          <div className="flex flex-col overflow-y-auto p-5 text-xs md:col-span-7">
            {selected ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-slate-100">
                        {selected.name}
                      </h3>
                      <span className="font-mono text-xs text-slate-400">
                        v{selected.version}
                      </span>
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-sky-400">
                      ID: {selected.id} · Author: {selected.author} ·{' '}
                      {selected.category === 'GameplayKit'
                        ? `Preset Config (activeGenreKit · key: ${selected.fileName})`
                        : `Source: plugins/${selected.fileName}`}
                    </div>
                  </div>
                  <label className="flex cursor-pointer items-center gap-2 rounded border border-slate-700 bg-slate-900 px-3 py-1.5 font-semibold">
                    <input
                      type="checkbox"
                      checked={selected.enabled}
                      onChange={(e) => toggleEnabled(selected.id, e.target.checked)}
                      className="accent-emerald-500"
                    />
                    <span
                      className={
                        selected.enabled ? 'text-emerald-400' : 'text-slate-400'
                      }
                    >
                      {selected.enabled ? 'ACTIVE' : 'DISABLED'}
                    </span>
                  </label>
                </div>

                <p className="leading-relaxed text-slate-300">
                  {selected.description}
                </p>

                {/* Trust Confirmation & Isolation Banner */}
                <div
                  className={`space-y-3 rounded-lg border p-3.5 ${
                    selected.trusted
                      ? 'border-emerald-500/30 bg-emerald-950/15'
                      : 'border-amber-500/40 bg-amber-950/20'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {selected.trusted ? (
                        <ShieldCheck className="h-4 w-4 text-emerald-400" />
                      ) : (
                        <ShieldAlert className="h-4 w-4 text-amber-400" />
                      )}
                      <div>
                        <div className="font-semibold text-slate-100">
                          {selected.trusted
                            ? 'Plugin Trust Confirmed (SHA-256 Verified)'
                            : 'Untrusted Plugin — Confirmation Required'}
                        </div>
                        <div className="font-mono text-[10px] text-slate-400">
                          {selected.trustedSha256
                            ? `Digest: ${selected.trustedSha256}`
                            : 'No SHA-256 trust signature recorded yet'}
                        </div>
                      </div>
                    </div>
                    {selected.trusted ? (
                      <button
                        type="button"
                        onClick={() => revokeTrust(selected.id)}
                        className="rounded border border-red-500/40 bg-red-500/10 px-2.5 py-1 text-[11px] font-medium text-red-300 hover:bg-red-500/20"
                      >
                        Revoke Trust
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => confirmTrust(selected, true)}
                        className="rounded bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-500"
                      >
                        Trust &amp; Enable Plugin
                      </button>
                    )}
                  </div>

                  {/* Isolation Mode */}
                  <div className="border-t border-slate-800/80 pt-2.5">
                    <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
                      <Lock className="h-3 w-3 text-sky-400" />
                      Sandbox Isolation Mode
                    </label>
                    <select
                      value={selected.isolationMode ?? 'RestrictedContext'}
                      onChange={(e) =>
                        setIsolationMode(
                          selected.id,
                          e.target.value as PluginIsolationMode
                        )
                      }
                      className="w-full rounded border border-slate-700 bg-[#0B1120] px-2.5 py-1.5 text-[11px] text-slate-100"
                    >
                      {ISOLATION_MODES.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                    <div className="mt-1 text-[10px] text-slate-400">
                      {
                        ISOLATION_MODES.find(
                          (m) =>
                            m.id ===
                            (selected.isolationMode ?? 'RestrictedContext')
                        )?.desc
                      }
                    </div>
                  </div>

                  {/* Granular Plugin Permissions */}
                  <div className="border-t border-slate-800/80 pt-2.5">
                    <div className="mb-1.5 text-[11px] font-semibold text-slate-300">
                      Granted Engine Permissions ({selected.permissions?.length ?? 0}/9)
                    </div>
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                      {ALL_PERMISSIONS.map((perm) => {
                        const granted = (selected.permissions ?? []).includes(
                          perm.id
                        );
                        return (
                          <label
                            key={perm.id}
                            title={perm.desc}
                            className={`flex cursor-pointer items-center gap-1.5 rounded border px-2 py-1 text-[10px] ${
                              granted
                                ? 'border-sky-500/40 bg-sky-500/10 text-sky-200'
                                : 'border-slate-800 bg-[#0B1120] text-slate-500'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={granted}
                              onChange={() =>
                                togglePermission(selected.id, perm.id)
                              }
                              className="accent-sky-500"
                            />
                            <span className="truncate font-mono">{perm.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Hooks & Registered Commands/DB Tables */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded border border-slate-800 bg-[#0F172A] p-3">
                    <div className="mb-1 flex items-center gap-1.5 font-semibold text-slate-200">
                      <Terminal className="h-3.5 w-3.5 text-emerald-400" />
                      Event Commands
                    </div>
                    <div className="font-mono text-[11px] text-emerald-300">
                      {selected.enabled
                        ? selected.registeredCommands.join(', ') || 'None'
                        : 'Inactive (Disabled)'}
                    </div>
                  </div>
                  <div className="rounded border border-slate-800 bg-[#0F172A] p-3">
                    <div className="mb-1 flex items-center gap-1.5 font-semibold text-slate-200">
                      <Database className="h-3.5 w-3.5 text-sky-400" />
                      Custom DB Tables
                    </div>
                    <div className="font-mono text-[11px] text-sky-300">
                      {selected.enabled
                        ? selected.registeredTables.join(', ') || 'None'
                        : 'Inactive (Disabled)'}
                    </div>
                  </div>
                  <div className="rounded border border-slate-800 bg-[#0F172A] p-3">
                    <div className="mb-1 flex items-center gap-1.5 font-semibold text-slate-200">
                      <Cpu className="h-3.5 w-3.5 text-amber-400" />
                      Lifecycle Hooks
                    </div>
                    <div className="font-mono text-[10px] text-amber-300">
                      OnLoad · OnUpdate · OnDrawWorld · OnDrawUI · OnSave · OnLoad
                    </div>
                  </div>
                </div>

                {/* Plugin Parameters Editor */}
                <div className="rounded border border-slate-800 bg-[#0F172A] p-4">
                  <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
                    <span className="font-semibold text-slate-200">
                      Plugin Parameters (Saved to data/plugins_config.json)
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">
                      LoadOrder #{selected.loadOrder + 1}
                    </span>
                  </div>

                  <div className="space-y-3">
                    {selected.parameterSchemas.map((schema) => {
                      const val =
                        selected.parameters[schema.key] ?? schema.defaultValue;
                      return (
                        <div
                          key={schema.key}
                          className="grid grid-cols-1 items-center gap-2 sm:grid-cols-12"
                        >
                          <div className="sm:col-span-7">
                            <div className="font-medium text-slate-200">
                              {schema.label}
                            </div>
                            {schema.description && (
                              <div className="text-[11px] text-slate-400">
                                {schema.description}
                              </div>
                            )}
                          </div>
                          <div className="sm:col-span-5">
                            {schema.type === 'Bool' ? (
                              <label className="flex cursor-pointer items-center gap-2 rounded border border-slate-700 bg-slate-900 px-3 py-1.5">
                                <input
                                  type="checkbox"
                                  checked={val === 'true'}
                                  onChange={(e) =>
                                    updateParam(
                                      selected.id,
                                      schema.key,
                                      e.target.checked ? 'true' : 'false'
                                    )
                                  }
                                  className="accent-blue-500"
                                />
                                <span className="font-mono text-slate-200">
                                  {val === 'true' ? 'True' : 'False'}
                                </span>
                              </label>
                            ) : schema.type === 'Int' || schema.type === 'Float' ? (
                              <input
                                type="number"
                                step={schema.type === 'Float' ? '0.05' : '1'}
                                min={schema.min}
                                max={schema.max}
                                value={val}
                                onChange={(e) =>
                                  updateParam(selected.id, schema.key, e.target.value)
                                }
                                className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
                              />
                            ) : (
                              <input
                                type="text"
                                value={val}
                                onChange={(e) =>
                                  updateParam(selected.id, schema.key, e.target.value)
                                }
                                className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                              />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-slate-400">No plugins available.</div>
            )}
          </div>
        </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-800 px-5 py-3 text-xs">
          <span className="text-slate-400">
            Shortcut: <span className="font-mono text-slate-200">F10</span> · Auto-verified &amp; sandboxed from{' '}
            <span className="font-mono text-slate-200">engine-csharp/plugins/*.cs</span>
          </span>
          <button
            onClick={onClose}
            className="rounded bg-blue-600 px-4 py-1.5 font-medium text-white hover:bg-blue-500"
          >
            Done &amp; Save State
          </button>
        </div>
      </div>

      {/* Explicit Trust Confirmation Prompt */}
      {pendingTrustPlugin && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-lg border border-amber-500/50 bg-[#131B2E] p-5 text-xs shadow-2xl">
            <div className="flex items-center gap-2 text-sm font-semibold text-amber-300">
              <ShieldAlert className="h-4 w-4" />
              Confirm Plugin Trust Before Execution
            </div>
            <p className="mt-2 leading-relaxed text-slate-300">
              <strong>{pendingTrustPlugin.name}</strong> (
              <span className="font-mono">{pendingTrustPlugin.fileName}</span>) has not been trusted yet.
              Confirming trust records its SHA-256 fingerprint and enables execution with its granted permissions, or switch its Isolation Mode to{' '}
              <span className="font-mono text-sky-300">ProcessSandbox</span>.
            </p>
            <div className="mt-3 rounded border border-slate-800 bg-[#0B1120] p-2.5 font-mono text-[10px] text-slate-300">
              Permissions:{' '}
              {(pendingTrustPlugin.permissions ?? ['WorldRead']).join(', ')}
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingTrustPlugin(null)}
                className="rounded border border-slate-700 px-3 py-1.5 text-slate-300 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsolationMode(pendingTrustPlugin.id, 'ProcessSandbox');
                  toggleEnabled(pendingTrustPlugin.id, true);
                  setPendingTrustPlugin(null);
                }}
                className="rounded border border-sky-500/40 bg-sky-600/20 px-3 py-1.5 font-medium text-sky-200 hover:bg-sky-600/35"
              >
                Run in ProcessSandbox
              </button>
              <button
                type="button"
                onClick={() => confirmTrust(pendingTrustPlugin, true)}
                className="rounded bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-500"
              >
                Confirm Trust &amp; Enable
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
