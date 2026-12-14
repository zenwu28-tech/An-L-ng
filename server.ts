import express, { NextFunction, Request, Response } from 'express';
import { execFile, spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST?.trim() || '127.0.0.1';
const PROJECTS_BASE_DIR = path.resolve(process.cwd(), 'projects');
const FOLDER_RE = /^[a-zA-Z0-9_-]{1,64}$/;
const ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;
const SLOT_INDEX_RE = /^[0-7]$/;
const MAX_SAVE_PAYLOAD_BYTES = 2 * 1024 * 1024;

// Server-side ephemeral secret unless explicitly configured via env (never hardcoded).
const SERVER_API_SECRET =
  process.env.MAKERFORGE_API_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const PRECONFIGURED_SATELLITE_TOKEN = process.env.MAKERFORGE_SATELLITE_TOKEN?.trim() || '';

interface ApiSessionRecord {
  sessionId: string;
  tokenHash: string;
  clientName: string;
  kind: 'studio' | 'satellite';
  createdAt: number;
  expiresAt: number;
}

interface PairingCodeRecord {
  codeHash: string;
  createdBySessionId: string;
  expiresAt: number;
  used: boolean;
}

const activeSessions = new Map<string, ApiSessionRecord>();
const activePairingCodes = new Map<string, PairingCodeRecord>();

function hashSecretValue(raw: string): string {
  return crypto.createHmac('sha256', SERVER_API_SECRET).update(raw).digest('hex');
}

function constantTimeMatchHex(aHex: string, bHex: string): boolean {
  const aBuf = Buffer.from(aHex, 'utf8');
  const bBuf = Buffer.from(bHex, 'utf8');
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

function buildAllowedOrigins(): Set<string> {
  const origins = new Set<string>([
    `http://localhost:${PORT}`,
    `http://127.0.0.1:${PORT}`,
    `http://[::1]:${PORT}`,
  ]);
  const appUrl = process.env.APP_URL?.trim();
  if (appUrl) {
    try {
      origins.add(new URL(appUrl).origin);
    } catch {
      // Ignore malformed APP_URL
    }
  }
  const extra = process.env.ALLOWED_ORIGINS?.trim();
  if (extra) {
    for (const part of extra.split(',')) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      try {
        origins.add(new URL(trimmed).origin);
      } catch {
        // Ignore invalid origin entry
      }
    }
  }
  return origins;
}

function isLoopbackIp(ip: string | undefined): boolean {
  if (!ip) return false;
  return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
}

function pruneExpiredAuthState(): void {
  const now = Date.now();
  for (const [k, s] of activeSessions.entries()) {
    if (s.expiresAt <= now) activeSessions.delete(k);
  }
  for (const [k, p] of activePairingCodes.entries()) {
    if (p.used || p.expiresAt <= now) activePairingCodes.delete(k);
  }
}

function issueApiSession(clientName: string, kind: 'studio' | 'satellite', ttlMs: number): {
  token: string;
  record: ApiSessionRecord;
} {
  pruneExpiredAuthState();
  const token = `mf2d_${crypto.randomBytes(32).toString('base64url')}`;
  const tokenHash = hashSecretValue(token);
  const now = Date.now();
  const record: ApiSessionRecord = {
    sessionId: `ses_${crypto.randomBytes(8).toString('hex')}`,
    tokenHash,
    clientName: clientName.slice(0, 80) || (kind === 'studio' ? 'Web Studio' : 'Satellite App'),
    kind,
    createdAt: now,
    expiresAt: now + ttlMs,
  };
  activeSessions.set(tokenHash, record);
  return { token, record };
}

function verifyBearerFromRequest(req: Request): ApiSessionRecord | null {
  pruneExpiredAuthState();
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const presented = authHeader.slice('Bearer '.length).trim();
  if (!presented) return null;

  if (PRECONFIGURED_SATELLITE_TOKEN) {
    const expectedHash = hashSecretValue(PRECONFIGURED_SATELLITE_TOKEN);
    const presentedHash = hashSecretValue(presented);
    if (constantTimeMatchHex(presentedHash, expectedHash)) {
      return {
        sessionId: 'env_satellite',
        tokenHash: expectedHash,
        clientName: 'Configured Satellite Runner',
        kind: 'satellite',
        createdAt: Date.now(),
        expiresAt: Date.now() + 86400_000,
      };
    }
  }

  const candidateHash = hashSecretValue(presented);
  for (const [storedHash, rec] of activeSessions.entries()) {
    if (constantTimeMatchHex(candidateHash, storedHash) && rec.expiresAt > Date.now()) {
      return rec;
    }
  }
  return null;
}

type AuthenticatedRequest = Request & { apiSession?: ApiSessionRecord };

function requireApiAuth(req: Request, res: Response, next: NextFunction): void {
  const session = verifyBearerFromRequest(req);
  if (!session) {
    res.status(401).json({
      ok: false,
      error: 'Authentication required. Acquire a session token or pair via /api/auth/pair.',
    });
    return;
  }
  (req as AuthenticatedRequest).apiSession = session;
  next();
}

const CANONICAL_SUBDIRS = [
  'data',
  'data/maps',
  'data/vfx',
  'data/behaviors',
  'data/database',
  'data/tilesets',
  'data/cutscenes',
  'data/skills',
  'saves',
  'assets',
  'assets/icons',
  'assets/sprites',
  'assets/tilesets',
  'assets/vfx',
  'assets/audio',
  'assets/audio/bgm',
  'assets/audio/bgs',
  'assets/audio/sfx',
  'assets/pictures',
  'img',
  'img/tilesets',
  'img/characters',
  'img/animations',
  'img/system',
  'img/pictures',
  'res',
  'plugins',
];

function sanitizeFolderName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!FOLDER_RE.test(trimmed) || trimmed === '.' || trimmed === '..') return null;
  return trimmed;
}

function sanitizeSlug(raw: unknown, fallback = 'MyProject'): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/^[_-]+|[_-]+$/g, '')
    .slice(0, 64);
  if (!cleaned || cleaned === '.' || cleaned === '..') return fallback;
  return cleaned;
}

function sanitizeId(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  return ID_RE.test(cleaned) ? cleaned : fallback;
}

function resolveSafeInDir(baseDir: string, ...segments: string[]): string | null {
  const baseFull = path.resolve(baseDir);
  const candidate = path.resolve(baseFull, ...segments);
  if (candidate !== baseFull && !candidate.startsWith(baseFull + path.sep)) {
    return null;
  }
  return candidate;
}

function resolveExistingProjectDir(folderName: string): string | null {
  const validFolder = sanitizeFolderName(folderName);
  if (!validFolder) return null;
  const baseReal = fs.existsSync(PROJECTS_BASE_DIR)
    ? fs.realpathSync(PROJECTS_BASE_DIR)
    : PROJECTS_BASE_DIR;
  const candidate = resolveSafeInDir(baseReal, validFolder);
  if (!candidate || !fs.existsSync(candidate)) return null;
  const realCandidate = fs.realpathSync(candidate);
  if (!realCandidate.startsWith(baseReal + path.sep)) return null;
  return realCandidate;
}

function ensureProjectFolderTree(projectDir: string): void {
  fs.mkdirSync(projectDir, { recursive: true });
  for (const rel of CANONICAL_SUBDIRS) {
    const sub = resolveSafeInDir(projectDir, rel);
    if (sub) fs.mkdirSync(sub, { recursive: true });
  }
}

