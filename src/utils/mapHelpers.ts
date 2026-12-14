import {
  DEFAULT_MAP_CAMERA,
  DEFAULT_MAP_LIGHTING,
} from '../data/initialProject';
import {
  ExternalMapPackage,
  GameplayPhysicsMode,
  MapCameraConfig,
  MapData,
  TileItemConfig,
  TileLayerData,
} from '../types/engine';
import { convertExternalMapToMapData } from './externalImporter';
import { getPhysicsDefaultsForMode } from './physicsCore';

export function sanitizeMapId(raw: string, existingMaps: MapData[], fallback = 'map_01'): string {
  const base =
    raw
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '_')
      .replace(/^[_-]+|[_-]+$/g, '')
      .slice(0, 48) || fallback;
  const used = new Set(existingMaps.map((m) => m.id));
  if (!used.has(base)) return base;
  let counter = 2;
  while (used.has(`${base}_${counter}`)) counter++;
  return `${base}_${counter}`;
}

export function nextAvailableMapId(existingMaps: MapData[]): string {
  const used = new Set(existingMaps.map((m) => m.id));
  let idx = existingMaps.length + 1;
  while (true) {
    const candidate = `map_${String(idx).padStart(2, '0')}`;
    if (!used.has(candidate)) return candidate;
    idx++;
  }
}

export function resizeTileLayerData(
  layer: TileLayerData,
  oldWidth: number,
  oldHeight: number,
  newWidth: number,
  newHeight: number
): TileLayerData {
  const w = Math.max(1, Math.min(120, Math.round(newWidth)));
  const h = Math.max(1, Math.min(120, Math.round(newHeight)));
  const nextTiles = new Array(w * h).fill(-1);
  const copyW = Math.min(oldWidth, w);
  const copyH = Math.min(oldHeight, h);
  for (let row = 0; row < copyH; row++) {
    for (let col = 0; col < copyW; col++) {
      const oldIdx = row * oldWidth + col;
      if (oldIdx < layer.tiles.length) {
        nextTiles[row * w + col] = layer.tiles[oldIdx];
      }
    }
  }
  return { ...layer, tiles: nextTiles };
}

export function resizeMapData(
  map: MapData,
  nextWidth: number,
  nextHeight: number,
  nextTileSize?: number
): MapData {
  const w = Math.max(1, Math.min(120, Math.round(nextWidth)));
  const h = Math.max(1, Math.min(120, Math.round(nextHeight)));
  const ts =
    typeof nextTileSize === 'number'
      ? Math.max(16, Math.min(64, Math.round(nextTileSize)))
      : map.tileSize;

  if (w === map.width && h === map.height && ts === map.tileSize) {
    return map;
  }

  return {
    ...map,
    width: w,
    height: h,
    tileSize: ts,
    layers: map.layers.map((layer) =>
      resizeTileLayerData(layer, map.width, map.height, w, h)
    ),
    camera: map.camera ? { ...map.camera, snapGridSize: ts } : map.camera,
  };
}

