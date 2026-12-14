import React, { useEffect, useState } from 'react';
import {
  Folder,
  FolderOpen,
  FolderPlus,
  RefreshCw,
  Save,
  X,
  FileJson,
  AlertCircle,
} from 'lucide-react';
import { ProjectFolderSummary, ProjectWorkspaceState } from '../types/engine';
import {
  buildPreviewFolderTree,
  createNewProjectWorkspace,
  sanitizeFolderSlug,
} from '../utils/projectFactory';
import {
  createDemoGuideWorkspace,
  DEMO_GUIDE_FOLDER_NAME,
} from '../data/demoGuideProject';
import { apiFetch } from '../utils/apiClient';
import { migrateProjectWorkspace } from '../utils/projectMigration';

export type ProjectModalMode = 'new' | 'load' | 'saveAs';

interface ProjectModalProps {
  mode: ProjectModalMode;
  activeFolderName: string;
  activeProjectName: string;
  currentState: ProjectWorkspaceState;
  onCreatedProject: (nextState: ProjectWorkspaceState, tree: string[]) => void;
  onLoadedProject: (loaded: ProjectWorkspaceState, tree: string[]) => void;
  onSavedAsProject: (newFolderName: string, newProjectName: string, tree: string[]) => void;
  onClose: () => void;
}

const LOCAL_STORE_PREFIX = 'makerforge_project_folder_';

function saveLocalFallback(state: ProjectWorkspaceState, tree: string[]) {
  try {
    localStorage.setItem(
      LOCAL_STORE_PREFIX + state.folderName,
      JSON.stringify({
        state,
        tree,
        updatedAt: new Date().toISOString(),
      })
    );
  } catch {
    // Ignore storage quota errors
  }
}

function buildDemoGuideSummary(): ProjectFolderSummary {
  const guide = createDemoGuideWorkspace();
  return {
    folderName: guide.folderName,
    folderPath: `projects/${guide.folderName}`,
    projectName: guide.projectName,
    mapCount: guide.maps.length,
    updatedAt: new Date().toISOString(),
    tree: buildPreviewFolderTree(guide.folderName, guide),
  };
}

function listLocalFallback(): ProjectFolderSummary[] {
  const results: ProjectFolderSummary[] = [];
  let hasGuide = false;
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key || !key.startsWith(LOCAL_STORE_PREFIX)) continue;
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || '{}') as {
        state?: ProjectWorkspaceState;
        tree?: string[];
        updatedAt?: string;
      };
      if (parsed.state) {
        if (parsed.state.folderName === DEMO_GUIDE_FOLDER_NAME) hasGuide = true;
        results.push({
          folderName: parsed.state.folderName,
          folderPath: `projects/${parsed.state.folderName}`,
          projectName: parsed.state.projectName,
          mapCount: parsed.state.maps?.length ?? 1,
          updatedAt: parsed.updatedAt || new Date().toISOString(),
          tree: parsed.tree || buildPreviewFolderTree(parsed.state.folderName, parsed.state),
        });
      }
    } catch {
      // Skip malformed entry
    }
  }
  if (!hasGuide) {
    results.push(buildDemoGuideSummary());
  }
  return results;
}

