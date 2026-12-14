import {
  CraftingCategory,
  CraftingIngredient,
  CraftingRecipeConfig,
  CustomDatabaseData,
  DatabaseFieldSchema,
  DatabaseRow,
  GameItemEntry,
  GameSystemConfig,
} from '../types/engine';

export const CRAFTING_RECIPES_TABLE_ID = 'CraftingRecipes';
export const ITEMS_TABLE_ID = 'Items';

export const CRAFTING_CATEGORIES: CraftingCategory[] = [
  'Potion',
  'Equipment',
  'Material',
  'Relic',
  'Custom',
];

export const CRAFTING_STATIONS: string[] = [
  'Any',
  'Alchemy Table',
  'Blacksmith Forge',
  'Campfire',
  'Arcane Loom',
];

export const CRAFTING_RECIPES_TABLE_SCHEMA: DatabaseFieldSchema[] = [
  { fieldKey: 'name', label: 'Recipe Name', type: 'String', defaultValue: 'New Recipe' },
  {
    fieldKey: 'category',
    label: 'Category',
    type: 'Enum',
    options: ['Potion', 'Equipment', 'Material', 'Relic', 'Custom'],
    defaultValue: 'Potion',
  },
  {
    fieldKey: 'station',
    label: 'Station',
    type: 'Enum',
    options: CRAFTING_STATIONS,
    defaultValue: 'Any',
  },
  { fieldKey: 'description', label: 'Description', type: 'MultilineText', defaultValue: '' },
  {
    fieldKey: 'ingredients',
    label: 'Ingredients (itemId:qty)',
    type: 'Array',
    arrayElementType: 'String',
    defaultValue: '["item_healing_herb:2"]',
  },
  {
    fieldKey: 'resultItemId',
    label: 'Result Item',
    type: 'TableRef',
    referenceTable: ITEMS_TABLE_ID,
    defaultValue: 'item_healing_herb',
  },
  { fieldKey: 'resultQuantity', label: 'Result Qty', type: 'Int', defaultValue: '1' },
  { fieldKey: 'goldCost', label: 'Gold Cost', type: 'Int', defaultValue: '0' },
  { fieldKey: 'successRatePercent', label: 'Success %', type: 'Int', defaultValue: '100' },
  { fieldKey: 'unlockedByDefault', label: 'Unlocked By Default', type: 'Boolean', defaultValue: 'true' },
];

export const BUILTIN_CRAFTING_ITEMS: GameItemEntry[] = [
  {
    id: 'item_slime_gel',
    name: 'Slime Gel',
    category: 'KeyItem',
    quantity: 3,
    healHp: 0,
    healMp: 0,
    price: 18,
    iconIndex: 0,
    description: 'Translucent alchemical gel harvested from forest slimes. Used in potions.',
  },
  {
    id: 'item_ember_core',
    name: 'Ember Core',
    category: 'KeyItem',
    quantity: 2,
    healHp: 0,
    healMp: 0,
    price: 55,
    iconIndex: 15,
    description: 'Warm crystalline shard pulsing with concentrated fire energy.',
  },
  {
    id: 'item_elixir_vitality',
    name: 'Elixir of Vitality',
    category: 'Consumable',
    quantity: 1,
    healHp: 120,
    healMp: 40,
    price: 140,
    iconIndex: 0,
    cureStatusIds: ['status_poison', 'status_burn'],
    description: 'Distilled restorative tonic that recovers 120 HP, 40 MP, and cleanses DoTs.',
  },
  {
    id: 'item_ember_blade',
    name: 'Ember Blade',
    category: 'Equipment',
    quantity: 1,
    healHp: 0,
    healMp: 0,
    price: 420,
    iconIndex: 2,
    description: 'Tempered steel edge infused with Ember Core fire runes.',
  },
];

