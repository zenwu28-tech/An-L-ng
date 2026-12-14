import React, { useRef, useState } from 'react';
import {
  Archive,
  Bug,
  Download,
  FolderInput,
  Globe,
  MonitorPlay,
  Play,
  Puzzle,
  RefreshCw,
  ShieldCheck,
  Terminal,
  Upload,
} from 'lucide-react';
import {
  AnimationClipMeta,
  BehaviorData,
  CommonEventData,
  CustomDatabaseData,
  GameSystemConfig,
  JsonScriptAsset,
  MapData,
  PluginsConfigState,
  SystemUiConfig,
  TilesetData,
} from '../types/engine';
import { apiFetch } from '../utils/apiClient';
import { CSHARP_FILES } from '../data/initialProject';
import { createZipBlob, triggerBlobDownload, ZipFileEntry } from '../utils/zipExport';
import { generateStandaloneHtml5Game } from '../utils/html5StandaloneRunner';

interface SettingsHubTabProps {
  section: 'debug' | 'import' | 'export';
  activeFolderName: string;
  projectName: string;
  currentMap: MapData;
  allMaps: MapData[];
  behaviors: Record<string, BehaviorData>;
  commonEvents: CommonEventData[];
  jsonScripts: JsonScriptAsset[];
  database: CustomDatabaseData;
  tilesets: TilesetData[];
  clips: AnimationClipMeta[];
  systemUi: SystemUiConfig;
  gameSystem: GameSystemConfig;
  pluginsConfig: PluginsConfigState;
  onSelectSection: (section: 'debug' | 'import' | 'export') => void;
  onOpenPluginsModal: () => void;
  onOpenSecurityModal: () => void;
  onOpenLocalizationModal: () => void;
  onOpenExternalImportModal: () => void;
  onOpenExportModal: () => void;
  onLoadMapJsonFile: (file: File) => void;
  onLoadDemoGuide: () => void;
  onRunNativeEngine: () => void;
  onStartPlaytest: () => void;
}

