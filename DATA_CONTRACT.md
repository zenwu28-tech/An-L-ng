# MakerForge 2D — External Asset Data Contracts (`DATA_CONTRACT.md`)

Tài liệu này quy định chuẩn JSON chính xác để 2 công cụ vệ tinh (**App Map Editor** và **App VFX & Skill Editor**) xuất dữ liệu nạp trực tiếp vào **MakerForge 2D** thông qua nút **"Import External Asset (Map / VFX)"** và hệ thống **Hot-Reload (`FileSystemWatcher`)**.

---

## 1. `ExternalMapPackage` (Xuất từ App Map Editor)

- **Thư mục đích khi Import:**
  - File `.json` bản đồ chuẩn hóa được lưu vào `data/maps/<mapId>.json` (bản gốc external giữ tại `data/maps/<mapId>.external.json`).
  - File ảnh tileset `.png` đi kèm (`tilesetImagePath`) được tự động copy vào `assets/tilesets/<mapId>_tileset.png` và nạp vào **Resource Manager** + **Custom Database** (bảng `ExternalMaps`).
- **Quy ước đường dẫn ảnh:** `tilesetImagePath` nên để đường dẫn tương đối cạnh file `.json` (ví dụ `"tileset_dungeon.png"` hoặc `"assets/tileset_dungeon.png"`).

### JSON Mẫu Chính Xác (`ExternalMapPackage`)

```json
{
  "schemaVersion": "1.0",
  "assetType": "ExternalMapPackage",
  "mapId": "ext_dungeon_01",
  "mapName": "Crimson Crypt",
  "gridWidth": 25,
  "gridHeight": 17,
  "tileSize": 32,
  "tilesetImagePath": "crimson_tileset.png",
  "tilesetColumns": 8,
  "tilesetRows": 4,
  "backgroundColor": "#0f1624",
  "gravity": {
    "x": 0,
    "y": 0
  },
  "layers": [
    {
      "id": "ground",
      "name": "Ground Floor",
      "visible": true,
      "hasCollision": false,
      "autoTile": true,
      "tiles": [
        0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0
      ]
    },
    {
      "id": "walls",
      "name": "Stone Walls",
      "visible": true,
      "hasCollision": true,
      "autoTile": true,
      "tiles": [
        3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3
      ]
    }
  ],
  "spawns": [
    {
      "id": "spawn_player",
      "name": "Hero Spawn",
      "kind": "player",
      "x": 96,
      "y": 160,
      "width": 26,
      "height": 26,
      "tags": ["player"],
      "behaviorId": "",
      "metadata": {
        "speed": "165"
      }
    },
    {
      "id": "spawn_boss_01",
      "name": "Crypt Warden",
      "kind": "enemy",
      "x": 480,
      "y": 256,
      "width": 30,
      "height": 30,
      "tags": ["enemy", "boss"],
      "behaviorId": "behavior_totem",
      "metadata": {
        "hp": "240",
        "cooldown": "1.4"
      }
    }
  ],
  "colliders": [
    {
      "id": "col_pillar_01",
      "name": "Ruined Pillar",
      "x": 320,
      "y": 192,
      "width": 32,
      "height": 64,
      "isSolid": true,
      "isTrigger": false,
      "tag": "wall"
    }
  ],
  "camera": {
    "followTarget": "player",
    "clampToMapBounds": true,
    "deadzoneEnabled": true,
    "deadzoneWidth": 96,
    "deadzoneHeight": 64,
    "smoothingEnabled": true,
    "smoothingSpeed": 8,
    "lookAheadX": 0,
    "lookAheadY": 0,
    "snapToGridEnabled": false,
    "snapGridSize": 32,
    "pixelPerfect": true
  }
}
```

> **Lưu ý mảng `tiles`:** Độ dài chuẩn của mỗi lớp `layers[i].tiles` bằng `gridWidth * gridHeight`. Ô trống dùng giá trị `-1`; nếu thiếu phần tử Engine sẽ tự đệm `-1`.

---

## 2. `ExternalVfxSkillPackage` (Xuất từ App VFX & Skill Editor)

- **Thư mục đích khi Import:**
  - File `.json` kỹ năng/VFX được lưu vào `data/vfx/<skillId>.vfx.json`.
  - File sprite sheet `.png` (`spriteSheetPath`) được copy vào `assets/vfx/<skillId>_vfx.png`.
  - File âm thanh đi kèm (nếu có trong `audio.castSfxPath` / `audio.impactSfxPath`) được copy vào `assets/audio/sfx/`.
  - Engine tự động đăng ký Animation Clip vào **Resource Manager**, thêm Kỹ năng vào **Game System (`Skills` & `HUD SkillSlots`)**, và chèn/cập nhật bản ghi vào **Custom Database** (bảng `VfxSkills`).

### JSON Mẫu Chính Xác (`ExternalVfxSkillPackage`)

```json
{
  "schemaVersion": "1.0",
  "assetType": "ExternalVfxSkillPackage",
  "skillId": "vfx_crimson_nova",
  "skillName": "Crimson Nova",
  "skillType": "Active Magic",
  "element": "Fire",
  "mpCost": 14,
  "cooldownSeconds": 1.6,
  "iconIndex": 3,
  "description": "Unleashes a ring of fiery particles and shockwave frames around the target.",
  "spriteSheetPath": "crimson_nova_sheet.png",
  "animation": {
    "frameWidth": 64,
    "frameHeight": 64,
    "columns": 4,
    "rows": 2,
    "startFrame": 0,
    "endFrame": 7,
    "fps": 14,
    "loop": false,
    "blendMode": "Additive"
  },
  "particles": {
    "enabled": true,
    "burstCount": 28,
    "lifetimeSeconds": 0.65,
    "speedMin": 65,
    "speedMax": 210,
    "sizeMin": 3,
    "sizeMax": 8,
    "spreadDegrees": 360,
    "gravityY": -24,
    "startColor": "#fb923c",
    "endColor": "#ef4444"
  },
  "hitbox": {
    "shape": "Circle",
    "offsetX": 0,
    "offsetY": 0,
    "width": 84,
    "height": 84,
    "radius": 52,
    "projectileSpeed": 300,
    "rangePx": 340,
    "knockback": 140
  },
  "damage": {
    "baseDamage": 40,
    "formula": "a.mat * 2.8 - b.def * 1.1",
    "critRateBonus": 0.12,
    "hitDelaySeconds": 0.06,
    "screenShakePower": 5,
    "flashColor": "#f97316"
  },
  "audio": {
    "castSfxPath": "",
    "impactSfxPath": "",
    "volume": 0.85
  },
  "triggerCommands": [
    {
      "type": "ShakeScreen",
      "parameters": {
        "power": "5",
        "duration": "0.22"
      }
    },
    {
      "type": "FlashScreen",
      "parameters": {
        "color": "#f97316"
      }
    },
    {
      "type": "PlaySE",
      "parameters": {
        "audioId": "sfx_fire_nova"
      }
    }
  ]
}
```

---

## 3. Cơ chế Hot-Reload (`FileSystemWatcher`)

- Engine theo dõi thời gian thực các tệp `*.json` và `*.png` trong thư mục Project hiện tại (`data/maps/`, `data/vfx/`, `data/database/`, `data/behaviors/`, `assets/tilesets/`, `assets/vfx/`, `assets/sprites/`, `assets/icons/`).
- Khi App Map hoặc App VFX lưu đè file mới vào Project, Engine tự động debounce (~180ms) và nạp lại Texture GPU + Map/Skill trên Viewport mà không cần khởi động lại.