function writeStarterWavIfMissing(
  targetPath: string,
  durationSec: number,
  freqStart: number,
  freqEnd: number,
  waveform: string,
  gain: number
): void {
  if (fs.existsSync(targetPath)) return;
  const sampleRate = 22050;
  const totalSamples = Math.max(1, Math.floor(sampleRate * durationSec));
  const dataSize = totalSamples * 2;
  const buf = Buffer.alloc(44 + dataSize);

  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8, 'ascii');
  buf.write('fmt ', 12, 'ascii');
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36, 'ascii');
  buf.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const u = i / totalSamples;
    const isLooping =
      waveform.startsWith('chords_') || waveform === 'wind' || waveform === 'cavern_amb';
    let env = 1;
    if (isLooping) {
      if (u < 0.08) env = u / 0.08;
      else if (u > 0.92) env = (1 - u) / 0.08;
    } else {
      env = Math.pow(1 - u, 1.4);
    }

    const freq = freqStart + (freqEnd - freqStart) * u;
    let sample = 0;
    if (waveform === 'chords_forest') {
      const notes = [220, 261.63, 329.63, 293.66];
      const f = notes[Math.floor(u * 4) % 4];
      sample =
        0.55 * Math.sin(2 * Math.PI * f * t) +
        0.3 * Math.sin(2 * Math.PI * f * 1.5 * t) +
        0.15 * Math.sin(2 * Math.PI * f * 0.5 * t);
    } else if (waveform === 'chords_cavern') {
      const notes = [146.83, 174.61, 164.81, 130.81];
      const f = notes[Math.floor(u * 4) % 4];
      sample = 0.6 * Math.sin(2 * Math.PI * f * t) + 0.25 * Math.sin(2 * Math.PI * f * 1.189 * t);
    } else if (waveform === 'chords_title') {
      const notes = [261.63, 329.63, 392.0, 349.23];
      const f = notes[Math.floor(u * 4) % 4];
      sample =
        0.5 * Math.sin(2 * Math.PI * f * t) +
        0.35 * Math.sin(2 * Math.PI * f * 1.25 * t) +
        0.15 * Math.sin(2 * Math.PI * f * 2 * t);
    } else if (waveform === 'wind') {
      const mod = 0.5 + 0.5 * Math.sin(2 * Math.PI * 0.6 * t);
      const noise = Math.sin(i * 12.9898) * 0.45;
      sample = noise * mod + 0.35 * Math.sin(2 * Math.PI * 115 * t) * mod;
    } else if (waveform === 'cavern_amb') {
      const noise = Math.sin(i * 78.233) * 0.2;
      const dripEnv = u > 0.45 && u < 0.6 ? Math.sin(((u - 0.45) / 0.15) * Math.PI) : 0;
      sample = noise + Math.sin(2 * Math.PI * 980 * t) * dripEnv * 0.7 + 0.25 * Math.sin(2 * Math.PI * 82 * t);
    } else if (waveform === 'saw') {
      sample = 2 * ((t * freq) % 1) - 1;
    } else if (waveform === 'tri') {
      sample = 1 - 4 * Math.abs(((t * freq) % 1) - 0.5);
    } else if (waveform === 'fire') {
      sample = Math.sin(i * 43.17) * 0.4 + 0.6 * Math.sin(2 * Math.PI * freq * t);
    } else if (waveform === 'chime') {
      sample = 0.65 * Math.sin(2 * Math.PI * freq * t) + 0.35 * Math.sin(2 * Math.PI * freq * 1.5 * t);
    } else if (waveform === 'impact') {
      const punch = Math.sin(2 * Math.PI * freq * t) * Math.exp(-u * 6);
      const grit = Math.sin(i * 91.7) * 0.45 * Math.exp(-u * 10);
      sample = 0.7 * punch + grit;
    } else if (waveform === 'roar') {
      const growl = Math.sin(2 * Math.PI * freq * t) + 0.5 * Math.sin(2 * Math.PI * freq * 0.5 * t);
      const rasp = Math.sin(i * 27.31) * 0.35;
      sample = 0.65 * growl + rasp;
    } else {
      sample = Math.sin(2 * Math.PI * freq * t);
    }

    const clamped = Math.max(-1, Math.min(1, sample * env * gain));
    buf.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }

  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  fs.writeFileSync(targetPath, buf);
}

function seedStarterAudioAssets(projectDir: string): void {
  ensureProjectFolderTree(projectDir);
  writeStarterWavIfMissing(path.join(projectDir, 'assets/audio/bgm/forest_theme.wav'), 4.0, 220, 220, 'chords_forest', 0.24);
  writeStarterWavIfMissing(path.join(projectDir, 'assets/audio/bgm/cavern_depths.wav'), 4.0, 146.83, 146.83, 'chords_cavern', 0.24);
  writeStarterWavIfMissing(path.join(projectDir, 'assets/audio/bgm/title_theme.wav'), 4.0, 261.63, 261.63, 'chords_title', 0.24);
  writeStarterWavIfMissing(path.join(projectDir, 'assets/audio/bgs/forest_wind.wav'), 2.5, 110, 110, 'wind', 0.16);
  writeStarterWavIfMissing(path.join(projectDir, 'assets/audio/bgs/cavern_drip.wav'), 2.5, 92, 92, 'cavern_amb', 0.16);
  writeStarterWavIfMissing(path.join(projectDir, 'assets/audio/sfx/heal.wav'), 0.28, 523.25, 1046.5, 'sine', 0.35);
  writeStarterWavIfMissing(path.join(projectDir, 'assets/audio/sfx/chest_open.wav'), 0.32, 440, 880, 'chime', 0.35);
  writeStarterWavIfMissing(path.join(projectDir, 'assets/audio/sfx/slash.wav'), 0.18, 420, 110, 'saw', 0.32);
  writeStarterWavIfMissing(path.join(projectDir, 'assets/audio/sfx/dash.wav'), 0.16, 240, 680, 'tri', 0.32);
  writeStarterWavIfMissing(path.join(projectDir, 'assets/audio/sfx/fire_cast.wav'), 0.26, 320, 160, 'fire', 0.34);
  writeStarterWavIfMissing(path.join(projectDir, 'assets/audio/sfx/fireball.wav'), 0.28, 360, 140, 'fire', 0.35);
  writeStarterWavIfMissing(path.join(projectDir, 'assets/audio/sfx/hit.wav'), 0.16, 175, 65, 'impact', 0.36);
  writeStarterWavIfMissing(path.join(projectDir, 'assets/audio/sfx/coin.wav'), 0.22, 987.77, 1318.51, 'chime', 0.33);
  writeStarterWavIfMissing(path.join(projectDir, 'assets/audio/sfx/roar.wav'), 0.45, 130, 72, 'roar', 0.36);
  writeStarterWavIfMissing(path.join(projectDir, 'assets/audio/sfx/chime.wav'), 0.24, 659.25, 987.77, 'chime', 0.32);
}

function listProjectAudioFiles(projectDir: string) {
  const files: Array<{ relativePath: string; category: 'bgm' | 'bgs' | 'sfx'; fileName: string; sizeBytes: number }> = [];
  for (const category of ['bgm', 'bgs', 'sfx'] as const) {
    const dir = resolveSafeInDir(projectDir, 'assets', 'audio', category);
    if (!dir || !fs.existsSync(dir)) continue;
    for (const fileName of fs.readdirSync(dir).sort()) {
      if (!/\.(wav|ogg|mp3)$/i.test(fileName)) continue;
      const full = path.join(dir, fileName);
      const st = fs.statSync(full);
      if (st.isFile()) {
        files.push({
          relativePath: `assets/audio/${category}/${fileName}`,
          category,
          fileName,
          sizeBytes: st.size,
        });
      }
    }
  }
  return files;
}

function writeJsonSafe(targetPath: string, data: unknown): void {
  const parent = path.dirname(targetPath);
  fs.mkdirSync(parent, { recursive: true });
  fs.writeFileSync(targetPath, JSON.stringify(data, null, 2), 'utf-8');
}

function readJsonSafe<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const stat = fs.statSync(filePath);
    if (stat.size > 4 * 1024 * 1024) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf-8')) as T;
  } catch {
    return fallback;
  }
}

function buildFolderTree(projectDir: string, maxEntries = 80): string[] {
  const rootName = path.basename(projectDir);
  const entries: string[] = [`${rootName}/`];
  const collected: string[] = [];

  const walk = (dir: string) => {
    const items = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const item of items) {
      const full = path.join(dir, item.name);
      const rel = path.relative(projectDir, full).replace(/\\/g, '/');
      if (item.isDirectory()) {
        collected.push(`  ${rel}/`);
        walk(full);
      } else {
        collected.push(`  ${rel}`);
      }
    }
  };

  if (fs.existsSync(projectDir)) walk(projectDir);
  return entries.concat(collected.slice(0, maxEntries));
}

function copyDirRecursive(srcDir: string, dstDir: string): void {
  if (!fs.existsSync(srcDir)) return;
  fs.mkdirSync(dstDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const src = path.join(srcDir, entry.name);
    const dst = path.join(dstDir, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(src, dst);
    } else {
      fs.copyFileSync(src, dst);
    }
  }
}

interface IncomingProjectState {
  schemaVersion?: number;
  projectName?: string;
  activeMapId?: string;
  maps?: Array<{ id?: string; width?: number; height?: number; tileSize?: number }>;
  behaviors?: Record<string, { behaviorId?: string }>;
  commonEvents?: unknown[];
  jsonScripts?: Array<{ id?: string; scriptId?: string; name?: string; path?: string; filePath?: string; commands?: unknown[]; parametersHint?: string[] }>;
  database?: unknown;
  systemUi?: unknown;
  gameSystem?: unknown;
  tilesets?: Array<{ id?: string }>;
  termTypes?: unknown;
  sprites?: unknown[];
  iconSheet?: unknown;
  clips?: unknown[];
  dashPlugin?: unknown;
  pluginsConfig?: unknown;
  particleSystem?: unknown;
  localization?: unknown;
}