export function createBlankMapData(options: {
  id?: string;
  name: string;
  width: number;
  height: number;
  tileSize: number;
  tilesetId?: string;
  physicsMode?: GameplayPhysicsMode;
  backgroundColor?: string;
  existingMaps: MapData[];
}): MapData {
  const w = Math.max(1, Math.min(120, Math.round(options.width || 25)));
  const h = Math.max(1, Math.min(120, Math.round(options.height || 17)));
  const ts = Math.max(16, Math.min(64, Math.round(options.tileSize || 32)));
  const mode = options.physicsMode ?? 'TopDown2D';
  const phys = getPhysicsDefaultsForMode(mode);
  const id = options.id?.trim()
    ? sanitizeMapId(options.id, options.existingMaps)
    : nextAvailableMapId(options.existingMaps);

  return {
    id,
    name: options.name.trim() || `Map ${options.existingMaps.length + 1}`,
    width: w,
    height: h,
    tileSize: ts,
    tilesetId: options.tilesetId ?? '',
    backgroundColor: options.backgroundColor || '#0f1624',
    ySortEnabled: true,
    physics: {
      mode,
      gravityX: phys.gravityX,
      gravityY: phys.gravityY,
      airDrag: phys.airDrag,
      zLaneThickness: phys.zLaneThickness,
      floorY: phys.floorY,
      enablePushboxes: phys.enablePushboxes,
    },
    camera: { ...DEFAULT_MAP_CAMERA, snapGridSize: ts },
    audio: {
      autoPlayBgm: false,
      bgmPath: '',
      bgmVolume: 0.75,
      fadeInSeconds: 0.5,
      autoPlayBgs: false,
      bgsPath: '',
      bgsVolume: 0.45,
      fadeOutBgmOnExit: true,
    },
    parallaxLayers: [],
    fogLayer: {
      enabled: false,
      style: 'Sunbeams',
      color: '#fef08a',
      opacity: 0.18,
      speedX: 12,
      speedY: 4,
      scale: 1.0,
    },
    lighting: { ...DEFAULT_MAP_LIGHTING, enabled: false },
    layers: [
      {
        id: 'layer_ground',
        name: 'Ground',
        type: 'TileLayer',
        visible: true,
        hasCollision: false,
        autoTileEnabled: true,
        renderPass: 'Ground',
        ySortOffset: 0,
        tiles: new Array(w * h).fill(-1),
      },
      {
        id: 'layer_walls',
        name: 'Walls',
        type: 'TileLayer',
        visible: true,
        hasCollision: true,
        autoTileEnabled: true,
        renderPass: 'YSort',
        ySortOffset: 0,
        tiles: new Array(w * h).fill(-1),
      },
    ],
    entities: [],
  };
}

export function duplicateMapData(source: MapData, existingMaps: MapData[]): MapData {
  const clone: MapData = JSON.parse(JSON.stringify(source));
  const nextId = sanitizeMapId(`${source.id}_copy`, existingMaps);
  return {
    ...clone,
    id: nextId,
    name: `${source.name} (Copy)`,
    entities: clone.entities.map((ent, idx) => ({
      ...ent,
      instanceId: `${ent.instanceId}_${nextId}_${idx}`,
    })),
  };
}

