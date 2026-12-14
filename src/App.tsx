import React, { useEffect, useState } from 'react';
import {
  Play,
  Square,
  Map as MapIcon,
  Zap,
  Box,
  Plus,
  Trash2,
  Eye,
  EyeOff,
  Paintbrush,
  PaintBucket,
  Eraser,
  Sliders,
  Grid,
  Tag,
  Image as ImageIcon,
  LayoutGrid,
  FolderOpen,
  Gamepad2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Folder,
  FolderInput,
  Puzzle,
  Flame,
  MonitorPlay,
  Terminal,
  Download,
  Copy,
  Check,
  X,
  Network,
  Globe,
  ShieldCheck,
  GitBranch,
  Database,
  Compass,
  Crosshair,
  Settings,
  Bug,
  Pencil,
  Upload,
  Save,
  FolderTree,
} from 'lucide-react';
import {
  AnimationClipMeta,
  BehaviorData,
  CommonEventData,
  CustomDatabaseData,
  DashPluginConfig,
  EditorMode,
  EntityInstanceData,
  EventCommand,
  ExternalMapPackage,
  ExternalVfxSkillPackage,
  GameplayGenreKitId,
  GameplayPhysicsMode,
  GameSystemConfig,
  IconSheetConfig,
  JsonScriptAsset,
  LocalizationData,
  MapData,
  PREFAB_PALETTE,
  PaintTool,
  ParticleSystemState,
  PluginsConfigState,
  ProjectWorkspaceState,
  Sprite2DAsset,
  SystemUiConfig,
  TermTypeConfig,
  TilesetData,
  TriggerType,
  WorkspaceTab,
  formatCommandSummary,
} from './types/engine';
import {
  INITIAL_GAME_SYSTEM,
  INITIAL_MAPS,
  INITIAL_PLUGINS_CONFIG,
  resolveParticleSystem,
} from './data/initialProject';
import {
  DEMO_GUIDE_FOLDER_NAME,
  createDemoGuideWorkspace,
} from './data/demoGuideProject';
import { createCleanStartupWorkspace } from './utils/projectFactory';
import {
  createBlankMapData,
  duplicateMapData,
  parseImportedMapJson,
  resizeMapData,
} from './utils/mapHelpers';
import { CanvasContextPayload, ViewportCanvas } from './components/ViewportCanvas';
import { DatabaseModal } from './components/DatabaseModal';
import { AddCommandModal } from './components/AddCommandModal';
import { ExportModal } from './components/ExportModal';
import { ContextMenu, ContextMenuItem } from './components/ContextMenu';
import {
  CreateMapModal,
  MapPropertiesModal,
  ObjectPropertiesModal,
} from './components/PropertiesModals';
import {
  Sprite2DTab,
  SystemUiTab,
  TermTypeTab,
  TilesetTab,
} from './components/PageTabs';
import {
  ResourceManagerSubTab,
  ResourceManagerTab,
} from './components/ResourceManagerTab';
import { PluginsModal } from './components/PluginsModal';
import { CommonEventsModal } from './components/CommonEventsModal';
import { ProjectModal, ProjectModalMode } from './components/ProjectModal';
import { GameSystemTab } from './components/GameSystemTab';
import { resolveStatusEffectCatalog } from './utils/statusEffects';
import { resolveCraftingRecipeCatalog } from './utils/craftingSystem';
import { resolveEquipmentTemplateCatalog } from './utils/equipmentSystem';
import { ParticleSystemTab } from './components/ParticleSystemTab';
import { ExternalImportModal } from './components/ExternalImportModal';
import { DialogueGraphModal } from './components/DialogueGraphModal';
import { LocalizationModal } from './components/LocalizationModal';
import { SecurityPairingModal } from './components/SecurityPairingModal';
import { StateMachineModal } from './components/StateMachineModal';
import { HudDesignerPanel } from './components/HudDesignerPanel';
import { PhysicsSystemTab } from './components/PhysicsSystemTab';
import { SettingsHubTab } from './components/SettingsHubTab';
import {
  measureImageDimensions,
  resolveTilesetImageSrc,
} from './utils/tilesetHelpers';
import {
  GENRE_PLUGIN_KITS,
  createGenreStateMachineTemplate,
  resolveMapPhysicsMode,
} from './utils/physicsCore';
import { createInitialLocalizationData } from './utils/localization';
import {
  CURRENT_PROJECT_SCHEMA_VERSION,
  migrateProjectWorkspace,
} from './utils/projectMigration';
import {
  convertExternalMapToMapData,
  upsertExternalMapDatabaseRow,
  upsertExternalMapTileset,
  upsertExternalVfxClip,
  upsertExternalVfxDatabaseRow,
  upsertExternalVfxGameSkill,
} from './utils/externalImporter';
import {
  RecentProjectEntry,
  clearRecentProjects,
  loadRecentProjects,
  recordRecentProject,
  removeRecentProject,
} from './utils/recentProjects';
import { webAudioManager } from './utils/audioManager';
import { apiFetch } from './utils/apiClient';

type MenuKey = 'file' | 'edit' | 'database' | 'plugin' | 'asset' | 'view' | 'help';

interface NativeLaunchResult {
  ok: boolean;
  launched: boolean;
  reason: string;
  dotnetVersion?: string;
  pid?: number;
  folderName: string;
  projectDir: string;
  csprojPath: string;
  command: string;
  batScript: string;
  shScript: string;
  syncedFiles?: number;
  error?: string;
}