function persistProjectState(projectDir: string, folderName: string, state: IncomingProjectState): void {
  ensureProjectFolderTree(projectDir);
  seedStarterAudioAssets(projectDir);

  const firstMap = state.maps?.[0];
  const manifest = {
    schemaVersion: typeof state.schemaVersion === 'number' ? state.schemaVersion : 2,
    name: typeof state.projectName === 'string' && state.projectName.trim() ? state.projectName.trim() : folderName,
    folderName,
    activeMapId: state.activeMapId || firstMap?.id || 'map_01',
    baseWidth: (firstMap?.width ?? 25) * (firstMap?.tileSize ?? 32),
    baseHeight: (firstMap?.height ?? 17) * (firstMap?.tileSize ?? 32),
    tileSize: firstMap?.tileSize ?? 32,
    startMapId: firstMap?.id || 'map_01',
    updatedAt: new Date().toISOString(),
  };
  const manifestPath = resolveSafeInDir(projectDir, 'project.json');
  if (manifestPath) writeJsonSafe(manifestPath, manifest);

  // Maps -> data/maps/<id>.json (preserve *.external.json packages)
  const mapsDir = resolveSafeInDir(projectDir, 'data', 'maps');
  if (mapsDir && Array.isArray(state.maps)) {
    for (const oldFile of fs.readdirSync(mapsDir)) {
      if (oldFile.endsWith('.json') && !oldFile.endsWith('.external.json')) {
        fs.unlinkSync(path.join(mapsDir, oldFile));
      }
    }
    for (const m of state.maps) {
      const safeMapId = sanitizeId(m.id, 'map_01');
      const mapPath = resolveSafeInDir(mapsDir, `${safeMapId}.json`);
      if (mapPath) writeJsonSafe(mapPath, m);
    }
  }

  // Behaviors -> data/behaviors/<behaviorId>.json
  const behaviorsDir = resolveSafeInDir(projectDir, 'data', 'behaviors');
  if (behaviorsDir && state.behaviors && typeof state.behaviors === 'object') {
    for (const oldFile of fs.readdirSync(behaviorsDir)) {
      if (oldFile.endsWith('.json')) fs.unlinkSync(path.join(behaviorsDir, oldFile));
    }
    for (const [key, b] of Object.entries(state.behaviors)) {
      const safeId = sanitizeId(b?.behaviorId || key, 'behavior_entry');
      const bPath = resolveSafeInDir(behaviorsDir, `${safeId}.json`);
      if (bPath) writeJsonSafe(bPath, b);
    }
  }

  // Core data JSONs (sync HUD config across game_system.json and system_ui.json)
  const writeDataFile = (rel: string, payload: unknown) => {
    if (payload === undefined) return;
    const p = resolveSafeInDir(projectDir, rel);
    if (p) writeJsonSafe(p, payload);
  };

  const gameSystemPayload =
    state.gameSystem && typeof state.gameSystem === 'object' && !Array.isArray(state.gameSystem)
      ? { ...(state.gameSystem as Record<string, unknown>) }
      : undefined;
  const systemUiPayload =
    state.systemUi && typeof state.systemUi === 'object' && !Array.isArray(state.systemUi)
      ? { ...(state.systemUi as Record<string, unknown>) }
      : undefined;

  const syncedHud = gameSystemPayload?.hud ?? systemUiPayload?.hud;
  if (syncedHud !== undefined) {
    if (gameSystemPayload && gameSystemPayload.hud === undefined) {
      gameSystemPayload.hud = syncedHud;
    }
    if (systemUiPayload) {
      systemUiPayload.hud = syncedHud;
    }
  }

  writeDataFile('data/database/custom_database.json', state.database);
  writeDataFile('data/common_events.json', state.commonEvents);
  writeDataFile('data/game_system.json', gameSystemPayload ?? state.gameSystem);
  writeDataFile('data/system_ui.json', systemUiPayload ?? state.systemUi);
  writeDataFile('data/term_types.json', state.termTypes);
  writeDataFile('data/sprites2d.json', state.sprites);
  writeDataFile('assets/icons/iconset.meta.json', state.iconSheet);
  writeDataFile('assets/sprites/hero_sheet.meta.json', state.clips);
  writeDataFile('plugins/DashAbilityPlugin.json', state.dashPlugin);
  writeDataFile('data/plugins_config.json', state.pluginsConfig);
  writeDataFile('data/particles.json', state.particleSystem);
  writeDataFile('data/localization.json', state.localization);

  // Tilesets -> data/tilesets/<id>.tileset.json
  const tilesetsDir = resolveSafeInDir(projectDir, 'data', 'tilesets');
  if (tilesetsDir && Array.isArray(state.tilesets)) {
    for (const oldFile of fs.readdirSync(tilesetsDir)) {
      if (oldFile.endsWith('.json')) fs.unlinkSync(path.join(tilesetsDir, oldFile));
    }
    for (const ts of state.tilesets) {
      const safeTsId = sanitizeId(ts.id, 'tileset_forest');
      const tsPath = resolveSafeInDir(tilesetsDir, `${safeTsId}.tileset.json`);
      if (tsPath) writeJsonSafe(tsPath, ts);
    }
  }

  // JsonScripts (Cutscenes & Skills) -> strictly inside data/*.json
  const dataRoot = resolveSafeInDir(projectDir, 'data');
  if (dataRoot && Array.isArray(state.jsonScripts)) {
    for (const script of state.jsonScripts) {
      const rawRel =
        typeof script.filePath === 'string' && script.filePath.trim()
          ? script.filePath
          : typeof script.path === 'string'
            ? script.path
            : '';
      if (!rawRel) continue;
      const cleanRel = rawRel.trim().replace(/\\/g, '/');
      if (!cleanRel.startsWith('data/') || !cleanRel.endsWith('.json')) continue;
      const targetScript = resolveSafeInDir(projectDir, cleanRel);
      if (targetScript && targetScript.startsWith(dataRoot + path.sep)) {
        writeJsonSafe(targetScript, script);
      }
    }
  }
}

function loadProjectStateFromDir(projectDir: string) {
  const folderName = path.basename(projectDir);
  const manifest = readJsonSafe<{ name?: string; activeMapId?: string; updatedAt?: string }>(
    path.join(projectDir, 'project.json'),
    { name: folderName }
  );

  const mapsDir = path.join(projectDir, 'data', 'maps');
  const maps: unknown[] = [];
  if (fs.existsSync(mapsDir)) {
    for (const file of fs.readdirSync(mapsDir).sort()) {
      if (file.endsWith('.json') && !file.endsWith('.external.json')) {
        maps.push(readJsonSafe(path.join(mapsDir, file), null));
      }
    }
  }

  const vfxDir = path.join(projectDir, 'data', 'vfx');
  const vfxPackages: unknown[] = [];
  if (fs.existsSync(vfxDir)) {
    for (const file of fs.readdirSync(vfxDir).sort()) {
      if (file.endsWith('.json')) {
        vfxPackages.push(readJsonSafe(path.join(vfxDir, file), null));
      }
    }
  }

  const behaviorsDir = path.join(projectDir, 'data', 'behaviors');
  const behaviors: Record<string, unknown> = {};
  if (fs.existsSync(behaviorsDir)) {
    for (const file of fs.readdirSync(behaviorsDir).sort()) {
      if (file.endsWith('.json')) {
        const b = readJsonSafe<{ behaviorId?: string } | null>(path.join(behaviorsDir, file), null);
        if (b) {
          const id = b.behaviorId || file.replace(/\.json$/, '');
          behaviors[id] = b;
        }
      }
    }
  }

  const tilesetsDir = path.join(projectDir, 'data', 'tilesets');
  const tilesets: unknown[] = [];
  if (fs.existsSync(tilesetsDir)) {
    for (const file of fs.readdirSync(tilesetsDir).sort()) {
      if (file.endsWith('.json')) {
        tilesets.push(readJsonSafe(path.join(tilesetsDir, file), null));
      }
    }
  }

  const jsonScripts: unknown[] = [];
  for (const sub of ['cutscenes', 'skills']) {
    const subDir = path.join(projectDir, 'data', sub);
    if (fs.existsSync(subDir)) {
      for (const file of fs.readdirSync(subDir).sort()) {
        if (file.endsWith('.json')) {
          const parsed = readJsonSafe<Record<string, unknown> | null>(path.join(subDir, file), null);
          if (parsed) {
            const rel = `data/${sub}/${file}`;
            if (!parsed.path) parsed.path = rel;
            if (!parsed.filePath) parsed.filePath = rel;
            jsonScripts.push(parsed);
          }
        }
      }
    }
  }

  const rawGameSystem = readJsonSafe<Record<string, unknown> | null>(
    path.join(projectDir, 'data', 'game_system.json'),
    null
  );
  const rawSystemUi = readJsonSafe<Record<string, unknown> | null>(
    path.join(projectDir, 'data', 'system_ui.json'),
    null
  );
  const syncedHud = rawGameSystem?.hud ?? rawSystemUi?.hud;
  const gameSystem =
    rawGameSystem && syncedHud !== undefined && rawGameSystem.hud === undefined
      ? { ...rawGameSystem, hud: syncedHud }
      : rawGameSystem;
  const systemUi =
    rawSystemUi && syncedHud !== undefined && rawSystemUi.hud === undefined
      ? { ...rawSystemUi, hud: syncedHud }
      : rawSystemUi;

  const manifestTyped = manifest as {
    schemaVersion?: number;
    name?: string;
    activeMapId?: string;
    updatedAt?: string;
  };
  return {
    schemaVersion: typeof manifestTyped.schemaVersion === 'number' ? manifestTyped.schemaVersion : 1,
    folderName,
    folderPath: `projects/${folderName}`,
    projectName: manifestTyped.name || folderName,
    activeMapId: manifestTyped.activeMapId,
    maps: maps.filter(Boolean),
    behaviors,
    commonEvents: readJsonSafe(path.join(projectDir, 'data', 'common_events.json'), []),
    jsonScripts,
    database: readJsonSafe(path.join(projectDir, 'data', 'database', 'custom_database.json'), null),
    gameSystem,
    systemUi,
    tilesets: tilesets.filter(Boolean),
    termTypes: readJsonSafe(path.join(projectDir, 'data', 'term_types.json'), null),
    sprites: readJsonSafe(path.join(projectDir, 'data', 'sprites2d.json'), null),
    iconSheet: readJsonSafe(path.join(projectDir, 'assets', 'icons', 'iconset.meta.json'), null),
    clips: readJsonSafe(path.join(projectDir, 'assets', 'sprites', 'hero_sheet.meta.json'), null),
    dashPlugin: readJsonSafe(path.join(projectDir, 'plugins', 'DashAbilityPlugin.json'), null),
    pluginsConfig: readJsonSafe(path.join(projectDir, 'data', 'plugins_config.json'), null),
    particleSystem: readJsonSafe(path.join(projectDir, 'data', 'particles.json'), null),
    localization: readJsonSafe(path.join(projectDir, 'data', 'localization.json'), null),
    vfxPackages: vfxPackages.filter(Boolean),
    tree: buildFolderTree(projectDir),
  };
}

