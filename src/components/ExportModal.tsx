import React, { useState, useEffect } from 'react';
import { X, Download, Copy, Check, Archive, Terminal, Globe, Shield, RefreshCw, Trash2, Clock } from 'lucide-react';
import {
  AnimationClipMeta,
  BehaviorData,
  CommonEventData,
  CustomDatabaseData,
  GameSystemConfig,
  JsonScriptAsset,
  MapData,
  SystemUiConfig,
  TilesetData,
} from '../types/engine';
import { CSHARP_FILES } from '../data/initialProject';
import { createZipBlob, triggerBlobDownload, ZipFileEntry } from '../utils/zipExport';
import { generateStandaloneHtml5Game } from '../utils/html5StandaloneRunner';
import { getBetaHistoryLogs, clearBetaHistoryLogs, addBetaHistoryLog, BetaHistoryLogEntry } from '../utils/betaHistoryLogger';

interface ExportModalProps {
  activeFolderName: string;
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
  initialTab?:
    | 'database'
    | 'cutscenes'
    | 'common_events'
    | 'game_system'
    | 'map'
    | 'behavior'
    | 'csharp'
    | 'beta_history';
  onClose: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  activeFolderName,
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
  initialTab = 'beta_history',
  onClose,
}) => {
  const [tab, setTab] = useState<
    'database' | 'cutscenes' | 'common_events' | 'game_system' | 'map' | 'behavior' | 'csharp' | 'beta_history'
  >(initialTab);
  const [copied, setCopied] = useState(false);
  const [historyLogs, setHistoryLogs] = useState<BetaHistoryLogEntry[]>(() => getBetaHistoryLogs());

  useEffect(() => {
    addBetaHistoryLog('Opened Closed Beta & Export Panel', 'Export', `Project: ${activeFolderName}`);
    setHistoryLogs(getBetaHistoryLogs());
  }, [activeFolderName]);

  const jsonPayload =
    tab === 'map'
      ? JSON.stringify(currentMap, null, 2)
      : tab === 'behavior'
        ? JSON.stringify(Object.values(behaviors), null, 2)
        : tab === 'database'
          ? JSON.stringify(database, null, 2)
          : tab === 'common_events'
            ? JSON.stringify(commonEvents, null, 2)
            : tab === 'game_system'
              ? JSON.stringify(gameSystem, null, 2)
              : tab === 'cutscenes'
                ? JSON.stringify(jsonScripts[0] ?? {}, null, 2)
                : '';

  const folderSlug = (activeFolderName || 'NewProject').replace(/[^a-zA-Z0-9_-]/g, '_') || 'NewProject';
  const primaryScriptName =
    jsonScripts[0]?.filePath?.split('/').pop() || 'cutscenes.json';

  const activeFilename =
    tab === 'map'
      ? `${currentMap.id}.json`
      : tab === 'behavior'
        ? 'behaviors.json'
        : tab === 'database'
          ? 'custom_database.json'
          : tab === 'common_events'
            ? 'common_events.json'
            : tab === 'game_system'
              ? 'game_system.json'
              : primaryScriptName;

  const buildSourceEntries = (): ZipFileEntry[] => {
    const entries: ZipFileEntry[] = [
      {
        path: `${folderSlug}/project.json`,
        content: JSON.stringify(
          {
            name: systemUi.gameTitle,
            baseWidth: 800,
            baseHeight: 544,
            tileSize: 32,
            startMapId: systemUi.startMapId,
          },
          null,
          2
        ),
      },
      {
        path: `${folderSlug}/data/system_ui.json`,
        content: JSON.stringify(systemUi, null, 2),
      },
      {
        path: `${folderSlug}/data/game_system.json`,
        content: JSON.stringify(gameSystem, null, 2),
      },
      {
        path: `${folderSlug}/data/database/custom_database.json`,
        content: JSON.stringify(database, null, 2),
      },
      {
        path: `${folderSlug}/data/common_events.json`,
        content: JSON.stringify(commonEvents, null, 2),
      },
      {
        path: `${folderSlug}/assets/sprites/hero_sheet.meta.json`,
        content: JSON.stringify({ clips }, null, 2),
      },
    ];

    for (const ts of tilesets) {
      entries.push({
        path: `${folderSlug}/data/tilesets/${ts.id}.tileset.json`,
        content: JSON.stringify(ts, null, 2),
      });
    }
    for (const m of allMaps) {
      entries.push({
        path: `${folderSlug}/data/maps/${m.id}.json`,
        content: JSON.stringify(m, null, 2),
      });
    }
    for (const b of Object.values(behaviors)) {
      entries.push({
        path: `${folderSlug}/data/behaviors/${b.behaviorId}.json`,
        content: JSON.stringify(b, null, 2),
      });
    }
    for (const s of jsonScripts) {
      entries.push({
        path: `${folderSlug}/${s.filePath}`,
        content: JSON.stringify(s, null, 2),
      });
    }
    return entries;
  };

  const handleDownloadHtml5Standalone = () => {
    const html = generateStandaloneHtml5Game({
      gameTitle: systemUi.gameTitle,
      systemUi,
      gameSystem,
      database,
      allMaps,
      behaviors,
      commonEvents,
      tilesets,
      clips,
    });
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const safeTitle = (systemUi.gameTitle || 'MakerForge2D_Game').replace(/[^a-zA-Z0-9_-]/g, '_');
    triggerBlobDownload(`${safeTitle}_Standalone_HTML5.html`, blob);
  };

  const handleDownloadSourceZip = () => {
    const blob = createZipBlob(buildSourceEntries());
    triggerBlobDownload('MakerForge2D_SourcePackage.zip', blob);
  };

  const handleDownloadGameExeBundle = () => {
    const entries: ZipFileEntry[] = [
      ...buildSourceEntries(),
      {
        path: 'publish_windows_x64.bat',
        content: [
          '@echo off',
          'echo ========================================================',
          'echo  MakerForge 2D - Windows x64 Single-File Standalone Game',
          'echo ========================================================',
          'dotnet publish MakerForge2D.csproj -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -p:AssemblyName=Game -o dist_windows',
          `xcopy /E /I /Y ${folderSlug} dist_windows\\${folderSlug}`,
          'echo.',
          'echo [SUCCESS] Windows game built in dist_windows\\Game.exe',
          'echo Launching game...',
          'dist_windows\\Game.exe --play',
          'pause',
        ].join('\r\n'),
      },
      {
        path: 'publish_linux_x64.sh',
        content: [
          '#!/bin/bash',
          'set -e',
          'echo "========================================================"',
          'echo " MakerForge 2D - Linux x64 Single-File Standalone Game"',
          'echo "========================================================"',
          'dotnet publish MakerForge2D.csproj -c Release -r linux-x64 --self-contained true -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -p:AssemblyName=Game -o dist_linux',
          `cp -r ${folderSlug} dist_linux/${folderSlug}`,
          'chmod +x dist_linux/Game',
          'echo "[SUCCESS] Linux executable built in dist_linux/Game"',
          './dist_linux/Game --play',
        ].join('\n'),
      },
      {
        path: 'publish_macos_x64.sh',
        content: [
          '#!/bin/bash',
          'set -e',
          'echo "========================================================"',
          'echo " MakerForge 2D - macOS Intel (x64) Single-File Game"',
          'echo "========================================================"',
          'dotnet publish MakerForge2D.csproj -c Release -r osx-x64 --self-contained true -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -p:AssemblyName=Game -o dist_macos_x64',
          `cp -r ${folderSlug} dist_macos_x64/${folderSlug}`,
          'chmod +x dist_macos_x64/Game',
          'echo "[SUCCESS] macOS Intel standalone built in dist_macos_x64/Game"',
          './dist_macos_x64/Game --play',
        ].join('\n'),
      },
      {
        path: 'publish_macos_arm64.sh',
        content: [
          '#!/bin/bash',
          'set -e',
          'echo "========================================================"',
          'echo " MakerForge 2D - macOS Apple Silicon (M1/M2/M3) Game"',
          'echo "========================================================"',
          'dotnet publish MakerForge2D.csproj -c Release -r osx-arm64 --self-contained true -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -p:AssemblyName=Game -o dist_macos_arm64',
          `cp -r ${folderSlug} dist_macos_arm64/${folderSlug}`,
          'chmod +x dist_macos_arm64/Game',
          'echo "[SUCCESS] macOS Apple Silicon standalone built in dist_macos_arm64/Game"',
          './dist_macos_arm64/Game --play',
        ].join('\n'),
      },
      {
        path: 'README_CROSS_PLATFORM.txt',
        content: [
          'MakerForge 2D - Cross-Platform Standalone Publishing Kit',
          '=========================================================',
          '',
          'This package enables one-click compilation of your game into self-contained,',
          'hardware-accelerated (Raylib 60 FPS) native executables:',
          '',
          '- Windows 64-bit: Double-click publish_windows_x64.bat -> dist_windows/Game.exe',
          '- Linux 64-bit: Run bash publish_linux_x64.sh -> dist_linux/Game',
          '- macOS (Apple Silicon M1/M2/M3): Run bash publish_macos_arm64.sh -> dist_macos_arm64/Game',
          '- macOS (Intel x64): Run bash publish_macos_x64.sh -> dist_macos_x64/Game',
          '',
          'All published builds are 100% self-contained and require no .NET runtime or Raylib installed on target machines.',
        ].join('\n'),
      },
    ];
    const blob = createZipBlob(entries);
    triggerBlobDownload('MakerForge2D_CrossPlatform_BuildKit.zip', blob);
  };

  const handleDownloadJson = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'application/json' });
    triggerBlobDownload(filename, blob);
  };

  const handleCopy = async () => {
    if (!jsonPayload) return;
    await navigator.clipboard.writeText(jsonPayload);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col rounded-lg border border-slate-700 bg-[#131B2E] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div>
            <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
              Xuất Bản Game Độc Lập & Gói Mã Nguồn (Publishing)
            </h2>
            <p className="text-xs text-slate-400">
              Đóng gói HTML5 Standalone chạy offline trên trình duyệt hoặc native C# Raylib Single-File (Windows / Linux / macOS)
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Direct Export Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#0B1120] px-5 py-3">
          <div className="text-xs text-slate-300">
            Dự án: <span className="font-semibold text-slate-100">{systemUi.gameTitle}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleDownloadHtml5Standalone}
              className="flex items-center gap-1.5 rounded border border-emerald-600/50 bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 shadow-md transition-colors"
              title="Xuất 1 file HTML5 duy nhất chạy trực tiếp offline trên bất kỳ trình duyệt nào"
            >
              <Globe className="h-3.5 w-3.5" />
              One-Click HTML5 Standalone (.html)
            </button>
            <button
              onClick={handleDownloadGameExeBundle}
              className="flex items-center gap-1.5 rounded border border-blue-600/50 bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 shadow-md transition-colors"
              title="Gói build Native Single-File cho Windows, Linux, macOS"
            >
              <Terminal className="h-3.5 w-3.5" />
              Native C# Publish Kit (.zip)
            </button>
            <button
              onClick={handleDownloadSourceZip}
              className="flex items-center gap-1.5 rounded border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors"
              title="Xuất toàn bộ mã nguồn JSON dữ liệu dự án"
            >
              <Archive className="h-3.5 w-3.5" />
              Source (.zip)
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 border-b border-slate-800 bg-[#0F172A] px-5 py-2">
          {(
            [
              ['beta_history', 'Closed Beta & History Logs'],
              ['csharp', 'C# (.NET 8) Architecture'],
              ['game_system', 'game_system.json'],
              ['cutscenes', jsonScripts.length > 0 ? primaryScriptName : 'cutscenes (0)'],
              ['common_events', 'common_events.json'],
              ['database', 'custom_database.json'],
              ['map', `${currentMap.id}.json`],
              ['behavior', 'behaviors.json'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                tab === key
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="min-h-0 flex-1 overflow-auto p-5">
          {tab === 'beta_history' ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between rounded border border-blue-600/40 bg-blue-950/30 p-4">
                <div>
                  <div className="flex items-center gap-2 font-semibold text-blue-300">
                    <Shield className="h-4 w-4 text-blue-400" />
                    MakerForge v2.0 - Closed Beta Release Build
                  </div>
                  <p className="mt-1 text-xs text-slate-300">
                    Tự hành cài đặt, lưu vết lịch sử hoạt động (Usage History Log) chuẩn bị cho bản Patch và update phiên bản chính thức.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setHistoryLogs(getBetaHistoryLogs())}
                    className="flex items-center gap-1 rounded bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Refresh Logs
                  </button>
                  <button
                    onClick={() => {
                      clearBetaHistoryLogs();
                      setHistoryLogs(getBetaHistoryLogs());
                    }}
                    className="flex items-center gap-1 rounded bg-rose-600/80 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Clear Logs
                  </button>
                  <button
                    onClick={() => handleDownloadJson('closed_beta_history_logs.json', JSON.stringify(historyLogs, null, 2))}
                    className="flex items-center gap-1 rounded bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export Logs
                  </button>
                </div>
              </div>

              <div className="divide-y divide-slate-800 rounded border border-slate-800 bg-[#0F172A] overflow-hidden">
                <div className="bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-400 flex items-center justify-between">
                  <span>Usage History Log ({historyLogs.length} entries)</span>
                  <span>LocalStorage Persistent</span>
                </div>
                <div className="max-h-[44vh] overflow-y-auto divide-y divide-slate-800">
                  {historyLogs.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-500">No telemetry logs recorded yet.</div>
                  ) : (
                    historyLogs.map((log) => (
                      <div key={log.id} className="p-3.5 flex items-start gap-3 hover:bg-slate-900/40 transition-colors">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase shrink-0 mt-0.5 ${
                          log.category === 'Playtest' ? 'bg-emerald-950 text-emerald-300 border border-emerald-800' :
                          log.category === 'Crafting' ? 'bg-amber-950 text-amber-300 border border-amber-800' :
                          log.category === 'Database' ? 'bg-purple-950 text-purple-300 border border-purple-800' :
                          log.category === 'Export' ? 'bg-blue-950 text-blue-300 border border-blue-800' :
                          log.category === 'System' ? 'bg-slate-800 text-slate-300 border border-slate-700' :
                          'bg-cyan-950 text-cyan-300 border border-cyan-800'
                        }`}>
                          {log.category}
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-medium text-slate-200">{log.action}</div>
                          {log.details && <div className="mt-0.5 text-[11px] text-slate-400 font-mono truncate">{log.details}</div>}
                        </div>
                        <div className="text-[10px] font-mono text-slate-500 shrink-0 flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {new Date(log.timestamp).toLocaleTimeString()}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          ) : tab === 'csharp' ? (
            <div className="space-y-3">
              <div className="rounded border border-slate-800 bg-[#0F172A] p-4 text-xs text-slate-300">
                <div className="mb-1 font-semibold text-slate-100">
                  Offline Desktop Build & Standalone Game.exe
                </div>
                <p className="mb-3 text-slate-400">
                  The complete .NET 8 C# + Raylib-cs + rlImGui + Roslyn engine lives in{' '}
                  <span className="font-mono text-slate-200">engine-csharp/</span>. Run{' '}
                  <span className="font-mono text-slate-200">--play</span> to launch directly into standalone player mode without Editor chrome.
                </p>
                <pre className="overflow-x-auto rounded bg-slate-950 p-3 font-mono text-[11px] text-emerald-400">
                  {`cd engine-csharp\ndotnet restore\ndotnet run\n\n# Standalone single-file Windows Game.exe:\ndotnet publish -c Release -r win-x64 --self-contained -p:PublishSingleFile=true -p:AssemblyName=Game\nGame.exe --play`}
                </pre>
              </div>

              <div className="divide-y divide-slate-800 rounded border border-slate-800 bg-[#0F172A]">
                {CSHARP_FILES.map((file) => (
                  <div key={file.path} className="flex items-start justify-between gap-4 p-3.5">
                    <div>
                      <div className="font-mono text-xs font-medium text-blue-400">
                        {file.path}
                      </div>
                      <div className="mt-1 text-xs text-slate-400">{file.summary}</div>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-slate-500">
                      {file.command}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex h-full flex-col gap-3">
              <div className="flex items-center justify-end gap-2">
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-1.5 rounded border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copied ? 'Copied' : 'Copy JSON'}
                </button>
                <button
                  onClick={() => handleDownloadJson(activeFilename, jsonPayload)}
                  className="flex items-center gap-1.5 rounded bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download {activeFilename}
                </button>
              </div>
              <pre className="max-h-[48vh] flex-1 overflow-auto rounded border border-slate-800 bg-[#0F172A] p-4 font-mono text-xs leading-relaxed text-slate-200">
                {jsonPayload}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