export const SettingsHubTab: React.FC<SettingsHubTabProps> = ({
  section,
  activeFolderName,
  projectName,
  currentMap,
  allMaps,
  behaviors,
  commonEvents,
  jsonScripts,
  database,
  tilesets,
  clips,
  systemUi,
  gameSystem,
  pluginsConfig,
  onSelectSection,
  onOpenPluginsModal,
  onOpenSecurityModal,
  onOpenLocalizationModal,
  onOpenExternalImportModal,
  onOpenExportModal,
  onLoadMapJsonFile,
  onLoadDemoGuide,
  onRunNativeEngine,
  onStartPlaytest,
}) => {
  const [hotReloadSig, setHotReloadSig] = useState<string | null>(null);
  const [saveSlotsCount, setSaveSlotsCount] = useState<number | null>(null);
  const [diagStatus, setDiagStatus] = useState<string | null>(null);
  const mapJsonInputRef = useRef<HTMLInputElement | null>(null);

  const checkHostDiagnostics = async () => {
    try {
      const [sigRes, saveRes] = await Promise.all([
        apiFetch(`/api/projects/${encodeURIComponent(activeFolderName)}/hot-reload-signature`),
        apiFetch(`/api/projects/${encodeURIComponent(activeFolderName)}/saves`),
      ]);
      if (sigRes.ok) {
        const sigData = (await sigRes.json()) as { fileCount?: number; signature?: string };
        setHotReloadSig(`${sigData.fileCount ?? 0} tracked files`);
      }
      if (saveRes.ok) {
        const saveData = (await saveRes.json()) as { slots?: Array<unknown | null> };
        const used = (saveData.slots ?? []).filter(Boolean).length;
        setSaveSlotsCount(used);
      }
      setDiagStatus(`Synced diagnostics for projects/${activeFolderName}/`);
    } catch {
      setDiagStatus('Local host diagnostics unavailable (running in browser-only cache mode).');
    }
  };

  const folderSlug =
    (activeFolderName || 'NewProject').replace(/[^a-zA-Z0-9_-]/g, '_') || 'NewProject';

  const handleQuickSourceZip = () => {
    const entries: ZipFileEntry[] = [
      {
        path: `${folderSlug}/project.json`,
        content: JSON.stringify(
          {
            name: systemUi.gameTitle,
            folderName: activeFolderName,
            startMapId: systemUi.startMapId,
          },
          null,
          2
        ),
      },
      { path: `${folderSlug}/data/system_ui.json`, content: JSON.stringify(systemUi, null, 2) },
      { path: `${folderSlug}/data/game_system.json`, content: JSON.stringify(gameSystem, null, 2) },
      {
        path: `${folderSlug}/data/database/custom_database.json`,
        content: JSON.stringify(database, null, 2),
      },
      {
        path: `${folderSlug}/data/common_events.json`,
        content: JSON.stringify(commonEvents, null, 2),
      },
      ...allMaps.map((m) => ({
        path: `${folderSlug}/data/maps/${m.id}.json`,
        content: JSON.stringify(m, null, 2),
      })),
      ...Object.values(behaviors).map((b) => ({
        path: `${folderSlug}/data/behaviors/${b.behaviorId}.json`,
        content: JSON.stringify(b, null, 2),
      })),
      ...tilesets.map((t) => ({
        path: `${folderSlug}/data/tilesets/${t.id}.tileset.json`,
        content: JSON.stringify(t, null, 2),
      })),
      {
        path: `${folderSlug}/assets/sprites/hero_sheet.meta.json`,
        content: JSON.stringify(clips, null, 2),
      },
      ...jsonScripts.map((s) => ({
        path: `${folderSlug}/${s.filePath || `data/${s.scriptId}.json`}`,
        content: JSON.stringify(s, null, 2),
      })),
    ];
    triggerBlobDownload(`${folderSlug}_source.zip`, createZipBlob(entries));
  };

  const handleQuickHtml5Export = () => {
    const html = generateStandaloneHtml5Game({
      gameTitle: systemUi.gameTitle || projectName || activeFolderName,
      allMaps,
      behaviors,
      commonEvents,
      database,
      tilesets,
      clips,
      systemUi,
      gameSystem,
    });
    const safeSlug = (systemUi.gameTitle || activeFolderName || 'MakerForgeGame').replace(
      /[^a-zA-Z0-9_-]/g,
      '_'
    );
    triggerBlobDownload(
      `${safeSlug}_Playable.html`,
      new Blob([html], { type: 'text/html;charset=utf-8' })
    );
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#080D1A] p-6 text-xs">
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-800 bg-[#131B2E] px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              Engine Settings, Debug &amp; Project I/O
            </h2>
            <p className="font-mono text-[11px] text-slate-400">
              {projectName} · projects/{activeFolderName}/ · {allMaps.length} maps
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-md border border-slate-800 bg-[#0B1120] p-1">
            {(
              [
                { id: 'debug', label: 'Debug', Icon: Bug },
                { id: 'import', label: 'Import', Icon: FolderInput },
                { id: 'export', label: 'Export', Icon: Download },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => onSelectSection(id)}
                className={`flex items-center gap-1.5 rounded px-3 py-1.5 font-medium transition-colors whitespace-nowrap shrink-0 ${
                  section === id
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* 1. DEBUG */}
        {section === 'debug' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="space-y-4 rounded-lg border border-slate-800 bg-[#131B2E] p-5">
              <div className="font-semibold text-slate-100">Runtime &amp; Diagnostics</div>
              <div className="divide-y divide-slate-800 rounded border border-slate-800 bg-[#0F172A]">
                <div className="flex items-center justify-between px-3 py-2.5">
                  <span className="text-slate-400">Active Scene</span>
                  <span className="font-mono text-slate-100">
                    {currentMap.name} ({currentMap.id})
                  </span>
                </div>
                <div className="flex items-center justify-between px-3 py-2.5">
                  <span className="text-slate-400">Enabled Plugins</span>
                  <span className="font-mono text-slate-100">
                    {pluginsConfig.plugins.filter((p) => p.enabled).length} /{' '}
                    {pluginsConfig.plugins.length}
                  </span>
                </div>
                <div className="flex items-center justify-between px-3 py-2.5">
                  <span className="text-slate-400">Hot-Reload Watcher</span>
                  <span className="font-mono text-slate-200">
                    {hotReloadSig ?? 'Click Check Diagnostics'}
                  </span>
                </div>
                <div className="flex items-center justify-between px-3 py-2.5">
                  <span className="text-slate-400">Occupied Save Slots</span>
                  <span className="font-mono text-slate-200">
                    {saveSlotsCount !== null ? `${saveSlotsCount} / 8` : '—'}
                  </span>
                </div>
              </div>

              {diagStatus && (
                <div className="rounded border border-slate-700 bg-[#0B1120] px-3 py-2 font-mono text-[11px] text-emerald-300">
                  {diagStatus}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void checkHostDiagnostics()}
                  className="flex items-center gap-1.5 rounded border border-slate-700 bg-[#0F172A] px-3 py-2 font-medium text-slate-200 hover:bg-slate-800"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Check Disk &amp; Save Slots
                </button>
                <button
                  type="button"
                  onClick={onStartPlaytest}
                  className="flex items-center gap-1.5 rounded bg-emerald-600 px-3 py-2 font-semibold text-white hover:bg-emerald-500"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Launch Web Playtest
                </button>
                <button
                  type="button"
                  onClick={onRunNativeEngine}
                  className="flex items-center gap-1.5 rounded border border-amber-500/40 bg-amber-600/20 px-3 py-2 font-medium text-amber-200 hover:bg-amber-600/30"
                >
                  <MonitorPlay className="h-3.5 w-3.5" />
                  Run Native C# Engine
                </button>
              </div>
            </div>

            <div className="space-y-4 rounded-lg border border-slate-800 bg-[#131B2E] p-5">
              <div className="font-semibold text-slate-100">Engine Tooling &amp; Sandbox</div>
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={onOpenPluginsModal}
                  className="flex w-full items-center justify-between rounded border border-slate-800 bg-[#0F172A] px-3.5 py-2.5 text-left hover:border-slate-700"
                >
                  <span className="flex items-center gap-2 font-medium text-slate-100">
                    <Puzzle className="h-4 w-4 text-violet-400" />
                    Plugins &amp; Sandbox Manager (F10)
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">F10</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenSecurityModal}
                  className="flex w-full items-center justify-between rounded border border-slate-800 bg-[#0F172A] px-3.5 py-2.5 text-left hover:border-slate-700"
                >
                  <span className="flex items-center gap-2 font-medium text-slate-100">
                    <ShieldCheck className="h-4 w-4 text-emerald-400" />
                    Localhost API Security &amp; Satellite Pairing
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">Token</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenLocalizationModal}
                  className="flex w-full items-center justify-between rounded border border-slate-800 bg-[#0F172A] px-3.5 py-2.5 text-left hover:border-slate-700"
                >
                  <span className="flex items-center gap-2 font-medium text-slate-100">
                    <Globe className="h-4 w-4 text-sky-400" />
                    Localization &amp; Translation Table (CSV / JSON)
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">F11</span>
                </button>
                <button
                  type="button"
                  onClick={onLoadDemoGuide}
                  className="flex w-full items-center justify-between rounded border border-sky-500/30 bg-sky-600/10 px-3.5 py-2.5 text-left hover:bg-sky-600/20"
                >
                  <span className="font-medium text-sky-200">
                    Load Standalone Demo Guide Project (3 Maps)
                  </span>
                  <span className="font-mono text-[11px] text-sky-300">DemoGuideProject/</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 2. IMPORT */}
        {section === 'import' && (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="space-y-3 rounded-lg border border-slate-800 bg-[#131B2E] p-5">
              <div className="font-semibold text-slate-100">
                Import Standalone Map (.json)
              </div>
              <p className="text-slate-400 leading-relaxed">
                Load MakerForge MapData JSON, RPG Maker MV/MZ MapXXX.json, Tiled JSON, or ExternalMapPackage JSON directly into the active project&apos;s scene list.
              </p>
              <input
                ref={mapJsonInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) onLoadMapJsonFile(file);
                }}
              />
              <button
                type="button"
                onClick={() => mapJsonInputRef.current?.click()}
                className="flex items-center gap-2 rounded bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-500"
              >
                <Upload className="h-4 w-4" />
                Load Map JSON File...
              </button>
            </div>

            <div className="space-y-3 rounded-lg border border-slate-800 bg-[#131B2E] p-5">
              <div className="font-semibold text-slate-100">
                External Map + Tileset PNG / VFX Skill Package
              </div>
              <p className="text-slate-400 leading-relaxed">
                Open the contract-validated importer for bundled Map (.json + .png tileset) and VFX Skill (.json + sprite sheet + audio) assets.
              </p>
              <button
                type="button"
                onClick={onOpenExternalImportModal}
                className="flex items-center gap-2 rounded border border-sky-500/40 bg-sky-600/20 px-4 py-2 font-medium text-sky-200 hover:bg-sky-600/35"
              >
                <FolderInput className="h-4 w-4" />
                Open External Package Importer...
              </button>
            </div>
          </div>
        )}

        {/* 3. EXPORT */}
        {section === 'export' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="space-y-3 rounded-lg border border-slate-800 bg-[#131B2E] p-5">
                <div className="font-semibold text-slate-100">HTML5 Standalone (.html)</div>
                <p className="text-slate-400">
                  Single-file playable offline build containing all maps, behaviors, database, and UI.
                </p>
                <button
                  type="button"
                  onClick={handleQuickHtml5Export}
                  className="flex w-full items-center justify-center gap-2 rounded bg-emerald-600 px-3 py-2 font-semibold text-white hover:bg-emerald-500"
                >
                  <Globe className="h-4 w-4" />
                  Download Playable HTML5
                </button>
              </div>

              <div className="space-y-3 rounded-lg border border-slate-800 bg-[#131B2E] p-5">
                <div className="font-semibold text-slate-100">Project Source Package (.zip)</div>
                <p className="text-slate-400">
                  Exports clean project.json, data/maps, behaviors, database, and meta JSONs as a zip archive.
                </p>
                <button
                  type="button"
                  onClick={handleQuickSourceZip}
                  className="flex w-full items-center justify-center gap-2 rounded border border-slate-700 bg-[#0F172A] px-3 py-2 font-medium text-slate-100 hover:bg-slate-800"
                >
                  <Archive className="h-4 w-4" />
                  Download Source (.zip)
                </button>
              </div>

              <div className="space-y-3 rounded-lg border border-slate-800 bg-[#131B2E] p-5">
                <div className="font-semibold text-slate-100">
                  Native C# Build Kit &amp; Inspector
                </div>
                <p className="text-slate-400">
                  Download Windows/macOS/Linux publish scripts (.zip) or inspect raw JSON &amp; C# engine files.
                </p>
                <button
                  type="button"
                  onClick={onOpenExportModal}
                  className="flex w-full items-center justify-center gap-2 rounded bg-blue-600 px-3 py-2 font-semibold text-white hover:bg-blue-500"
                >
                  <Terminal className="h-4 w-4" />
                  Open Full Export &amp; Inspector
                </button>
              </div>
            </div>

            <div className="rounded-lg border border-slate-800 bg-[#131B2E] p-5">
              <div className="mb-3 font-semibold text-slate-100">
                Native C# (.NET 8 + Raylib) Source Modules
              </div>
              <div className="divide-y divide-slate-800 rounded border border-slate-800 bg-[#0F172A]">
                {CSHARP_FILES.map((file) => (
                  <div key={file.path} className="flex items-start justify-between gap-4 px-3.5 py-2.5">
                    <div>
                      <div className="font-mono text-blue-400">{file.path}</div>
                      <div className="mt-0.5 text-[11px] text-slate-400">{file.summary}</div>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-slate-500">
                      {file.command}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