function computeFolderSignature(projectDir: string): { signature: string; files: Array<{ path: string; mtimeMs: number }> } {
  const files: Array<{ path: string; mtimeMs: number }> = [];
  const walk = (sub: string) => {
    const startDir = resolveSafeInDir(projectDir, sub);
    if (!startDir || !fs.existsSync(startDir)) return;
    const visit = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          visit(full);
        } else if (/\.(json|png|wav|ogg|mp3)$/i.test(entry.name)) {
          const st = fs.statSync(full);
          const rel = path.relative(projectDir, full).replace(/\\/g, '/');
          files.push({ path: rel, mtimeMs: Math.round(st.mtimeMs) });
        }
      }
    };
    visit(startDir);
  };
  walk('data');
  walk('assets');
  const signature = files.map((f) => `${f.path}:${f.mtimeMs}`).join('|');
  return { signature, files };
}

function decodeBase64Payload(raw: string, maxBytes: number): Buffer | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const cleaned = raw.replace(/^data:[^;]+;base64,/, '').trim();
  const buf = Buffer.from(cleaned, 'base64');
  if (buf.length === 0 || buf.length > maxBytes) return null;
  return buf;
}

function isValidPngBuffer(buf: Buffer): boolean {
  if (buf.length < 8) return false;
  return (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  );
}