export function parseImportedMapJson(
  rawText: string,
  existingMaps: MapData[],
  fileName?: string
): { ok: true; map: MapData; sourceKind: 'MakerForge' | 'ExternalMapPackage' | 'RPGMakerMV' | 'Tiled' } | { ok: false; error: string } {
  let parsed: Record<string, unknown>;
  try {
    const obj = JSON.parse(rawText);
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
      return { ok: false, error: 'Map JSON root must be an object.' };
    }
    parsed = obj as Record<string, unknown>;
  } catch (err) {
    return { ok: false, error: `Invalid JSON: ${(err as Error).message}` };
  }

  const fallbackName = fileName ? fileName.replace(/\.json$/i, '') : 'Imported Map';

  // 1. ExternalMapPackage
  if (parsed.assetType === 'ExternalMapPackage' || ('gridWidth' in parsed && 'layers' in parsed)) {
    const map = convertExternalMapToMapData(parsed as unknown as ExternalMapPackage);
    const id = sanitizeMapId(map.id || fallbackName, existingMaps);
    return { ok: true, map: { ...map, id }, sourceKind: 'ExternalMapPackage' };
  }

  // 2. Native MakerForge MapData
  if (typeof parsed.width === 'number' && typeof parsed.height === 'number' && Array.isArray(parsed.layers)) {
    const firstLayer = parsed.layers[0] as Record<string, unknown> | undefined;
    // Check Tiled JSON (layers[].data instead of layers[].tiles)
    if (firstLayer && Array.isArray(firstLayer.data) && !Array.isArray(firstLayer.tiles)) {
      const w = Math.max(1, Math.min(120, Math.round(parsed.width)));
      const h = Math.max(1, Math.min(120, Math.round(parsed.height)));
      const ts = typeof parsed.tilewidth === 'number' ? Math.max(16, Math.min(64, Math.round(parsed.tilewidth))) : 32;
      const convertedLayers: TileLayerData[] = (parsed.layers as Array<Record<string, unknown>>)
        .filter((l) => l.type === 'tilelayer' && Array.isArray(l.data))
        .map((l, idx) => ({
          id: String(l.name || `layer_${idx}`).toLowerCase().replace(/[^a-z0-9_]/g, '_'),
          name: String(l.name || `Layer ${idx + 1}`),
          type: 'TileLayer',
          visible: l.visible !== false,
          hasCollision: /wall|solid|collid/i.test(String(l.name || '')),
          autoTileEnabled: false,
          renderPass: /wall|solid|collid/i.test(String(l.name || '')) ? 'YSort' : 'Ground',
          ySortOffset: 0,
          tiles: (l.data as number[]).slice(0, w * h).map((gid) => (gid > 0 ? gid - 1 : -1)),
        }));
      if (convertedLayers.length === 0) {
        return { ok: false, error: 'Tiled JSON contains no tile layers.' };
      }
      const id = sanitizeMapId(fallbackName, existingMaps);
      const blank = createBlankMapData({
        id,
        name: fallbackName,
        width: w,
        height: h,
        tileSize: ts,
        existingMaps,
      });
      return {
        ok: true,
        map: { ...blank, layers: convertedLayers },
        sourceKind: 'Tiled',
      };
    }

    const base = parsed as unknown as MapData;
    const id = sanitizeMapId(String(base.id || fallbackName), existingMaps);
    const w = Math.max(1, Math.min(120, Math.round(base.width)));
    const h = Math.max(1, Math.min(120, Math.round(base.height)));
    const ts = Math.max(16, Math.min(64, Math.round(base.tileSize || 32)));
    const cleanMap: MapData = {
      ...createBlankMapData({
        id,
        name: base.name || fallbackName,
        width: w,
        height: h,
        tileSize: ts,
        tilesetId: base.tilesetId ?? '',
        physicsMode: base.physics?.mode ?? 'TopDown2D',
        backgroundColor: base.backgroundColor,
        existingMaps,
      }),
      ...base,
      id,
      name: base.name || fallbackName,
      width: w,
      height: h,
      tileSize: ts,
      layers: (base.layers || []).map((l, idx) => ({
        ...l,
        id: l.id || `layer_${idx}`,
        name: l.name || `Layer ${idx + 1}`,
        type: 'TileLayer',
        visible: l.visible !== false,
        hasCollision: Boolean(l.hasCollision),
        autoTileEnabled: Boolean(l.autoTileEnabled),
        tiles: Array.isArray(l.tiles)
          ? l.tiles.slice(0, w * h).concat(new Array(Math.max(0, w * h - l.tiles.length)).fill(-1))
          : new Array(w * h).fill(-1),
      })),
      entities: Array.isArray(base.entities) ? base.entities : [],
    };
    return { ok: true, map: cleanMap, sourceKind: 'MakerForge' };
  }

  // 3. RPG Maker MV / MZ MapXXX.json (`width`, `height`, `data: number[]`)
  if (typeof parsed.width === 'number' && typeof parsed.height === 'number' && Array.isArray(parsed.data)) {
    const w = Math.max(1, Math.min(120, Math.round(parsed.width)));
    const h = Math.max(1, Math.min(120, Math.round(parsed.height)));
    const rawData = parsed.data as number[];
    const cellCount = w * h;
    const groundTiles = new Array(cellCount).fill(-1);
    const upperTiles = new Array(cellCount).fill(-1);
    for (let i = 0; i < cellCount; i++) {
      const g0 = rawData[i] ?? 0;
      const g1 = rawData[cellCount + i] ?? 0;
      const u0 = rawData[cellCount * 2 + i] ?? 0;
      const u1 = rawData[cellCount * 3 + i] ?? 0;
      const groundTile = g1 > 0 ? g1 : g0;
      const upperTile = u1 > 0 ? u1 : u0;
      groundTiles[i] = groundTile > 0 ? (groundTile % 16) : -1;
      upperTiles[i] = upperTile > 0 ? (upperTile % 16) : -1;
    }
    const id = sanitizeMapId(fallbackName, existingMaps);
    const mapName = String(parsed.displayName || fallbackName);
    const blank = createBlankMapData({
      id,
      name: mapName,
      width: w,
      height: h,
      tileSize: 32,
      existingMaps,
    });
    return {
      ok: true,
      map: {
        ...blank,
        layers: [
          {
            id: 'layer_ground',
            name: 'Ground (RM Layer 1-2)',
            type: 'TileLayer',
            visible: true,
            hasCollision: false,
            autoTileEnabled: true,
            renderPass: 'Ground',
            ySortOffset: 0,
            tiles: groundTiles,
          },
          {
            id: 'layer_walls',
            name: 'Upper (RM Layer 3-4)',
            type: 'TileLayer',
            visible: true,
            hasCollision: true,
            autoTileEnabled: true,
            renderPass: 'YSort',
            ySortOffset: 0,
            tiles: upperTiles,
          },
        ],
      },
      sourceKind: 'RPGMakerMV',
    };
  }

  return {
    ok: false,
    error: 'Unrecognized Map JSON format. Expected MakerForge MapData, ExternalMapPackage, RPG Maker MapXXX.json, or Tiled JSON.',
  };
}