export const BUILTIN_CRAFTING_RECIPES: CraftingRecipeConfig[] = [
  {
    id: 'recipe_elixir_vitality',
    name: 'Elixir of Vitality',
    category: 'Potion',
    station: 'Alchemy Table',
    description: 'Combine Healing Herbs and Mana Dew to distill a high-potency restorative elixir.',
    ingredients: [
      { itemId: 'item_healing_herb', quantity: 2 },
      { itemId: 'item_mana_dew', quantity: 1 },
    ],
    resultItemId: 'item_elixir_vitality',
    resultQuantity: 1,
    goldCost: 25,
    successRatePercent: 100,
    unlockedByDefault: true,
    iconIndex: 0,
  },
  {
    id: 'recipe_antidote_brew',
    name: 'Antidote Tonic',
    category: 'Potion',
    station: 'Campfire',
    description: 'Neutralize slime toxins with fresh herbs to brew a cleansing Antidote Tonic.',
    ingredients: [
      { itemId: 'item_healing_herb', quantity: 1 },
      { itemId: 'item_slime_gel', quantity: 1 },
    ],
    resultItemId: 'item_antidote',
    resultQuantity: 1,
    goldCost: 10,
    successRatePercent: 100,
    unlockedByDefault: true,
    iconIndex: 1,
  },
  {
    id: 'recipe_ember_blade',
    name: 'Ember Blade',
    category: 'Equipment',
    station: 'Blacksmith Forge',
    description: 'Temper an Iron Blade with twin Ember Cores to forge a blazing weapon.',
    ingredients: [
      { itemId: 'item_iron_blade', quantity: 1 },
      { itemId: 'item_ember_core', quantity: 2 },
    ],
    resultItemId: 'item_ember_blade',
    resultQuantity: 1,
    goldCost: 80,
    successRatePercent: 100,
    unlockedByDefault: true,
    iconIndex: 2,
  },
  {
    id: 'recipe_mana_condense',
    name: 'Concentrated Mana Dew',
    category: 'Material',
    station: 'Alchemy Table',
    description: 'Fuse Slime Gel with an Ember Core to crystallize twin vials of Mana Dew.',
    ingredients: [
      { itemId: 'item_slime_gel', quantity: 1 },
      { itemId: 'item_ember_core', quantity: 1 },
    ],
    resultItemId: 'item_mana_dew',
    resultQuantity: 2,
    goldCost: 15,
    successRatePercent: 100,
    unlockedByDefault: true,
    iconIndex: 8,
  },
];

function parseBoolString(raw: string | undefined, fallback = true): boolean {
  if (!raw) return fallback;
  const s = raw.trim().toLowerCase();
  return s === 'true' || s === '1' || s === 'yes';
}

function parseIntString(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? Math.round(n) : fallback;
}

function normalizeCraftingCategory(raw: string | undefined): CraftingCategory {
  if (
    raw === 'Potion' ||
    raw === 'Equipment' ||
    raw === 'Material' ||
    raw === 'Relic' ||
    raw === 'Custom'
  ) {
    return raw;
  }
  return 'Potion';
}

export function serializeIngredientsArray(ingredients: CraftingIngredient[]): string[] {
  return ingredients
    .filter((ing) => ing.itemId && ing.quantity > 0)
    .map((ing) => `${ing.itemId}:${Math.max(1, Math.round(ing.quantity))}`);
}

export function parseIngredientsField(raw: string | undefined): CraftingIngredient[] {
  if (!raw || !raw.trim()) return [];
  const list: string[] = [];
  const trimmed = raw.trim();
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        for (const entry of parsed) {
          if (typeof entry === 'string') {
            list.push(entry);
          } else if (entry && typeof entry === 'object' && 'itemId' in entry) {
            const obj = entry as { itemId?: unknown; quantity?: unknown };
            if (typeof obj.itemId === 'string' && obj.itemId.trim()) {
              const q = Math.max(1, Math.round(Number(obj.quantity) || 1));
              list.push(`${obj.itemId.trim()}:${q}`);
            }
          }
        }
      }
    } catch {
      list.push(...trimmed.split(','));
    }
  } else {
    list.push(...trimmed.split(','));
  }

  const merged = new Map<string, number>();
  for (const token of list) {
    const clean = token.trim();
    if (!clean) continue;
    const sepIdx = clean.lastIndexOf(':');
    const itemId = (sepIdx > 0 ? clean.slice(0, sepIdx) : clean).trim();
    const qty = sepIdx > 0 ? Math.max(1, Math.round(Number(clean.slice(sepIdx + 1)) || 1)) : 1;
    if (!itemId) continue;
    merged.set(itemId, (merged.get(itemId) ?? 0) + qty);
  }
  return Array.from(merged.entries()).map(([itemId, quantity]) => ({ itemId, quantity }));
}

