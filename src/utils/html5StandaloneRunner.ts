export interface StandaloneProjectBundle {
  gameTitle: string;
  systemUi: any;
  gameSystem: any;
  database: any;
  allMaps: any[];
  behaviors: Record<string, any>;
  commonEvents: any[];
  tilesets: any[];
  clips: any[];
}

/**
 * Generates a self-contained, offline HTML5 game file that runs in any modern browser
 * without an external server or dependencies.
 */
export function generateStandaloneHtml5Game(bundle: StandaloneProjectBundle): string {
  const jsonPayload = JSON.stringify(bundle).replace(/<\/script>/g, '<\\/script>');

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>${bundle.gameTitle || 'MakerForge 2D Game'}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; user-select: none; }
    body, html { width: 100%; height: 100%; overflow: hidden; background: #0b1120; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    #wrapper { width: 100%; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; }
    #canvas-container { position: relative; width: 800px; height: 544px; max-width: 100vw; max-height: 100vh; aspect-ratio: 800 / 544; background: #000; box-shadow: 0 10px 40px rgba(0,0,0,0.8); border: 2px solid #334155; }
    canvas { width: 100%; height: 100%; display: block; image-rendering: pixelated; }
    #hud { position: absolute; top: 12px; left: 14px; color: #fff; text-shadow: 1px 1px 2px #000; font-size: 13px; font-weight: 600; pointer-events: none; }
    #dialogue-box { position: absolute; bottom: 16px; left: 24px; right: 24px; min-height: 84px; background: rgba(15, 23, 42, 0.94); border: 2px solid #3b82f6; border-radius: 8px; padding: 12px 16px; color: #fff; font-size: 14px; display: none; line-height: 1.4; box-shadow: 0 6px 20px rgba(0,0,0,0.6); }
    #dialogue-speaker { font-weight: bold; color: #60a5fa; margin-bottom: 4px; font-size: 12px; text-transform: uppercase; letter-spacing: 0.05em; }
    #controls-hint { position: absolute; bottom: 8px; right: 12px; color: rgba(255,255,255,0.4); font-size: 11px; pointer-events: none; }
  </style>
</head>
<body>
  <div id="wrapper">
    <div id="canvas-container">
      <canvas id="gameCanvas" width="800" height="544"></canvas>
      <div id="hud">
        <span id="hp-label">HP: 100</span> | <span id="gold-label">Vàng: 0</span>
      </div>
      <div id="dialogue-box">
        <div id="dialogue-speaker">NPC</div>
        <div id="dialogue-text">...</div>
      </div>
      <div id="controls-hint">WASD / Phím Mũi tên: Di chuyển | Space / E: Tương tác | J: Đánh thường | Shift: Lướt</div>
    </div>
  </div>

  <script>
    const PROJECT = ${jsonPayload};

    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');
    const hudHp = document.getElementById('hp-label');
    const hudGold = document.getElementById('gold-label');
    const dlgBox = document.getElementById('dialogue-box');
    const dlgSpeaker = document.getElementById('dialogue-speaker');
    const dlgText = document.getElementById('dialogue-text');

    // Audio synthesizer via Web Audio
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    let audioCtx = null;
    function playBeep(freq = 440, type = 'sine', duration = 0.1) {
      try {
        if (!audioCtx) audioCtx = new AudioCtx();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
        gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + duration);
      } catch (e) {}
    }

    // Input
    const keys = {};
    window.addEventListener('keydown', (e) => {
      keys[e.code] = true;
      if (['Space', 'KeyE', 'KeyJ', 'ShiftLeft'].includes(e.code)) e.preventDefault();
      if ((e.code === 'Space' || e.code === 'KeyE') && dlgBox.style.display === 'block') {
        dlgBox.style.display = 'none';
        playBeep(520, 'triangle', 0.08);
      }
    });
    window.addEventListener('keyup', (e) => { keys[e.code] = false; });

    // Active Map & Entities
    const startMapId = PROJECT.systemUi?.startMapId || (PROJECT.allMaps[0] ? PROJECT.allMaps[0].id : 'map_forest');
    let currentMap = PROJECT.allMaps.find(m => m.id === startMapId) || PROJECT.allMaps[0];
    let player = {
      x: 320,
      y: 240,
      width: 24,
      height: 28,
      speed: 160,
      hp: PROJECT.systemUi?.startingHp || 100,
      maxHp: 100,
      gold: PROJECT.systemUi?.startingGold || 0,
      invuln: 0,
      slashTimer: 0
    };

    let enemies = [];
    function initMapEntities() {
      enemies = [];
      if (currentMap && currentMap.entities) {
        currentMap.entities.forEach(ent => {
          if (ent.tags && ent.tags.includes('player')) {
            player.x = ent.x;
            player.y = ent.y;
          } else if (ent.tags && ent.tags.includes('enemy')) {
            enemies.push({
              id: ent.instanceId,
              name: ent.name,
              x: ent.x,
              y: ent.y,
              spawnX: ent.x,
              spawnY: ent.y,
              width: ent.physicsOverride?.width || 24,
              height: ent.physicsOverride?.height || 24,
              hp: 60,
              maxHp: 60,
              speed: ent.enemyAi?.moveSpeed || 75,
              preset: ent.enemyAi?.preset || 'Chase',
              loot: ent.lootTable || { goldMin: 15, goldMax: 35, goldChancePercent: 90 },
              aiTimer: 0
            });
          }
        });
      }
    }
    initMapEntities();

    // Game loop
    let lastTime = performance.now();
    let cameraX = 0;
    let cameraY = 0;

    function gameLoop(now) {
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      // Player Movement
      if (dlgBox.style.display !== 'block') {
        let ix = 0, iy = 0;
        if (keys['KeyA'] || keys['ArrowLeft']) ix -= 1;
        if (keys['KeyD'] || keys['ArrowRight']) ix += 1;
        if (keys['KeyW'] || keys['ArrowUp']) iy -= 1;
        if (keys['KeyS'] || keys['ArrowDown']) iy += 1;
        if (ix !== 0 && iy !== 0) { ix *= 0.7071; iy *= 0.7071; }

        let curSpeed = player.speed;
        if (keys['ShiftLeft'] || keys['ShiftRight']) curSpeed *= 1.6;

        player.x += ix * curSpeed * dt;
        player.y += iy * curSpeed * dt;

        // Slash attack (J key)
        if (player.slashTimer > 0) player.slashTimer -= dt;
        if (keys['KeyJ'] && player.slashTimer <= 0) {
          player.slashTimer = 0.28;
          playBeep(330, 'sawtooth', 0.12);
          // Hit enemies
          enemies.forEach(en => {
            const dist = Math.hypot(en.x - player.x, en.y - player.y);
            if (dist < 48) {
              en.hp -= 25;
              playBeep(180, 'square', 0.15);
              if (en.hp <= 0) {
                const lootG = Math.floor(Math.random() * (en.loot.goldMax - en.loot.goldMin + 1)) + en.loot.goldMin;
                player.gold += lootG;
                playBeep(660, 'sine', 0.2);
              }
            }
          });
          enemies = enemies.filter(e => e.hp > 0);
        }
      }

      // Enemy AI
      enemies.forEach(en => {
        en.aiTimer -= dt;
        const dx = player.x - en.x;
        const dy = player.y - en.y;
        const dist = Math.hypot(dx, dy) || 1;

        if (en.preset === 'Chase') {
          if (dist < 180 && dist > 16) {
            en.x += (dx / dist) * en.speed * dt;
            en.y += (dy / dist) * en.speed * dt;
          }
        } else if (en.preset === 'Patrol') {
          if (en.aiTimer <= 0) {
            en.targetX = en.spawnX + (Math.random() - 0.5) * 160;
            en.targetY = en.spawnY + (Math.random() - 0.5) * 160;
            en.aiTimer = 1.8 + Math.random();
          }
          if (en.targetX) {
            const tdx = en.targetX - en.x;
            const tdy = en.targetY - en.y;
            const tdist = Math.hypot(tdx, tdy) || 1;
            if (tdist > 8) {
              en.x += (tdx / tdist) * en.speed * dt;
              en.y += (tdy / tdist) * en.speed * dt;
            }
          }
        }

        // Damage player on touch
        if (dist < 24 && player.invuln <= 0) {
          player.hp = Math.max(0, player.hp - 10);
          player.invuln = 0.6;
          playBeep(140, 'sawtooth', 0.2);
        }
      });
      if (player.invuln > 0) player.invuln -= dt;

      // Camera & Side Auto-Rolling
      const camCfg = currentMap.camera || {};
      const autoMode = camCfg.autoScrollMode || 'none';
      const loopMode = camCfg.scrollLoopMode || 'none';
      const autoX = autoMode === 'horizontal' || autoMode === 'both';
      const autoY = autoMode === 'vertical' || autoMode === 'both';
      const loopX = loopMode === 'horizontal' || loopMode === 'both';
      const loopY = loopMode === 'vertical' || loopMode === 'both';
      const ts = currentMap.tileSize || 32;
      const mapPixelW = (currentMap.width || 25) * ts;
      const mapPixelH = (currentMap.height || 17) * ts;

      if (autoX) {
        cameraX += (Number(camCfg.autoScrollSpeedX ?? 48) || 0) * dt;
      } else if (camCfg.followTarget !== 'none') {
        cameraX = player.x - canvas.width * 0.5 + player.width * 0.5;
      }

      if (autoY) {
        cameraY += (Number(camCfg.autoScrollSpeedY ?? 36) || 0) * dt;
      } else if (camCfg.followTarget !== 'none') {
        cameraY = player.y - canvas.height * 0.5 + player.height * 0.5;
      }

      if (camCfg.clampToMapBounds !== false) {
        if (!loopX) {
          cameraX = Math.max(0, Math.min(Math.max(0, mapPixelW - canvas.width), cameraX));
        }
        if (!loopY) {
          cameraY = Math.max(0, Math.min(Math.max(0, mapPixelH - canvas.height), cameraY));
        }
      }

      if (autoMode !== 'none' && camCfg.constrainPlayerInAutoScroll !== false) {
        player.x = Math.max(cameraX + 4, Math.min(cameraX + canvas.width - player.width - 4, player.x));
        player.y = Math.max(cameraY + 4, Math.min(cameraY + canvas.height - player.height - 4, player.y));
      }

      if (loopX && mapPixelW > 0 && (cameraX >= mapPixelW || cameraX < 0)) {
        const sx = Math.floor(cameraX / mapPixelW) * mapPixelW;
        cameraX -= sx;
        player.x -= sx;
      }
      if (loopY && mapPixelH > 0 && (cameraY >= mapPixelH || cameraY < 0)) {
        const sy = Math.floor(cameraY / mapPixelH) * mapPixelH;
        cameraY -= sy;
        player.y -= sy;
      }

      // Update HUD
      hudHp.textContent = 'HP: ' + player.hp + '/' + player.maxHp;
      hudGold.textContent = 'Vàng: ' + player.gold + 'G';

      // Render
      ctx.fillStyle = currentMap.backgroundColor || '#15803d';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.save();
      ctx.translate(-Math.round(cameraX), -Math.round(cameraY));

      // Draw map tiles using active project tileset palette (with seamless loop support)
      const activeTileset = (PROJECT.tilesets || []).find(t => t.id === currentMap.tilesetId) || (PROJECT.tilesets || [])[0];
      const tilePalette = {};
      if (activeTileset && Array.isArray(activeTileset.tiles)) {
        activeTileset.tiles.forEach(td => { tilePalette[td.id] = td; });
      }
      const fallbackTileColors = ['#15803d', '#b45309', '#0284c7', '#334155', '#475569'];
      const startCol = loopX ? Math.floor(cameraX / ts) - 1 : 0;
      const endCol = loopX ? Math.ceil((cameraX + canvas.width) / ts) + 1 : currentMap.width - 1;
      const startRow = loopY ? Math.floor(cameraY / ts) - 1 : 0;
      const endRow = loopY ? Math.ceil((cameraY + canvas.height) / ts) + 1 : currentMap.height - 1;
      if (currentMap.layers) {
        currentMap.layers.forEach(layer => {
          if (!layer.visible) return;
          for (let r = startRow; r <= endRow; r++) {
            const wr = loopY ? ((r % currentMap.height) + currentMap.height) % currentMap.height : r;
            if (wr < 0 || wr >= currentMap.height) continue;
            for (let c = startCol; c <= endCol; c++) {
              const wc = loopX ? ((c % currentMap.width) + currentMap.width) % currentMap.width : c;
              if (wc < 0 || wc >= currentMap.width) continue;
              const tile = layer.tiles[wr * currentMap.width + wc];
              if (tile >= 0) {
                const px = c * ts;
                const py = r * ts;
                const def = tilePalette[tile];
                ctx.fillStyle = (def && def.color) ? def.color : (fallbackTileColors[tile] || '#475569');
                ctx.fillRect(px, py, ts, ts);
                ctx.strokeStyle = (def && def.borderColor) ? def.borderColor : 'rgba(0,0,0,0.06)';
                ctx.strokeRect(px, py, ts, ts);
              }
            }
          }
        });
      }

      // Draw Enemies
      enemies.forEach(en => {
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(en.x, en.y, en.width, en.height);
        // HP bar
        ctx.fillStyle = '#000';
        ctx.fillRect(en.x, en.y - 6, en.width, 3);
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(en.x, en.y - 6, Math.max(0, en.width * (en.hp / en.maxHp)), 3);
      });

      // Draw Player
      ctx.fillStyle = player.invuln > 0 ? '#38bdf8' : '#2563eb';
      ctx.fillRect(player.x, player.y, player.width, player.height);

      // Player Slash FX
      if (player.slashTimer > 0) {
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(player.x + player.width * 0.5, player.y + player.height * 0.5, 36, -0.6, 0.6);
        ctx.stroke();
      }

      ctx.restore();

      requestAnimationFrame(gameLoop);
    }
    requestAnimationFrame(gameLoop);
  </script>
</body>
</html>`;
}