export function wrapCoord(value: number, span: number): number {
  if (span <= 0) return value;
  const mod = value % span;
  return mod < 0 ? mod + span : mod;
}

export function isAutoScrollAxisX(cfg: MapCameraConfig): boolean {
  return cfg.autoScrollMode === 'horizontal' || cfg.autoScrollMode === 'both';
}

export function isAutoScrollAxisY(cfg: MapCameraConfig): boolean {
  return cfg.autoScrollMode === 'vertical' || cfg.autoScrollMode === 'both';
}

export function isScrollLoopAxisX(cfg: MapCameraConfig): boolean {
  return cfg.scrollLoopMode === 'horizontal' || cfg.scrollLoopMode === 'both';
}

export function isScrollLoopAxisY(cfg: MapCameraConfig): boolean {
  return cfg.scrollLoopMode === 'vertical' || cfg.scrollLoopMode === 'both';
}

export interface StepMapCameraInput {
  cfg: MapCameraConfig;
  camX: number;
  camY: number;
  camTargetX: number;
  camTargetY: number;
  dt: number;
  viewW: number;
  viewH: number;
  mapPixelW: number;
  mapPixelH: number;
  playerTargetX?: number;
  playerTargetY?: number;
}

export interface StepMapCameraResult {
  camX: number;
  camY: number;
  camTargetX: number;
  camTargetY: number;
  renderCamX: number;
  renderCamY: number;
}

export function stepMapCamera(input: StepMapCameraInput): StepMapCameraResult {
  const { cfg, dt, viewW, viewH, mapPixelW, mapPixelH } = input;
  let { camX, camY, camTargetX, camTargetY } = input;

  const autoX = isAutoScrollAxisX(cfg);
  const autoY = isAutoScrollAxisY(cfg);
  const loopX = isScrollLoopAxisX(cfg);
  const loopY = isScrollLoopAxisY(cfg);

  if (autoX) {
    camTargetX += (cfg.autoScrollSpeedX ?? 48) * dt;
  } else if (
    cfg.followTarget === 'player' &&
    typeof input.playerTargetX === 'number'
  ) {
    const tx = input.playerTargetX;
    if (cfg.deadzoneEnabled) {
      const halfW = cfg.deadzoneWidth * 0.5;
      const left = viewW * 0.5 - halfW;
      const right = viewW * 0.5 + halfW;
      const sx = tx - camTargetX;
      if (sx < left) camTargetX -= left - sx;
      else if (sx > right) camTargetX += sx - right;
    } else {
      camTargetX = tx - viewW * 0.5;
    }
  }

  if (autoY) {
    camTargetY += (cfg.autoScrollSpeedY ?? 36) * dt;
  } else if (
    cfg.followTarget === 'player' &&
    typeof input.playerTargetY === 'number'
  ) {
    const ty = input.playerTargetY;
    if (cfg.deadzoneEnabled) {
      const halfH = cfg.deadzoneHeight * 0.5;
      const top = viewH * 0.5 - halfH;
      const bottom = viewH * 0.5 + halfH;
      const sy = ty - camTargetY;
      if (sy < top) camTargetY -= top - sy;
      else if (sy > bottom) camTargetY += sy - bottom;
    } else {
      camTargetY = ty - viewH * 0.5;
    }
  }

  if (cfg.clampToMapBounds) {
    if (!loopX) {
      camTargetX = Math.max(0, Math.min(Math.max(0, mapPixelW - viewW), camTargetX));
    }
    if (!loopY) {
      camTargetY = Math.max(0, Math.min(Math.max(0, mapPixelH - viewH), camTargetY));
    }
  }

  if (cfg.smoothingEnabled) {
    const alpha = 1 - Math.exp(-Math.max(0.5, cfg.smoothingSpeed) * dt);
    camX += (camTargetX - camX) * (autoX ? Math.max(alpha, 0.35) : alpha);
    camY += (camTargetY - camY) * (autoY ? Math.max(alpha, 0.35) : alpha);
  } else {
    camX = camTargetX;
    camY = camTargetY;
  }

  let renderCamX = camX;
  let renderCamY = camY;
  if (cfg.snapToGridEnabled && cfg.snapGridSize > 1) {
    renderCamX = Math.round(renderCamX / cfg.snapGridSize) * cfg.snapGridSize;
    renderCamY = Math.round(renderCamY / cfg.snapGridSize) * cfg.snapGridSize;
  } else if (cfg.pixelPerfect) {
    renderCamX = Math.round(renderCamX);
    renderCamY = Math.round(renderCamY);
  }

  if (cfg.clampToMapBounds) {
    if (!loopX) {
      renderCamX = Math.max(0, Math.min(Math.max(0, mapPixelW - viewW), renderCamX));
    }
    if (!loopY) {
      renderCamY = Math.max(0, Math.min(Math.max(0, mapPixelH - viewH), renderCamY));
    }
  }

  return { camX, camY, camTargetX, camTargetY, renderCamX, renderCamY };
}