export function recipeToDatabaseRow(recipe: CraftingRecipeConfig): DatabaseRow {
  return {
    id: recipe.id,
    values: {
      name: recipe.name,
      category: recipe.category,
      station: recipe.station || 'Any',
      description: recipe.description || '',
      ingredients: JSON.stringify(serializeIngredientsArray(recipe.ingredients)),
      resultItemId: recipe.resultItemId,
      resultQuantity: String(Math.max(1, Math.round(recipe.resultQuantity || 1))),
      goldCost: String(Math.max(0, Math.round(recipe.goldCost || 0))),
      successRatePercent: String(
        Math.max(1, Math.min(100, Math.round(recipe.successRatePercent ?? 100)))
      ),
      unlockedByDefault: String(recipe.unlockedByDefault !== false),
    },
  };
}

export function databaseRowToRecipe(row: DatabaseRow): CraftingRecipeConfig {
  const v = row.values || {};
  const name = (v.name || row.id || 'Crafted Item').trim();
  return {
    id: row.id,
    name,
    category: normalizeCraftingCategory(v.category),
    station: (v.station || 'Any').trim() || 'Any',
    description: v.description || '',
    ingredients: parseIngredientsField(v.ingredients),
    resultItemId: (v.resultItemId || '').trim(),
    resultQuantity: Math.max(1, parseIntString(v.resultQuantity, 1)),
    goldCost: Math.max(0, parseIntString(v.goldCost, 0)),
    successRatePercent: Math.max(1, Math.min(100, parseIntString(v.successRatePercent, 100))),
    unlockedByDefault: parseBoolString(v.unlockedByDefault, true),
  };
}

export function gameItemToDatabaseRow(item: GameItemEntry): DatabaseRow {
  return {
    id: item.id,
    values: {
      name: item.name,
      icon: JSON.stringify({
        sheet: 'assets/icons/iconset.png',
        index: typeof item.iconIndex === 'number' ? item.iconIndex : 0,
      }),
      description: item.description || '',
      price: String(Math.max(0, Math.round(item.price || 0))),
      consumable: String(item.category === 'Consumable'),
      tint:
        item.category === 'Equipment'
          ? '#60a5faff'
          : item.category === 'KeyItem'
            ? '#fbbf24ff'
            : '#22c55eff',
      useSfx:
        item.category === 'Equipment'
          ? 'assets/audio/sfx/slash.wav'
          : 'assets/audio/sfx/heal.wav',
      healFormula:
        item.healHp > 0
          ? `a.mat * 0 + ${Math.round(item.healHp)}`
          : item.healMp > 0
            ? `a.mat * 0 + ${Math.round(item.healMp)}`
            : '0',
      category: item.category,
      healHp: String(Math.max(0, Math.round(item.healHp || 0))),
      healMp: String(Math.max(0, Math.round(item.healMp || 0))),
    },
  };
}

function parseIconIndex(raw: string | undefined): number | undefined {
  if (!raw) return undefined;
  try {
    const obj = JSON.parse(raw) as { index?: unknown };
    if (typeof obj.index === 'number' && Number.isFinite(obj.index)) {
      return obj.index;
    }
  } catch {
    const num = Number(raw);
    if (Number.isFinite(num)) return Math.round(num);
  }
  return undefined;
}

function inferCategoryFromDbRow(v: Record<string, string>): GameItemEntry['category'] {
  if (v.category === 'Consumable' || v.category === 'Equipment' || v.category === 'KeyItem') {
    return v.category;
  }
  if (v.consumable === 'true') return 'Consumable';
  if (v.consumable === 'false') return 'Equipment';
  return 'Consumable';
}

function inferNumericEffectFromFormula(raw: string | undefined): number {
  if (!raw) return 0;
  const trimmed = raw.trim();
  if (/^\d+(\.\d+)?$/.test(trimmed)) return Math.round(Number(trimmed));
  const plusMatch = trimmed.match(/\+\s*(\d+)\s*$/);
  if (plusMatch) return Math.round(Number(plusMatch[1]));
  return 0;
}

/**
 * Merges Database `Items` rows + `gameSystem.startingItems` + optional runtime inventory
 * into one unified item catalog so any item created in the Database can be used as an
 * ingredient or crafted output.
 */