export default function App() {
  const [initialWorkspace] = useState<ProjectWorkspaceState>(() => createCleanStartupWorkspace());
  const [activeFolderName, setActiveFolderName] = useState<string>(initialWorkspace.folderName);
  const [projectName, setProjectName] = useState<string>(initialWorkspace.projectName);
  const [maps, setMaps] = useState<MapData[]>(initialWorkspace.maps);
  const [activeMapId, setActiveMapId] = useState<string>(initialWorkspace.activeMapId);
  const [behaviors, setBehaviors] =
    useState<Record<string, BehaviorData>>(initialWorkspace.behaviors);
  const [commonEvents, setCommonEvents] =
    useState<CommonEventData[]>(initialWorkspace.commonEvents);
  const [jsonScripts, setJsonScripts] = useState<JsonScriptAsset[]>(initialWorkspace.jsonScripts);
  const [database, setDatabase] = useState<CustomDatabaseData>(initialWorkspace.database);

  // Page Tabs & Assets
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('viewport');
  const [systemUi, setSystemUi] = useState<SystemUiConfig>(initialWorkspace.systemUi);
  const [gameSystem, setGameSystem] = useState<GameSystemConfig>(
    initialWorkspace.gameSystem ?? INITIAL_GAME_SYSTEM
  );
  const [tilesets, setTilesets] = useState<TilesetData[]>(initialWorkspace.tilesets);
  const [termTypes, setTermTypes] = useState<TermTypeConfig>(initialWorkspace.termTypes);
  const [sprites, setSprites] = useState<Sprite2DAsset[]>(initialWorkspace.sprites);
  const [iconSheet, setIconSheet] = useState<IconSheetConfig>(initialWorkspace.iconSheet);
  const [clips, setClips] = useState<AnimationClipMeta[]>(initialWorkspace.clips);
  const [dashPlugin, setDashPlugin] = useState<DashPluginConfig>(initialWorkspace.dashPlugin);
  const [pluginsConfig, setPluginsConfig] = useState<PluginsConfigState>(
    initialWorkspace.pluginsConfig ?? INITIAL_PLUGINS_CONFIG
  );
  const [particleSystem, setParticleSystem] = useState<ParticleSystemState>(
    resolveParticleSystem(initialWorkspace.particleSystem, true)
  );

  // Collapsible docks & Top menu dropdown
  const [leftDockCollapsed, setLeftDockCollapsed] = useState<boolean>(false);
  const [rightDockCollapsed, setRightDockCollapsed] = useState<boolean>(false);
  const [openMenu, setOpenMenu] = useState<MenuKey | null>(null);

  const [mode, setMode] = useState<EditorMode>('map');
  const [paintTool, setPaintTool] = useState<PaintTool>('brush');
  const [selectedLayerIdx, setSelectedLayerIdx] = useState<number>(1);
  const [selectedTileId, setSelectedTileId] = useState<number>(3);
  const [selectedPrefabId, setSelectedPrefabId] = useState<string>('prefab_player');
  const [selectedEntityId, setSelectedEntityId] = useState<string | null>(
    initialWorkspace.maps[0]?.entities[0]?.instanceId ?? null
  );

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [showDatabase, setShowDatabase] = useState<boolean>(false);
  const [showExport, setShowExport] = useState<boolean>(false);
  const [showPlugins, setShowPlugins] = useState<boolean>(false);
  const [showCommonEvents, setShowCommonEvents] = useState<boolean>(false);
  const [showHelpModal, setShowHelpModal] = useState<boolean>(false);
  const [showExternalImport, setShowExternalImport] = useState<boolean>(false);
  const [showLocalization, setShowLocalization] = useState<boolean>(false);
  const [showSecurityModal, setShowSecurityModal] = useState<boolean>(false);
  const [localizationData, setLocalizationData] = useState<LocalizationData>(
    () => initialWorkspace.localization ?? createInitialLocalizationData()
  );
  const [projectModalMode, setProjectModalMode] = useState<ProjectModalMode | null>(null);
  const [nativeLaunchState, setNativeLaunchState] = useState<{
    open: boolean;
    loading: boolean;
    result: NativeLaunchResult | null;
    error: string | null;
    copied: boolean;
  }>({ open: false, loading: false, result: null, error: null, copied: false });
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const lastSignatureRef = React.useRef<string | null>(null);
  const skipNextPollRef = React.useRef<boolean>(false);
  const [recentProjects, setRecentProjects] = useState<RecentProjectEntry[]>(() =>
    loadRecentProjects()
  );
  const [recentSubmenuOpen, setRecentSubmenuOpen] = useState<boolean>(false);

  useEffect(() => {
    webAudioManager.setActiveFolder(activeFolderName);
  }, [activeFolderName]);

  useEffect(() => {
    webAudioManager.setMasterVolumes(systemUi.bgmVolume, systemUi.sfxVolume);
  }, [systemUi.bgmVolume, systemUi.sfxVolume]);

  const [commandModalState, setCommandModalState] = useState<{
    open: boolean;
    trigger: TriggerType;
    editing: EventCommand | null;
  }>({ open: false, trigger: 'EveryFrame', editing: null });

  const [propEntityId, setPropEntityId] = useState<string | null>(null);
  const [showMapProps, setShowMapProps] = useState<boolean>(false);
  const [showCreateMap, setShowCreateMap] = useState<boolean>(false);
  const [resourceSubTab, setResourceSubTab] = useState<ResourceManagerSubTab>('icons');
  const mapFileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [copiedEntity, setCopiedEntity] = useState<EntityInstanceData | null>(null);
  const [copiedCommand, setCopiedCommand] = useState<EventCommand | null>(null);
  const [graphModalState, setGraphModalState] = useState<{
    open: boolean;
    triggerType: TriggerType;
    pageIndex: number;
  } | null>(null);
  const [showStateMachine, setShowStateMachine] = useState<boolean>(false);

  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    title: string;
    items: ContextMenuItem[];
  } | null>(null);

  const currentMap = maps.find((m) => m.id === activeMapId) ?? maps[0];
  const currentTileset =
    tilesets.find((t) => t.id === currentMap.tilesetId) ?? tilesets[0] ?? null;
  const currentTilesetImageSrc = resolveTilesetImageSrc(activeFolderName, currentTileset);
  const [tilesetPaletteDims, setTilesetPaletteDims] = useState<{
    width: number;
    height: number;
  } | null>(null);
  useEffect(() => {
    let active = true;
    if (!currentTilesetImageSrc) {
      setTilesetPaletteDims(null);
      return;
    }
    void measureImageDimensions(currentTilesetImageSrc).then((dims) => {
      if (active) setTilesetPaletteDims(dims);
    });
    return () => {
      active = false;
    };
  }, [currentTilesetImageSrc]);
  const safeLayerIdx = Math.min(selectedLayerIdx, currentMap.layers.length - 1);
  const activeLayer = currentMap.layers[safeLayerIdx];
  const selectedEntity =
    currentMap.entities.find((e) => e.instanceId === selectedEntityId) ?? null;
  const propEntity =
    currentMap.entities.find((e) => e.instanceId === propEntityId) ?? null;

  const showToastMessage = (msg: string) => {
    setStatusToast(msg);
    window.setTimeout(() => {
      setStatusToast((cur) => (cur === msg ? null : cur));
    }, 4000);
  };

  const buildCurrentProjectState = (): ProjectWorkspaceState => {
    const syncedHud = gameSystem.hud ?? systemUi.hud;
    return {
      schemaVersion: CURRENT_PROJECT_SCHEMA_VERSION,
      folderName: activeFolderName,
      projectName,
      activeMapId,
      maps,
      behaviors,
      commonEvents,
      jsonScripts,
      database,
      systemUi: syncedHud ? { ...systemUi, hud: syncedHud } : systemUi,
      gameSystem: syncedHud ? { ...gameSystem, hud: syncedHud } : gameSystem,
      tilesets,
      termTypes,
      sprites,
      iconSheet,
      clips,
      dashPlugin,
      pluginsConfig,
      particleSystem,
      localization: localizationData,
    };
  };

  const applyWorkspaceState = (rawNext: ProjectWorkspaceState) => {
    const next = migrateProjectWorkspace(rawNext);
    setIsPlaying(false);
    setActiveFolderName(next.folderName || 'NewProject');
    setProjectName(next.projectName || next.systemUi?.gameTitle || next.folderName || 'New Project');
    const nextMaps = Array.isArray(next.maps) && next.maps.length > 0 ? next.maps : INITIAL_MAPS;
    setMaps(nextMaps);
    const nextMapId =
      next.activeMapId && nextMaps.some((m) => m.id === next.activeMapId)
        ? next.activeMapId
        : nextMaps[0].id;
    setActiveMapId(nextMapId);
    const firstMap = nextMaps.find((m) => m.id === nextMapId) ?? nextMaps[0];
    setSelectedEntityId(firstMap.entities[0]?.instanceId ?? null);
    setBehaviors(next.behaviors ?? {});
    setCommonEvents(next.commonEvents ?? []);
    if (Array.isArray(next.jsonScripts)) {
      setJsonScripts(next.jsonScripts);
    }
    if (next.database) setDatabase(next.database);
    const mergedHud = next.gameSystem?.hud ?? next.systemUi?.hud;
    if (next.systemUi) {
      setSystemUi(mergedHud ? { ...next.systemUi, hud: mergedHud } : next.systemUi);
    }
    if (next.gameSystem) {
      setGameSystem(mergedHud ? { ...next.gameSystem, hud: mergedHud } : next.gameSystem);
    } else {
      setGameSystem(mergedHud ? { ...INITIAL_GAME_SYSTEM, hud: mergedHud } : INITIAL_GAME_SYSTEM);
    }
    if (Array.isArray(next.tilesets)) setTilesets(next.tilesets);
    if (next.termTypes) setTermTypes(next.termTypes);
    if (Array.isArray(next.sprites)) setSprites(next.sprites);
    if (next.iconSheet) setIconSheet(next.iconSheet);
    if (Array.isArray(next.clips)) setClips(next.clips);
    if (next.dashPlugin) setDashPlugin(next.dashPlugin);
    if (next.pluginsConfig && Array.isArray(next.pluginsConfig.plugins)) {
      setPluginsConfig(next.pluginsConfig);
    } else {
      setPluginsConfig(INITIAL_PLUGINS_CONFIG);
    }
    setParticleSystem(resolveParticleSystem(next.particleSystem, (next.schemaVersion ?? 2) >= 2));
    setLocalizationData(next.localization ?? createInitialLocalizationData());
  };

  const persistLocalSnapshot = (payload: ProjectWorkspaceState) => {
    try {
      localStorage.setItem(
        'makerforge_project_folder_' + payload.folderName,
        JSON.stringify({ state: payload, updatedAt: new Date().toISOString() })
      );
    } catch {
      // Ignore storage quota errors
    }
  };

  const savePayloadToServer = async (folder: string, payload: ProjectWorkspaceState) => {
    persistLocalSnapshot(payload);
    setRecentProjects(recordRecentProject(payload.folderName, payload.projectName));
    skipNextPollRef.current = true;
    try {
      const res = await apiFetch(`/api/projects/${encodeURIComponent(folder)}/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { ok: boolean; error?: string };
      if (res.ok && data.ok) {
        return true;
      }
      showToastMessage(data.error || 'Save failed');
      return false;
    } catch {
      return false;
    }
  };

  const handleSaveProject = async () => {
    const payload = buildCurrentProjectState();
    const ok = await savePayloadToServer(activeFolderName, payload);
    if (ok) showToastMessage(`Saved to projects/${activeFolderName}/`);
    else showToastMessage(`Saved "${activeFolderName}/" locally`);
  };

  const handleRunNativeEngine = async () => {
    const payload = buildCurrentProjectState();
    persistLocalSnapshot(payload);
    setRecentProjects(recordRecentProject(payload.folderName, payload.projectName));
    skipNextPollRef.current = true;
    setNativeLaunchState({
      open: true,
      loading: true,
      result: null,
      error: null,
      copied: false,
    });
    try {
      const res = await apiFetch(
        `/api/projects/${encodeURIComponent(activeFolderName)}/launch-native`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ projectState: payload }),
        }
      );
      const data = (await res.json()) as NativeLaunchResult;
      if (!res.ok || !data.ok) {
        setNativeLaunchState({
          open: true,
          loading: false,
          result: null,
          error: data.error || 'Failed to prepare native C# Raylib launch.',
          copied: false,
        });
        return;
      }
      setNativeLaunchState({
        open: true,
        loading: false,
        result: data,
        error: null,
        copied: false,
      });
      if (data.launched) {
        showToastMessage(`Launched Native C# Engine for projects/${activeFolderName}/`);
      } else {
        showToastMessage(`Synced projects/${activeFolderName}/ for Native C# Engine`);
      }
    } catch {
      setNativeLaunchState({
        open: true,
        loading: false,
        result: null,
        error: 'Network error while communicating with local project server.',
        copied: false,
      });
    }
  };

  const downloadLauncherScript = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const copyNativeCommand = async (command: string) => {
    try {
      await navigator.clipboard?.writeText(command);
      setNativeLaunchState((prev) => ({ ...prev, copied: true }));
      window.setTimeout(() => {
        setNativeLaunchState((prev) => ({ ...prev, copied: false }));
      }, 2000);
    } catch {
      // Clipboard API unavailable in non-secure context
    }
  };

  const handleImportExternalMap = async (
    pkg: ExternalMapPackage,
    _assetUrl?: string,
    signature?: string
  ) => {
    const importedMap = convertExternalMapToMapData(pkg);
    const nextMaps = maps.some((m) => m.id === importedMap.id)
      ? maps.map((m) => (m.id === importedMap.id ? importedMap : m))
      : [...maps, importedMap];
    const nextTilesets = upsertExternalMapTileset(tilesets, pkg);
    const nextDb = upsertExternalMapDatabaseRow(database, pkg);

    setMaps(nextMaps);
    setActiveMapId(importedMap.id);
    setSelectedEntityId(importedMap.entities[0]?.instanceId ?? null);
    setTilesets(nextTilesets);
    setDatabase(nextDb);
    setActiveTab('viewport');
    if (signature) lastSignatureRef.current = signature;

    const payload: ProjectWorkspaceState = {
      ...buildCurrentProjectState(),
      activeMapId: importedMap.id,
      maps: nextMaps,
      tilesets: nextTilesets,
      database: nextDb,
    };
    await savePayloadToServer(activeFolderName, payload);
    showToastMessage(`Imported Map "${importedMap.name}" -> data/maps/${importedMap.id}.json`);
  };

  const handleImportExternalVfx = async (
    pkg: ExternalVfxSkillPackage,
    _assetUrl?: string,
    signature?: string
  ) => {
    const nextClips = upsertExternalVfxClip(clips, pkg);
    const nextDb = upsertExternalVfxDatabaseRow(database, pkg);
    const nextGameSystem = upsertExternalVfxGameSkill(gameSystem, pkg);

    setClips(nextClips);
    setDatabase(nextDb);
    setGameSystem(nextGameSystem);
    if (signature) lastSignatureRef.current = signature;

    const payload: ProjectWorkspaceState = {
      ...buildCurrentProjectState(),
      clips: nextClips,
      database: nextDb,
      gameSystem: nextGameSystem,
    };
    await savePayloadToServer(activeFolderName, payload);
    showToastMessage(`Imported VFX/Skill "${pkg.skillName}" -> data/vfx/${pkg.skillId}.vfx.json`);
  };

  const handleOpenRecentProject = async (entry: RecentProjectEntry) => {
    setOpenMenu(null);
    setRecentSubmenuOpen(false);
    try {
      const res = await apiFetch(`/api/projects/${encodeURIComponent(entry.folderName)}`);
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        project?: ProjectWorkspaceState;
      };
      if (res.ok && data.ok && data.project) {
        applyWorkspaceState(data.project);
        persistLocalSnapshot(data.project);
        setRecentProjects(
          recordRecentProject(
            data.project.folderName || entry.folderName,
            data.project.projectName || entry.projectName
          )
        );
        showToastMessage(`Opened projects/${data.project.folderName || entry.folderName}/`);
        return;
      }
    } catch {
      // Fallback to browser localStorage project store
    }

    try {
      const raw = localStorage.getItem('makerforge_project_folder_' + entry.folderName);
      if (raw) {
        const parsed = JSON.parse(raw) as { state?: ProjectWorkspaceState };
        if (parsed.state) {
          applyWorkspaceState(parsed.state);
          setRecentProjects(
            recordRecentProject(
              parsed.state.folderName || entry.folderName,
              parsed.state.projectName || entry.projectName
            )
          );
          showToastMessage(`Opened projects/${entry.folderName}/`);
          return;
        }
      }
    } catch {
      // Malformed local cache
    }

    setRecentProjects(removeRecentProject(entry.folderName));
    showToastMessage(`Project folder "${entry.folderName}" was not found`);
  };

  const handleLoadDemoGuide = async () => {
    setOpenMenu(null);
    setRecentSubmenuOpen(false);
    try {
      const res = await apiFetch(`/api/projects/${encodeURIComponent(DEMO_GUIDE_FOLDER_NAME)}`);
      const data = (await res.json()) as {
        ok: boolean;
        project?: ProjectWorkspaceState;
      };
      if (res.ok && data.ok && data.project) {
        applyWorkspaceState(data.project);
        persistLocalSnapshot(data.project);
        setRecentProjects(
          recordRecentProject(
            data.project.folderName || DEMO_GUIDE_FOLDER_NAME,
            data.project.projectName
          )
        );
        showToastMessage(`Loaded projects/${DEMO_GUIDE_FOLDER_NAME}/ (Engine Guide)`);
        return;
      }
    } catch {
      // Fallback to built-in DemoGuideProject snapshot
    }
    const guide = createDemoGuideWorkspace();
    applyWorkspaceState(guide);
    persistLocalSnapshot(guide);
    setRecentProjects(recordRecentProject(guide.folderName, guide.projectName));
    showToastMessage(`Loaded ${DEMO_GUIDE_FOLDER_NAME}/ (Engine Guide)`);
  };

  useEffect(() => {
    // Seed standalone DemoGuideProject folder separately on disk so users can load it anytime
    const guidePayload = createDemoGuideWorkspace();
    persistLocalSnapshot(guidePayload);
    apiFetch('/api/projects/seed-demo-guide', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(guidePayload),
    }).catch(() => {});
  }, []);

  // Poll backend folder signature for external .json/.png Hot-Reload
  useEffect(() => {
    lastSignatureRef.current = null;
    const timer = window.setInterval(async () => {
      if (isPlaying) return;
      try {
        const res = await apiFetch(
          `/api/projects/${encodeURIComponent(activeFolderName)}/hot-reload-signature`
        );
        if (!res.ok) return;
        const data = (await res.json()) as { ok: boolean; signature?: string };
        if (!data.ok || typeof data.signature !== 'string') return;

        if (lastSignatureRef.current === null) {
          lastSignatureRef.current = data.signature;
          return;
        }
        if (skipNextPollRef.current) {
          skipNextPollRef.current = false;
          lastSignatureRef.current = data.signature;
          return;
        }
        if (data.signature !== lastSignatureRef.current) {
          lastSignatureRef.current = data.signature;
          const projRes = await apiFetch(`/api/projects/${encodeURIComponent(activeFolderName)}`);
          if (!projRes.ok) return;
          const projData = (await projRes.json()) as {
            ok: boolean;
            project?: ProjectWorkspaceState;
          };
          if (projData.ok && projData.project) {
            applyWorkspaceState(projData.project);
            showToastMessage(`Hot-Reloaded changes in projects/${activeFolderName}/`);
          }
        }
      } catch {
        // Ignore transient polling network glitches
      }
    }, 2500);
    return () => window.clearInterval(timer);
  }, [activeFolderName, isPlaying]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'F9') {
        e.preventDefault();
        setShowDatabase((prev) => !prev);
      }
      if (e.key === 'F10') {
        e.preventDefault();
        setShowPlugins((prev) => !prev);
      }
      if (e.key === 'F11') {
        e.preventDefault();
        setShowLocalization((prev) => !prev);
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (e.shiftKey) {
          setProjectModalMode('saveAs');
        } else {
          handleSaveProject();
        }
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setProjectModalMode('new');
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        setProjectModalMode('load');
      }
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setRecentSubmenuOpen(false);
      }
    };
    const onDocClick = () => {
      setOpenMenu(null);
      setRecentSubmenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('click', onDocClick);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('click', onDocClick);
    };
  });

  const updateCurrentMap = (updater: (m: MapData) => MapData) => {
    setMaps((prev) => prev.map((m) => (m.id === currentMap.id ? updater(m) : m)));
  };

  const updateMapById = (mapId: string, updater: (m: MapData) => MapData) => {
    setMaps((prev) => prev.map((m) => (m.id === mapId ? updater(m) : m)));
  };

  const handleCreateMap = (opts: {
    id: string;
    name: string;
    width: number;
    height: number;
    tileSize: number;
    tilesetId: string;
    physicsMode: GameplayPhysicsMode;
    backgroundColor: string;
  }) => {
    const nextMap = createBlankMapData({
      ...opts,
      existingMaps: maps,
    });
    setMaps((prev) => [...prev, nextMap]);
    setActiveMapId(nextMap.id);
    setSelectedEntityId(null);
    setActiveTab('viewport');
    setMode('map');
    showToastMessage(`Created map "${nextMap.name}" (${nextMap.id})`);
  };

  const handleDuplicateMap = (mapId: string) => {
    const source = maps.find((m) => m.id === mapId);
    if (!source) return;
    const dup = duplicateMapData(source, maps);
    setMaps((prev) => [...prev, dup]);
    setActiveMapId(dup.id);
    setSelectedEntityId(dup.entities[0]?.instanceId ?? null);
    showToastMessage(`Duplicated "${source.name}" -> ${dup.id}`);
  };

  const handleDeleteMap = (mapId: string) => {
    if (maps.length <= 1) {
      showToastMessage('Cannot remove the last remaining map in the project');
      return;
    }
    const target = maps.find((m) => m.id === mapId);
    if (!target) return;
    const remaining = maps.filter((m) => m.id !== mapId);
    setMaps(remaining);
    const fallbackMap = remaining[0];
    if (activeMapId === mapId && fallbackMap) {
      setActiveMapId(fallbackMap.id);
      setSelectedEntityId(fallbackMap.entities[0]?.instanceId ?? null);
    }
    if (systemUi.startMapId === mapId && fallbackMap) {
      setSystemUi((prev) => ({ ...prev, startMapId: fallbackMap.id }));
    }
    showToastMessage(`Removed map "${target.name}" (${mapId})`);
  };

  const handleLoadMapJsonFile = async (file: File) => {
    try {
      const text = await file.text();
      const result = parseImportedMapJson(text, maps, file.name);
      if (!result.ok) {
        showToastMessage(result.error);
        return;
      }
      setMaps((prev) => [...prev, result.map]);
      setActiveMapId(result.map.id);
      setSelectedEntityId(result.map.entities[0]?.instanceId ?? null);
      setActiveTab('viewport');
      setMode('map');
      showToastMessage(`Loaded map "${result.map.name}" (${result.sourceKind})`);
    } catch {
      showToastMessage(`Failed to read map file "${file.name}"`);
    }
  };

  const handleUpdateMapSettings = (mapId: string, patch: Partial<MapData>) => {
    updateMapById(mapId, (m) => {
      const resized = resizeMapData(
        m,
        typeof patch.width === 'number' ? patch.width : m.width,
        typeof patch.height === 'number' ? patch.height : m.height,
        typeof patch.tileSize === 'number' ? patch.tileSize : m.tileSize
      );
      return {
        ...resized,
        ...patch,
        width: resized.width,
        height: resized.height,
        tileSize: resized.tileSize,
        layers: resized.layers,
      };
    });
  };

  const handlePaintTile = (col: number, row: number, erase = false) => {
    if (!activeLayer) return;
    if (col < 0 || col >= currentMap.width || row < 0 || row >= currentMap.height) return;
    const idx = row * currentMap.width + col;
    const nextVal = erase ? -1 : selectedTileId;
    if (activeLayer.tiles[idx] === nextVal) return;

    updateCurrentMap((m) => ({
      ...m,
      layers: m.layers.map((l, i) => {
        if (i !== safeLayerIdx) return l;
        const nextTiles = [...l.tiles];
        nextTiles[idx] = nextVal;
        return { ...l, tiles: nextTiles };
      }),
    }));
  };

  const handleFloodFill = (startCol: number, startRow: number) => {
    if (!activeLayer) return;
    const w = currentMap.width;
    const h = currentMap.height;
    if (startCol < 0 || startCol >= w || startRow < 0 || startRow >= h) return;
    const target = activeLayer.tiles[startRow * w + startCol];
    if (target === selectedTileId) return;

    const nextTiles = [...activeLayer.tiles];
    const stack: [number, number][] = [[startCol, startRow]];
    while (stack.length > 0) {
      const [c, r] = stack.pop()!;
      if (c < 0 || c >= w || r < 0 || r >= h) continue;
      const idx = r * w + c;
      if (nextTiles[idx] !== target) continue;
      nextTiles[idx] = selectedTileId;
      stack.push([c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]);
    }

    updateCurrentMap((m) => ({
      ...m,
      layers: m.layers.map((l, i) => (i === safeLayerIdx ? { ...l, tiles: nextTiles } : l)),
    }));
  };

  const handleToggleLayerVisibility = (idx: number) => {
    updateCurrentMap((m) => ({
      ...m,
      layers: m.layers.map((l, i) => (i === idx ? { ...l, visible: !l.visible } : l)),
    }));
  };

  const handleToggleLayerAutoTile = (idx: number) => {
    updateCurrentMap((m) => ({
      ...m,
      layers: m.layers.map((l, i) =>
        i === idx ? { ...l, autoTileEnabled: !l.autoTileEnabled } : l
      ),
    }));
  };

  const createEntityAt = (prefabId: string, x: number, y: number) => {
    const prefab = PREFAB_PALETTE.find((p) => p.prefabId === prefabId) ?? PREFAB_PALETTE[1];
    const newId = 'ent_' + Math.random().toString(36).slice(2, 8);
    let behaviorId = prefab.defaultBehaviorId;

    if (!behaviorId) {
      behaviorId = `behavior_${newId}`;
      setBehaviors((prev) => ({
        ...prev,
        [behaviorId]: {
          behaviorId,
          name: `${prefab.label} Behavior`,
          pages: [{ pageIndex: 0, name: 'Default Page', conditions: [], triggers: [] }],
        },
      }));
    }

    const entity: EntityInstanceData = {
      instanceId: newId,
      name: prefab.label,
      prefabId: prefab.prefabId,
      spriteId: prefab.defaultSpriteId,
      x,
      y,
      layerOrder: 10,
      tags: [...prefab.tags],
      physicsOverride: {
        colliderType: 'AABB',
        width: 28,
        height: 28,
        radius: 14,
        offsetX: 0,
        offsetY: 0,
        gravityScale: 0,
        isSolid: true,
        isStatic: prefab.isStatic,
      },
      behaviorId,
      initialLocalVars:
        prefab.prefabId === 'prefab_player'
          ? { speed: 165 }
          : prefab.prefabId === 'prefab_totem'
            ? { cooldown: 1.5 }
            : {},
    };

    updateCurrentMap((m) => ({ ...m, entities: [...m.entities, entity] }));
    setSelectedEntityId(newId);
    return entity;
  };

  const handleMoveEntity = (id: string, x: number, y: number) => {
    updateCurrentMap((m) => ({
      ...m,
      entities: m.entities.map((e) => (e.instanceId === id ? { ...e, x, y } : e)),
    }));
  };

  const handleUpdateEntity = (
    id: string,
    updater: (e: EntityInstanceData) => EntityInstanceData
  ) => {
    updateCurrentMap((m) => ({
      ...m,
      entities: m.entities.map((e) => (e.instanceId === id ? updater(e) : e)),
    }));
  };

  const handleDuplicateEntity = (ent: EntityInstanceData, offsetX = 24, offsetY = 24) => {
    const dup: EntityInstanceData = {
      ...ent,
      instanceId: 'ent_' + Math.random().toString(36).slice(2, 8),
      name: `${ent.name} Copy`,
      x: ent.x + offsetX,
      y: ent.y + offsetY,
      tags: [...ent.tags],
      physicsOverride: { ...ent.physicsOverride },
      initialLocalVars: { ...ent.initialLocalVars },
    };
    updateCurrentMap((m) => ({ ...m, entities: [...m.entities, dup] }));
    setSelectedEntityId(dup.instanceId);
  };

  const handlePasteEntityAt = (x: number, y: number) => {
    if (!copiedEntity) return;
    const pasted: EntityInstanceData = {
      ...copiedEntity,
      instanceId: 'ent_' + Math.random().toString(36).slice(2, 8),
      x,
      y,
      tags: [...copiedEntity.tags],
      physicsOverride: { ...copiedEntity.physicsOverride },
      initialLocalVars: { ...copiedEntity.initialLocalVars },
    };
    updateCurrentMap((m) => ({ ...m, entities: [...m.entities, pasted] }));
    setSelectedEntityId(pasted.instanceId);
  };

  const handleDeleteEntity = (id: string) => {
    updateCurrentMap((m) => ({
      ...m,
      entities: m.entities.filter((e) => e.instanceId !== id),
    }));
    if (selectedEntityId === id) setSelectedEntityId(null);
  };

  const handleAttachBehavior = (entity: EntityInstanceData) => {
    const newBehId = `behavior_${entity.instanceId}`;
    setBehaviors((prev) => ({
      ...prev,
      [newBehId]: {
        behaviorId: newBehId,
        name: `${entity.name} Behavior`,
        pages: [{ pageIndex: 0, name: 'Default Page', conditions: [], triggers: [] }],
      },
    }));
    handleUpdateEntity(entity.instanceId, (e) => ({ ...e, behaviorId: newBehId }));
  };

  const handleApplyGenreKit = (kitId: Exclude<GameplayGenreKitId, 'Custom'>) => {
    const kit = GENRE_PLUGIN_KITS.find((k) => k.kitId === kitId);
    if (!kit) return;

    setPluginsConfig((prev) => ({
      ...prev,
      activeGenreKit: kitId,
      plugins: prev.plugins.map((p) => {
        if (p.category === 'GameplayKit') {
          return { ...p, enabled: p.id === kit.pluginId };
        }
        return p;
      }),
    }));

    const playerEnt = currentMap.entities.find(
      (e) => e.tags.includes('player') || e.prefabId === 'prefab_player'
    );
    const playerBehId =
      playerEnt?.behaviorId && behaviors[playerEnt.behaviorId]
        ? playerEnt.behaviorId
        : playerEnt
          ? `behavior_${playerEnt.instanceId}`
          : '';

    if (playerEnt && playerBehId) {
      const fsmTemplate = createGenreStateMachineTemplate(kitId);
      setBehaviors((prev) => {
        const existing = prev[playerBehId] ?? {
          behaviorId: playerBehId,
          name: `${playerEnt.name} Behavior`,
          pages: [{ pageIndex: 0, name: 'Default Page', conditions: [], triggers: [] }],
        };
        return {
          ...prev,
          [playerBehId]: {
            ...existing,
            stateMachine: fsmTemplate,
          },
        };
      });
    }

    updateCurrentMap((m) => ({
      ...m,
      physics: {
        ...m.physics,
        ...kit.mapPhysics,
      },
      camera: {
        ...(m.camera ?? {
          followTarget: 'player',
          clampToMapBounds: true,
          deadzoneEnabled: true,
          deadzoneWidth: 80,
          deadzoneHeight: 60,
          smoothingEnabled: true,
          smoothingSpeed: 8,
          lookAheadX: 0,
          lookAheadY: 0,
          snapToGridEnabled: false,
          snapGridSize: 2,
          pixelPerfect: true,
        }),
        ...kit.cameraPreset,
      },
      entities: m.entities.map((ent) => {
        const isPlayer =
          ent.tags.includes('player') || ent.prefabId === 'prefab_player';
        if (isPlayer) {
          return {
            ...ent,
            behaviorId: playerBehId || ent.behaviorId,
            physicsOverride: {
              ...ent.physicsOverride,
              ...kit.playerBodyPreset,
            },
          };
        }
        return {
          ...ent,
          physicsOverride: {
            ...ent.physicsOverride,
            groundShadow:
              kit.physicsMode === 'BeltScroller25D' ||
              kit.physicsMode === 'ArenaFighter2D',
            pushable: kit.physicsMode === 'ArenaFighter2D',
            canGuardBack: kit.physicsMode === 'ArenaFighter2D',
            allowFlipFacing: kit.physicsMode !== 'TopDown2D',
          },
        };
      }),
    }));

    showToastMessage(`Applied ${kit.name} (${kit.physicsMode})`);
  };

  const handleSaveCommand = (
    triggerType: TriggerType,
    command: EventCommand,
    isEdit: boolean
  ) => {
    if (!selectedEntity) return;
    let behId = selectedEntity.behaviorId;
    if (!behId || !behaviors[behId]) {
      behId = `behavior_${selectedEntity.instanceId}`;
      handleUpdateEntity(selectedEntity.instanceId, (e) => ({ ...e, behaviorId: behId }));
    }

    setBehaviors((prev) => {
      const existing = prev[behId] ?? {
        behaviorId: behId,
        name: `${selectedEntity.name} Behavior`,
        pages: [{ pageIndex: 0, name: 'Default Page', conditions: [], triggers: [] }],
      };

      const pages = existing.pages.map((page, idx) => {
        if (idx !== 0) return page;
        const hasTrig = page.triggers.some((t) => t.triggerType === triggerType);
        const triggers = hasTrig
          ? page.triggers.map((t) => {
              if (t.triggerType !== triggerType) return t;
              return isEdit
                ? {
                    ...t,
                    commands: t.commands.map((c) => (c.id === command.id ? command : c)),
                  }
                : { ...t, commands: [...t.commands, command] };
            })
          : [
              ...page.triggers,
              {
                triggerType,
                executionMode:
                  triggerType === 'OnInteract'
                    ? ('Coroutine' as const)
                    : ('Immediate' as const),
                commands: [command],
              },
            ];
        return { ...page, triggers };
      });

      return { ...prev, [behId]: { ...existing, pages } };
    });
  };

  const handleDeleteCommand = (
    behId: string,
    pageIndex: number,
    triggerType: TriggerType,
    cmdId: string
  ) => {
    setBehaviors((prev) => {
      const beh = prev[behId];
      if (!beh) return prev;
      return {
        ...prev,
        [behId]: {
          ...beh,
          pages: beh.pages.map((p) =>
            p.pageIndex !== pageIndex
              ? p
              : {
                  ...p,
                  triggers: p.triggers.map((t) =>
                    t.triggerType !== triggerType
                      ? t
                      : { ...t, commands: t.commands.filter((c) => c.id !== cmdId) }
                  ),
                }
          ),
        },
      };
    });
  };

  const handleMoveCommand = (
    behId: string,
    pageIndex: number,
    triggerType: TriggerType,
    cmdIndex: number,
    dir: -1 | 1
  ) => {
    setBehaviors((prev) => {
      const beh = prev[behId];
      if (!beh) return prev;
      return {
        ...prev,
        [behId]: {
          ...beh,
          pages: beh.pages.map((p) => {
            if (p.pageIndex !== pageIndex) return p;
            return {
              ...p,
              triggers: p.triggers.map((t) => {
                if (t.triggerType !== triggerType) return t;
                const nextIdx = cmdIndex + dir;
                if (nextIdx < 0 || nextIdx >= t.commands.length) return t;
                const arr = [...t.commands];
                const [item] = arr.splice(cmdIndex, 1);
                arr.splice(nextIdx, 0, item);
                return { ...t, commands: arr };
              }),
            };
          }),
        },
      };
    });
  };

  const handleDuplicateCommand = (
    behId: string,
    pageIndex: number,
    triggerType: TriggerType,
    cmd: EventCommand,
    cmdIndex: number
  ) => {
    const clone: EventCommand = {
      ...cmd,
      id: 'cmd_' + Math.random().toString(36).slice(2, 8),
    };
    setBehaviors((prev) => {
      const beh = prev[behId];
      if (!beh) return prev;
      return {
        ...prev,
        [behId]: {
          ...beh,
          pages: beh.pages.map((p) =>
            p.pageIndex !== pageIndex
              ? p
              : {
                  ...p,
                  triggers: p.triggers.map((t) => {
                    if (t.triggerType !== triggerType) return t;
                    const arr = [...t.commands];
                    arr.splice(cmdIndex + 1, 0, clone);
                    return { ...t, commands: arr };
                  }),
                }
          ),
        },
      };
    });
  };

  const openEntityContextMenu = (
    clientX: number,
    clientY: number,
    ent: EntityInstanceData
  ) => {
    const ts = currentMap.tileSize;
    setContextMenu({
      x: clientX,
      y: clientY,
      title: `Object: ${ent.name}`,
      items: [
        {
          id: 'props',
          label: 'Open Properties',
          shortcut: 'Dbl-Click',
          onSelect: () => setPropEntityId(ent.instanceId),
        },
        {
          id: 'add_cmd',
          label: 'Add Event Command...',
          onSelect: () => {
            setSelectedEntityId(ent.instanceId);
            setCommandModalState({ open: true, trigger: 'OnInteract', editing: null });
          },
        },
        {
          id: 'dup',
          label: 'Duplicate Object',
          dividerBefore: true,
          onSelect: () => handleDuplicateEntity(ent),
        },
        {
          id: 'copy',
          label: 'Copy Object',
          onSelect: () => setCopiedEntity(ent),
        },
        {
          id: 'snap',
          label: 'Snap to Tile Grid',
          onSelect: () =>
            handleMoveEntity(
              ent.instanceId,
              Math.round(ent.x / ts) * ts,
              Math.round(ent.y / ts) * ts
            ),
        },
        {
          id: 'delete',
          label: 'Delete Object',
          danger: true,
          dividerBefore: true,
          onSelect: () => handleDeleteEntity(ent.instanceId),
        },
      ],
    });
  };

  const handleCanvasContextMenu = (payload: CanvasContextPayload) => {
    if (payload.hitEntity) {
      openEntityContextMenu(payload.clientX, payload.clientY, payload.hitEntity);
      return;
    }

    const placeX = Math.max(0, payload.worldX - 14);
    const placeY = Math.max(0, payload.worldY - 14);
    setContextMenu({
      x: payload.clientX,
      y: payload.clientY,
      title: `Screen (${payload.worldX}, ${payload.worldY}) · Tile [${payload.col}, ${payload.row}]`,
      items: [
        {
          id: 'spawn_totem',
          label: 'Create Trap Totem Here',
          onSelect: () => createEntityAt('prefab_totem', placeX, placeY),
        },
        {
          id: 'spawn_slime',
          label: 'Create Slime Patrol Here',
          onSelect: () => createEntityAt('prefab_slime', placeX, placeY),
        },
        {
          id: 'spawn_chest',
          label: 'Create Chest Event Here',
          onSelect: () => createEntityAt('prefab_chest', placeX, placeY),
        },
        {
          id: 'paste_obj',
          label: copiedEntity ? `Paste "${copiedEntity.name}" Here` : 'Paste Object',
          disabled: !copiedEntity,
          dividerBefore: true,
          onSelect: () => handlePasteEntityAt(placeX, placeY),
        },
        {
          id: 'fill_tile',
          label: 'Flood Fill Tile Here',
          onSelect: () => handleFloodFill(payload.col, payload.row),
        },
        {
          id: 'map_props',
          label: 'Map / Screen Properties...',
          shortcut: 'Dbl-Click',
          dividerBefore: true,
          onSelect: () => setShowMapProps(true),
        },
      ],
    });
  };

  const openCommandContextMenu = (
    e: React.MouseEvent,
    behId: string,
    pageIndex: number,
    triggerType: TriggerType,
    cmd: EventCommand,
    cmdIndex: number,
    totalCount: number
  ) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      title: `Event: ${cmd.type}`,
      items: [
        {
          id: 'edit_cmd',
          label: 'Edit Command...',
          shortcut: 'Dbl-Click',
          onSelect: () =>
            setCommandModalState({ open: true, trigger: triggerType, editing: cmd }),
        },
        {
          id: 'add_cmd_below',
          label: 'Add New Command',
          onSelect: () =>
            setCommandModalState({ open: true, trigger: triggerType, editing: null }),
        },
        {
          id: 'dup_cmd',
          label: 'Duplicate Command',
          dividerBefore: true,
          onSelect: () =>
            handleDuplicateCommand(behId, pageIndex, triggerType, cmd, cmdIndex),
        },
        {
          id: 'copy_cmd',
          label: 'Copy Command',
          onSelect: () => setCopiedCommand(cmd),
        },
        {
          id: 'paste_cmd',
          label: 'Paste Command',
          disabled: !copiedCommand,
          onSelect: () => {
            if (!copiedCommand) return;
            handleSaveCommand(
              triggerType,
              {
                ...copiedCommand,
                id: 'cmd_' + Math.random().toString(36).slice(2, 8),
              },
              false
            );
          },
        },
        {
          id: 'move_up',
          label: 'Move Up',
          disabled: cmdIndex === 0,
          dividerBefore: true,
          onSelect: () => handleMoveCommand(behId, pageIndex, triggerType, cmdIndex, -1),
        },
        {
          id: 'move_down',
          label: 'Move Down',
          disabled: cmdIndex >= totalCount - 1,
          onSelect: () => handleMoveCommand(behId, pageIndex, triggerType, cmdIndex, 1),
        },
        {
          id: 'del_cmd',
          label: 'Delete Command',
          danger: true,
          dividerBefore: true,
          onSelect: () => handleDeleteCommand(behId, pageIndex, triggerType, cmd.id),
        },
      ],
    });
  };

  const selectedBehavior = selectedEntity?.behaviorId
    ? behaviors[selectedEntity.behaviorId]
    : undefined;

  const MENU_ITEMS: Record<
    MenuKey,
    { label: string; shortcut?: string; divider?: boolean; action: () => void }[]
  > = {
    file: [
      {
        label: 'New Project...',
        shortcut: 'Ctrl+N',
        action: () => setProjectModalMode('new'),
      },
      {
        label: 'Load...',
        shortcut: 'Ctrl+O',
        action: () => setProjectModalMode('load'),
      },
      {
        label: 'Load Demo Guide Project',
        action: () => {
          void handleLoadDemoGuide();
        },
      },
      {
        label: 'Save',
        shortcut: 'Ctrl+S',
        action: () => handleSaveProject(),
      },
      {
        label: 'Save As...',
        shortcut: 'Ctrl+Shift+S',
        action: () => setProjectModalMode('saveAs'),
      },
      {
        label: 'Export Source Package (.zip)...',
        divider: true,
        action: () => setShowExport(true),
      },
      {
        label: 'Export Game.exe Build Kit (.zip)...',
        action: () => setShowExport(true),
      },
      {
        label: 'Inspect JSON & C# Source',
        divider: true,
        action: () => setShowExport(true),
      },
    ],
    edit: [
      {
        label: 'Duplicate Selected Entity',
        action: () => {
          if (selectedEntity) handleDuplicateEntity(selectedEntity);
        },
      },
      {
        label: 'Snap Selected to Tile Grid',
        action: () => {
          if (selectedEntity) {
            const ts = currentMap.tileSize;
            handleMoveEntity(
              selectedEntity.instanceId,
              Math.round(selectedEntity.x / ts) * ts,
              Math.round(selectedEntity.y / ts) * ts
            );
          }
        },
      },
      {
        label: 'Map Properties...',
        divider: true,
        action: () => setShowMapProps(true),
      },
    ],
    database: [
      {
        label: 'Rich Custom Database',
        shortcut: 'F9',
        action: () => setShowDatabase(true),
      },
      {
        label: 'Global Common Events & CallJson',
        action: () => setShowCommonEvents(true),
      },
      {
        label: 'Game System Editor (Start & Menus)',
        divider: true,
        action: () => setActiveTab('game_system'),
      },
      {
        label: 'Term Types & Vocabulary',
        action: () => setActiveTab('term_type'),
      },
      {
        label: 'System UI & Window Skin',
        action: () => setActiveTab('system_ui'),
      },
      {
        label: 'Quản lý Đa ngôn ngữ (Localization / i18n)...',
        shortcut: 'F11',
        divider: true,
        action: () => setShowLocalization(true),
      },
    ],
    plugin: [
      {
        label: 'Plugin Manager (Roslyn .cs / .dll)...',
        shortcut: 'F10',
        action: () => setShowPlugins(true),
      },
      ...pluginsConfig.plugins.map((pl) => ({
        label: `[${pl.enabled ? 'ON' : 'OFF'}] ${pl.name}`,
        action: () => setShowPlugins(true),
      })),
    ],
    asset: [
      {
        label: 'Import External Asset (Map / VFX)...',
        action: () => setShowExternalImport(true),
      },
      {
        label: 'Resource & Animation Manager',
        divider: true,
        action: () => setActiveTab('resources'),
      },
      {
        label: 'Tileset Colliders & Auto-Tile',
        action: () => setActiveTab('tileset'),
      },
      {
        label: 'Sprite2D Pixel Editor',
        action: () => setActiveTab('sprite2d'),
      },
    ],
    view: [
      {
        label: leftDockCollapsed ? 'Expand Left Dock' : 'Collapse Left Dock',
        action: () => setLeftDockCollapsed((v) => !v),
      },
      {
        label: rightDockCollapsed ? 'Expand Right Dock' : 'Collapse Right Dock',
        action: () => setRightDockCollapsed((v) => !v),
      },
      {
        label: 'Reset Layout',
        divider: true,
        action: () => {
          setLeftDockCollapsed(false);
          setRightDockCollapsed(false);
        },
      },
    ],
    help: [
      {
        label: 'Load Demo Guide Project (3 Maps)',
        action: () => {
          void handleLoadDemoGuide();
        },
      },
      {
        label: 'API Security & Satellite Pairing...',
        divider: true,
        action: () => setShowSecurityModal(true),
      },
      {
        label: 'Controls & Engine Guide',
        divider: true,
        action: () => setShowHelpModal(true),
      },
    ],
  };

  const activeDomainGroup: 'workspace' | 'resource' | 'system' | 'setting' =
    activeTab === 'viewport' || activeTab === 'database'
      ? 'workspace'
      : activeTab === 'particles' ||
          activeTab === 'resources' ||
          activeTab === 'tileset' ||
          activeTab === 'sprite2d'
        ? 'resource'
        : activeTab === 'term_type' ||
            activeTab === 'physics_system' ||
            activeTab === 'game_system' ||
            activeTab === 'system_ui' ||
            activeTab === 'hud'
          ? 'system'
          : 'setting';

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#0B1120] text-slate-100">
      <input
        ref={mapFileInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void handleLoadMapJsonFile(f);
        }}
      />

      {/* 1. TOP MENU BAR (Clean Brand + Classic Menus + Primary Save / Native / Playtest CTAs) */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative z-40 flex h-9 shrink-0 items-center justify-between border-b border-slate-800 bg-[#0B1120] px-3 text-xs"
      >
        <div className="flex items-center gap-1 min-w-0">
          <span className="mr-3 font-bold tracking-tight text-slate-100 whitespace-nowrap">
            MakerForge 2D
          </span>
          {(
            [
              ['file', 'File'],
              ['edit', 'Edit'],
              ['database', 'Database'],
              ['plugin', 'Plugin'],
              ['asset', 'Asset'],
              ['view', 'View'],
              ['help', 'Help'],
            ] as const
          ).map(([key, label]) => (
            <div key={key} className="relative">
              <button
                onClick={() => {
                  setRecentSubmenuOpen(false);
                  setOpenMenu((prev) => (prev === key ? null : key));
                }}
                className={`rounded px-2 py-1 transition-colors whitespace-nowrap ${
                  openMenu === key
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                }`}
              >
                {label}
              </button>
              {openMenu === key && (
                <div className="absolute left-0 top-full mt-0.5 w-60 rounded-md border border-slate-700 bg-[#131B2E] py-1 shadow-2xl">
                  {MENU_ITEMS[key].map((item, idx) => (
                    <React.Fragment key={item.label + idx}>
                      {item.divider && <div className="my-1 border-t border-slate-800" />}
                      <button
                        onClick={() => {
                          setOpenMenu(null);
                          setRecentSubmenuOpen(false);
                          item.action();
                        }}
                        className="flex w-full items-center justify-between px-3 py-1.5 text-left text-xs text-slate-200 hover:bg-blue-600 hover:text-white"
                      >
                        <span>{item.label}</span>
                        {item.shortcut && (
                          <span className="font-mono text-[10px] opacity-70">
                            {item.shortcut}
                          </span>
                        )}
                      </button>
                      {key === 'file' && item.label === 'Load...' && (
                        <div
                          className="relative"
                          onMouseEnter={() => setRecentSubmenuOpen(true)}
                          onMouseLeave={() => setRecentSubmenuOpen(false)}
                        >
                          <button
                            type="button"
                            onClick={() => setRecentSubmenuOpen((v) => !v)}
                            className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-xs transition-colors ${
                              recentSubmenuOpen
                                ? 'bg-blue-600 text-white'
                                : 'text-slate-200 hover:bg-blue-600 hover:text-white'
                            }`}
                          >
                            <span className="flex items-center gap-1.5">
                              <Clock className="h-3.5 w-3.5 opacity-80" />
                              Recent Projects
                            </span>
                            <ChevronRight className="h-3.5 w-3.5 opacity-80" />
                          </button>

                          {recentSubmenuOpen && (
                            <div className="absolute left-full top-0 ml-0.5 w-72 rounded-md border border-slate-700 bg-[#131B2E] py-1 shadow-2xl">
                              <div className="border-b border-slate-800 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                Recent Project Folders (Last 5)
                              </div>
                              {recentProjects.length === 0 ? (
                                <div className="px-3 py-2.5 text-[11px] text-slate-400">
                                  No recent projects yet.
                                </div>
                              ) : (
                                <>
                                  {recentProjects.map((entry) => {
                                    const isCurrent = entry.folderName === activeFolderName;
                                    return (
                                      <button
                                        key={entry.folderName}
                                        type="button"
                                        onClick={() => handleOpenRecentProject(entry)}
                                        className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-xs text-slate-200 hover:bg-blue-600 hover:text-white"
                                      >
                                        <div className="min-w-0 flex-1">
                                          <div className="flex items-center gap-1.5 truncate font-medium">
                                            <Folder className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                                            <span className="truncate font-mono">
                                              {entry.folderName}/
                                            </span>
                                          </div>
                                          <div className="truncate pl-5 text-[10px] opacity-75">
                                            {entry.projectName}
                                          </div>
                                        </div>
                                        {isCurrent && (
                                          <span className="shrink-0 font-mono text-[10px] text-emerald-300">
                                            active
                                          </span>
                                        )}
                                      </button>
                                    );
                                  })}
                                  <div className="my-1 border-t border-slate-800" />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRecentProjects(clearRecentProjects());
                                      setRecentSubmenuOpen(false);
                                    }}
                                    className="w-full px-3 py-1.5 text-left text-[11px] text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                                  >
                                    Clear Recent Projects
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {statusToast && (
            <span className="font-mono text-[11px] text-emerald-400 whitespace-nowrap">
              {statusToast}
            </span>
          )}
          <span
            className="hidden lg:inline font-mono text-[11px] text-slate-400 whitespace-nowrap"
            title={`Active folder: projects/${activeFolderName}/ · Mode: ${resolveMapPhysicsMode(currentMap)}`}
          >
            {activeFolderName}/ · {currentMap.name}
          </span>
          <button
            type="button"
            onClick={() => void handleSaveProject()}
            disabled={isPlaying}
            className="flex items-center gap-1.5 rounded border border-slate-700 bg-[#131B2E] px-2.5 py-1 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap shrink-0"
            title="Save project to disk (Ctrl+S)"
          >
            <Save className="h-3.5 w-3.5 text-slate-400" />
            Save
          </button>
          <button
            onClick={handleRunNativeEngine}
            disabled={isPlaying || nativeLaunchState.loading}
            className="flex items-center gap-1.5 rounded border border-slate-700 bg-[#131B2E] px-2.5 py-1 text-xs font-medium text-amber-200 transition-colors hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap shrink-0"
            title="Sync project data to disk and launch Native C# (.NET 8 + Raylib) Engine"
          >
            <MonitorPlay className="h-3.5 w-3.5 text-amber-400" />
            Native C#
          </button>
          <button
            onClick={() => {
              setActiveTab('viewport');
              setIsPlaying((p) => !p);
            }}
            className={`flex items-center gap-1.5 rounded px-3 py-1 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 ${
              isPlaying ? 'bg-red-600 hover:bg-red-500' : 'bg-emerald-600 hover:bg-emerald-500'
            }`}
          >
            {isPlaying ? (
              <>
                <Square className="h-3 w-3 fill-current" />
                Stop Playtest
              </>
            ) : (
              <>
                <Play className="h-3 w-3 fill-current" />
                Playtest
              </>
            )}
          </button>
        </div>
      </div>

      {/* 2. GROUPED DOMAIN NAVIGATION STRIP (Workspace | Resource | System | Setting) */}
      <nav className="flex h-10 shrink-0 items-center justify-between gap-4 border-b border-slate-800 bg-[#0F172A] px-3">
        {/* Domain Groups */}
        <div className="flex items-center gap-1 shrink-0">
          {(
            [
              {
                id: 'workspace',
                label: 'Workspace',
                Icon: LayoutGrid,
                onSelect: () => {
                  if (activeDomainGroup !== 'workspace') setActiveTab('viewport');
                },
              },
              {
                id: 'resource',
                label: 'Resource',
                Icon: FolderOpen,
                onSelect: () => {
                  if (activeDomainGroup !== 'resource') setActiveTab('particles');
                },
              },
              {
                id: 'system',
                label: 'System',
                Icon: Sliders,
                onSelect: () => {
                  if (activeDomainGroup !== 'system') setActiveTab('game_system');
                },
              },
              {
                id: 'setting',
                label: 'Setting',
                Icon: Settings,
                onSelect: () => {
                  if (activeDomainGroup !== 'setting') setActiveTab('settings_debug');
                },
              },
            ] as const
          ).map(({ id, label, Icon, onSelect }) => {
            const isGroupActive = activeDomainGroup === id;
            return (
              <button
                key={id}
                type="button"
                disabled={isPlaying && id !== 'workspace'}
                onClick={onSelect}
                className={`flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  isGroupActive
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200 disabled:opacity-40'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            );
          })}
        </div>

        {/* Active Group Sub-Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto">
          {activeDomainGroup === 'workspace' && (
            <>
              <button
                type="button"
                disabled={isPlaying}
                onClick={() => {
                  setActiveTab('viewport');
                  setMode('map');
                }}
                className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  activeTab === 'viewport' && mode === 'map'
                    ? 'bg-[#131B2E] text-blue-300 border border-slate-700'
                    : 'text-slate-400 hover:text-slate-200 disabled:opacity-40'
                }`}
              >
                <MapIcon className="h-3.5 w-3.5" />
                Map Mode
              </button>
              <button
                type="button"
                disabled={isPlaying}
                onClick={() => {
                  setActiveTab('viewport');
                  setMode('event');
                }}
                className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  activeTab === 'viewport' && mode === 'event'
                    ? 'bg-[#131B2E] text-blue-300 border border-slate-700'
                    : 'text-slate-400 hover:text-slate-200 disabled:opacity-40'
                }`}
              >
                <Zap className="h-3.5 w-3.5" />
                Event Mode
              </button>
              <button
                type="button"
                disabled={isPlaying}
                onClick={() => {
                  setActiveTab('viewport');
                  setMode('physics');
                }}
                className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  activeTab === 'viewport' && mode === 'physics'
                    ? 'bg-[#131B2E] text-blue-300 border border-slate-700'
                    : 'text-slate-400 hover:text-slate-200 disabled:opacity-40'
                }`}
              >
                <Box className="h-3.5 w-3.5" />
                Physics Collider
              </button>
              <button
                type="button"
                disabled={isPlaying}
                onClick={() => setActiveTab('database')}
                className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  activeTab === 'database'
                    ? 'bg-[#131B2E] text-blue-300 border border-slate-700'
                    : 'text-slate-400 hover:text-slate-200 disabled:opacity-40'
                }`}
              >
                <Database className="h-3.5 w-3.5" />
                Database
              </button>
            </>
          )}

          {activeDomainGroup === 'resource' && (
            <>
              <button
                type="button"
                onClick={() => setActiveTab('particles')}
                className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  activeTab === 'particles'
                    ? 'bg-[#131B2E] text-blue-300 border border-slate-700'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Flame className="h-3.5 w-3.5" />
                Vfx
              </button>
              <button
                type="button"
                onClick={() => {
                  setResourceSubTab('audio');
                  setActiveTab('resources');
                }}
                className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  activeTab === 'resources' && resourceSubTab === 'audio'
                    ? 'bg-[#131B2E] text-blue-300 border border-slate-700'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Zap className="h-3.5 w-3.5" />
                Sfx
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('tileset')}
                className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  activeTab === 'tileset'
                    ? 'bg-[#131B2E] text-blue-300 border border-slate-700'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Grid className="h-3.5 w-3.5" />
                Tileset
              </button>
              <button
                type="button"
                onClick={() => {
                  setResourceSubTab('icons');
                  setActiveTab('resources');
                }}
                className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  activeTab === 'resources' && resourceSubTab === 'icons'
                    ? 'bg-[#131B2E] text-blue-300 border border-slate-700'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Icon
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('sprite2d')}
                className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  activeTab === 'sprite2d'
                    ? 'bg-[#131B2E] text-blue-300 border border-slate-700'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <ImageIcon className="h-3.5 w-3.5" />
                Sprite2D
              </button>
              <button
                type="button"
                onClick={() => {
                  setResourceSubTab('assets');
                  setActiveTab('resources');
                }}
                className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  activeTab === 'resources' && resourceSubTab === 'assets'
                    ? 'bg-[#131B2E] text-blue-300 border border-slate-700'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <FolderTree className="h-3.5 w-3.5" />
                res:// &amp; img
              </button>
            </>
          )}

          {activeDomainGroup === 'system' && (
            <>
              <button
                type="button"
                onClick={() => setActiveTab('term_type')}
                className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  activeTab === 'term_type'
                    ? 'bg-[#131B2E] text-blue-300 border border-slate-700'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Tag className="h-3.5 w-3.5" />
                Term
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('physics_system')}
                className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  activeTab === 'physics_system'
                    ? 'bg-[#131B2E] text-blue-300 border border-slate-700'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Compass className="h-3.5 w-3.5" />
                Physics
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('game_system')}
                className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  activeTab === 'game_system'
                    ? 'bg-[#131B2E] text-blue-300 border border-slate-700'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Gamepad2 className="h-3.5 w-3.5" />
                Game System
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('system_ui')}
                className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  activeTab === 'system_ui'
                    ? 'bg-[#131B2E] text-blue-300 border border-slate-700'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Sliders className="h-3.5 w-3.5" />
                UI
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('hud')}
                className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  activeTab === 'hud'
                    ? 'bg-[#131B2E] text-blue-300 border border-slate-700'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Crosshair className="h-3.5 w-3.5" />
                HUD
              </button>
            </>
          )}

          {activeDomainGroup === 'setting' && (
            <>
              <button
                type="button"
                onClick={() => setActiveTab('settings_debug')}
                className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  activeTab === 'settings_debug'
                    ? 'bg-[#131B2E] text-blue-300 border border-slate-700'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Bug className="h-3.5 w-3.5" />
                Debug
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('settings_import')}
                className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  activeTab === 'settings_import'
                    ? 'bg-[#131B2E] text-blue-300 border border-slate-700'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <FolderInput className="h-3.5 w-3.5" />
                Import
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('settings_export')}
                className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  activeTab === 'settings_export'
                    ? 'bg-[#131B2E] text-blue-300 border border-slate-700'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Download className="h-3.5 w-3.5" />
                Export
              </button>
            </>
          )}
        </div>
      </nav>

      {/* TAB BODY */}
      {activeTab === 'database' && (
        <DatabaseModal
          embedded
          database={database}
          sprites={sprites}
          clips={clips}
          iconSheet={iconSheet}
          onChange={setDatabase}
          onClose={() => setActiveTab('viewport')}
        />
      )}

      {activeTab === 'resources' && (
        <ResourceManagerTab
          activeFolderName={activeFolderName}
          initialSubTab={resourceSubTab}
          onSubTabChange={setResourceSubTab}
          iconSheet={iconSheet}
          clips={clips}
          sprites={sprites}
          tilesets={tilesets}
          onChangeIconSheet={setIconSheet}
          onChangeClips={setClips}
          onChangeTilesets={setTilesets}
        />
      )}

      {activeTab === 'game_system' && (
        <GameSystemTab
          config={gameSystem}
          systemUi={systemUi}
          terms={termTypes.terms}
          sprites={sprites}
          clips={clips}
          database={database}
          onUpdateDatabase={setDatabase}
          onChange={(next) => {
            setGameSystem(next);
            if (next.hud) {
              setSystemUi((prev) => ({ ...prev, hud: next.hud }));
            }
          }}
          onUpdateSystemUi={(nextUi) => {
            setSystemUi(nextUi);
            if (nextUi.hud) {
              setGameSystem((prev) => ({ ...prev, hud: nextUi.hud }));
            }
          }}
        />
      )}

      {activeTab === 'particles' && (
        <ParticleSystemTab
          particleSystem={particleSystem}
          activeMapName={currentMap.name}
          activeMapWeatherId={currentMap.weatherPresetId ?? ''}
          onChange={setParticleSystem}
          onAssignMapWeather={(presetId) => {
            updateCurrentMap((m) => ({ ...m, weatherPresetId: presetId }));
            showToastMessage(
              presetId
                ? `Applied weather effect to ${currentMap.name}`
                : `Cleared weather effect on ${currentMap.name}`
            );
          }}
          onSaveProject={handleSaveProject}
        />
      )}

      {activeTab === 'system_ui' && (
        <SystemUiTab
          config={systemUi}
          maps={maps}
          terms={termTypes.terms}
          onChange={(nextUi) => {
            setSystemUi(nextUi);
            if (nextUi.hud) {
              setGameSystem((prev) => ({ ...prev, hud: nextUi.hud }));
            }
          }}
        />
      )}

      {activeTab === 'hud' && (
        <div className="flex-1 overflow-y-auto bg-[#080D1A] p-6">
          <div className="mx-auto max-w-6xl">
            <HudDesignerPanel
              gameSystem={gameSystem}
              systemUi={systemUi}
              terms={termTypes.terms}
              sprites={sprites}
              onChangeGameSystem={(next) => {
                setGameSystem(next);
                if (next.hud) {
                  setSystemUi((prev) => ({ ...prev, hud: next.hud }));
                }
              }}
            />
          </div>
        </div>
      )}

      {activeTab === 'physics_system' && (
        <PhysicsSystemTab
          currentMap={currentMap}
          maps={maps}
          pluginsConfig={pluginsConfig}
          onSelectMap={(mapId) => {
            setActiveMapId(mapId);
            const target = maps.find((m) => m.id === mapId);
            setSelectedEntityId(target?.entities[0]?.instanceId ?? null);
          }}
          onUpdateMap={updateMapById}
          onApplyGenreKit={handleApplyGenreKit}
          onSelectEntity={(entId) => {
            setSelectedEntityId(entId);
            setActiveTab('viewport');
            setMode('physics');
          }}
        />
      )}

      {activeTab === 'tileset' && (
        <TilesetTab
          activeFolderName={activeFolderName}
          tilesets={tilesets}
          onChange={setTilesets}
        />
      )}

      {activeTab === 'term_type' && (
        <TermTypeTab config={termTypes} onChange={setTermTypes} />
      )}

      {activeTab === 'sprite2d' && (
        <Sprite2DTab
          activeFolderName={activeFolderName}
          sprites={sprites}
          clips={clips}
          particlePresets={particleSystem.presets}
          onChange={setSprites}
          onChangeClips={setClips}
        />
      )}

      {(activeTab === 'settings_debug' ||
        activeTab === 'settings_import' ||
        activeTab === 'settings_export') && (
        <SettingsHubTab
          section={
            activeTab === 'settings_import'
              ? 'import'
              : activeTab === 'settings_export'
                ? 'export'
                : 'debug'
          }
          activeFolderName={activeFolderName}
          projectName={projectName}
          currentMap={currentMap}
          allMaps={maps}
          behaviors={behaviors}
          commonEvents={commonEvents}
          jsonScripts={jsonScripts}
          database={database}
          tilesets={tilesets}
          clips={clips}
          systemUi={systemUi}
          gameSystem={gameSystem}
          pluginsConfig={pluginsConfig}
          onSelectSection={(sec) =>
            setActiveTab(
              sec === 'import'
                ? 'settings_import'
                : sec === 'export'
                  ? 'settings_export'
                  : 'settings_debug'
            )
          }
          onOpenPluginsModal={() => setShowPlugins(true)}
          onOpenSecurityModal={() => setShowSecurityModal(true)}
          onOpenLocalizationModal={() => setShowLocalization(true)}
          onOpenExternalImportModal={() => setShowExternalImport(true)}
          onOpenExportModal={() => setShowExport(true)}
          onLoadMapJsonFile={(file) => void handleLoadMapJsonFile(file)}
          onLoadDemoGuide={() => void handleLoadDemoGuide()}
          onRunNativeEngine={() => void handleRunNativeEngine()}
          onStartPlaytest={() => {
            setActiveTab('viewport');
            setIsPlaying(true);
          }}
        />
      )}

      {activeTab === 'viewport' && (
        <div className="flex min-h-0 flex-1">
          {/* 3. COLLAPSIBLE LEFT DOCK */}
          {leftDockCollapsed ? (
            <div className="flex w-9 shrink-0 flex-col items-center border-r border-slate-800 bg-[#131B2E] py-3">
              <button
                onClick={() => setLeftDockCollapsed(false)}
                title="Expand Maps & Palette"
                className="rounded p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <aside className="flex w-64 shrink-0 flex-col border-r border-slate-800 bg-[#131B2E]">
              <div className="flex flex-col border-b border-slate-800 p-3">
                <div className="mb-2 flex items-center justify-between gap-1">
                  <span className="text-xs font-semibold text-slate-200">
                    Maps ({maps.length})
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={isPlaying}
                      onClick={() => setShowCreateMap(true)}
                      title="Create New Map"
                      className="flex items-center gap-1 rounded border border-blue-500/40 bg-blue-600/20 px-1.5 py-0.5 text-[11px] font-medium text-blue-300 hover:bg-blue-600/35 disabled:opacity-40"
                    >
                      <Plus className="h-3 w-3" />
                      New
                    </button>
                    <button
                      type="button"
                      disabled={isPlaying}
                      onClick={() => mapFileInputRef.current?.click()}
                      title="Load Map JSON (MakerForge / RPG Maker / Tiled)"
                      className="flex items-center gap-1 rounded border border-slate-700 bg-[#0F172A] px-1.5 py-0.5 text-[11px] font-medium text-slate-300 hover:bg-slate-800 disabled:opacity-40"
                    >
                      <Upload className="h-3 w-3" />
                      Load
                    </button>
                    <button
                      type="button"
                      onClick={() => setLeftDockCollapsed(true)}
                      title="Collapse Left Dock"
                      className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div className="max-h-40 space-y-1 overflow-y-auto pr-0.5">
                  {maps.map((m) => {
                    const isActiveMap = m.id === currentMap.id;
                    return (
                      <div
                        key={m.id}
                        className={`group flex items-center justify-between gap-1 rounded border px-2 py-1.5 text-xs transition-colors ${
                          isActiveMap
                            ? 'bg-blue-600/20 text-blue-300 border-blue-500/40'
                            : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200 border-transparent'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setActiveMapId(m.id);
                            setSelectedEntityId(m.entities[0]?.instanceId ?? null);
                          }}
                          onDoubleClick={() => {
                            setActiveMapId(m.id);
                            setShowMapProps(true);
                          }}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="truncate font-medium">{m.name}</div>
                          <div className="truncate font-mono text-[10px] text-slate-500">
                            {m.id} · {m.width}x{m.height}
                          </div>
                        </button>
                        <div className="flex shrink-0 items-center gap-0.5">
                          <button
                            type="button"
                            disabled={isPlaying}
                            onClick={() => {
                              setActiveMapId(m.id);
                              setShowMapProps(true);
                            }}
                            title="Edit Map Properties & Resize"
                            className="rounded p-1 text-slate-400 hover:bg-slate-700 hover:text-slate-100 disabled:opacity-40"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={isPlaying}
                            onClick={() => handleDuplicateMap(m.id)}
                            title="Duplicate Map"
                            className="rounded p-1 text-slate-400 hover:bg-slate-700 hover:text-slate-100 disabled:opacity-40"
                          >
                            <Copy className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={isPlaying || maps.length <= 1}
                            onClick={() => handleDeleteMap(m.id)}
                            title={
                              maps.length <= 1
                                ? 'Cannot remove the only map'
                                : 'Remove Map'
                            }
                            className="rounded p-1 text-slate-400 hover:bg-red-900/50 hover:text-red-300 disabled:opacity-30"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-4 mb-2 text-xs font-semibold text-slate-300">Tile Layers</div>
                <div className="space-y-1">
                  {currentMap.layers.map((layer, idx) => {
                    const pass = layer.renderPass ?? (layer.hasCollision ? 'YSort' : 'Ground');
                    const nextPass =
                      pass === 'Ground' ? 'YSort' : pass === 'YSort' ? 'Overhead' : 'Ground';
                    return (
                      <div
                        key={layer.id}
                        className={`flex items-center justify-between gap-1 rounded px-2 py-1.5 text-xs ${
                          idx === safeLayerIdx
                            ? 'bg-slate-800 text-slate-100'
                            : 'text-slate-400 hover:bg-slate-800/60'
                        }`}
                      >
                        <button
                          onClick={() => setSelectedLayerIdx(idx)}
                          className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                        >
                          <span className="truncate font-medium">{layer.name}</span>
                          {layer.hasCollision && (
                            <span className="text-[10px] text-amber-400 shrink-0">Solid</span>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateCurrentMap((m) => ({
                              ...m,
                              layers: m.layers.map((l, li) =>
                                li === idx ? { ...l, renderPass: nextPass } : l
                              ),
                            }))
                          }
                          title="Cycle Y-Sorting render pass (Ground -> YSort -> Overhead)"
                          className="rounded border border-slate-700 bg-[#0F172A] px-1.5 py-0.5 font-mono text-[10px] text-sky-300 hover:bg-slate-700 shrink-0"
                        >
                          {pass}
                        </button>
                        <button
                          onClick={() => handleToggleLayerVisibility(idx)}
                          className="p-1 text-slate-400 hover:text-slate-100 shrink-0"
                          title="Toggle visibility"
                        >
                          {layer.visible ? (
                            <Eye className="h-3.5 w-3.5" />
                          ) : (
                            <EyeOff className="h-3.5 w-3.5 text-slate-600" />
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-3">
                {mode === 'map' ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-300">
                        Tile Brush & Tools
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveTab('tileset')}
                        title="Open Tileset Image & Collider Manager"
                        className="rounded border border-slate-700 bg-[#0F172A] px-2 py-0.5 text-[10px] font-medium text-sky-300 hover:bg-slate-800 whitespace-nowrap shrink-0"
                      >
                        Load Img / Edit
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-1 rounded border border-slate-800 bg-[#0B1120] p-1">
                      <button
                        onClick={() => setPaintTool('brush')}
                        className={`flex items-center justify-center gap-1 rounded py-1.5 text-[11px] font-medium ${
                          paintTool === 'brush'
                            ? 'bg-blue-600 text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <Paintbrush className="h-3 w-3" />
                        Brush
                      </button>
                      <button
                        onClick={() => setPaintTool('fill')}
                        className={`flex items-center justify-center gap-1 rounded py-1.5 text-[11px] font-medium ${
                          paintTool === 'fill'
                            ? 'bg-blue-600 text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <PaintBucket className="h-3 w-3" />
                        Fill
                      </button>
                      <button
                        onClick={() => setPaintTool('eraser')}
                        className={`flex items-center justify-center gap-1 rounded py-1.5 text-[11px] font-medium ${
                          paintTool === 'eraser'
                            ? 'bg-red-600 text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <Eraser className="h-3 w-3" />
                        Erase
                      </button>
                    </div>

                    {activeLayer && (
                      <label className="flex cursor-pointer items-center justify-between rounded border border-slate-800 bg-[#0F172A] px-2.5 py-2 text-xs text-slate-300">
                        <span>Auto-tile Connect</span>
                        <input
                          type="checkbox"
                          checked={activeLayer.autoTileEnabled}
                          onChange={() => handleToggleLayerAutoTile(safeLayerIdx)}
                          className="accent-blue-500"
                        />
                      </label>
                    )}

                    <div className="space-y-1">
                      {!currentTileset || currentTileset.tiles.length === 0 ? (
                        <div className="rounded border border-dashed border-slate-700 bg-[#0F172A] p-3 text-center text-xs text-slate-400">
                          <p className="mb-2">No tilesets or tiles defined yet.</p>
                          <button
                            type="button"
                            onClick={() => setActiveTab('tileset')}
                            className="rounded bg-blue-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-blue-500 whitespace-nowrap"
                          >
                            Open Tileset Manager
                          </button>
                        </div>
                      ) : (
                        currentTileset.tiles.map((tile) => {
                          const srcTs = Math.max(8, currentTileset.tileSize || 32);
                          const cols = Math.max(
                            1,
                            tilesetPaletteDims
                              ? Math.floor(tilesetPaletteDims.width / srcTs)
                              : currentTileset.columns || 1
                          );
                          const rows = Math.max(
                            1,
                            tilesetPaletteDims
                              ? Math.floor(tilesetPaletteDims.height / srcTs)
                              : currentTileset.rows || 1
                          );
                          const col = tile.id % cols;
                          const row = Math.floor(tile.id / cols);
                          const sw = 20;
                          const scale = sw / srcTs;
                          const swatchStyle: React.CSSProperties = currentTilesetImageSrc
                            ? {
                                backgroundImage: `url("${currentTilesetImageSrc}")`,
                                backgroundSize: `${(tilesetPaletteDims?.width ?? cols * srcTs) * scale}px ${(tilesetPaletteDims?.height ?? rows * srcTs) * scale}px`,
                                backgroundPosition: `-${col * sw}px -${row * sw}px`,
                                backgroundRepeat: 'no-repeat',
                                imageRendering: 'pixelated',
                                borderColor: tile.borderColor,
                              }
                            : {
                                backgroundColor: tile.color,
                                borderColor: tile.borderColor,
                              };
                          return (
                            <button
                              key={tile.id}
                              onClick={() => {
                                setSelectedTileId(tile.id);
                                if (paintTool === 'eraser') setPaintTool('brush');
                              }}
                              className={`flex w-full items-center gap-2.5 rounded px-2.5 py-2 text-left text-xs transition-colors ${
                                selectedTileId === tile.id && paintTool !== 'eraser'
                                  ? 'bg-slate-800 text-white ring-1 ring-blue-500'
                                  : 'text-slate-300 hover:bg-slate-800/60'
                              }`}
                            >
                              <span
                                className="h-5 w-5 shrink-0 rounded border"
                                style={swatchStyle}
                              />
                              <span className="truncate font-medium">{tile.name}</span>
                              <span className="ml-auto font-mono text-[11px] text-slate-500">
                                #{tile.id}
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div>
                      <div className="mb-2 text-xs font-semibold text-slate-300">
                        Entity Prefabs
                      </div>
                      <div className="space-y-1.5">
                        {PREFAB_PALETTE.map((prefab) => (
                          <button
                            key={prefab.prefabId}
                            onClick={() => setSelectedPrefabId(prefab.prefabId)}
                            className={`flex w-full items-center gap-2.5 rounded px-2.5 py-2 text-left text-xs transition-colors ${
                              selectedPrefabId === prefab.prefabId
                                ? 'bg-slate-800 text-white ring-1 ring-blue-500'
                                : 'text-slate-300 hover:bg-slate-800/60'
                            }`}
                          >
                            <span
                              className="h-4 w-4 shrink-0 rounded-sm"
                              style={{ backgroundColor: prefab.color }}
                            />
                            <span className="font-medium">{prefab.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="border-t border-slate-800 pt-3">
                      <div className="mb-2 text-xs font-semibold text-slate-300">
                        Scene Objects ({currentMap.entities.length})
                      </div>
                      <div className="space-y-1">
                        {currentMap.entities.map((ent) => (
                          <button
                            key={ent.instanceId}
                            onClick={() => setSelectedEntityId(ent.instanceId)}
                            onDoubleClick={() => setPropEntityId(ent.instanceId)}
                            onContextMenu={(e) => {
                              e.preventDefault();
                              setSelectedEntityId(ent.instanceId);
                              openEntityContextMenu(e.clientX, e.clientY, ent);
                            }}
                            className={`flex w-full items-center justify-between rounded px-2.5 py-1.5 text-left text-xs ${
                              ent.instanceId === selectedEntityId
                                ? 'bg-slate-800 text-white'
                                : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                            }`}
                          >
                            <span className="truncate">{ent.name}</span>
                            <span className="font-mono text-[10px] text-slate-500">
                              {ent.x},{ent.y}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </aside>
          )}

          {/* 4. CENTER VIEWPORT */}
          <ViewportCanvas
            map={currentMap}
            allMaps={maps}
            behaviors={behaviors}
            commonEvents={commonEvents}
            jsonScripts={jsonScripts}
            database={database}
            tiles={currentTileset?.tiles ?? []}
            activeTileset={currentTileset}
            sprites={sprites}
            clips={clips}
            systemUi={systemUi}
            gameSystem={gameSystem}
            activeFolderName={activeFolderName}
            terms={termTypes.terms}
            dashPlugin={dashPlugin}
            particleSystem={particleSystem}
            pluginsConfig={pluginsConfig}
            mode={mode}
            paintTool={paintTool}
            selectedLayerIdx={safeLayerIdx}
            selectedTileId={selectedTileId}
            selectedPrefabId={selectedPrefabId}
            selectedEntityId={selectedEntityId}
            isPlaying={isPlaying}
            onUpdateSystemUi={(patch) => setSystemUi((prev) => ({ ...prev, ...patch }))}
            onStopPlaytest={() => setIsPlaying(false)}
            onPaintTile={handlePaintTile}
            onFloodFill={handleFloodFill}
            onSelectEntity={setSelectedEntityId}
            onPlaceEntity={(x, y) => createEntityAt(selectedPrefabId, x, y)}
            onMoveEntity={handleMoveEntity}
            onContextMenuCanvas={handleCanvasContextMenu}
            onDoubleClickEntity={(id) => setPropEntityId(id)}
            onDoubleClickScreen={() => setShowMapProps(true)}
          />

          {/* 5. COLLAPSIBLE RIGHT DOCK */}
          {rightDockCollapsed ? (
            <div className="flex w-9 shrink-0 flex-col items-center border-l border-slate-800 bg-[#131B2E] py-3">
              <button
                onClick={() => setRightDockCollapsed(false)}
                title="Expand Inspector & Event Sheet"
                className="rounded p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <aside className="flex w-80 shrink-0 flex-col border-l border-slate-800 bg-[#131B2E]">
              <div className="flex items-center justify-between border-b border-slate-800 px-3 py-3">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setRightDockCollapsed(true)}
                    title="Collapse Right Dock"
                    className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                  <h2 className="text-xs font-semibold text-slate-200">
                    Inspector & Event Sheet
                  </h2>
                </div>
                {selectedEntity && (
                  <button
                    onClick={() => setPropEntityId(selectedEntity.instanceId)}
                    className="text-[11px] text-blue-400 hover:text-blue-300"
                  >
                    Properties
                  </button>
                )}
              </div>

              {!selectedEntity ? (
                <div className="flex flex-1 flex-col items-center justify-center p-6 text-center text-xs text-slate-400">
                  <p>No Entity selected.</p>
                  <p className="mt-1 text-slate-500">
                    Right-click on the Viewport to create an object, or double-click any object for Properties.
                  </p>
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto p-4 text-xs">
                  <div className="mb-4 flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <input
                        type="text"
                        value={selectedEntity.name}
                        onChange={(e) =>
                          handleUpdateEntity(selectedEntity.instanceId, (ent) => ({
                            ...ent,
                            name: e.target.value,
                          }))
                        }
                        className="w-full rounded border border-slate-800 bg-[#0F172A] px-2.5 py-1.5 text-sm font-semibold text-slate-100 focus:border-blue-500 focus:outline-none"
                      />
                      <div className="mt-1 font-mono text-[11px] text-slate-500">
                        {selectedEntity.instanceId} · {selectedEntity.spriteId || 'Shape'}
                      </div>
                    </div>
                    <button
                      onClick={() => handleDeleteEntity(selectedEntity.instanceId)}
                      className="rounded border border-slate-800 p-1.5 text-slate-400 hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-400"
                      title="Delete Entity"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="space-y-3 border-b border-slate-800 pb-4">
                    <div className="font-medium text-slate-300">Transform & Physics 2D</div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-[11px] text-slate-400">Pixel X</label>
                        <input
                          type="number"
                          value={selectedEntity.x}
                          onChange={(e) =>
                            handleUpdateEntity(selectedEntity.instanceId, (ent) => ({
                              ...ent,
                              x: Number(e.target.value) || 0,
                            }))
                          }
                          className="w-full rounded border border-slate-800 bg-[#0F172A] px-2 py-1 font-mono tabular-nums text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] text-slate-400">Pixel Y</label>
                        <input
                          type="number"
                          value={selectedEntity.y}
                          onChange={(e) =>
                            handleUpdateEntity(selectedEntity.instanceId, (ent) => ({
                              ...ent,
                              y: Number(e.target.value) || 0,
                            }))
                          }
                          className="w-full rounded border border-slate-800 bg-[#0F172A] px-2 py-1 font-mono tabular-nums text-slate-100"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="pt-4">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-medium text-slate-300">Event Sheet</span>
                      {selectedBehavior && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            onClick={() => setShowStateMachine(true)}
                            className="flex items-center gap-1 rounded border border-violet-500/40 bg-violet-600/20 px-2.5 py-1 text-[11px] font-medium text-violet-200 hover:bg-violet-600/35"
                            title="Mở Trình biên tập State Machine trực quan (PGMMV / M.U.G.E.N)"
                          >
                            <GitBranch className="h-3 w-3" />
                            Visual FSM{selectedBehavior.stateMachine?.enabled ? ' (On)' : ''}
                          </button>
                          <button
                            onClick={() =>
                              setGraphModalState({
                                open: true,
                                triggerType: 'OnInteract',
                                pageIndex: selectedBehavior.pages[0]?.pageIndex ?? 0,
                              })
                            }
                            className="flex items-center gap-1 rounded border border-sky-500/40 bg-sky-600/20 px-2.5 py-1 text-[11px] font-medium text-sky-300 hover:bg-sky-600/35"
                            title="Mở Sơ đồ nhánh hội thoại / quest (Dialogue Tree Graph)"
                          >
                            <Network className="h-3 w-3" />
                            Node Graph
                          </button>
                          <button
                            onClick={() =>
                              setCommandModalState({
                                open: true,
                                trigger: 'OnInteract',
                                editing: null,
                              })
                            }
                            className="flex items-center gap-1 rounded bg-blue-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-blue-500"
                          >
                            <Plus className="h-3 w-3" />
                            Add Command
                          </button>
                        </div>
                      )}
                    </div>

                    {!selectedBehavior ? (
                      <div className="rounded border border-slate-800 bg-[#0F172A] p-3 text-center">
                        <p className="mb-2 text-slate-400">
                          This entity has no Behavior attached.
                        </p>
                        <button
                          onClick={() => handleAttachBehavior(selectedEntity)}
                          className="rounded bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
                        >
                          Attach Visual Behavior
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {selectedBehavior.pages.map((page) => (
                          <div
                            key={page.pageIndex}
                            className="rounded border border-slate-800 bg-[#0F172A]"
                          >
                            <div className="flex items-center justify-between border-b border-slate-800 px-3 py-2">
                              <span className="font-medium text-slate-200">
                                Page {page.pageIndex}: {page.name}
                              </span>
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-[10px] text-slate-500">
                                  {page.conditions.length} cond
                                </span>
                              </div>
                            </div>

                            {page.triggers.length === 0 ? (
                              <div className="p-3 text-center text-[11px] text-slate-500">
                                No triggers yet. Click Add Command above.
                              </div>
                            ) : (
                              <div className="divide-y divide-slate-800/70">
                                {page.triggers.map((trig) => (
                                  <div key={trig.triggerType} className="p-2.5">
                                    <div className="mb-1.5 flex items-center justify-between text-[11px]">
                                      <span className="font-semibold text-blue-400">
                                        {trig.triggerType}
                                      </span>
                                      <div className="flex items-center gap-2">
                                        <button
                                          onClick={() =>
                                            setGraphModalState({
                                              open: true,
                                              triggerType: trig.triggerType,
                                              pageIndex: page.pageIndex,
                                            })
                                          }
                                          className="flex items-center gap-1 text-[10px] text-sky-400 hover:text-sky-300"
                                          title="Mở sơ đồ nhánh cho trigger này"
                                        >
                                          <Network className="h-3 w-3" />
                                          Graph
                                        </button>
                                        <span className="text-slate-500">{trig.executionMode}</span>
                                      </div>
                                    </div>
                                    <div className="space-y-1">
                                      {trig.commands.map((cmd, cmdIdx) => (
                                        <div
                                          key={cmd.id}
                                          onDoubleClick={() =>
                                            setCommandModalState({
                                              open: true,
                                              trigger: trig.triggerType,
                                              editing: cmd,
                                            })
                                          }
                                          onContextMenu={(e) =>
                                            openCommandContextMenu(
                                              e,
                                              selectedBehavior.behaviorId,
                                              page.pageIndex,
                                              trig.triggerType,
                                              cmd,
                                              cmdIdx,
                                              trig.commands.length
                                            )
                                          }
                                          className="group flex cursor-pointer items-start justify-between gap-2 rounded bg-slate-900/90 px-2 py-1.5 font-mono text-[11px] text-slate-300 hover:bg-slate-800"
                                        >
                                          <span className="break-words">
                                            {formatCommandSummary(cmd)}
                                          </span>
                                          <button
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleDeleteCommand(
                                                selectedBehavior.behaviorId,
                                                page.pageIndex,
                                                trig.triggerType,
                                                cmd.id
                                              );
                                            }}
                                            className="opacity-0 text-slate-500 hover:text-red-400 group-hover:opacity-100"
                                            title="Remove command"
                                          >
                                            <Trash2 className="h-3 w-3" />
                                          </button>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </aside>
          )}
        </div>
      )}

      {/* MODALS */}
      {showDatabase && (
        <DatabaseModal
          database={database}
          sprites={sprites}
          clips={clips}
          iconSheet={iconSheet}
          onChange={setDatabase}
          onClose={() => setShowDatabase(false)}
        />
      )}

      {showCommonEvents && (
        <CommonEventsModal
          commonEvents={commonEvents}
          jsonScripts={jsonScripts}
          onChangeCommonEvents={setCommonEvents}
          onClose={() => setShowCommonEvents(false)}
        />
      )}

      {showPlugins && (
        <PluginsModal
          pluginsConfig={pluginsConfig}
          dashPlugin={dashPlugin}
          onChangePluginsConfig={setPluginsConfig}
          onChangeDashPlugin={setDashPlugin}
          onApplyGenreKit={handleApplyGenreKit}
          onClose={() => setShowPlugins(false)}
        />
      )}

      {showStateMachine && selectedBehavior && (
        <StateMachineModal
          behavior={selectedBehavior}
          clips={clips}
          activeGenreKit={pluginsConfig.activeGenreKit}
          onSave={(nextBeh) => {
            setBehaviors((prev) => ({ ...prev, [nextBeh.behaviorId]: nextBeh }));
            showToastMessage(`Saved Visual FSM for ${nextBeh.name}`);
          }}
          onClose={() => setShowStateMachine(false)}
        />
      )}

      {commandModalState.open && selectedEntity && (
        <AddCommandModal
          entityName={selectedEntity.name}
          initialTrigger={commandModalState.trigger}
          editingCommand={commandModalState.editing}
          commonEvents={commonEvents}
          jsonScripts={jsonScripts}
          particlePresets={particleSystem.presets}
          clips={clips}
          statusEffects={resolveStatusEffectCatalog(gameSystem, database)}
          craftingRecipes={resolveCraftingRecipeCatalog(gameSystem, database)}
          equipmentTemplates={resolveEquipmentTemplateCatalog(gameSystem, database)}
          onSave={handleSaveCommand}
          onClose={() =>
            setCommandModalState({ open: false, trigger: 'EveryFrame', editing: null })
          }
        />
      )}

      {graphModalState?.open && selectedEntity && selectedBehavior && (
        (() => {
          const page =
            selectedBehavior.pages.find((p) => p.pageIndex === graphModalState.pageIndex) ||
            selectedBehavior.pages[0];
          const trigger = page?.triggers.find((t) => t.triggerType === graphModalState.triggerType);
          const cmds = trigger?.commands || [];
          const graphData = trigger?.graphData;

          return (
            <DialogueGraphModal
              eventName={`${selectedEntity.name} · ${graphModalState.triggerType}`}
              initialCommands={cmds}
              initialGraphData={graphData}
              onSave={(updatedCmds, updatedGraph) => {
                setBehaviors((prev) => {
                  const b = prev[selectedBehavior.behaviorId];
                  if (!b) return prev;
                  const nextPages = b.pages.map((p) => {
                    if (p.pageIndex !== page.pageIndex) return p;
                    const existingTrig = p.triggers.find(
                      (t) => t.triggerType === graphModalState.triggerType
                    );
                    const nextTriggers = existingTrig
                      ? p.triggers.map((t) =>
                          t.triggerType === graphModalState.triggerType
                            ? { ...t, commands: updatedCmds, graphData: updatedGraph }
                            : t
                        )
                      : [
                          ...p.triggers,
                          {
                            triggerType: graphModalState.triggerType,
                            executionMode: 'Immediate' as const,
                            commands: updatedCmds,
                            graphData: updatedGraph,
                          },
                        ];
                    return { ...p, triggers: nextTriggers };
                  });
                  return { ...prev, [selectedBehavior.behaviorId]: { ...b, pages: nextPages } };
                });
                showToastMessage(`Saved Dialogue Node Graph for ${selectedEntity.name}`);
                setGraphModalState(null);
              }}
              onClose={() => setGraphModalState(null)}
            />
          );
        })()
      )}

      {propEntity && (
        <ObjectPropertiesModal
          entity={propEntity}
          sprites={sprites}
          clips={clips}
          availableTags={termTypes.entityTags}
          statusEffects={resolveStatusEffectCatalog(gameSystem, database)}
          onSave={(updated) => handleUpdateEntity(updated.instanceId, () => updated)}
          onClose={() => setPropEntityId(null)}
        />
      )}

      {showMapProps && (
        <MapPropertiesModal
          map={currentMap}
          activeFolderName={activeFolderName}
          particlePresets={particleSystem.presets}
          tilesets={tilesets}
          onSave={(patch) => handleUpdateMapSettings(currentMap.id, patch)}
          onClose={() => setShowMapProps(false)}
        />
      )}

      {showCreateMap && (
        <CreateMapModal
          existingMaps={maps}
          tilesets={tilesets}
          onCreate={handleCreateMap}
          onClose={() => setShowCreateMap(false)}
        />
      )}

      {showExport && (
        <ExportModal
          activeFolderName={activeFolderName}
          currentMap={currentMap}
          allMaps={maps}
          behaviors={behaviors}
          commonEvents={commonEvents}
          jsonScripts={jsonScripts}
          database={database}
          tilesets={tilesets}
          clips={clips}
          systemUi={systemUi}
          gameSystem={gameSystem}
          onClose={() => setShowExport(false)}
        />
      )}

      {showLocalization && (
        <LocalizationModal
          localizationData={localizationData}
          behaviors={behaviors}
          commonEvents={commonEvents}
          database={database}
          gameSystem={gameSystem}
          maps={maps}
          onSave={(updated) => setLocalizationData(updated)}
          onClose={() => setShowLocalization(false)}
        />
      )}

      {projectModalMode && (
        <ProjectModal
          mode={projectModalMode}
          activeFolderName={activeFolderName}
          activeProjectName={projectName}
          currentState={buildCurrentProjectState()}
          onCreatedProject={(nextState) => {
            applyWorkspaceState(nextState);
            persistLocalSnapshot(nextState);
            setRecentProjects(recordRecentProject(nextState.folderName, nextState.projectName));
            showToastMessage(`Created folder projects/${nextState.folderName}/`);
          }}
          onLoadedProject={(loaded) => {
            applyWorkspaceState(loaded);
            persistLocalSnapshot(loaded);
            setRecentProjects(recordRecentProject(loaded.folderName, loaded.projectName));
            showToastMessage(`Loaded projects/${loaded.folderName}/`);
          }}
          onSavedAsProject={(newFolder, newTitle) => {
            setActiveFolderName(newFolder);
            setProjectName(newTitle);
            setSystemUi((prev) => ({ ...prev, gameTitle: newTitle }));
            setRecentProjects(recordRecentProject(newFolder, newTitle));
            showToastMessage(`Saved As projects/${newFolder}/`);
          }}
          onClose={() => setProjectModalMode(null)}
        />
      )}

      {showExternalImport && (
        <ExternalImportModal
          activeFolderName={activeFolderName}
          onImportMapPackage={handleImportExternalMap}
          onImportVfxPackage={handleImportExternalVfx}
          onClose={() => setShowExternalImport(false)}
        />
      )}

      {nativeLaunchState.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-xl rounded-lg border border-slate-800 bg-[#131B2E] p-6 text-xs shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2.5">
                <MonitorPlay className="h-4 w-4 text-amber-400" />
                <h3 className="text-sm font-semibold text-slate-100">
                  Native C# Raylib Engine Launcher
                </h3>
              </div>
              <button
                type="button"
                onClick={() =>
                  setNativeLaunchState((prev) => ({ ...prev, open: false }))
                }
                className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                aria-label="Close launcher dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {nativeLaunchState.loading && (
              <div className="py-8 text-center text-slate-300">
                Syncing project files to disk and checking .NET 8 runtime...
              </div>
            )}

            {!nativeLaunchState.loading && nativeLaunchState.error && (
              <div className="mt-4 space-y-4">
                <div className="rounded border border-red-500/30 bg-red-950/30 px-4 py-3 text-red-200">
                  {nativeLaunchState.error}
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      setNativeLaunchState((prev) => ({ ...prev, open: false }))
                    }
                    className="rounded bg-slate-800 px-4 py-2 font-medium text-slate-200 hover:bg-slate-700 whitespace-nowrap shrink-0"
                  >
                    Close
                  </button>
                </div>
              </div>
            )}

            {!nativeLaunchState.loading && nativeLaunchState.result && (
              <div className="mt-4 space-y-5">
                <div className="flex items-start gap-3">
                  {nativeLaunchState.result.launched ? (
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  ) : (
                    <Terminal className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  )}
                  <div className="space-y-1">
                    <div className="font-semibold text-slate-100">
                      {nativeLaunchState.result.launched
                        ? 'Native C# Raylib process started'
                        : '.NET 8 SDK not found on host — Project synced to disk'}
                    </div>
                    <p className="text-slate-400 leading-relaxed">
                      {nativeLaunchState.result.launched
                        ? `Running with .NET ${nativeLaunchState.result.dotnetVersion ?? '8'} (Process ID ${nativeLaunchState.result.pid ?? 'active'}).`
                        : 'All maps, particles, HUD config, behaviors, and plugins have been saved to the project folder. Run the command or launcher script below on a machine with .NET 8 SDK installed.'}
                    </p>
                  </div>
                </div>

                <div className="divide-y divide-slate-800 border-y border-slate-800">
                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-slate-400">Project Folder</span>
                    <span className="font-mono text-slate-200">
                      projects/{nativeLaunchState.result.folderName}/
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-slate-400">Synced Files</span>
                    <span className="font-mono tabular-nums text-slate-200">
                      {nativeLaunchState.result.syncedFiles ?? 0} files
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-slate-400">Engine Project</span>
                    <span className="font-mono text-slate-300">
                      engine-csharp/MakerForge2D.csproj
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-slate-300">
                      Launch Command (.NET 8 CLI)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        copyNativeCommand(nativeLaunchState.result!.command)
                      }
                      className="flex items-center gap-1.5 rounded border border-slate-700 bg-[#0B1120] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap shrink-0"
                    >
                      {nativeLaunchState.copied ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-400" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Copy Command
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="overflow-x-auto rounded border border-slate-800 bg-[#0B1120] p-3 font-mono text-[11px] text-slate-200">
                    {nativeLaunchState.result.command}
                  </pre>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        downloadLauncherScript(
                          `play_${nativeLaunchState.result!.folderName}.bat`,
                          nativeLaunchState.result!.batScript
                        )
                      }
                      className="flex items-center gap-1.5 rounded border border-slate-700 bg-[#0B1120] px-3 py-2 font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap shrink-0"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download .bat (Windows)
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadLauncherScript(
                          `play_${nativeLaunchState.result!.folderName}.sh`,
                          nativeLaunchState.result!.shScript
                        )
                      }
                      className="flex items-center gap-1.5 rounded border border-slate-700 bg-[#0B1120] px-3 py-2 font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap shrink-0"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download .sh (macOS / Linux)
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setNativeLaunchState((prev) => ({ ...prev, open: false }))
                    }
                    className="rounded bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-500 whitespace-nowrap shrink-0"
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {showSecurityModal && (
        <SecurityPairingModal onClose={() => setShowSecurityModal(false)} />
      )}

      {showHelpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-lg rounded-lg border border-slate-700 bg-[#131B2E] p-5 text-xs shadow-2xl">
            <h3 className="mb-3 text-sm font-semibold text-slate-100">
              MakerForge 2D — Controls &amp; Engine Guide
            </h3>
            <ul className="space-y-2 text-slate-300 leading-relaxed">
              <li>• Clean Startup: New projects begin completely clean (1 blank map map_01, 0 entities, 0 tilesets, 0 sprites/clips, 0 characters, and 0 particle presets).</li>
              <li>• Interactive Guide: Load the standalone DemoGuideProject folder (3 maps covering Top-Down 2D, Side Platformer / Run &amp; Gun, 2.5D Beat&apos;em Up / Fighter, Dialogue Trees, Visual FSM, and Enemy AI).</li>
              <li>• Controls in Playtest: WASD / Arrows to move, Space / K to Jump / Z-Jump, E to interact, J / F for attacks &amp; skills, Shift to dash (when enabled).</li>
              <li>• Shortcuts: F9 Database · F10 Plugins &amp; 2D/2.5D Genre Kits · F11 Localization · Ctrl+S Save.</li>
            </ul>
            <div className="mt-4 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowHelpModal(false);
                  void handleLoadDemoGuide();
                }}
                className="rounded border border-sky-500/40 bg-sky-600/20 px-3 py-1.5 font-medium text-sky-200 hover:bg-sky-600/35 whitespace-nowrap shrink-0"
              >
                Load Demo Guide Project
              </button>
              <button
                onClick={() => setShowHelpModal(false)}
                className="rounded bg-blue-600 px-4 py-1.5 font-medium text-white hover:bg-blue-500 whitespace-nowrap shrink-0"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          title={contextMenu.title}
          items={contextMenu.items}
          onClose={() => setContextMenu(null)}
        />
      )}
    </div>
  );
}