export function constrainPlayerInRollingCamera(params: {
  cfg: MapCameraConfig;
  x: number;
  y: number;
  width: number;
  height: number;
  camX: number;
  camY: number;
  viewW: number;
  viewH: number;
  margin?: number;
}): { x: number; y: number } {
  const { cfg, width, height, camX, camY, viewW, viewH } = params;
  if (cfg.autoScrollMode === 'none' || !cfg.autoScrollMode || !cfg.constrainPlayerInAutoScroll) {
    return { x: params.x, y: params.y };
  }
  const margin = params.margin ?? 4;
  let nx = params.x;
  let ny = params.y;
  if (isAutoScrollAxisX(cfg) || cfg.constrainPlayerInAutoScroll) {
    const minX = camX + margin;
    const maxX = camX + Math.max(margin, viewW - width - margin);
    if (maxX >= minX) nx = Math.max(minX, Math.min(maxX, nx));
  }
  if (isAutoScrollAxisY(cfg) || cfg.constrainPlayerInAutoScroll) {
    const minY = camY + margin;
    const maxY = camY + Math.max(margin, viewH - height - margin);
    if (maxY >= minY) ny = Math.max(minY, Math.min(maxY, ny));
  }
  return { x: nx, y: ny };
}

export interface MinimapLayout {
  worldWidth: number;
  worldHeight: number;
  scale: number;
  canvasWidth: number;
  canvasHeight: number;
  tileW: number;
  tileH: number;
}

export interface MinimapEntityMarker {
  x: number;
  y: number;
  width: number;
  height: number;
  tags: string[];
  selected?: boolean;
}

export function computeMinimapLayout(
  mapWidth: number,
  mapHeight: number,
  tileSize: number,
  maxWidth = 192,
  maxHeight = 136
): MinimapLayout {
  const safeW = Math.max(1, mapWidth);
  const safeH = Math.max(1, mapHeight);
  const safeTs = Math.max(1, tileSize);
  const worldWidth = safeW * safeTs;
  const worldHeight = safeH * safeTs;
  const scale = Math.min(maxWidth / worldWidth, maxHeight / worldHeight);
  const canvasWidth = Math.max(48, Math.round(worldWidth * scale));
  const canvasHeight = Math.max(36, Math.round(worldHeight * scale));
  return {
    worldWidth,
    worldHeight,
    scale,
    canvasWidth,
    canvasHeight,
    tileW: Math.max(1, safeTs * scale),
    tileH: Math.max(1, safeTs * scale),
  };
}