export function resolveCraftableItemCatalog(
  gameSystem?: Pick<GameSystemConfig, 'startingItems'> | null,
  database?: CustomDatabaseData | null,
  extraInventory?: GameItemEntry[] | null
): GameItemEntry[] {
  const byId = new Map<string, GameItemEntry>();

  const dbTable = database?.tables?.find((t) => t.tableId === ITEMS_TABLE_ID);
  if (dbTable && Array.isArray(dbTable.rows)) {
    for (const row of dbTable.rows) {
      if (!row?.id) continue;
      const v = row.values || {};
      const cat = inferCategoryFromDbRow(v);
      const explicitHp = v.healHp !== undefined ? parseIntString(v.healHp, 0) : undefined;
      const explicitMp = v.healMp !== undefined ? parseIntString(v.healMp, 0) : undefined;
      const inferredHeal =
        cat === 'Consumable' ? inferNumericEffectFromFormula(v.healFormula) : 0;
      byId.set(row.id, {
        id: row.id,
        name: (v.name || row.id).trim(),
        category: cat,
        quantity: 1,
        healHp: explicitHp ?? inferredHeal,
        healMp: explicitMp ?? 0,
        price: Math.max(0, parseIntString(v.price, 25)),
        description: v.description || '',
        iconIndex: parseIconIndex(v.icon),
      });
    }
  }

  for (const list of [gameSystem?.startingItems ?? [], extraInventory ?? []]) {
    for (const item of list) {
      if (!item?.id) continue;
      const existing = byId.get(item.id);
      if (existing) {
        byId.set(item.id, {
          ...existing,
          name: item.name || existing.name,
          category: item.category || existing.category,
          healHp: item.healHp || existing.healHp,
          healMp: item.healMp || existing.healMp,
          price: item.price || existing.price,
          description: item.description || existing.description,
          iconIndex: item.iconIndex ?? existing.iconIndex,
          cureStatusIds: item.cureStatusIds ?? existing.cureStatusIds,
          applyStatusEffects: item.applyStatusEffects ?? existing.applyStatusEffects,
        });
      } else {
        byId.set(item.id, { ...item, quantity: 1 });
      }
    }
  }

  return Array.from(byId.values());
}

/**
 * Resolves crafting recipes from GameSystem + Database CraftingRecipes table.
 * Database rows take priority for matching IDs.
 */
export function resolveCraftingRecipeCatalog(
  gameSystem?: Pick<GameSystemConfig, 'craftingRecipes'> | null,
  database?: CustomDatabaseData | null
): CraftingRecipeConfig[] {
  const byId = new Map<string, CraftingRecipeConfig>();
  const systemList = Array.isArray(gameSystem?.craftingRecipes) ? gameSystem.craftingRecipes : [];
  for (const r of systemList) {
    if (r?.id) {
      byId.set(r.id, {
        ...r,
        ingredients: Array.isArray(r.ingredients) ? r.ingredients.map((i) => ({ ...i })) : [],
      });
    }
  }

  const dbTable = database?.tables?.find((t) => t.tableId === CRAFTING_RECIPES_TABLE_ID);
  if (dbTable && Array.isArray(dbTable.rows)) {
    for (const row of dbTable.rows) {
      if (!row?.id) continue;
      const parsed = databaseRowToRecipe(row);
      const existing = byId.get(row.id);
      byId.set(
        row.id,
        existing
          ? {
              ...existing,
              ...parsed,
              ingredients:
                parsed.ingredients.length > 0 ? parsed.ingredients : existing.ingredients,
            }
          : parsed
      );
    }
  }

  return Array.from(byId.values());
}

export interface IngredientCheckStatus {
  itemId: string;
  required: number;
  owned: number;
  satisfied: boolean;
}

export interface CraftingReadiness {
  canCraft: boolean;
  hasIngredients: boolean;
  hasGold: boolean;
  missingGold: number;
  ingredientStatus: IngredientCheckStatus[];
}

export function getOwnedQuantity(inventory: GameItemEntry[], itemId: string): number {
  let total = 0;
  for (const item of inventory) {
    if (item.id === itemId && item.quantity > 0) {
      total += item.quantity;
    }
  }
  return total;
}

