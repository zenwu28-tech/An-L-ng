import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  FileCode2,
  FolderInput,
  Image as ImageIcon,
  Layers,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  ExternalMapPackage,
  ExternalVfxSkillPackage,
} from '../types/engine';
import {
  SAMPLE_EXTERNAL_MAP_JSON,
  SAMPLE_EXTERNAL_VFX_JSON,
  detectExternalPackageKind,
} from '../utils/externalImporter';
import { apiFetch } from '../utils/apiClient';

interface ExternalImportModalProps {
  activeFolderName: string;
  onImportMapPackage: (pkg: ExternalMapPackage, assetUrl?: string, signature?: string) => Promise<void> | void;
  onImportVfxPackage: (pkg: ExternalVfxSkillPackage, assetUrl?: string, signature?: string) => Promise<void> | void;
  onClose: () => void;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

export const ExternalImportModal: React.FC<ExternalImportModalProps> = ({
  activeFolderName,
  onImportMapPackage,
  onImportVfxPackage,
  onClose,
}) => {
  const [tab, setTab] = useState<'import' | 'contract'>('import');
  const [jsonContent, setJsonContent] = useState<string>(SAMPLE_EXTERNAL_MAP_JSON);
  const [jsonFileName, setJsonFileName] = useState<string>('crimson_crypt.map.json');
  const [pngFile, setPngFile] = useState<File | null>(null);
  const [pngPreviewUrl, setPngPreviewUrl] = useState<string | null>(null);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<'map' | 'vfx' | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const inspection = useMemo(() => detectExternalPackageKind(jsonContent), [jsonContent]);

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setErrorMsg(null);
    for (const f of Array.from(files)) {
      const lower = f.name.toLowerCase();
      if (lower.endsWith('.json')) {
        const text = await f.text();
        setJsonContent(text);
        setJsonFileName(f.name);
      } else if (lower.endsWith('.png')) {
        setPngFile(f);
        const dataUrl = await readFileAsBase64(f);
        setPngPreviewUrl(dataUrl);
      } else if (lower.endsWith('.wav') || lower.endsWith('.ogg') || lower.endsWith('.mp3')) {
        setAudioFile(f);
      }
    }
  };

  const handleImport = async () => {
    if (inspection.kind === 'Unknown' || !inspection.parsed) {
      setErrorMsg(inspection.error || 'Invalid package JSON.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const pngBase64 = pngFile ? await readFileAsBase64(pngFile) : undefined;
      const audioBase64 = audioFile ? await readFileAsBase64(audioFile) : undefined;

      let updatedPackage = inspection.parsed;
      let assetUrl: string | undefined;
      let signature: string | undefined;

      try {
        const res = await apiFetch(
          `/api/projects/${encodeURIComponent(activeFolderName)}/import-external`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              jsonContent,
              pngBase64,
              audioBase64,
              audioFileName: audioFile?.name,
            }),
          }
        );
        const payload = (await res.json()) as {
          ok: boolean;
          error?: string;
          packageData?: Record<string, unknown>;
          assetUrl?: string;
          signature?: string;
        };
        if (!res.ok || !payload.ok) {
          throw new Error(payload.error || 'Failed to write external asset on server.');
        }
        if (payload.packageData) updatedPackage = payload.packageData;
        assetUrl = payload.assetUrl;
        signature = payload.signature;
      } catch (serverErr) {
        // If server API is unreachable, allow local client import fallback
        if ((serverErr as Error).message.includes('Failed to write') || (serverErr as Error).message.includes('not a valid PNG')) {
          throw serverErr;
        }
      }