export function renderMapMinimap(params: {
  ctx: CanvasRenderingContext2D;
  map: MapData;
  tiles: TileItemConfig[];
  tilesetVisual?: { img: HTMLImageElement; tileSize: number; columns: number } | null;
  entities: MinimapEntityMarker[];
  cameraRect?: { x: number; y: number; w: number; h: number } | null;
  maxWidth?: number;
  maxHeight?: number;
}): MinimapLayout {
  const {
    ctx,
    map,
    tiles,
    tilesetVisual,
    entities,
    cameraRect,
    maxWidth = 192,
    maxHeight = 136,
  } = params;

  const layout = computeMinimapLayout(map.width, map.height, map.tileSize, maxWidth, maxHeight);
  const canvas = ctx.canvas;
  if (canvas.width !== layout.canvasWidth || canvas.height !== layout.canvasHeight) {
    canvas.width = layout.canvasWidth;
    canvas.height = layout.canvasHeight;
  }

  ctx.save();
  ctx.clearRect(0, 0, layout.canvasWidth, layout.canvasHeight);
  ctx.fillStyle = map.backgroundColor || '#0f1624';
  ctx.fillRect(0, 0, layout.canvasWidth, layout.canvasHeight);

  const tileLookup = new Map<number, TileItemConfig>();
  for (const t of tiles) tileLookup.set(t.id, t);

  const visibleLayers = map.layers.filter((l) => l.visible);
  const orderedLayers = [
    ...visibleLayers.filter((l) => (l.renderPass ?? 'Ground') === 'Ground'),
    ...visibleLayers.filter((l) => l.renderPass === 'YSort'),
    ...visibleLayers.filter((l) => l.renderPass === 'Overhead'),
  ];

  const cellW = layout.canvasWidth / Math.max(1, map.width);
  const cellH = layout.canvasHeight / Math.max(1, map.height);

  for (const layer of orderedLayers) {
    for (let r = 0; r < map.height; r++) {
      for (let c = 0; c < map.width; c++) {
        const tileId = layer.tiles[r * map.width + c];
        if (tileId < 0) continue;
        const def = tileLookup.get(tileId);
        const dx = c * cellW;
        const dy = r * cellH;
        const dw = Math.ceil(cellW);
        const dh = Math.ceil(cellH);

        if (tilesetVisual && tilesetVisual.img.complete && tilesetVisual.img.naturalWidth > 0) {
          const srcTs = tilesetVisual.tileSize;
          const cols = Math.max(1, tilesetVisual.columns);
          const sx = (tileId % cols) * srcTs;
          const sy = Math.floor(tileId / cols) * srcTs;
          if (sx + srcTs <= tilesetVisual.img.naturalWidth && sy + srcTs <= tilesetVisual.img.naturalHeight) {
            ctx.drawImage(tilesetVisual.img, sx, sy, srcTs, srcTs, dx, dy, dw, dh);
          } else {
            ctx.fillStyle = def?.color || '#334155';
            ctx.fillRect(dx, dy, dw, dh);
          }
        } else {
          ctx.fillStyle = def?.color || '#334155';
          ctx.fillRect(dx, dy, dw, dh);
        }

        if (layer.hasCollision && def && !def.passable) {
          ctx.fillStyle = 'rgba(245, 158, 11, 0.24)';
          ctx.fillRect(dx, dy, dw, dh);
        }
      }
    }
  }

  // Draw entity markers
  for (const ent of entities) {
    const isPlayer = ent.tags.includes('player');
    const isEnemy = ent.tags.includes('enemy') || ent.tags.includes('hazard');
    const cx = (ent.x + ent.width * 0.5) * layout.scale;
    const cy = (ent.y + ent.height * 0.5) * layout.scale;
    const radius = isPlayer ? 3.4 : isEnemy ? 2.8 : 2.5;

    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = isPlayer ? '#38bdf8' : isEnemy ? '#f43f5e' : '#fbbf24';
    ctx.fill();

    if (isPlayer || ent.selected) {
      ctx.lineWidth = 1.25;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    }
  }

  // Draw active camera viewport rectangle
  if (cameraRect) {
    const rx = Math.max(0.5, cameraRect.x * layout.scale);
    const ry = Math.max(0.5, cameraRect.y * layout.scale);
    const rw = Math.min(layout.canvasWidth - rx, Math.max(4, cameraRect.w * layout.scale));
    const rh = Math.min(layout.canvasHeight - ry, Math.max(4, cameraRect.h * layout.scale));
    ctx.fillStyle = 'rgba(56, 189, 248, 0.1)';
    ctx.fillRect(rx, ry, rw, rh);
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.9)';
    ctx.strokeRect(rx, ry, rw, rh);
  }

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, layout.canvasWidth - 1, layout.canvasHeight - 1);
  ctx.restore();

  return layout;
}