export function getCraftingReadiness(
  recipe: CraftingRecipeConfig,
  inventory: GameItemEntry[],
  gold: number
): CraftingReadiness {
  const ingredientStatus: IngredientCheckStatus[] = recipe.ingredients.map((ing) => {
    const required = Math.max(1, Math.round(ing.quantity));
    const owned = getOwnedQuantity(inventory, ing.itemId);
    return {
      itemId: ing.itemId,
      required,
      owned,
      satisfied: owned >= required,
    };
  });
  const hasIngredients =
    ingredientStatus.length > 0 && ingredientStatus.every((s) => s.satisfied);
  const goldCost = Math.max(0, Math.round(recipe.goldCost || 0));
  const hasGold = gold >= goldCost;
  return {
    canCraft: Boolean(recipe.resultItemId) && hasIngredients && hasGold,
    hasIngredients,
    hasGold,
    missingGold: Math.max(0, goldCost - gold),
    ingredientStatus,
  };
}

export function addItemToInventory(
  inventory: GameItemEntry[],
  itemDef: GameItemEntry,
  quantityToAdd: number
): GameItemEntry[] {
  const addQty = Math.max(1, Math.round(quantityToAdd));
  const next = inventory.map((it) => ({ ...it }));
  const existing = next.find((it) => it.id === itemDef.id);
  if (existing) {
    existing.quantity += addQty;
  } else {
    next.push({
      ...itemDef,
      quantity: addQty,
    });
  }
  return next;
}

export interface CraftExecutionResult {
  attempted: boolean;
  success: boolean;
  nextInventory: GameItemEntry[];
  nextGold: number;
  resultItem: GameItemEntry | null;
  message: string;
}

export function executeCraftRecipe(
  recipe: CraftingRecipeConfig,
  inventory: GameItemEntry[],
  gold: number,
  itemCatalog: GameItemEntry[],
  opts?: { roll01?: number }
): CraftExecutionResult {
  const readiness = getCraftingReadiness(recipe, inventory, gold);
  if (!readiness.canCraft) {
    return {
      attempted: false,
      success: false,
      nextInventory: inventory,
      nextGold: gold,
      resultItem: null,
      message: !readiness.hasGold
        ? `Need ${readiness.missingGold} more Gold`
        : 'Missing required crafting ingredients',
    };
  }

  // Deduct ingredients
  let nextInv = inventory.map((it) => ({ ...it }));
  for (const ing of recipe.ingredients) {
    let remaining = Math.max(1, Math.round(ing.quantity));
    for (const slot of nextInv) {
      if (slot.id === ing.itemId && slot.quantity > 0 && remaining > 0) {
        const take = Math.min(slot.quantity, remaining);
        slot.quantity -= take;
        remaining -= take;
      }
    }
  }
  nextInv = nextInv.filter((it) => it.quantity > 0);

  const nextGold = Math.max(0, gold - Math.max(0, Math.round(recipe.goldCost || 0)));

  const rate = Math.max(1, Math.min(100, Math.round(recipe.successRatePercent ?? 100)));
  const roll = typeof opts?.roll01 === 'number' ? opts.roll01 : Math.random();
  const success = rate >= 100 || roll * 100 <= rate;

  if (!success) {
    return {
      attempted: true,
      success: false,
      nextInventory: nextInv,
      nextGold,
      resultItem: null,
      message: `Crafting ${recipe.name} failed (${rate}% rate)! Materials consumed.`,
    };
  }

  const resultDef =
    itemCatalog.find((it) => it.id === recipe.resultItemId) ??
    BUILTIN_CRAFTING_ITEMS.find((it) => it.id === recipe.resultItemId) ?? {
      id: recipe.resultItemId,
      name: recipe.name,
      category: recipe.category === 'Equipment' ? ('Equipment' as const) : ('Consumable' as const),
      quantity: 1,
      healHp: recipe.category === 'Potion' ? 40 : 0,
      healMp: 0,
      price: Math.max(20, recipe.goldCost * 2),
      description: recipe.description || `Crafted ${recipe.name}.`,
      iconIndex: recipe.iconIndex,
    };

  const outQty = Math.max(1, Math.round(recipe.resultQuantity || 1));
  nextInv = addItemToInventory(nextInv, resultDef, outQty);

  return {
    attempted: true,
    success: true,
    nextInventory: nextInv,
    nextGold,
    resultItem: { ...resultDef, quantity: outQty },
    message: `Crafted ${outQty}x ${resultDef.name}!`,
  };
}