function isValidImageBuffer(buf: Buffer, ext: string): boolean {
  if (ext === '.png') return isValidPngBuffer(buf);
  if (ext === '.jpg' || ext === '.jpeg') {
    return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (ext === '.webp') {
    return (
      buf.length >= 12 &&
      buf.toString('ascii', 0, 4) === 'RIFF' &&
      buf.toString('ascii', 8, 12) === 'WEBP'
    );
  }
  return false;
}

async function startServer() {
  fs.mkdirSync(PROJECTS_BASE_DIR, { recursive: true });

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16mb' }));

  const allowedOrigins = buildAllowedOrigins();

  // Strict CORS allowlist for /api/* (never substitutes for authentication)
  app.use('/api', (req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      let originMatched = allowedOrigins.has(origin);
      if (!originMatched) {
        try {
          const parsed = new URL(origin);
          if (
            (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') &&
            (parsed.port === String(PORT) || parsed.port === '')
          ) {
            originMatched = true;
          }
        } catch {
          originMatched = false;
        }
      }
      if (!originMatched) {
        res.status(403).json({ ok: false, error: 'Blocked by strict API origin policy.' });
        return;
      }
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-MakerForge-Client');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Same-origin Web Studio handshake to acquire an ephemeral in-memory Bearer token
  app.post('/api/auth/handshake', (req, res) => {
    const clientHeader = req.headers['x-makerforge-client'];
    if (clientHeader !== 'web-studio') {
      return res.status(403).json({ ok: false, error: 'Missing required studio handshake header.' });
    }
    const secFetchSite = String(req.headers['sec-fetch-site'] || '');
    const origin = String(req.headers.origin || '');
    const remote = req.socket.remoteAddress;
    const isSameOriginOrLocal =
      secFetchSite === 'same-origin' ||
      (origin && allowedOrigins.has(origin)) ||
      isLoopbackIp(remote);

    if (!isSameOriginOrLocal) {
      return res.status(403).json({
        ok: false,
        error: 'External clients must pair with a one-time pairing code at /api/auth/pair.',
      });
    }

    const clientName =
      typeof req.body?.clientName === 'string' && req.body.clientName.trim()
        ? req.body.clientName.trim()
        : 'MakerForge Web Studio';
    const { token, record } = issueApiSession(clientName, 'studio', 8 * 60 * 60 * 1000);
    return res.json({
      ok: true,
      token,
      session: {
        sessionId: record.sessionId,
        clientName: record.clientName,
        kind: record.kind,
        expiresAt: new Date(record.expiresAt).toISOString(),
      },
    });
  });

  // Generate a single-use 5-minute pairing code for satellite tools / native runners
  app.post('/api/auth/pairing-code', requireApiAuth, (req, res) => {
    const session = (req as AuthenticatedRequest).apiSession!;
    if (session.kind !== 'studio') {
      return res.status(403).json({ ok: false, error: 'Only an authenticated Studio session can issue pairing codes.' });
    }
    pruneExpiredAuthState();
    const rawCode = `${crypto.randomBytes(2).toString('hex').toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const codeHash = hashSecretValue(rawCode);
    const expiresAt = Date.now() + 5 * 60 * 1000;
    activePairingCodes.set(codeHash, {
      codeHash,
      createdBySessionId: session.sessionId,
      expiresAt,
      used: false,
    });
    res.json({
      ok: true,
      pairingCode: rawCode,
      expiresAt: new Date(expiresAt).toISOString(),
    });
  });

  // Exchange a single-use pairing code for a scoped Satellite Bearer token
  app.post('/api/auth/pair', (req, res) => {
    pruneExpiredAuthState();
    const rawCode = typeof req.body?.pairingCode === 'string' ? req.body.pairingCode.trim().toUpperCase() : '';
    const clientName = typeof req.body?.clientName === 'string' ? req.body.clientName.trim() : 'Satellite App';
    if (!rawCode) {
      return res.status(400).json({ ok: false, error: 'Missing pairingCode.' });
    }
    const candidateHash = hashSecretValue(rawCode);
    let matched: PairingCodeRecord | null = null;
    for (const [storedHash, rec] of activePairingCodes.entries()) {
      if (constantTimeMatchHex(candidateHash, storedHash) && !rec.used && rec.expiresAt > Date.now()) {
        matched = rec;
        break;
      }
    }
    if (!matched) {
      return res.status(401).json({ ok: false, error: 'Invalid or expired pairing code.' });
    }
    matched.used = true;
    activePairingCodes.delete(matched.codeHash);

    const { token, record } = issueApiSession(clientName, 'satellite', 12 * 60 * 60 * 1000);
    return res.json({
      ok: true,
      token,
      session: {
        sessionId: record.sessionId,
        clientName: record.clientName,
        kind: record.kind,
        expiresAt: new Date(record.expiresAt).toISOString(),
      },
    });
  });

  // Inspect active API binding & paired satellite sessions
  app.get('/api/auth/status', requireApiAuth, (req, res) => {
    pruneExpiredAuthState();
    const cur = (req as AuthenticatedRequest).apiSession!;
    const pairedSessions = Array.from(activeSessions.values())
      .filter((s) => s.kind === 'satellite')
      .map((s) => ({
        sessionId: s.sessionId,
        clientName: s.clientName,
        kind: s.kind,
        createdAt: new Date(s.createdAt).toISOString(),
        expiresAt: new Date(s.expiresAt).toISOString(),
      }));

    res.json({
      ok: true,
      bindHost: HOST,
      port: PORT,
      corsMode: 'strict-allowlist',
      currentSession: {
        sessionId: cur.sessionId,
        clientName: cur.clientName,
        kind: cur.kind,
        createdAt: new Date(cur.createdAt).toISOString(),
        expiresAt: new Date(cur.expiresAt).toISOString(),
      },
      pairedSessions,
    });
  });

  // Revoke one or all satellite tokens
  app.post('/api/auth/revoke', requireApiAuth, (req, res) => {
    const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId : '';
    const revokeAllSatellites = Boolean(req.body?.revokeAllSatellites);
    let revoked = 0;
    for (const [k, s] of activeSessions.entries()) {
      if ((revokeAllSatellites && s.kind === 'satellite') || (sessionId && s.sessionId === sessionId)) {
        activeSessions.delete(k);
        revoked++;
      }
    }
    res.json({ ok: true, revoked });
  });

  // Require real Bearer token authentication across all project, asset, save-slot, and native-launch routes
  app.use('/api/projects', requireApiAuth);

  // List all project folders in <workspace>/projects/
  app.get('/api/projects', (_req, res) => {
    try {
      fs.mkdirSync(PROJECTS_BASE_DIR, { recursive: true });
      const items = fs
        .readdirSync(PROJECTS_BASE_DIR, { withFileTypes: true })
        .filter((d) => d.isDirectory() && fs.existsSync(path.join(PROJECTS_BASE_DIR, d.name, 'project.json')))
        .map((d) => {
          const dir = path.join(PROJECTS_BASE_DIR, d.name);
          const manifestPath = path.join(dir, 'project.json');
          const manifest = readJsonSafe<{ name?: string; updatedAt?: string }>(manifestPath, { name: d.name });
          const mapsDir = path.join(dir, 'data', 'maps');
          const mapCount = fs.existsSync(mapsDir)
            ? fs.readdirSync(mapsDir).filter((f) => f.endsWith('.json')).length
            : 0;
          const stat = fs.statSync(manifestPath);
          return {
            folderName: d.name,
            folderPath: `projects/${d.name}`,
            projectName: manifest.name || d.name,
            mapCount,
            updatedAt: manifest.updatedAt || stat.mtime.toISOString(),
            tree: buildFolderTree(dir),
          };
        })
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

      res.json({ ok: true, workspaceBase: 'projects/', projects: items });
    } catch (err) {
      res.status(500).json({ ok: false, error: (err as Error).message });
    }
  });

  // Seed standalone DemoGuideProject folder if it doesn't exist yet on disk
  app.post('/api/projects/seed-demo-guide', (req, res) => {
    try {
      const guideDir = resolveSafeInDir(PROJECTS_BASE_DIR, 'DemoGuideProject');
      if (!guideDir) return res.status(400).json({ ok: false, error: 'Invalid path' });
      const manifestPath = path.join(guideDir, 'project.json');
      const existingGameSystem = readJsonSafe<{ startScreen?: { backgroundImageUrl?: string } }>(
        path.join(guideDir, 'data', 'game_system.json'),
        {}
      );
      const incomingBg = (req.body as { gameSystem?: { startScreen?: { backgroundImageUrl?: string } }; forceRefresh?: boolean })?.gameSystem?.startScreen?.backgroundImageUrl;
      const shouldRefresh =
        !fs.existsSync(manifestPath) ||
        Boolean((req.body as { forceRefresh?: boolean })?.forceRefresh) ||
        (Boolean(incomingBg) && !existingGameSystem?.startScreen?.backgroundImageUrl);

      if (shouldRefresh) {
        persistProjectState(guideDir, 'DemoGuideProject', req.body || {});
        const readmePath = resolveSafeInDir(guideDir, 'GUIDE_README.txt');
        if (readmePath) {
          fs.writeFileSync(
            readmePath,
            [
              'MakerForge 2D — DemoGuideProject',
              '=================================',
              'Folder riêng hướng dẫn các chức năng cốt lõi của Engine:',
              '1. guide_01_hub        : TopDown 2D, Y-Sort, Parallax, Fog, PointLight, Dialogue Tree, SelfSwitch, Enemy AI & Loot, CallJson',
              '2. guide_02_platformer : SidePlatformer2D (Coyote Time, Jump Buffer, Double Jump, Run & Gun)',
              '3. guide_03_brawler_25d: BeltScroller25D (Z-Lane Depth, Z-Jump + Shadow, Pushboxes, Visual FSM & Fighting Motion 236+J)',
              '',
              'Mở từ Editor: File -> Load Demo Guide Project hoặc File -> Load... -> DemoGuideProject/',
            ].join('\n'),
            'utf-8'
          );
        }
      } else {
        seedStarterAudioAssets(guideDir);
      }
      res.json({
        ok: true,
        folderName: 'DemoGuideProject',
        folderPath: 'projects/DemoGuideProject',
        tree: buildFolderTree(guideDir),
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: (err as Error).message });
    }
  });

  // Create a brand-new Project folder with full folder structure
  app.post('/api/projects/new', (req, res) => {
    try {
      const { folderName, projectName, projectState } = req.body as {
        folderName?: string;
        projectName?: string;
        projectState?: IncomingProjectState;
      };
      const safeFolder = sanitizeFolderName(folderName) ?? sanitizeSlug(folderName || projectName || 'NewProject');
      const targetDir = resolveSafeInDir(PROJECTS_BASE_DIR, safeFolder);
      if (!targetDir) {
        return res.status(400).json({ ok: false, error: 'Invalid project folder name.' });
      }
      if (fs.existsSync(path.join(targetDir, 'project.json'))) {
        return res.status(409).json({
          ok: false,
          error: `Project folder "${safeFolder}" already exists. Choose a different folder name.`,
        });
      }

      persistProjectState(targetDir, safeFolder, {
        ...(projectState || {}),
        projectName: projectName || safeFolder,
      });

      res.json({
        ok: true,
        folderName: safeFolder,
        folderPath: `projects/${safeFolder}`,
        projectName: projectName || safeFolder,
        tree: buildFolderTree(targetDir),
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: (err as Error).message });
    }
  });

  // Load an existing Project folder
  app.get('/api/projects/:folder', (req, res) => {
    try {
      const projectDir = resolveExistingProjectDir(req.params.folder);
      if (!projectDir) {
        return res.status(404).json({ ok: false, error: 'Project folder not found.' });
      }
      const loaded = loadProjectStateFromDir(projectDir);
      res.json({ ok: true, project: loaded });
    } catch (err) {
      res.status(500).json({ ok: false, error: (err as Error).message });
    }
  });

  // Save changes to the active Project folder
  app.post('/api/projects/:folder/save', (req, res) => {
    try {
      const safeFolder = sanitizeFolderName(req.params.folder);
      if (!safeFolder) {
        return res.status(400).json({ ok: false, error: 'Invalid folder name.' });
      }
      const projectDir = resolveSafeInDir(PROJECTS_BASE_DIR, safeFolder);
      if (!projectDir) {
        return res.status(400).json({ ok: false, error: 'Invalid project directory.' });
      }
      if (fs.existsSync(projectDir)) {
        const baseReal = fs.realpathSync(PROJECTS_BASE_DIR);
        const targetReal = fs.realpathSync(projectDir);
        if (!targetReal.startsWith(baseReal + path.sep)) {
          return res.status(400).json({ ok: false, error: 'Blocked unsafe project symlink.' });
        }
      }
      persistProjectState(projectDir, safeFolder, req.body as IncomingProjectState);
      res.json({
        ok: true,
        folderName: safeFolder,
        folderPath: `projects/${safeFolder}`,
        savedAt: new Date().toISOString(),
        tree: buildFolderTree(projectDir),
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: (err as Error).message });
    }
  });

  // Save As -> create/write into a new Project folder and copy assets/plugins
  app.post('/api/projects/save-as', (req, res) => {
    try {
      const { targetFolderName, projectName, sourceFolderName, projectState } = req.body as {
        targetFolderName?: string;
        projectName?: string;
        sourceFolderName?: string;
        projectState?: IncomingProjectState;
      };
      const safeTarget =
        sanitizeFolderName(targetFolderName) ?? sanitizeSlug(targetFolderName || projectName || 'ProjectCopy');
      const targetDir = resolveSafeInDir(PROJECTS_BASE_DIR, safeTarget);
      if (!targetDir) {
        return res.status(400).json({ ok: false, error: 'Invalid target folder name.' });
      }
      if (fs.existsSync(targetDir)) {
        const baseReal = fs.realpathSync(PROJECTS_BASE_DIR);
        const targetReal = fs.realpathSync(targetDir);
        if (!targetReal.startsWith(baseReal + path.sep)) {
          return res.status(400).json({ ok: false, error: 'Blocked unsafe target symlink.' });
        }
      }

      if (sourceFolderName && sourceFolderName !== safeTarget) {
        const srcDir = resolveExistingProjectDir(sourceFolderName);
        if (srcDir) {
          copyDirRecursive(path.join(srcDir, 'assets'), path.join(targetDir, 'assets'));
          copyDirRecursive(path.join(srcDir, 'plugins'), path.join(targetDir, 'plugins'));
        }
      }

      persistProjectState(targetDir, safeTarget, {
        ...(projectState || {}),
        projectName: projectName || safeTarget,
      });

      res.json({
        ok: true,
        folderName: safeTarget,
        folderPath: `projects/${safeTarget}`,
        projectName: projectName || safeTarget,
        tree: buildFolderTree(targetDir),
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: (err as Error).message });
    }
  });

  // Import External Asset (ExternalMapPackage or ExternalVfxSkillPackage) + companion PNG/audio
  app.post('/api/projects/:folder/import-external', (req, res) => {
    try {
      const safeFolder = sanitizeFolderName(req.params.folder);
      if (!safeFolder) {
        return res.status(400).json({ ok: false, error: 'Invalid folder name.' });
      }
      const projectDir = resolveSafeInDir(PROJECTS_BASE_DIR, safeFolder);
      if (!projectDir) {
        return res.status(400).json({ ok: false, error: 'Invalid project directory.' });
      }
      if (fs.existsSync(projectDir)) {
        const baseReal = fs.realpathSync(PROJECTS_BASE_DIR);
        const targetReal = fs.realpathSync(projectDir);
        if (!targetReal.startsWith(baseReal + path.sep)) {
          return res.status(400).json({ ok: false, error: 'Blocked unsafe project symlink.' });
        }
      }
      ensureProjectFolderTree(projectDir);

      const { jsonContent, pngBase64, audioBase64, audioFileName } = req.body as {
        jsonContent?: string;
        pngBase64?: string;
        audioBase64?: string;
        audioFileName?: string;
      };

      if (typeof jsonContent !== 'string' || Buffer.byteLength(jsonContent, 'utf8') > 2 * 1024 * 1024) {
        return res.status(400).json({ ok: false, error: 'JSON payload must be a valid string <= 2 MB.' });
      }

      const parsed = JSON.parse(jsonContent) as Record<string, unknown>;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return res.status(400).json({ ok: false, error: 'JSON root must be an object.' });
      }

      const assetType = String(parsed.assetType || '');
      const isMap =
        assetType === 'ExternalMapPackage' ||
        ('gridWidth' in parsed && 'layers' in parsed) ||
        'tilesetImagePath' in parsed;
      const isVfx =
        assetType === 'ExternalVfxSkillPackage' ||
        'animation' in parsed ||
        'particles' in parsed ||
        'spriteSheetPath' in parsed;

      if (!isMap && !isVfx) {
        return res.status(400).json({
          ok: false,
          error: 'Unrecognized JSON contract. Expected ExternalMapPackage or ExternalVfxSkillPackage.',
        });
      }

      const savedFiles: string[] = [];

      if (isMap) {
        const safeMapId = sanitizeId(parsed.mapId, 'ext_map_01');
        let assetUrl: string | undefined;

        if (pngBase64) {
          const pngBuf = decodeBase64Payload(pngBase64, 6 * 1024 * 1024);
          if (!pngBuf || !isValidPngBuffer(pngBuf)) {
            return res.status(400).json({ ok: false, error: 'Companion file is not a valid PNG image (<= 6 MB).' });
          }
          const pngName = `${safeMapId}_tileset.png`;
          const dstPng = resolveSafeInDir(projectDir, 'assets', 'tilesets', pngName);
          if (dstPng) {
            fs.mkdirSync(path.dirname(dstPng), { recursive: true });
            fs.writeFileSync(dstPng, pngBuf);
            parsed.tilesetImagePath = `assets/tilesets/${pngName}`;
            savedFiles.push(`assets/tilesets/${pngName}`);
            assetUrl = `/api/projects/${encodeURIComponent(safeFolder)}/assets/tilesets/${encodeURIComponent(pngName)}`;
          }
        }

        const dstExternal = resolveSafeInDir(projectDir, 'data', 'maps', `${safeMapId}.external.json`);
        if (dstExternal) {
          writeJsonSafe(dstExternal, parsed);
          savedFiles.push(`data/maps/${safeMapId}.external.json`);
        }

        return res.json({
          ok: true,
          kind: 'ExternalMapPackage',
          id: safeMapId,
          packageData: parsed,
          assetUrl,
          savedFiles,
          signature: computeFolderSignature(projectDir).signature,
          tree: buildFolderTree(projectDir),
        });
      }

      const safeSkillId = sanitizeId(parsed.skillId, 'vfx_skill_01');
      let assetUrl: string | undefined;
      if (pngBase64) {
        const pngBuf = decodeBase64Payload(pngBase64, 6 * 1024 * 1024);
        if (!pngBuf || !isValidPngBuffer(pngBuf)) {
          return res.status(400).json({ ok: false, error: 'Companion sprite sheet is not a valid PNG (<= 6 MB).' });
        }
        const pngName = `${safeSkillId}_vfx.png`;
        const dstPng = resolveSafeInDir(projectDir, 'assets', 'vfx', pngName);
        if (dstPng) {
          fs.mkdirSync(path.dirname(dstPng), { recursive: true });
          fs.writeFileSync(dstPng, pngBuf);
          parsed.spriteSheetPath = `assets/vfx/${pngName}`;
          savedFiles.push(`assets/vfx/${pngName}`);
          assetUrl = `/api/projects/${encodeURIComponent(safeFolder)}/assets/vfx/${encodeURIComponent(pngName)}`;
        }
      }

      if (audioBase64 && typeof audioFileName === 'string') {
        const ext = path.extname(audioFileName).toLowerCase();
        if (ext === '.wav' || ext === '.ogg' || ext === '.mp3') {
          const audioBuf = decodeBase64Payload(audioBase64, 6 * 1024 * 1024);
          if (audioBuf) {
            const safeAudio = `${sanitizeId(path.basename(audioFileName, ext), 'sfx')}${ext}`;
            const dstAudio = resolveSafeInDir(projectDir, 'assets', 'audio', 'sfx', safeAudio);
            if (dstAudio) {
              fs.mkdirSync(path.dirname(dstAudio), { recursive: true });
              fs.writeFileSync(dstAudio, audioBuf);
              savedFiles.push(`assets/audio/sfx/${safeAudio}`);
            }
          }
        }
      }

      const dstVfx = resolveSafeInDir(projectDir, 'data', 'vfx', `${safeSkillId}.vfx.json`);
      if (dstVfx) {
        writeJsonSafe(dstVfx, parsed);
        savedFiles.push(`data/vfx/${safeSkillId}.vfx.json`);
      }

      return res.json({
        ok: true,
        kind: 'ExternalVfxSkillPackage',
        id: safeSkillId,
        packageData: parsed,
        assetUrl,
        savedFiles,
        signature: computeFolderSignature(projectDir).signature,
        tree: buildFolderTree(projectDir),
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: (err as Error).message });
    }
  });

  // Serve PNG/image asset safely inside projects/<folder>/{assets,img}/<category>/<file>
  app.get('/api/projects/:folder/assets/:category/:filename', (req, res) => {
    try {
      const projectDir = resolveExistingProjectDir(req.params.folder);
      if (!projectDir) return res.status(404).end();

      const allowedCats = new Set(['tilesets', 'vfx', 'icons', 'sprites', 'pictures']);
      const category = req.params.category;
      const filename = req.params.filename;
      if (!allowedCats.has(category) || !/^[a-zA-Z0-9_.-]{1,96}\.(png|webp|jpg|jpeg)$/i.test(filename)) {
        return res.status(400).end();
      }
      const imgAliasMap: Record<string, string> = {
        tilesets: 'tilesets',
        vfx: 'animations',
        icons: 'system',
        sprites: 'characters',
        pictures: 'pictures',
      };
      const primary = resolveSafeInDir(projectDir, 'assets', category, filename);
      const fallback = resolveSafeInDir(projectDir, 'img', imgAliasMap[category] || category, filename);
      const target =
        primary && fs.existsSync(primary)
          ? primary
          : fallback && fs.existsSync(fallback)
            ? fallback
            : null;
      if (!target) return res.status(404).end();

      const realTarget = fs.realpathSync(target);
      if (!realTarget.startsWith(projectDir + path.sep)) return res.status(403).end();

      res.setHeader('Cache-Control', 'no-store, must-revalidate');
      res.sendFile(realTarget);
    } catch {
      res.status(500).end();
    }
  });

  // RPG Maker img/<category>/<filename> compatibility route
  app.get('/api/projects/:folder/img/:category/:filename', (req, res) => {
    try {
      const projectDir = resolveExistingProjectDir(req.params.folder);
      if (!projectDir) return res.status(404).end();

      const imgToAsset: Record<string, string> = {
        tilesets: 'tilesets',
        characters: 'sprites',
        animations: 'vfx',
        system: 'icons',
        pictures: 'pictures',
      };
      const category = req.params.category;
      const filename = req.params.filename;
      const mapped = imgToAsset[category];
      if (!mapped || !/^[a-zA-Z0-9_.-]{1,96}\.(png|webp|jpg|jpeg)$/i.test(filename)) {
        return res.status(400).end();
      }
      const primary = resolveSafeInDir(projectDir, 'img', category, filename);
      const fallback = resolveSafeInDir(projectDir, 'assets', mapped, filename);
      const target =
        primary && fs.existsSync(primary)
          ? primary
          : fallback && fs.existsSync(fallback)
            ? fallback
            : null;
      if (!target) return res.status(404).end();

      const realTarget = fs.realpathSync(target);
      if (!realTarget.startsWith(projectDir + path.sep)) return res.status(403).end();

      res.setHeader('Cache-Control', 'no-store, must-revalidate');
      res.sendFile(realTarget);
    } catch {
      res.status(500).end();
    }
  });

  // List full unified resource tree across assets/, img/, res/, data/
  app.get('/api/projects/:folder/assets-tree', (req, res) => {
    try {
      const projectDir = resolveExistingProjectDir(req.params.folder);
      if (!projectDir) return res.status(404).json({ ok: false, error: 'Project folder not found.' });
      ensureProjectFolderTree(projectDir);
      seedStarterAudioAssets(projectDir);

      const safeFolder = path.basename(projectDir);
      const files: Array<{
        relativePath: string;
        godotUri: string;
        rpgMakerPath: string;
        category: string;
        fileName: string;
        sizeBytes: number;
        kind: 'image' | 'audio' | 'data' | 'other';
        url?: string;
      }> = [];

      const assetToRpg: Array<[string, string]> = [
        ['assets/tilesets/', 'img/tilesets/'],
        ['assets/sprites/', 'img/characters/'],
        ['assets/vfx/', 'img/animations/'],
        ['assets/icons/', 'img/system/'],
        ['assets/pictures/', 'img/pictures/'],
        ['assets/audio/bgm/', 'audio/bgm/'],
        ['assets/audio/bgs/', 'audio/bgs/'],
        ['assets/audio/sfx/', 'audio/se/'],
      ];

      const toRpg = (rel: string) => {
        for (const [a, r] of assetToRpg) {
          if (rel.startsWith(a)) return r + rel.slice(a.length);
        }
        return rel;
      };

      const visit = (dir: string) => {
        if (!fs.existsSync(dir)) return;
        for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            visit(full);
            continue;
          }
          const rel = path.relative(projectDir, full).replace(/\\/g, '/');
          const st = fs.statSync(full);
          const ext = path.extname(entry.name).toLowerCase();
          const kind = /\.(png|webp|jpg|jpeg)$/i.test(ext)
            ? 'image'
            : /\.(wav|ogg|mp3)$/i.test(ext)
              ? 'audio'
              : ext === '.json'
                ? 'data'
                : 'other';
          const parts = rel.split('/');
          const category = parts.slice(0, -1).join('/');
          let url: string | undefined;
          if (kind === 'image' && parts[0] === 'assets' && parts.length === 3) {
            url = `/api/projects/${encodeURIComponent(safeFolder)}/assets/${encodeURIComponent(parts[1])}/${encodeURIComponent(parts[2])}`;
          } else if (kind === 'image' && parts[0] === 'img' && parts.length === 3) {
            url = `/api/projects/${encodeURIComponent(safeFolder)}/img/${encodeURIComponent(parts[1])}/${encodeURIComponent(parts[2])}`;
          } else if (kind === 'audio' && parts[0] === 'assets' && parts[1] === 'audio' && parts.length === 4) {
            url = `/api/projects/${encodeURIComponent(safeFolder)}/audio/${encodeURIComponent(parts[2])}/${encodeURIComponent(parts[3])}`;
          }
          const rpgMakerPath = toRpg(rel);
          files.push({
            relativePath: rel,
            godotUri: `res://${rpgMakerPath}`,
            rpgMakerPath,
            category,
            fileName: entry.name,
            sizeBytes: st.size,
            kind,
            url,
          });
        }
      };

      for (const rootSub of ['assets', 'img', 'res', 'data', 'plugins']) {
        const subDir = resolveSafeInDir(projectDir, rootSub);
        if (subDir) visit(subDir);
      }

      res.json({
        ok: true,
        folderName: safeFolder,
        files,
        tree: buildFolderTree(projectDir, 160),
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: (err as Error).message });
    }
  });

  // Upload image asset into canonical assets/<category>/ (tilesets | sprites | vfx | icons | pictures)
  app.post('/api/projects/:folder/upload-asset', (req, res) => {
    try {
      const projectDir = resolveExistingProjectDir(req.params.folder);
      if (!projectDir) {
        return res.status(404).json({ ok: false, error: 'Project folder not found.' });
      }
      const { category, fileName, base64Data } = req.body as {
        category?: string;
        fileName?: string;
        base64Data?: string;
      };
      const catMap: Record<string, string> = {
        tilesets: 'tilesets',
        sprites: 'sprites',
        characters: 'sprites',
        vfx: 'vfx',
        animations: 'vfx',
        icons: 'icons',
        system: 'icons',
        pictures: 'pictures',
      };
      const mappedCat = category ? catMap[category] : undefined;
      if (!mappedCat) {
        return res.status(400).json({ ok: false, error: 'Invalid image category.' });
      }
      if (typeof fileName !== 'string' || !fileName.trim()) {
        return res.status(400).json({ ok: false, error: 'Missing fileName.' });
      }
      const ext = path.extname(fileName).toLowerCase();
      if (!['.png', '.webp', '.jpg', '.jpeg'].includes(ext)) {
        return res.status(400).json({
          ok: false,
          error: 'Image assets must be .png, .webp, .jpg, or .jpeg.',
        });
      }
      const buf = decodeBase64Payload(base64Data || '', 8 * 1024 * 1024);
      if (!buf || !isValidImageBuffer(buf, ext)) {
        return res.status(400).json({
          ok: false,
          error: 'Invalid or oversized image buffer (max 8 MB PNG/WebP/JPEG).',
        });
      }
      const safeBase = sanitizeSlug(path.basename(fileName, ext), 'asset');
      const safeFile = `${safeBase}${ext}`;
      const target = resolveSafeInDir(projectDir, 'assets', mappedCat, safeFile);
      if (!target) {
        return res.status(400).json({ ok: false, error: 'Unsafe asset path.' });
      }
      fs.mkdirSync(path.dirname(target), { recursive: true });
      const realDir = fs.realpathSync(path.dirname(target));
      if (!realDir.startsWith(projectDir + path.sep)) {
        return res.status(403).json({ ok: false, error: 'Path escapes project directory.' });
      }
      fs.writeFileSync(target, buf);
      const safeFolder = path.basename(projectDir);
      const relativePath = `assets/${mappedCat}/${safeFile}`;
      const rpgAlias: Record<string, string> = {
        tilesets: 'img/tilesets',
        sprites: 'img/characters',
        vfx: 'img/animations',
        icons: 'img/system',
        pictures: 'img/pictures',
      };
      const rpgMakerPath = `${rpgAlias[mappedCat] ?? `img/${mappedCat}`}/${safeFile}`;
      const godotUri = `res://${rpgMakerPath}`;
      const assetUrl = `/api/projects/${encodeURIComponent(safeFolder)}/assets/${encodeURIComponent(mappedCat)}/${encodeURIComponent(safeFile)}`;
      res.json({
        ok: true,
        relativePath,
        rpgMakerPath,
        godotUri,
        assetUrl,
        tree: buildFolderTree(projectDir, 160),
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: (err as Error).message });
    }
  });

  // Upload PNG sprite sheet safely into projects/<folder>/assets/sprites/
  app.post('/api/projects/:folder/upload-sprite-sheet', (req, res) => {
    try {
      const projectDir = resolveExistingProjectDir(req.params.folder);
      if (!projectDir) {
        return res.status(404).json({ ok: false, error: 'Project folder not found.' });
      }
      const { fileName, base64Data } = req.body as {
        fileName?: string;
        base64Data?: string;
      };
      if (typeof fileName !== 'string' || !fileName.trim()) {
        return res.status(400).json({ ok: false, error: 'Missing sprite sheet fileName.' });
      }
      const ext = path.extname(fileName).toLowerCase();
      if (ext !== '.png') {
        return res.status(400).json({ ok: false, error: 'Sprite sheets must be PNG (.png).' });
      }
      const pngBuf = decodeBase64Payload(base64Data || '', 6 * 1024 * 1024);
      if (!pngBuf || !isValidPngBuffer(pngBuf)) {
        return res.status(400).json({ ok: false, error: 'Invalid or oversized PNG buffer (max 6 MB).' });
      }
      const safeBase = sanitizeSlug(path.basename(fileName, ext), 'spritesheet');
      const safeFile = `${safeBase}.png`;
      const target = resolveSafeInDir(projectDir, 'assets', 'sprites', safeFile);
      if (!target) {
        return res.status(400).json({ ok: false, error: 'Unsafe sprite sheet path.' });
      }
      fs.mkdirSync(path.dirname(target), { recursive: true });
      const realDir = fs.realpathSync(path.dirname(target));
      if (!realDir.startsWith(projectDir + path.sep)) {
        return res.status(403).json({ ok: false, error: 'Path escapes project directory.' });
      }
      fs.writeFileSync(target, pngBuf);

      const safeFolder = path.basename(projectDir);
      const relativePath = `assets/sprites/${safeFile}`;
      const assetUrl = `/api/projects/${encodeURIComponent(safeFolder)}/assets/sprites/${encodeURIComponent(safeFile)}`;
      res.json({ ok: true, relativePath, assetUrl, tree: buildFolderTree(projectDir) });
    } catch (err) {
      res.status(500).json({ ok: false, error: (err as Error).message });
    }
  });

  // List audio assets in projects/<folder>/assets/audio/{bgm,bgs,sfx}/
  app.get('/api/projects/:folder/audio-files', (req, res) => {
    try {
      const projectDir = resolveExistingProjectDir(req.params.folder);
      if (!projectDir) return res.status(404).json({ ok: false, error: 'Project folder not found.' });
      seedStarterAudioAssets(projectDir);
      res.json({ ok: true, files: listProjectAudioFiles(projectDir) });
    } catch (err) {
      res.status(500).json({ ok: false, error: (err as Error).message });
    }
  });

  // Upload real .wav/.ogg/.mp3 audio asset into projects/<folder>/assets/audio/<category>/
  app.post('/api/projects/:folder/upload-audio', (req, res) => {
    try {
      const projectDir = resolveExistingProjectDir(req.params.folder);
      if (!projectDir) return res.status(404).json({ ok: false, error: 'Project folder not found.' });

      const { category, fileName, base64Data } = req.body as {
        category?: string;
        fileName?: string;
        base64Data?: string;
      };
      if (category !== 'bgm' && category !== 'bgs' && category !== 'sfx') {
        return res.status(400).json({ ok: false, error: 'Invalid audio category (bgm | bgs | sfx).' });
      }
      if (typeof fileName !== 'string' || !fileName.trim()) {
        return res.status(400).json({ ok: false, error: 'Missing fileName.' });
      }
      const ext = path.extname(fileName).toLowerCase();
      if (ext !== '.wav' && ext !== '.ogg' && ext !== '.mp3') {
        return res.status(400).json({ ok: false, error: 'Supported formats: .wav, .ogg, .mp3.' });
      }
      const audioBuf = decodeBase64Payload(base64Data || '', 10 * 1024 * 1024);
      if (!audioBuf) {
        return res.status(400).json({ ok: false, error: 'Invalid or oversized audio payload (max 10 MB).' });
      }

      const safeBase = sanitizeSlug(path.basename(fileName, ext), 'track');
      const safeFile = `${safeBase}${ext}`;
      const target = resolveSafeInDir(projectDir, 'assets', 'audio', category, safeFile);
      if (!target) return res.status(400).json({ ok: false, error: 'Unsafe audio target path.' });

      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, audioBuf);

      const entry = {
        relativePath: `assets/audio/${category}/${safeFile}`,
        category,
        fileName: safeFile,
        sizeBytes: audioBuf.length,
      };
      res.json({ ok: true, entry, files: listProjectAudioFiles(projectDir), tree: buildFolderTree(projectDir) });
    } catch (err) {
      res.status(500).json({ ok: false, error: (err as Error).message });
    }
  });

  // Stream audio file safely from projects/<folder>/assets/audio/<category>/<filename>
  app.get('/api/projects/:folder/audio/:category/:filename', (req, res) => {
    try {
      const projectDir = resolveExistingProjectDir(req.params.folder);
      if (!projectDir) return res.status(404).end();

      const allowedAudioCats = new Set(['bgm', 'bgs', 'sfx', 'se']);
      const rawCat = req.params.category;
      const category = rawCat === 'se' ? 'sfx' : rawCat;
      const { filename } = req.params;
      if (!allowedAudioCats.has(rawCat) || !/^[a-zA-Z0-9_.-]{1,128}\.(wav|ogg|mp3)$/i.test(filename)) {
        return res.status(400).end();
      }
      const target = resolveSafeInDir(projectDir, 'assets', 'audio', category, filename);
      if (!target || !fs.existsSync(target)) return res.status(404).end();

      const realTarget = fs.realpathSync(target);
      if (!realTarget.startsWith(projectDir + path.sep)) return res.status(403).end();

      const ext = path.extname(filename).toLowerCase();
      const mime = ext === '.mp3' ? 'audio/mpeg' : ext === '.ogg' ? 'audio/ogg' : 'audio/wav';
      res.setHeader('Content-Type', mime);
      res.setHeader('Cache-Control', 'no-store, must-revalidate');
      res.sendFile(realTarget);
    } catch {
      res.status(500).end();
    }
  });

  // Poll folder mtime signature for Web Hot-Reload parity with C# FileSystemWatcher
  app.get('/api/projects/:folder/hot-reload-signature', (req, res) => {
    try {
      const projectDir = resolveExistingProjectDir(req.params.folder);
      if (!projectDir) return res.status(404).json({ ok: false });
      const info = computeFolderSignature(projectDir);
      res.json({ ok: true, signature: info.signature, fileCount: info.files.length });
    } catch (err) {
      res.status(500).json({ ok: false, error: (err as Error).message });
    }
  });

  // Read runtime save slots from projects/<folder>/saves/slot_0.json .. slot_7.json
  app.get('/api/projects/:folder/saves', (req, res) => {
    try {
      const projectDir = resolveExistingProjectDir(req.params.folder);
      if (!projectDir) {
        return res.status(404).json({ ok: false, error: 'Project folder not found.' });
      }
      const savesDir = resolveSafeInDir(projectDir, 'saves');
      if (!savesDir) {
        return res.status(400).json({ ok: false, error: 'Invalid saves path.' });
      }
      if (fs.existsSync(savesDir)) {
        const realSavesDir = fs.realpathSync(savesDir);
        if (!realSavesDir.startsWith(projectDir + path.sep)) {
          return res.status(403).json({ ok: false, error: 'Blocked unsafe saves symlink.' });
        }
      }

      const slots: Array<unknown | null> = [];
      for (let i = 0; i < 8; i++) {
        const slotPath = resolveSafeInDir(projectDir, 'saves', `slot_${i}.json`);
        if (slotPath && fs.existsSync(slotPath)) {
          const realSlot = fs.realpathSync(slotPath);
          if (!realSlot.startsWith(projectDir + path.sep)) {
            slots.push(null);
            continue;
          }
          slots.push(readJsonSafe<unknown | null>(realSlot, null));
        } else {
          slots.push(null);
        }
      }
      res.json({ ok: true, slots });
    } catch (err) {
      res.status(500).json({ ok: false, error: (err as Error).message });
    }
  });

  // Write a runtime save slot atomically into projects/<folder>/saves/slot_<0..7>.json
  app.post('/api/projects/:folder/saves/:slotIndex', (req, res) => {
    try {
      const projectDir = resolveExistingProjectDir(req.params.folder);
      if (!projectDir) {
        return res.status(404).json({ ok: false, error: 'Project folder not found.' });
      }
      if (!SLOT_INDEX_RE.test(req.params.slotIndex)) {
        return res.status(400).json({ ok: false, error: 'Slot index must be an integer between 0 and 7.' });
      }
      const slotIndex = Number(req.params.slotIndex);

      if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
        return res.status(400).json({ ok: false, error: 'Save payload must be a JSON object.' });
      }
      const sanitizedPayload = { ...(req.body as Record<string, unknown>), slotIndex };
      const serialized = JSON.stringify(sanitizedPayload, null, 2);
      if (Buffer.byteLength(serialized, 'utf8') > MAX_SAVE_PAYLOAD_BYTES) {
        return res.status(413).json({ ok: false, error: 'Save payload exceeds 2 MB limit.' });
      }

      const savesDir = resolveSafeInDir(projectDir, 'saves');
      if (!savesDir) {
        return res.status(400).json({ ok: false, error: 'Invalid saves path.' });
      }
      fs.mkdirSync(savesDir, { recursive: true });
      const realSavesDir = fs.realpathSync(savesDir);
      if (!realSavesDir.startsWith(projectDir + path.sep)) {
        return res.status(403).json({ ok: false, error: 'Blocked unsafe saves symlink.' });
      }

      const targetSlotPath = resolveSafeInDir(realSavesDir, `slot_${slotIndex}.json`);
      if (!targetSlotPath) {
        return res.status(400).json({ ok: false, error: 'Invalid save slot path.' });
      }
      if (fs.existsSync(targetSlotPath)) {
        const realTarget = fs.realpathSync(targetSlotPath);
        if (!realTarget.startsWith(realSavesDir + path.sep)) {
          return res.status(403).json({ ok: false, error: 'Blocked unsafe save file symlink.' });
        }
      }

      const tempPath = resolveSafeInDir(realSavesDir, `.slot_${slotIndex}.tmp.json`);
      if (!tempPath) {
        return res.status(400).json({ ok: false, error: 'Invalid temporary save path.' });
      }
      fs.writeFileSync(tempPath, serialized, 'utf-8');
      fs.renameSync(tempPath, targetSlotPath);

      res.json({
        ok: true,
        slotIndex,
        relativePath: `saves/slot_${slotIndex}.json`,
        savedAt: new Date().toISOString(),
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: (err as Error).message });
    }
  });

  // Sync active project state to disk and launch Native C# Raylib Runtime (or return CLI/scripts if .NET 8 SDK is absent)
  app.post('/api/projects/:folder/launch-native', async (req, res) => {
    try {
      const safeFolder = sanitizeFolderName(req.params.folder);
      if (!safeFolder) {
        return res.status(400).json({ ok: false, error: 'Invalid folder name.' });
      }

      fs.mkdirSync(PROJECTS_BASE_DIR, { recursive: true });
      const baseReal = fs.realpathSync(PROJECTS_BASE_DIR);
      const projectDir = resolveSafeInDir(baseReal, safeFolder);
      if (!projectDir) {
        return res.status(400).json({ ok: false, error: 'Invalid project directory.' });
      }
      if (fs.existsSync(projectDir)) {
        const realProjectDir = fs.realpathSync(projectDir);
        if (!realProjectDir.startsWith(baseReal + path.sep)) {
          return res.status(403).json({ ok: false, error: 'Blocked unsafe project symlink.' });
        }
      }

      const incomingBody =
        req.body && typeof req.body === 'object' && !Array.isArray(req.body)
          ? (req.body as { projectState?: unknown })
          : {};
      if (
        incomingBody.projectState &&
        typeof incomingBody.projectState === 'object' &&
        !Array.isArray(incomingBody.projectState)
      ) {
        persistProjectState(projectDir, safeFolder, incomingBody.projectState as IncomingProjectState);
      } else if (!fs.existsSync(path.join(projectDir, 'project.json'))) {
        return res.status(404).json({ ok: false, error: 'Project folder not found on disk.' });
      }

      const engineDir = path.resolve(process.cwd(), 'engine-csharp');
      const csprojPath = resolveSafeInDir(engineDir, 'MakerForge2D.csproj');
      if (!csprojPath || !fs.existsSync(csprojPath)) {
        return res.status(404).json({
          ok: false,
          launched: false,
          reason: 'csproj_missing',
          error: 'Native C# engine project file was not found.',
        });
      }

      const cliArgs = ['run', '--project', csprojPath, '--', '--play', '--project', projectDir];
      const displayCommand = `dotnet run --project "${csprojPath}" -- --play --project "${projectDir}"`;
      const batScript = [
        '@echo off',
        'cd /d "%~dp0"',
        `dotnet run --project "engine-csharp\\MakerForge2D.csproj" -- --play --project "projects\\${safeFolder}"`,
        'pause',
        '',
      ].join('\r\n');
      const shScript = [
        '#!/usr/bin/env bash',
        'set -euo pipefail',
        'cd "$(dirname "$0")"',
        `dotnet run --project "engine-csharp/MakerForge2D.csproj" -- --play --project "projects/${safeFolder}"`,
        '',
      ].join('\n');

      const syncedInfo = computeFolderSignature(projectDir);

      const probeDotnet = () =>
        new Promise<{ available: boolean; version?: string }>((resolve) => {
          execFile('dotnet', ['--version'], { shell: false, timeout: 2500 }, (err, stdout) => {
            if (err) {
              resolve({ available: false });
              return;
            }
            const ver = (stdout || '').trim();
            resolve({ available: ver.length > 0, version: ver || undefined });
          });
        });

      const dotnet = await probeDotnet();
      if (!dotnet.available) {
        return res.json({
          ok: true,
          launched: false,
          reason: 'sdk_missing',
          folderName: safeFolder,
          projectDir,
          csprojPath,
          command: displayCommand,
          batScript,
          shScript,
          syncedFiles: syncedInfo.files.length,
        });
      }

      const child = spawn('dotnet', cliArgs, {
        cwd: engineDir,
        detached: true,
        stdio: 'ignore',
        shell: false,
      });
      child.unref();

      return res.json({
        ok: true,
        launched: true,
        reason: 'launched',
        dotnetVersion: dotnet.version,
        pid: child.pid,
        folderName: safeFolder,
        projectDir,
        csprojPath,
        command: displayCommand,
        batScript,
        shScript,
        syncedFiles: syncedInfo.files.length,
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: (err as Error).message });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, HOST, () => {
    console.log(`MakerForge 2D server listening on http://${HOST}:${PORT}`);
  });
}

startServer();