      if (inspection.kind === 'ExternalMapPackage') {
        await onImportMapPackage(
          updatedPackage as unknown as ExternalMapPackage,
          assetUrl ?? pngPreviewUrl ?? undefined,
          signature
        );
      } else {
        await onImportVfxPackage(
          updatedPackage as unknown as ExternalVfxSkillPackage,
          assetUrl ?? pngPreviewUrl ?? undefined,
          signature
        );
      }
      onClose();
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const copySample = async (which: 'map' | 'vfx') => {
    const txt = which === 'map' ? SAMPLE_EXTERNAL_MAP_JSON : SAMPLE_EXTERNAL_VFX_JSON;
    await navigator.clipboard.writeText(txt);
    setCopiedKey(which);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-slate-700 bg-[#131B2E] text-xs text-slate-200 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-[#0F172A] px-5 py-3">
          <div className="flex items-center gap-2.5">
            <FolderInput className="h-4 w-4 text-sky-400" />
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                Import External Asset (App Map / App VFX & Skill)
              </h2>
              <p className="text-[11px] text-slate-400">
                Auto-copies .json & .png into <span className="font-mono text-sky-300">projects/{activeFolderName}/</span> and registers Database & Resource Manager
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            title="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 border-b border-slate-800 bg-[#0B1120] px-5 pt-2">
          <button
            onClick={() => setTab('import')}
            className={`border-b-2 px-3 py-1.5 text-xs font-medium transition-colors ${
              tab === 'import'
                ? 'border-sky-400 text-sky-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Import Package (.json + .png)
          </button>
          <button
            onClick={() => setTab('contract')}
            className={`border-b-2 px-3 py-1.5 text-xs font-medium transition-colors ${
              tab === 'contract'
                ? 'border-sky-400 text-sky-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            DATA_CONTRACT.md (JSON Samples)
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {tab === 'import' ? (
            <>
              {/* Dropzone & quick samples */}
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  void handleFilesSelected(e.dataTransfer.files);
                }}
                className="flex flex-col items-center justify-between gap-3 rounded-md border border-dashed border-slate-700 bg-[#0B1120] p-4 sm:flex-row"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded bg-sky-500/10 text-sky-400">
                    <Upload className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="font-medium text-slate-100">
                      Select or Drop <span className="font-mono text-sky-300">.json</span> + companion{' '}
                      <span className="font-mono text-emerald-300">.png</span> (plus optional audio)
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Active JSON: <span className="font-mono text-slate-300">{jsonFileName}</span>
                      {pngFile ? (
                        <span className="ml-2 text-emerald-400">· PNG: {pngFile.name}</span>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept=".json,.png,.wav,.ogg,.mp3"
                    className="hidden"
                    onChange={(e) => void handleFilesSelected(e.target.files)}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="rounded bg-sky-600 px-3 py-1.5 font-medium text-white hover:bg-sky-500"
                  >
                    Browse Files...
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setJsonContent(SAMPLE_EXTERNAL_MAP_JSON);
                      setJsonFileName('crimson_crypt.map.json');
                      setErrorMsg(null);
                    }}
                    className="rounded border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-slate-300 hover:bg-slate-700"
                  >
                    Sample Map
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setJsonContent(SAMPLE_EXTERNAL_VFX_JSON);
                      setJsonFileName('crimson_nova.vfx.json');
                      setErrorMsg(null);
                    }}
                    className="rounded border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-slate-300 hover:bg-slate-700"
                  >
                    Sample VFX/Skill
                  </button>
                </div>
              </div>

              {/* Live Inspection Summary */}
              <div className="grid gap-3 md:grid-cols-3">
                <div className="md:col-span-2 rounded-md border border-slate-800 bg-[#0F172A] p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Contract Inspection
                    </span>
                    {inspection.kind === 'ExternalMapPackage' ? (
                      <span className="flex items-center gap-1 rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[11px] text-emerald-300">
                        <Layers className="h-3 w-3" /> ExternalMapPackage
                      </span>
                    ) : inspection.kind === 'ExternalVfxSkillPackage' ? (
                      <span className="flex items-center gap-1 rounded bg-amber-500/15 px-2 py-0.5 font-mono text-[11px] text-amber-300">
                        <Sparkles className="h-3 w-3" /> ExternalVfxSkillPackage
                      </span>
                    ) : (
                      <span className="rounded bg-red-500/15 px-2 py-0.5 font-mono text-[11px] text-red-300">
                        Invalid Contract
                      </span>
                    )}
                  </div>

                  {inspection.kind === 'ExternalMapPackage' && inspection.parsed && (
                    <div className="space-y-1 text-[11px] text-slate-300">
                      <div>
                        Map: <strong className="text-white">{String(inspection.parsed.mapName || inspection.parsed.mapId)}</strong>{' '}
                        (<span className="font-mono">{String(inspection.parsed.mapId)}</span>)
                      </div>
                      <div>
                        Grid:{' '}
                        <span className="font-mono text-sky-300">
                          {String(inspection.parsed.gridWidth)}x{String(inspection.parsed.gridHeight)} ({String(inspection.parsed.tileSize)}px)
                        </span>{' '}
                        · Layers: {Array.isArray(inspection.parsed.layers) ? inspection.parsed.layers.length : 0} · Spawns:{' '}
                        {Array.isArray(inspection.parsed.spawns) ? inspection.parsed.spawns.length : 0} · Colliders:{' '}
                        {Array.isArray(inspection.parsed.colliders) ? inspection.parsed.colliders.length : 0}
                      </div>
                      <div className="font-mono text-[10px] text-slate-400">
                        Target: data/maps/{String(inspection.parsed.mapId || 'ext_map')}.json + assets/tilesets/{String(inspection.parsed.mapId || 'ext_map')}_tileset.png
                      </div>
                    </div>
                  )}

                  {inspection.kind === 'ExternalVfxSkillPackage' && inspection.parsed && (
                    <div className="space-y-1 text-[11px] text-slate-300">
                      <div>
                        Skill: <strong className="text-white">{String(inspection.parsed.skillName || inspection.parsed.skillId)}</strong>{' '}
                        (<span className="font-mono">{String(inspection.parsed.skillId)}</span>)
                      </div>
                      <div>
                        Element: <span className="text-amber-300">{String(inspection.parsed.element || 'Fire')}</span> · MP:{' '}
                        {String(inspection.parsed.mpCost ?? 0)} · Cooldown: {String(inspection.parsed.cooldownSeconds ?? 1)}s
                      </div>
                      <div className="font-mono text-[10px] text-slate-400">
                        Target: data/vfx/{String(inspection.parsed.skillId || 'vfx_skill')}.vfx.json + assets/vfx/{String(inspection.parsed.skillId || 'vfx_skill')}_vfx.png
                      </div>
                    </div>
                  )}

                  {inspection.kind === 'Unknown' && (
                    <div className="text-[11px] text-red-400">{inspection.error}</div>
                  )}
                </div>

                {/* Companion PNG preview */}
                <div className="flex flex-col items-center justify-center rounded-md border border-slate-800 bg-[#0B1120] p-3">
                  {pngPreviewUrl ? (
                    <>
                      <img
                        src={pngPreviewUrl}
                        alt="Companion PNG preview"
                        className="max-h-20 max-w-full rounded border border-slate-700 object-contain"
                      />
                      <span className="mt-1.5 truncate max-w-full font-mono text-[10px] text-emerald-400">
                        {pngFile?.name}
                      </span>
                    </>
                  ) : (
                    <div className="flex flex-col items-center text-center text-slate-500">
                      <ImageIcon className="mb-1 h-6 w-6 opacity-60" />
                      <span className="text-[10px]">
                        Optional PNG sheet
                        <br />
                        (Tileset / VFX Frames)
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Editable JSON preview */}
              <div>
                <div className="mb-1 flex items-center justify-between text-[11px] text-slate-400">
                  <span className="flex items-center gap-1.5">
                    <FileCode2 className="h-3.5 w-3.5 text-slate-400" />
                    JSON Package Payload (Editable)
                  </span>
                  <span className="font-mono text-[10px] text-slate-500">
                    {jsonContent.length.toLocaleString()} chars
                  </span>
                </div>
                <textarea
                  value={jsonContent}
                  onChange={(e) => setJsonContent(e.target.value)}
                  rows={10}
                  spellCheck={false}
                  className="w-full rounded-md border border-slate-800 bg-[#0B1120] p-3 font-mono text-[11px] text-slate-200 focus:border-sky-500 focus:outline-none"
                />
              </div>

              {errorMsg && (
                <div className="rounded border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                  {errorMsg}
                </div>
              )}
            </>
          ) : (
            <div className="space-y-4">
              <div className="rounded-md border border-slate-800 bg-[#0F172A] p-3 text-[11px] text-slate-300">
                Copy these exact JSON contracts into your external <strong>App Map Editor</strong> and{' '}
                <strong>App VFX & Skill Editor</strong>. Stored in workspace root as{' '}
                <span className="font-mono text-sky-300">DATA_CONTRACT.md</span>.
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-emerald-300">1. ExternalMapPackage (App Map Editor)</h3>
                  <button
                    onClick={() => void copySample('map')}
                    className="flex items-center gap-1.5 rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-slate-700"
                  >
                    {copiedKey === 'map' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                    {copiedKey === 'map' ? 'Copied' : 'Copy JSON'}
                  </button>
                </div>
                <pre className="max-h-56 overflow-auto rounded-md border border-slate-800 bg-[#0B1120] p-3 font-mono text-[11px] text-slate-300">
                  {SAMPLE_EXTERNAL_MAP_JSON}
                </pre>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-amber-300">2. ExternalVfxSkillPackage (App VFX & Skill Editor)</h3>
                  <button
                    onClick={() => void copySample('vfx')}
                    className="flex items-center gap-1.5 rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-slate-700"
                  >
                    {copiedKey === 'vfx' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                    {copiedKey === 'vfx' ? 'Copied' : 'Copy JSON'}
                  </button>
                </div>
                <pre className="max-h-56 overflow-auto rounded-md border border-slate-800 bg-[#0B1120] p-3 font-mono text-[11px] text-slate-300">
                  {SAMPLE_EXTERNAL_VFX_JSON}
                </pre>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-800 bg-[#0F172A] px-5 py-3">
          <button
            onClick={onClose}
            className="rounded border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
          >
            Cancel
          </button>
          {tab === 'import' && (
            <button
              disabled={submitting || inspection.kind === 'Unknown'}
              onClick={() => void handleImport()}
              className="flex items-center gap-1.5 rounded bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-45"
            >
              <FolderInput className="h-3.5 w-3.5" />
              {submitting ? 'Importing...' : 'Import into Project'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
