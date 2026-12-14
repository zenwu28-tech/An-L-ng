import { EnemyAiConfig, LootDropTable, MapData, TileLayerData } from '../types/engine';

export interface GridCoord {
  c: number;
  r: number;
}

/**
 * Builds a 2D boolean grid (true = solid/blocked) from map tile layers with collision
 * and static solid entities.
 */
export function buildCollisionGrid(map: MapData): boolean[][] {
  const grid: boolean[][] = [];
  for (let r = 0; r < map.height; r++) {
    grid[r] = new Array(map.width).fill(false);
  }

  // Mark solid tiles
  for (const layer of map.layers) {
    if (!layer.visible || !layer.hasCollision) continue;
    for (let r = 0; r < map.height; r++) {
      for (let c = 0; c < map.width; c++) {
        const idx = r * map.width + c;
        const tileId = layer.tiles[idx];
        if (tileId >= 0) {
          // If tileId is 2 (water) or 3 (wall), or layer has collision
          grid[r][c] = true;
        }
      }
    }
  }

  return grid;
}

/**
 * A* Pathfinding algorithm on the map grid.
 * Returns an array of pixel waypoints [{x, y}, ...] from start to goal.
 */
export function findAStarPath(
  grid: boolean[][],
  mapWidth: number,
  mapHeight: number,
  tileSize: number,
  startPixelX: number,
  startPixelY: number,
  goalPixelX: number,
  goalPixelY: number
): { x: number; y: number }[] {
  const startC = Math.max(0, Math.min(mapWidth - 1, Math.floor(startPixelX / tileSize)));
  const startR = Math.max(0, Math.min(mapHeight - 1, Math.floor(startPixelY / tileSize)));
  const goalC = Math.max(0, Math.min(mapWidth - 1, Math.floor(goalPixelX / tileSize)));
  const goalR = Math.max(0, Math.min(mapHeight - 1, Math.floor(goalPixelY / tileSize)));

  if (startC === goalC && startR === goalR) return [];

  interface Node {
    c: number;
    r: number;
    g: number;
    h: number;
    f: number;
    parent?: Node;
  }

  const openList: Node[] = [];
  const closedSet = new Set<string>();

  const startNode: Node = {
    c: startC,
    r: startR,
    g: 0,
    h: Math.abs(goalC - startC) + Math.abs(goalR - startR),
    f: Math.abs(goalC - startC) + Math.abs(goalR - startR),
  };
  openList.push(startNode);

  const key = (c: number, r: number) => `${c}_${r}`;

  let iterations = 0;
  const maxIterations = 350; // Cap for real-time 60 FPS performance

  while (openList.length > 0 && iterations++ < maxIterations) {
    // Find node with lowest f
    let bestIdx = 0;
    for (let i = 1; i < openList.length; i++) {
      if (openList[i].f < openList[bestIdx].f) {
        bestIdx = i;
      }
    }

    const current = openList.splice(bestIdx, 1)[0];
    closedSet.add(key(current.c, current.r));

    if (current.c === goalC && current.r === goalR) {
      // Reconstruct path
      const path: { x: number; y: number }[] = [];
      let curr: Node | undefined = current;
      while (curr && curr.parent) {
        path.unshift({
          x: curr.c * tileSize + tileSize * 0.5,
          y: curr.r * tileSize + tileSize * 0.5,
        });
        curr = curr.parent;
      }
      return path;
    }

    // Neighbors (4 directions)
    const neighbors = [
      { c: current.c + 1, r: current.r },
      { c: current.c - 1, r: current.r },
      { c: current.c, r: current.r + 1 },
      { c: current.c, r: current.r - 1 },
    ];

    for (const n of neighbors) {
      if (n.c < 0 || n.c >= mapWidth || n.r < 0 || n.r >= mapHeight) continue;
      if (grid[n.r][n.c] && !(n.c === goalC && n.r === goalR)) continue;
      if (closedSet.has(key(n.c, n.r))) continue;

      const gScore = current.g + 1;
      let existing = openList.find((node) => node.c === n.c && node.r === n.r);

      if (!existing) {
        const hScore = Math.abs(goalC - n.c) + Math.abs(goalR - n.r);
        existing = {
          c: n.c,
          r: n.r,
          g: gScore,
          h: hScore,
          f: gScore + hScore,
          parent: current,
        };
        openList.push(existing);
      } else if (gScore < existing.g) {
        existing.g = gScore;
        existing.f = gScore + existing.h;
        existing.parent = current;
      }
    }
  }

  // Fallback: direct line to goal if no clear A* path found
  return [{ x: goalPixelX, y: goalPixelY }];
}

export interface ResolvedLootResult {
  gold: number;
  items: { itemId: string; itemName: string; quantity: number }[];
}

/**
 * Rolls loot drops and gold according to a LootDropTable.
 */
export function evaluateLootDrops(table: LootDropTable): ResolvedLootResult {
  let gold = 0;
  if (Math.random() * 100 <= (table.goldChancePercent ?? 100)) {
    const minG = Math.max(0, table.goldMin);
    const maxG = Math.max(minG, table.goldMax);
    gold = minG + Math.floor(Math.random() * (maxG - minG + 1));
  }

  const items: { itemId: string; itemName: string; quantity: number }[] = [];
  if (table.drops && table.drops.length > 0) {
    for (const drop of table.drops) {
      if (Math.random() * 100 <= drop.chancePercent) {
        const minQ = Math.max(1, drop.minQty || 1);
        const maxQ = Math.max(minQ, drop.maxQty || 1);
        const qty = minQ + Math.floor(Math.random() * (maxQ - minQ + 1));
        items.push({
          itemId: drop.itemId,
          itemName: drop.itemName || drop.itemId,
          quantity: qty,
        });
      }
    }
  }

  return { gold, items };
}