export const ProjectModal: React.FC<ProjectModalProps> = ({
  mode,
  activeFolderName,
  activeProjectName,
  currentState,
  onCreatedProject,
  onLoadedProject,
  onSavedAsProject,
  onClose,
}) => {
  const [projectTitle, setProjectTitle] = useState(
    mode === 'saveAs' ? `${activeProjectName} Copy` : 'My Game'
  );
  const [folderInput, setFolderInput] = useState(
    mode === 'saveAs'
      ? sanitizeFolderSlug(`${activeFolderName}_Copy`)
      : 'MyGame'
  );
  const [folderManuallyEdited, setFolderManuallyEdited] = useState(mode === 'saveAs');
  const [mapCols, setMapCols] = useState(25);
  const [mapRows, setMapRows] = useState(17);
  const [tileSize, setTileSize] = useState(32);

  const [projects, setProjects] = useState<ProjectFolderSummary[]>([]);
  const [selectedFolder, setSelectedFolder] = useState<string>(activeFolderName);
  const [loadingList, setLoadingList] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const safeFolderPreview = sanitizeFolderSlug(folderInput, 'NewProject');
  const previewTree = buildPreviewFolderTree(
    safeFolderPreview,
    mode === 'saveAs' ? currentState : undefined
  );

  const fetchProjectList = async () => {
    setLoadingList(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch('/api/projects');
      if (!res.ok) throw new Error('API unavailable');
      const data = (await res.json()) as {
        ok: boolean;
        projects?: ProjectFolderSummary[];
      };
      if (data.ok && Array.isArray(data.projects)) {
        const list = [...data.projects];
        if (!list.some((p) => p.folderName === DEMO_GUIDE_FOLDER_NAME)) {
          list.push(buildDemoGuideSummary());
        }
        setProjects(list);
        if (list.length > 0 && !list.some((p) => p.folderName === selectedFolder)) {
          setSelectedFolder(list[0].folderName);
        }
        setLoadingList(false);
        return;
      }
    } catch {
      // Fallback to browser localStorage project store
    }
    const localList = listLocalFallback();
    setProjects(localList);
    if (localList.length > 0 && !localList.some((p) => p.folderName === selectedFolder)) {
      setSelectedFolder(localList[0].folderName);
    }
    setLoadingList(false);
  };

  useEffect(() => {
    if (mode === 'load') {
      fetchProjectList();
    }
  }, [mode]);

  const handleTitleChange = (val: string) => {
    setProjectTitle(val);
    if (!folderManuallyEdited) {
      setFolderInput(sanitizeFolderSlug(val, 'NewProject'));
    }
  };

  const handleCreateNew = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    const nextState = createNewProjectWorkspace({
      folderName: safeFolderPreview,
      projectName: projectTitle,
      mapCols,
      mapRows,
      tileSize,
      template: 'blank',
    });

    try {
      const res = await apiFetch('/api/projects/new', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          folderName: nextState.folderName,
          projectName: nextState.projectName,
          projectState: nextState,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        folderName?: string;
        tree?: string[];
      };
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || 'Could not create project folder.');
        setSubmitting(false);
        return;
      }
      const tree = data.tree || buildPreviewFolderTree(nextState.folderName, nextState);
      saveLocalFallback(nextState, tree);
      onCreatedProject(nextState, tree);
      setSubmitting(false);
      onClose();
      return;
    } catch {
      const tree = buildPreviewFolderTree(nextState.folderName, nextState);
      saveLocalFallback(nextState, tree);
      onCreatedProject(nextState, tree);
      setSubmitting(false);
      onClose();
    }
  };

  const handleLoadSelected = async () => {
    if (!selectedFolder) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch(`/api/projects/${encodeURIComponent(selectedFolder)}`);
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        project?: ProjectWorkspaceState & { tree?: string[] };
      };
      if (res.ok && data.ok && data.project) {
        const migrated = migrateProjectWorkspace(data.project);
        const tree = data.project.tree || buildPreviewFolderTree(selectedFolder, migrated);
        onLoadedProject(migrated, tree);
        setSubmitting(false);
        onClose();
        return;
      }
      if (selectedFolder === DEMO_GUIDE_FOLDER_NAME) {
        const guide = createDemoGuideWorkspace();
        const tree = buildPreviewFolderTree(guide.folderName, guide);
        onLoadedProject(guide, tree);
        setSubmitting(false);
        onClose();
        return;
      }
      setErrorMsg(data.error || 'Failed to load project folder.');
    } catch {
      const raw = localStorage.getItem(LOCAL_STORE_PREFIX + selectedFolder);
      if (raw) {
        const parsed = JSON.parse(raw) as { state: ProjectWorkspaceState; tree: string[] };
        const migrated = migrateProjectWorkspace(parsed.state);
        onLoadedProject(migrated, parsed.tree || []);
        setSubmitting(false);
        onClose();
        return;
      }
      if (selectedFolder === DEMO_GUIDE_FOLDER_NAME) {
        const guide = createDemoGuideWorkspace();
        const tree = buildPreviewFolderTree(guide.folderName, guide);
        onLoadedProject(guide, tree);
        setSubmitting(false);
        onClose();
        return;
      }
      setErrorMsg('Project folder could not be loaded.');
    }
    setSubmitting(false);
  };

  const handleSaveAs = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    const targetFolder = safeFolderPreview;
    const targetName = projectTitle.trim() || targetFolder;
    const payload: ProjectWorkspaceState = {
      ...currentState,
      folderName: targetFolder,
      projectName: targetName,
      systemUi: { ...currentState.systemUi, gameTitle: targetName },
    };

    try {
      const res = await apiFetch('/api/projects/save-as', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetFolderName: targetFolder,
          projectName: targetName,
          sourceFolderName: activeFolderName,
          projectState: payload,
        }),
      });
      const data = (await res.json()) as { ok: boolean; error?: string; tree?: string[] };
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || 'Save As failed.');
        setSubmitting(false);
        return;
      }
      const tree = data.tree || buildPreviewFolderTree(targetFolder, payload);
      saveLocalFallback(payload, tree);
      onSavedAsProject(targetFolder, targetName, tree);
      setSubmitting(false);
      onClose();
      return;
    } catch {
      const tree = buildPreviewFolderTree(targetFolder, payload);
      saveLocalFallback(payload, tree);
      onSavedAsProject(targetFolder, targetName, tree);
      setSubmitting(false);
      onClose();
    }
  };

  const selectedSummary = projects.find((p) => p.folderName === selectedFolder);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-slate-700 bg-[#131B2E] text-xs text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-[#0B1120] px-4 py-3">
          <div className="flex items-center gap-2">
            {mode === 'new' && <FolderPlus className="h-4 w-4 text-emerald-400" />}
            {mode === 'load' && <FolderOpen className="h-4 w-4 text-blue-400" />}
            {mode === 'saveAs' && <Save className="h-4 w-4 text-amber-400" />}
            <h2 className="text-sm font-semibold">
              {mode === 'new' && 'File → New Project (Clean Workspace)'}
              {mode === 'load' && 'File → Load Project Folder'}
              {mode === 'saveAs' && 'File → Save As (Duplicate to New Folder)'}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        {mode === 'load' ? (
          <div className="grid min-h-[360px] flex-1 grid-cols-2 divide-x divide-slate-800 overflow-hidden">
            {/* Project Folders List */}
            <div className="flex flex-col overflow-hidden p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Workspace Folders (projects/)
                </span>
                <button
                  type="button"
                  onClick={fetchProjectList}
                  className="flex items-center gap-1 rounded border border-slate-700 px-2 py-1 text-[11px] text-slate-300 hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  <RefreshCw className={`h-3 w-3 ${loadingList ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>
              <div className="flex-1 space-y-1.5 overflow-y-auto pr-1">
                {projects.length === 0 ? (
                  <div className="rounded border border-slate-800 bg-[#0B1120] p-4 text-center text-slate-400">
                    No saved project folders found yet. Create a New Project or Save first.
                  </div>
                ) : (
                  projects.map((p) => {
                    const selected = p.folderName === selectedFolder;
                    const isActive = p.folderName === activeFolderName;
                    const isGuide = p.folderName === DEMO_GUIDE_FOLDER_NAME;
                    return (
                      <button
                        key={p.folderName}
                        type="button"
                        onClick={() => setSelectedFolder(p.folderName)}
                        onDoubleClick={handleLoadSelected}
                        className={`flex w-full items-start justify-between rounded border px-3 py-2 text-left transition-colors ${
                          selected
                            ? 'border-blue-500 bg-blue-600/20 text-white'
                            : 'border-slate-800 bg-[#0B1120] text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-1.5 font-medium">
                            <Folder className={`h-3.5 w-3.5 ${isGuide ? 'text-sky-400' : 'text-amber-400'}`} />
                            <span>{p.folderName}/</span>
                            {isActive && (
                              <span className="font-mono text-[10px] text-emerald-400">
                                (active)
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-400">
                            {p.projectName}
                            {isGuide ? ' · Interactive Engine Guide' : ''}
                          </div>
                        </div>
                        <span className="font-mono text-[10px] tabular-nums text-slate-400 whitespace-nowrap shrink-0">
                          {p.mapCount} map{p.mapCount === 1 ? '' : 's'}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Tree Preview */}
            <div className="flex flex-col overflow-hidden bg-[#0D1426] p-4">
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <FileJson className="h-3.5 w-3.5 text-blue-400" />
                Folder Structure Preview
              </div>
              <pre className="flex-1 overflow-y-auto rounded border border-slate-800 bg-[#080D1A] p-3 font-mono text-[11px] leading-relaxed text-emerald-300">
                {selectedSummary ? selectedSummary.tree.join('\n') : 'Select a project folder...'}
              </pre>
            </div>
          </div>
        ) : (
          <form
            id="project-modal-form"
            onSubmit={mode === 'new' ? handleCreateNew : handleSaveAs}
            className="grid flex-1 grid-cols-2 divide-x divide-slate-800 overflow-hidden"
          >
            <div className="space-y-3 overflow-y-auto p-4">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-300">
                  Project Title
                </label>
                <input
                  type="text"
                  value={projectTitle}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  required
                  maxLength={64}
                  className="w-full rounded border border-slate-700 bg-[#0B1120] px-2.5 py-1.5 text-slate-100 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-300">
                  Project Folder Name (inside <span className="font-mono text-slate-400">projects/</span>)
                </label>
                <input
                  type="text"
                  value={folderInput}
                  onChange={(e) => {
                    setFolderManuallyEdited(true);
                    setFolderInput(e.target.value);
                  }}
                  required
                  maxLength={64}
                  className="w-full rounded border border-slate-700 bg-[#0B1120] px-2.5 py-1.5 font-mono text-slate-100 focus:border-blue-500 focus:outline-none"
                />
                <p className="mt-1 font-mono text-[10px] text-slate-400">
                  Target: projects/{safeFolderPreview}/
                </p>
              </div>

              {mode === 'new' && (
                <>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Map Width</label>
                      <input
                        type="number"
                        min={10}
                        max={60}
                        value={mapCols}
                        onChange={(e) => setMapCols(Number(e.target.value) || 25)}
                        className="w-full rounded border border-slate-700 bg-[#0B1120] px-2 py-1 font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Map Height</label>
                      <input
                        type="number"
                        min={8}
                        max={40}
                        value={mapRows}
                        onChange={(e) => setMapRows(Number(e.target.value) || 17)}
                        className="w-full rounded border border-slate-700 bg-[#0B1120] px-2 py-1 font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Tile Size</label>
                      <input
                        type="number"
                        min={16}
                        max={64}
                        step={8}
                        value={tileSize}
                        onChange={(e) => setTileSize(Number(e.target.value) || 32)}
                        className="w-full rounded border border-slate-700 bg-[#0B1120] px-2 py-1 font-mono tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="rounded border border-slate-800 bg-[#0B1120] p-3 text-[11px] text-slate-300">
                    <div className="font-medium text-slate-200">Clean Blank Workspace</div>
                    <p className="mt-1 text-slate-400 leading-relaxed">
                      Creates 1 completely blank map (<span className="font-mono text-slate-300">map_01</span>) with 0 entities, 0 tilesets, 0 sprites/clips, 0 characters, 0 particle presets, empty Behaviors/Events/Database rows, and disabled optional plugins. To study engine features, load <span className="font-mono text-sky-300">DemoGuideProject/</span> from File → Load.
                    </p>
                  </div>
                </>
              )}

              {mode === 'saveAs' && (
                <div className="rounded border border-slate-800 bg-[#0B1120] p-3 text-[11px] text-slate-300">
                  Duplicates <span className="font-mono text-amber-300">{activeFolderName}/</span>{' '}
                  maps, behaviors, database, cutscenes, skills, tilesets, assets, and plugins into{' '}
                  <span className="font-mono text-emerald-300">projects/{safeFolderPreview}/</span>{' '}
                  and switches your active workspace to it.
                </div>
              )}

              {errorMsg && (
                <div className="flex items-center gap-2 rounded border border-red-700/70 bg-red-950/50 px-3 py-2 text-red-200">
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
                  <span>{errorMsg}</span>
                </div>
              )}
            </div>

            {/* Generated Folder Tree */}
            <div className="flex flex-col overflow-hidden bg-[#0D1426] p-4">
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <Folder className="h-3.5 w-3.5 text-amber-400" />
                Created Project Folder Structure
              </div>
              <pre className="flex-1 overflow-y-auto rounded border border-slate-800 bg-[#080D1A] p-3 font-mono text-[11px] leading-relaxed text-emerald-300">
                {previewTree.join('\n')}
              </pre>
            </div>
          </form>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-800 bg-[#0B1120] px-4 py-3">
          {errorMsg && mode === 'load' ? (
            <span className="text-red-400">{errorMsg}</span>
          ) : (
            <span className="font-mono text-[11px] text-slate-400">
              Active Folder: projects/{activeFolderName}/
            </span>
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-slate-700 px-3 py-1.5 text-slate-300 hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            {mode === 'load' ? (
              <button
                type="button"
                disabled={!selectedFolder || submitting}
                onClick={handleLoadSelected}
                className="rounded bg-blue-600 px-4 py-1.5 font-medium text-white hover:bg-blue-500 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {submitting ? 'Loading...' : 'Load Project Folder'}
              </button>
            ) : (
              <button
                type="submit"
                form="project-modal-form"
                disabled={submitting}
                className="rounded bg-emerald-600 px-4 py-1.5 font-medium text-white hover:bg-emerald-500 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {submitting
                  ? 'Saving...'
                  : mode === 'new'
                  ? 'Create Project Folder'
                  : 'Save As New Folder'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
