import {
  CustomDatabaseData,
  DatabaseFieldSchema,
  DatabaseRow,
  EquipmentAffixPoolEntry,
  EquipmentAttrRange,
  EquipmentEnchantRule,
  EquipmentInstanceData,
  EquipmentRarity,
  EquipmentRolledAffix,
  EquipmentRuleset,
  EquipmentSlotType,
  EquipmentStatKey,
  EquipmentTemplateConfig,
  GameCharacterConfig,
  GameItemEntry,
  GameSkillEntry,
  GameSystemConfig,
  SkillStatusApplication,
} from '../types/engine';

export const EQUIPMENT_TEMPLATES_TABLE_ID = 'EquipmentTemplates';

export const EQUIPMENT_RULESET_LABELS: Record<EquipmentRuleset, string> = {
  MU_Online: 'MU Online (Bless / Soul / Excellent +15)',
  Lineage: 'Lineage (Safe Limit / Blessed Scroll / Break Risk)',
  DNF: 'DNF (Grade Quality / +10..+15 Reinforce Spike)',
  Custom: 'Custom Ruleset',
};

export const EQUIPMENT_STAT_LABELS: Record<EquipmentStatKey, string> = {
  atk: 'ATK',
  def: 'DEF',
  mat: 'MAT',
  spd: 'SPD',
  luk: 'LUK',
  maxHp: 'Max HP',
  maxMp: 'Max MP',
  critChance: 'Crit Rate %',
  critDamage: 'Crit DMG %',
  lifeSteal: 'Life Steal %',
  accuracy: 'Accuracy %',
  evasion: 'Evasion %',
  damageReduction: 'Dmg Reduction %',
};

export const EQUIPMENT_RARITY_COLORS: Record<EquipmentRarity, string> = {
  Common: '#cbd5e1',
  Magic: '#60a5fa',
  Rare: '#facc15',
  Excellent: '#34d399',
  Epic: '#f59e0b',
  Mythic: '#f43f5e',
};

export function getEnchantRulePreset(ruleset: EquipmentRuleset, slot: EquipmentSlotType = 'Weapon'): EquipmentEnchantRule {
  switch (ruleset) {
    case 'MU_Online':
      return {
        maxLevel: 15,
        safeLevel: 6,
        growthMode: 'Exponential',
        statGrowthPercentPerLevel: 12,
        highTierMultiplierFromPlus: 10,
        critGrowthPerLevel: 0.75,
        statusChanceGrowthPerLevel: 1.5,
        baseSuccessPercent: 100,
        decayPercentPerLevel: 10,
        minSuccessPercent: 20,
        onFailBehavior: 'Downgrade1',
        allowBlessedJump: false,
        goldCostBase: 40,
        goldCostStep: 35,
        materialItemId: 'item_ember_core',
        materialQtyBase: 1,
      };
    case 'Lineage':
      return {
        maxLevel: 12,
        safeLevel: slot === 'Armor' ? 4 : 6,
        growthMode: 'Linear',
        statGrowthPercentPerLevel: 14,
        highTierMultiplierFromPlus: 8,
        critGrowthPerLevel: 0.85,
        statusChanceGrowthPerLevel: 2.0,
        baseSuccessPercent: 100,
        decayPercentPerLevel: 14,
        minSuccessPercent: 12,
        onFailBehavior: 'Destroy',
        allowBlessedJump: true,
        goldCostBase: 60,
        goldCostStep: 45,
        materialItemId: 'item_ember_core',
        materialQtyBase: 1,
      };
    case 'DNF':
      return {
        maxLevel: 15,
        safeLevel: 4,
        growthMode: 'StepBreak',
        statGrowthPercentPerLevel: 11,
        highTierMultiplierFromPlus: 10,
        critGrowthPerLevel: 0.9,
        statusChanceGrowthPerLevel: 1.8,
        baseSuccessPercent: 100,
        decayPercentPerLevel: 9,
        minSuccessPercent: 10,
        onFailBehavior: 'ResetSafe',
        allowBlessedJump: false,
        goldCostBase: 55,
        goldCostStep: 50,
        materialItemId: 'item_ember_core',
        materialQtyBase: 1,
      };
    default:
      return {
        maxLevel: 15,
        safeLevel: 5,
        growthMode: 'Linear',
        statGrowthPercentPerLevel: 10,
        highTierMultiplierFromPlus: 10,
        critGrowthPerLevel: 0.5,
        statusChanceGrowthPerLevel: 1.2,
        baseSuccessPercent: 100,
        decayPercentPerLevel: 8,
        minSuccessPercent: 15,
        onFailBehavior: 'Downgrade1',
        allowBlessedJump: false,
        goldCostBase: 30,
        goldCostStep: 25,
        materialItemId: 'item_ember_core',
        materialQtyBase: 1,
      };
  }
}

export const BUILTIN_AFFIX_POOL: EquipmentAffixPoolEntry[] = [
  {
    id: 'affix_mu_excellent_dmg',
    label: 'Excellent Damage Rate',
    kind: 'Crit',
    stat: 'critChance',
    minVal: 5,
    maxVal: 12,
    growthPerLevel: 0.5,
    effectTag: 'ExcellentDamage',
    weight: 10,
  },
  {
    id: 'affix_mu_crit_dmg',
    label: 'Fatal Precision Multiplier',
    kind: 'Crit',
    stat: 'critDamage',
    minVal: 15,
    maxVal: 35,
    growthPerLevel: 2.5,
    effectTag: 'FatalCrit',
    weight: 10,
  },
  {
    id: 'affix_life_steal',
    label: 'Life After Hunt (Leech)',
    kind: 'SpecialEffect',
    stat: 'lifeSteal',
    minVal: 2,
    maxVal: 6,
    growthPerLevel: 0.35,
    effectTag: 'VampiricAura',
    weight: 8,
  },
  {
    id: 'affix_burn_hit',
    label: 'Ember Ignition On Hit',
    kind: 'StatusOnHit',
    minVal: 1,
    maxVal: 2,
    growthPerLevel: 0,
    statusId: 'status_burn',
    chanceMin: 18,
    chanceMax: 38,
    chanceGrowthPerLevel: 1.8,
    durationTurns: 3,
    weight: 8,
  },
  {
    id: 'affix_poison_hit',
    label: 'Venomous Edge On Hit',
    kind: 'StatusOnHit',
    minVal: 1,
    maxVal: 2,
    growthPerLevel: 0,
    statusId: 'status_poison',
    chanceMin: 20,
    chanceMax: 42,
    chanceGrowthPerLevel: 1.6,
    durationTurns: 4,
    weight: 8,
  },
  {
    id: 'affix_stun_hit',
    label: 'Shockwave Stun Strike',
    kind: 'StatusOnHit',
    minVal: 1,
    maxVal: 1,
    growthPerLevel: 0,
    statusId: 'status_stun',
    chanceMin: 8,
    chanceMax: 20,
    chanceGrowthPerLevel: 1.1,
    durationTurns: 2,
    weight: 6,
  },
  {
    id: 'affix_freeze_hit',
    label: 'Glacial Chill Proc',
    kind: 'StatusOnHit',
    minVal: 1,
    maxVal: 1,
    growthPerLevel: 0,
    statusId: 'status_freeze',
    chanceMin: 10,
    chanceMax: 24,
    chanceGrowthPerLevel: 1.2,
    durationTurns: 2,
    weight: 6,
  },
  {
    id: 'affix_lineage_haste',
    label: 'Windwalk Swiftness',
    kind: 'Stat',
    stat: 'spd',
    minVal: 3,
    maxVal: 8,
    growthPerLevel: 0.6,
    weight: 9,
  },
  {
    id: 'affix_dnf_dmg_reduce',
    label: 'Iron Guard Mitigation',
    kind: 'SpecialEffect',
    stat: 'damageReduction',
    minVal: 4,
    maxVal: 11,
    growthPerLevel: 0.7,
    effectTag: 'DamageDecrease',
    weight: 8,
  },
  {
    id: 'affix_lucky_fortune',
    label: 'Zen & Drop Fortune',
    kind: 'Stat',
    stat: 'luk',
    minVal: 4,
    maxVal: 12,
    growthPerLevel: 0.8,
    effectTag: 'DropFortune',
    weight: 9,
  },
];

export const BUILTIN_EQUIPMENT_TEMPLATES: EquipmentTemplateConfig[] = [
  {
    id: 'equip_mu_archangel_sword',
    name: 'Archangel Rune Blade',
    slot: 'Weapon',
    subType: 'BroadSword',
    ruleset: 'MU_Online',
    rarity: 'Excellent',
    levelReq: 1,
    iconIndex: 2,
    price: 480,
    description: 'MU-inspired radiant blade with Jewel Bless/Soul +15 growth, Excellent Crit & Burn procs.',
    attrRanges: [
      { stat: 'atk', min: 14, max: 24, growthPerLevel: 4, growthPercentPerLevel: 12 },
      { stat: 'mat', min: 6, max: 14, growthPerLevel: 2, growthPercentPerLevel: 10 },
      { stat: 'critChance', min: 4, max: 10, growthPerLevel: 0.8 },
      { stat: 'critDamage', min: 12, max: 28, growthPerLevel: 2.5 },
    ],
    minRandomAffixes: 2,
    maxRandomAffixes: 3,
    affixPool: [
      BUILTIN_AFFIX_POOL[0],
      BUILTIN_AFFIX_POOL[1],
      BUILTIN_AFFIX_POOL[2],
      BUILTIN_AFFIX_POOL[3],
      BUILTIN_AFFIX_POOL[5],
    ],
    guaranteedStatuses: [{ statusId: 'status_burn', chancePercent: 22, durationTurns: 3, stacks: 1 }],
    enchantRule: getEnchantRulePreset('MU_Online', 'Weapon'),
  },
  {
    id: 'equip_lineage_execution_armor',
    name: 'Knighthood Mithril Mail',
    slot: 'Armor',
    subType: 'HeavyArmor',
    ruleset: 'Lineage',
    rarity: 'Rare',
    levelReq: 1,
    iconIndex: 3,
    price: 420,
    description: 'Lineage-style armor with +4 Safe Limit, Blessed Scroll multi-upgrade chance & break risk.',
    attrRanges: [
      { stat: 'def', min: 10, max: 18, growthPerLevel: 3, growthPercentPerLevel: 14 },
      { stat: 'maxHp', min: 35, max: 75, growthPerLevel: 12, growthPercentPerLevel: 10 },
      { stat: 'damageReduction', min: 3, max: 8, growthPerLevel: 0.7 },
      { stat: 'evasion', min: 2, max: 6, growthPerLevel: 0.4 },
    ],
    minRandomAffixes: 1,
    maxRandomAffixes: 3,
    affixPool: [
      BUILTIN_AFFIX_POOL[7],
      BUILTIN_AFFIX_POOL[8],
      BUILTIN_AFFIX_POOL[9],
      BUILTIN_AFFIX_POOL[2],
    ],
    enchantRule: getEnchantRulePreset('Lineage', 'Armor'),
  },
  {
    id: 'equip_dnf_hellfire_knuckle',
    name: 'Hellfire Overdrive Gauntlet',
    slot: 'Accessory',
    subType: 'EpicRelic',
    ruleset: 'DNF',
    rarity: 'Epic',
    levelReq: 1,
    iconIndex: 15,
    price: 560,
    description: 'DNF-inspired Epic relic rolling Grade % quality, Shock/Freeze procs, and +10..+15 reinforce spikes.',
    attrRanges: [
      { stat: 'atk', min: 8, max: 16, growthPerLevel: 2.5, growthPercentPerLevel: 11 },
      { stat: 'mat', min: 10, max: 20, growthPerLevel: 3, growthPercentPerLevel: 11 },
      { stat: 'spd', min: 4, max: 10, growthPerLevel: 1.0 },
      { stat: 'critChance', min: 5, max: 12, growthPerLevel: 0.9 },
    ],
    minRandomAffixes: 2,
    maxRandomAffixes: 4,
    affixPool: [
      BUILTIN_AFFIX_POOL[0],
      BUILTIN_AFFIX_POOL[1],
      BUILTIN_AFFIX_POOL[4],
      BUILTIN_AFFIX_POOL[5],
      BUILTIN_AFFIX_POOL[6],
      BUILTIN_AFFIX_POOL[9],
    ],
    guaranteedStatuses: [{ statusId: 'status_stun', chancePercent: 14, durationTurns: 2, stacks: 1 }],
    enchantRule: getEnchantRulePreset('DNF', 'Accessory'),
  },
];

export const EQUIPMENT_TEMPLATES_TABLE_SCHEMA: DatabaseFieldSchema[] = [
  { fieldKey: 'name', label: 'Template Name', type: 'String', defaultValue: 'New Relic' },
  {
    fieldKey: 'slot',
    label: 'Slot',
    type: 'Enum',
    options: ['Weapon', 'Armor', 'Accessory'],
    defaultValue: 'Weapon',
  },
  {
    fieldKey: 'ruleset',
    label: 'Ruleset',
    type: 'Enum',
    options: ['MU_Online', 'Lineage', 'DNF', 'Custom'],
    defaultValue: 'MU_Online',
  },
  {
    fieldKey: 'rarity',
    label: 'Rarity',
    type: 'Enum',
    options: ['Common', 'Magic', 'Rare', 'Excellent', 'Epic', 'Mythic'],
    defaultValue: 'Rare',
  },
  { fieldKey: 'subType', label: 'SubType', type: 'String', defaultValue: 'Sword' },
  { fieldKey: 'price', label: 'Base Price', type: 'Int', defaultValue: '300' },
  { fieldKey: 'minRandomAffixes', label: 'Min Affixes', type: 'Int', defaultValue: '1' },
  { fieldKey: 'maxRandomAffixes', label: 'Max Affixes', type: 'Int', defaultValue: '3' },
  { fieldKey: 'attrRangesJson', label: 'Attribute Ranges JSON', type: 'MultilineText', defaultValue: '[]' },
  { fieldKey: 'affixPoolJson', label: 'Affix Pool JSON', type: 'MultilineText', defaultValue: '[]' },
  { fieldKey: 'enchantRuleJson', label: 'Enchant Rule JSON', type: 'MultilineText', defaultValue: '{}' },
  { fieldKey: 'description', label: 'Description', type: 'MultilineText', defaultValue: '' },
];

export function equipmentTemplateToDatabaseRow(tpl: EquipmentTemplateConfig): DatabaseRow {
  return {
    id: tpl.id,
    values: {
      name: tpl.name,
      slot: tpl.slot,
      ruleset: tpl.ruleset,
      rarity: tpl.rarity,
      subType: tpl.subType,
      price: String(Math.max(0, Math.round(tpl.price || 0))),
      minRandomAffixes: String(Math.max(0, tpl.minRandomAffixes || 0)),
      maxRandomAffixes: String(Math.max(0, tpl.maxRandomAffixes || 0)),
      attrRangesJson: JSON.stringify(tpl.attrRanges ?? []),
      affixPoolJson: JSON.stringify(tpl.affixPool ?? []),
      enchantRuleJson: JSON.stringify(tpl.enchantRule ?? getEnchantRulePreset(tpl.ruleset, tpl.slot)),
      description: tpl.description || '',
    },
  };
}

export function databaseRowToEquipmentTemplate(row: DatabaseRow): EquipmentTemplateConfig {
  const v = row.values || {};
  const slot: EquipmentSlotType =
    v.slot === 'Armor' || v.slot === 'Accessory' ? v.slot : 'Weapon';
  const ruleset: EquipmentRuleset =
    v.ruleset === 'Lineage' || v.ruleset === 'DNF' || v.ruleset === 'Custom'
      ? v.ruleset
      : 'MU_Online';
  const rarity: EquipmentRarity =
    v.rarity === 'Common' ||
    v.rarity === 'Magic' ||
    v.rarity === 'Rare' ||
    v.rarity === 'Excellent' ||
    v.rarity === 'Epic' ||
    v.rarity === 'Mythic'
      ? v.rarity
      : 'Rare';

  let attrRanges: EquipmentAttrRange[] = [];
  let affixPool: EquipmentAffixPoolEntry[] = [];
  let enchantRule: EquipmentEnchantRule = getEnchantRulePreset(ruleset, slot);

  try {
    const parsed = JSON.parse(v.attrRangesJson || '[]');
    if (Array.isArray(parsed)) attrRanges = parsed;
  } catch {
    attrRanges = [];
  }
  try {
    const parsed = JSON.parse(v.affixPoolJson || '[]');
    if (Array.isArray(parsed)) affixPool = parsed;
  } catch {
    affixPool = [];
  }
  try {
    const parsed = JSON.parse(v.enchantRuleJson || '{}');
    if (parsed && typeof parsed === 'object' && typeof parsed.maxLevel === 'number') {
      enchantRule = { ...enchantRule, ...parsed };
    }
  } catch {
    // keep default preset
  }

  return {
    id: row.id,
    name: (v.name || row.id || 'Custom Equipment').trim(),
    slot,
    subType: (v.subType || 'Blade').trim(),
    ruleset,
    rarity,
    levelReq: Math.max(1, Number(v.levelReq) || 1),
    iconIndex: slot === 'Weapon' ? 2 : slot === 'Armor' ? 3 : 15,
    price: Math.max(0, Number(v.price) || 200),
    description: v.description || '',
    attrRanges,
    minRandomAffixes: Math.max(0, Number(v.minRandomAffixes) || 0),
    maxRandomAffixes: Math.max(0, Number(v.maxRandomAffixes) || 2),
    affixPool,
    enchantRule,
  };
}

export function resolveEquipmentTemplateCatalog(
  gameSystem?: Pick<GameSystemConfig, 'equipmentTemplates'> | null,
  database?: CustomDatabaseData | null
): EquipmentTemplateConfig[] {
  const byId = new Map<string, EquipmentTemplateConfig>();
  const sysList = Array.isArray(gameSystem?.equipmentTemplates) ? gameSystem.equipmentTemplates : [];
  for (const t of sysList) {
    if (t?.id) {
      byId.set(t.id, JSON.parse(JSON.stringify(t)) as EquipmentTemplateConfig);
    }
  }
  const dbTable = database?.tables?.find((t) => t.tableId === EQUIPMENT_TEMPLATES_TABLE_ID);
  if (dbTable && Array.isArray(dbTable.rows)) {
    for (const row of dbTable.rows) {
      if (!row?.id) continue;
      const parsed = databaseRowToEquipmentTemplate(row);
      const prev = byId.get(row.id);
      byId.set(
        row.id,
        prev
          ? {
              ...prev,
              ...parsed,
              attrRanges: parsed.attrRanges.length > 0 ? parsed.attrRanges : prev.attrRanges,
              affixPool: parsed.affixPool.length > 0 ? parsed.affixPool : prev.affixPool,
            }
          : parsed
      );
    }
  }
  return Array.from(byId.values());
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

function randomIntBetween(min: number, max: number, rng: () => number): number {
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  return Math.round(lo + rng() * (hi - lo));
}

function randomFloat1(min: number, max: number, rng: () => number): number {
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  return Math.round((lo + rng() * (hi - lo)) * 10) / 10;
}

const RARITY_GRADE_BONUS: Record<EquipmentRarity, [number, number]> = {
  Common: [50, 75],
  Magic: [62, 85],
  Rare: [72, 92],
  Excellent: [80, 96],
  Epic: [86, 99],
  Mythic: [92, 100],
};

/**
 * Generates a concrete Equipment instance from a Template with randomized attributes
 * within ranges, DNF-style Grade Quality %, random affixes/crit/statuses, and optional +N start enchant.
 */
export function rollEquipmentInstance(
  template: EquipmentTemplateConfig,
  opts?: {
    rng?: () => number;
    initialEnchant?: number;
    rulesetOverride?: EquipmentRuleset;
  }
): EquipmentInstanceData {
  const rng = opts?.rng ?? Math.random;
  const ruleset = opts?.rulesetOverride ?? template.ruleset;
  const enchantRule =
    opts?.rulesetOverride && opts.rulesetOverride !== template.ruleset
      ? getEnchantRulePreset(opts.rulesetOverride, template.slot)
      : { ...template.enchantRule };

  const [gMin, gMax] = RARITY_GRADE_BONUS[template.rarity] ?? [60, 95];
  const gradePercent = randomIntBetween(gMin, gMax, rng);
  const gradeBias = 0.25 + ((gradePercent - 50) / 50) * 0.75; // maps grade% into range quality

  const baseStats: Partial<Record<EquipmentStatKey, number>> = {};
  const statGrowthPerLevel: Partial<Record<EquipmentStatKey, number>> = {};
  const statGrowthPercentPerLevel: Partial<Record<EquipmentStatKey, number>> = {};

  for (const r of template.attrRanges) {
    const isFloatStat =
      r.stat === 'critChance' ||
      r.stat === 'lifeSteal' ||
      r.stat === 'accuracy' ||
      r.stat === 'evasion' ||
      r.stat === 'damageReduction';
    const lo = Math.min(r.min, r.max);
    const hi = Math.max(r.min, r.max);
    const jitter = clamp(gradeBias * 0.65 + rng() * 0.35, 0, 1);
    const rawVal = lo + (hi - lo) * jitter;
    baseStats[r.stat] = isFloatStat ? Math.round(rawVal * 10) / 10 : Math.round(rawVal);
    if (r.growthPerLevel !== 0) statGrowthPerLevel[r.stat] = r.growthPerLevel;
    if (typeof r.growthPercentPerLevel === 'number' && r.growthPercentPerLevel !== 0) {
      statGrowthPercentPerLevel[r.stat] = r.growthPercentPerLevel;
    }
  }

  // Weighted affix rolling without duplicate IDs
  const minAff = Math.max(0, Math.round(template.minRandomAffixes));
  const maxAff = Math.max(minAff, Math.round(template.maxRandomAffixes));
  const targetAffixCount = randomIntBetween(minAff, maxAff, rng);
  const availablePool = [...(template.affixPool ?? [])];
  const rolledAffixes: EquipmentRolledAffix[] = [];

  for (let i = 0; i < targetAffixCount && availablePool.length > 0; i++) {
    const totalWeight = availablePool.reduce((acc, a) => acc + Math.max(1, a.weight || 1), 0);
    let pickRoll = rng() * totalWeight;
    let pickedIdx = 0;
    for (let j = 0; j < availablePool.length; j++) {
      pickRoll -= Math.max(1, availablePool[j].weight || 1);
      if (pickRoll <= 0) {
        pickedIdx = j;
        break;
      }
    }
    const chosen = availablePool.splice(pickedIdx, 1)[0];
    const baseVal =
      chosen.kind === 'Crit' || chosen.stat === 'lifeSteal' || chosen.stat === 'damageReduction'
        ? randomFloat1(chosen.minVal, chosen.maxVal, rng)
        : randomIntBetween(chosen.minVal, chosen.maxVal, rng);

    rolledAffixes.push({
      id: chosen.id,
      label: chosen.label,
      kind: chosen.kind,
      stat: chosen.stat,
      baseValue: baseVal,
      growthPerLevel: chosen.growthPerLevel,
      statusId: chosen.statusId,
      baseChancePercent:
        chosen.kind === 'StatusOnHit'
          ? randomIntBetween(chosen.chanceMin ?? 12, chosen.chanceMax ?? 28, rng)
          : undefined,
      chanceGrowthPerLevel: chosen.chanceGrowthPerLevel,
      durationTurns: chosen.durationTurns ?? 3,
      effectTag: chosen.effectTag,
    });
  }

  // Ensure guaranteed template status procs are represented
  for (const gs of template.guaranteedStatuses ?? []) {
    if (!rolledAffixes.some((a) => a.kind === 'StatusOnHit' && a.statusId === gs.statusId)) {
      rolledAffixes.push({
        id: `guaranteed_${gs.statusId}`,
        label: `Innate ${gs.statusId.replace(/^status_/, '')} Strike`,
        kind: 'StatusOnHit',
        baseValue: gs.stacks ?? 1,
        growthPerLevel: 0,
        statusId: gs.statusId,
        baseChancePercent: gs.chancePercent,
        chanceGrowthPerLevel: enchantRule.statusChanceGrowthPerLevel,
        durationTurns: gs.durationTurns ?? 3,
      });
    }
  }

  const maxEnchantLevel = Math.max(1, enchantRule.maxLevel || 15);
  const startPlus = clamp(Math.round(opts?.initialEnchant ?? 0), 0, maxEnchantLevel);

  return {
    instanceId: 'eq_' + Math.random().toString(36).slice(2, 9),
    templateId: template.id,
    baseName: template.name,
    slot: template.slot,
    subType: template.subType,
    ruleset,
    rarity: template.rarity,
    gradePercent,
    enchantLevel: startPlus,
    maxEnchantLevel,
    baseStats,
    statGrowthPerLevel,
    statGrowthPercentPerLevel,
    affixes: rolledAffixes,
    enchantRule,
    enchantAttempts: 0,
    enchantSuccesses: 0,
    isBlessed: startPlus >= enchantRule.safeLevel + 3,
  };
}

/**
 * Formats an equipment's display name with +N prefix and rarity/grade cues (e.g. "+9 Archangel Rune Blade").
 */
export function formatEquipmentDisplayName(eq: EquipmentInstanceData): string {
  const plusPrefix = eq.enchantLevel > 0 ? `+${eq.enchantLevel} ` : '';
  return `${plusPrefix}${eq.baseName}`;
}

/**
 * Returns the aura glow color for +7/+9/+11/+13/+15 (classic MU Online / DNF visual aura escalation).
 */
export function getEquipmentGlowStyle(eq: EquipmentInstanceData): {
  hex: string;
  tierLabel: string;
} {
  const lv = eq.enchantLevel;
  if (lv >= 15) return { hex: '#f43f5e', tierLabel: 'Mythic Aura (+15)' };
  if (lv >= 13) return { hex: '#f59e0b', tierLabel: 'Radiant Gold (+13)' };
  if (lv >= 10) return { hex: '#c084fc', tierLabel: 'Arcane Surge (+10)' };
  if (lv >= 7) return { hex: '#38bdf8', tierLabel: 'Soul Glow (+7)' };
  if (lv >= 4) return { hex: '#34d399', tierLabel: 'Blessed Shine (+4)' };
  return { hex: EQUIPMENT_RARITY_COLORS[eq.rarity] ?? '#94a3b8', tierLabel: 'Standard' };
}

/**
 * Computes effective stats, crit bonuses, life steal, damage reduction, and on-hit status procs
 * for an EquipmentInstanceData at its current (or overridden) +N enchant level!
 */
export function evaluateEquipmentEffectiveStats(
  eq: EquipmentInstanceData,
  levelOverride?: number
): {
  stats: Partial<Record<EquipmentStatKey, number>>;
  onHitStatuses: SkillStatusApplication[];
  specialTags: string[];
  powerScore: number;
} {
  const lv = clamp(
    typeof levelOverride === 'number' ? levelOverride : eq.enchantLevel,
    0,
    eq.maxEnchantLevel || 15
  );
  const rule = eq.enchantRule;
  const stats: Partial<Record<EquipmentStatKey, number>> = {};

  // Non-linear MU / DNF enchant multiplier curve
  let curveMultiplier = 1;
  if (lv > 0) {
    const pctStep = (rule.statGrowthPercentPerLevel || 10) / 100;
    if (rule.growthMode === 'Exponential') {
      curveMultiplier = Math.pow(1 + pctStep, lv);
    } else if (rule.growthMode === 'StepBreak') {
      const threshold = rule.highTierMultiplierFromPlus ?? 10;
      const baseMult = 1 + lv * pctStep;
      const overTier = Math.max(0, lv - threshold + 1);
      curveMultiplier = baseMult + overTier * overTier * 0.08;
    } else {
      curveMultiplier = 1 + lv * pctStep;
    }
  }

  const keys = new Set<EquipmentStatKey>([
    ...(Object.keys(eq.baseStats) as EquipmentStatKey[]),
    ...(Object.keys(eq.statGrowthPerLevel) as EquipmentStatKey[]),
  ]);

  for (const key of keys) {
    const baseVal = Number(eq.baseStats[key] ?? 0);
    const flatStep = Number(eq.statGrowthPerLevel[key] ?? 0);
    const pctPerLv = eq.statGrowthPercentPerLevel?.[key];
    const isPercentStat =
      key === 'critChance' ||
      key === 'lifeSteal' ||
      key === 'accuracy' ||
      key === 'evasion' ||
      key === 'damageReduction';

    let computed = baseVal;
    if (lv > 0) {
      if (isPercentStat) {
        computed = baseVal + flatStep * lv;
      } else if (typeof pctPerLv === 'number' && pctPerLv > 0) {
        const specificMult =
          rule.growthMode === 'Exponential'
            ? Math.pow(1 + pctPerLv / 100, lv)
            : rule.growthMode === 'StepBreak'
              ? 1 + lv * (pctPerLv / 100) + Math.pow(Math.max(0, lv - 9), 2) * 0.06
              : 1 + lv * (pctPerLv / 100);
        computed = baseVal * specificMult + flatStep * lv;
      } else {
        computed = baseVal * curveMultiplier + flatStep * lv;
      }
    }
    stats[key] = isPercentStat ? Math.round(computed * 10) / 10 : Math.round(computed);
  }

  // Add rolled affixes (including crit bonus per +1 and status chance growth per +1!)
  if (lv > 0 && rule.critGrowthPerLevel > 0 && (stats.critChance !== undefined || eq.affixes.some((a) => a.kind === 'Crit'))) {
    stats.critChance =
      Math.round(((stats.critChance ?? 0) + lv * rule.critGrowthPerLevel) * 10) / 10;
  }

  const onHitStatuses: SkillStatusApplication[] = [];
  const specialTags: string[] = [];

  for (const affix of eq.affixes) {
    if (affix.effectTag) specialTags.push(affix.effectTag);
    if (affix.stat) {
      const isPercent =
        affix.stat === 'critChance' ||
        affix.stat === 'lifeSteal' ||
        affix.stat === 'damageReduction' ||
        affix.stat === 'accuracy' ||
        affix.stat === 'evasion';
      const val = affix.baseValue + affix.growthPerLevel * lv;
      const cur = stats[affix.stat] ?? 0;
      stats[affix.stat] = isPercent
        ? Math.round((cur + val) * 10) / 10
        : Math.round(cur + val);
    }
    if (affix.kind === 'StatusOnHit' && affix.statusId) {
      const baseChance = affix.baseChancePercent ?? 15;
      const growth = affix.chanceGrowthPerLevel ?? rule.statusChanceGrowthPerLevel ?? 1.5;
      const finalChance = clamp(Math.round(baseChance + growth * lv), 1, 100);
      onHitStatuses.push({
        statusId: affix.statusId,
        chancePercent: finalChance,
        durationTurns: affix.durationTurns ?? 3,
        stacks: Math.max(1, Math.round(affix.baseValue || 1)),
      });
    }
  }

  const powerScore = Math.round(
    (stats.atk ?? 0) * 3.2 +
      (stats.mat ?? 0) * 3.0 +
      (stats.def ?? 0) * 2.6 +
      (stats.spd ?? 0) * 2.2 +
      (stats.luk ?? 0) * 1.5 +
      (stats.maxHp ?? 0) * 0.4 +
      (stats.maxMp ?? 0) * 0.35 +
      (stats.critChance ?? 0) * 4.5 +
      (stats.critDamage ?? 0) * 1.6 +
      (stats.lifeSteal ?? 0) * 5.0 +
      onHitStatuses.length * 18
  );

  return { stats, onHitStatuses, specialTags, powerScore };
}

export interface EnchantAttemptPreview {
  canAttempt: boolean;
  nextTargetLevel: number;
  successPercent: number;
  goldCost: number;
  materialItemId: string;
  materialQty: number;
  isSafe: boolean;
  failOutcomeLabel: string;
}

export function getEnchantPreview(
  eq: EquipmentInstanceData,
  opts?: { useProtectionSeal?: boolean; useBlessedScroll?: boolean }
): EnchantAttemptPreview {
  const rule = eq.enchantRule;
  const maxLv = Math.max(1, rule.maxLevel || 15);
  if (eq.enchantLevel >= maxLv) {
    return {
      canAttempt: false,
      nextTargetLevel: maxLv,
      successPercent: 0,
      goldCost: 0,
      materialItemId: rule.materialItemId || '',
      materialQty: 0,
      isSafe: true,
      failOutcomeLabel: 'Max Level Reached',
    };
  }
  const nextLv = eq.enchantLevel + 1;
  const overSafe = Math.max(0, nextLv - rule.safeLevel);
  const isSafe = overSafe === 0;
  let successPercent = isSafe
    ? clamp(rule.baseSuccessPercent, 1, 100)
    : clamp(
        Math.round(rule.baseSuccessPercent - overSafe * rule.decayPercentPerLevel),
        rule.minSuccessPercent,
        99
      );
  if (opts?.useBlessedScroll) {
    successPercent = clamp(successPercent + 12, 1, 100);
  }
  const goldCost = Math.max(0, Math.round(rule.goldCostBase + eq.enchantLevel * rule.goldCostStep));
  const materialQty = Math.max(0, Math.round(rule.materialQtyBase + Math.floor(eq.enchantLevel / 4)));
  const failOutcomeLabel = opts?.useProtectionSeal
    ? 'Protected (Keeps Level)'
    : isSafe
      ? 'Safe (100%)'
      : rule.onFailBehavior === 'Destroy'
        ? 'Destroys Item!'
        : rule.onFailBehavior === 'ResetSafe'
          ? `Resets to +${Math.min(eq.enchantLevel, rule.safeLevel)}`
          : rule.onFailBehavior === 'Downgrade1'
            ? 'Drops -1 Level'
            : 'No Penalty';

  return {
    canAttempt: true,
    nextTargetLevel: nextLv,
    successPercent,
    goldCost,
    materialItemId: rule.materialItemId || '',
    materialQty,
    isSafe,
    failOutcomeLabel,
  };
}

export interface EnchantExecutionResult {
  attempted: boolean;
  outcome: 'Success' | 'BlessedJump' | 'FailKept' | 'Downgraded' | 'ResetSafe' | 'Destroyed' | 'Blocked';
  previousLevel: number;
  newLevel: number;
  nextGold: number;
  updatedEquipment: EquipmentInstanceData | null;
  message: string;
}

/**
 * Attempts an enchant upgrade (+0 -> +1 -> +2 ... -> +15) following MU / Lineage / DNF rules.
 */
export function attemptEquipmentEnchant(
  eq: EquipmentInstanceData,
  gold: number,
  opts?: {
    roll01?: number;
    jumpRoll01?: number;
    useProtectionSeal?: boolean;
    useBlessedScroll?: boolean;
    skipCostCheck?: boolean;
  }
): EnchantExecutionResult {
  const preview = getEnchantPreview(eq, opts);
  if (!preview.canAttempt) {
    return {
      attempted: false,
      outcome: 'Blocked',
      previousLevel: eq.enchantLevel,
      newLevel: eq.enchantLevel,
      nextGold: gold,
      updatedEquipment: eq,
      message: `${formatEquipmentDisplayName(eq)} is already at max +${eq.maxEnchantLevel}.`,
    };
  }
  if (!opts?.skipCostCheck && gold < preview.goldCost) {
    return {
      attempted: false,
      outcome: 'Blocked',
      previousLevel: eq.enchantLevel,
      newLevel: eq.enchantLevel,
      nextGold: gold,
      updatedEquipment: eq,
      message: `Need ${preview.goldCost} Gold to enchant.`,
    };
  }

  const nextGold = opts?.skipCostCheck ? gold : Math.max(0, gold - preview.goldCost);
  const roll = typeof opts?.roll01 === 'number' ? opts.roll01 : Math.random();
  const prevLv = eq.enchantLevel;
  const succeeded = preview.successPercent >= 100 || roll * 100 <= preview.successPercent;
  const attempts = (eq.enchantAttempts ?? 0) + 1;

  if (succeeded) {
    let jump = 1;
    if (opts?.useBlessedScroll && eq.enchantRule.allowBlessedJump && prevLv <= eq.maxEnchantLevel - 2) {
      const jRoll = typeof opts?.jumpRoll01 === 'number' ? opts.jumpRoll01 : Math.random();
      if (jRoll < 0.35) jump = 2;
    }
    const nextLv = clamp(prevLv + jump, 0, eq.maxEnchantLevel);
    const updated: EquipmentInstanceData = {
      ...eq,
      enchantLevel: nextLv,
      enchantAttempts: attempts,
      enchantSuccesses: (eq.enchantSuccesses ?? 0) + 1,
      isBlessed: eq.isBlessed || Boolean(opts?.useBlessedScroll),
    };
    return {
      attempted: true,
      outcome: jump > 1 ? 'BlessedJump' : 'Success',
      previousLevel: prevLv,
      newLevel: nextLv,
      nextGold,
      updatedEquipment: updated,
      message:
        jump > 1
          ? `Blessed Surge! ${eq.baseName} jumped +${prevLv} -> +${nextLv}!`
          : `Enchant Success! ${formatEquipmentDisplayName(updated)}!`,
    };
  }

  // Failed roll past safe level
  if (opts?.useProtectionSeal || eq.enchantRule.onFailBehavior === 'Keep' || preview.isSafe) {
    const updated: EquipmentInstanceData = { ...eq, enchantAttempts: attempts };
    return {
      attempted: true,
      outcome: 'FailKept',
      previousLevel: prevLv,
      newLevel: prevLv,
      nextGold,
      updatedEquipment: updated,
      message: `Enchant failed (${preview.successPercent}%). Safeguard kept +${prevLv}.`,
    };
  }

  if (eq.enchantRule.onFailBehavior === 'Destroy') {
    return {
      attempted: true,
      outcome: 'Destroyed',
      previousLevel: prevLv,
      newLevel: 0,
      nextGold,
      updatedEquipment: null,
      message: `Enchant failed! ${formatEquipmentDisplayName(eq)} shattered!`,
    };
  }

  const nextLv =
    eq.enchantRule.onFailBehavior === 'ResetSafe'
      ? Math.min(prevLv, eq.enchantRule.safeLevel)
      : Math.max(0, prevLv - 1);

  const updated: EquipmentInstanceData = {
    ...eq,
    enchantLevel: nextLv,
    enchantAttempts: attempts,
  };
  return {
    attempted: true,
    outcome: eq.enchantRule.onFailBehavior === 'ResetSafe' ? 'ResetSafe' : 'Downgraded',
    previousLevel: prevLv,
    newLevel: nextLv,
    nextGold,
    updatedEquipment: updated,
    message: `Enchant failed! ${eq.baseName} dropped +${prevLv} -> +${nextLv}.`,
  };
}

export function equipmentInstanceToItemEntry(eq: EquipmentInstanceData): GameItemEntry {
  const evalStats = evaluateEquipmentEffectiveStats(eq);
  const summaryParts: string[] = [];
  for (const [k, v] of Object.entries(evalStats.stats)) {
    if (!v) continue;
    summaryParts.push(`${EQUIPMENT_STAT_LABELS[k as EquipmentStatKey]} +${v}`);
  }
  for (const st of evalStats.onHitStatuses) {
    summaryParts.push(`${st.statusId.replace(/^status_/, '').toUpperCase()} ${st.chancePercent}%`);
  }
  return {
    id: `item_${eq.instanceId}`,
    name: formatEquipmentDisplayName(eq),
    category: 'Equipment',
    quantity: 1,
    healHp: 0,
    healMp: 0,
    price: Math.round(200 + eq.enchantLevel * 85 + evalStats.powerScore * 1.4),
    iconIndex: eq.slot === 'Weapon' ? 2 : eq.slot === 'Armor' ? 3 : 15,
    description: `[${eq.rarity} · ${eq.ruleset.replace('_', ' ')} · ${eq.gradePercent}%] ${summaryParts.join(' · ')}`,
    equipmentData: eq,
  };
}

export interface CharacterEffectiveCombatProfile {
  atk: number;
  def: number;
  mat: number;
  spd: number;
  luk: number;
  maxHp: number;
  maxMp: number;
  critChanceBonus: number;
  critMultiplierBonus: number;
  lifeStealPercent: number;
  damageReductionPercent: number;
  accuracyBonus: number;
  evasionBonus: number;
  onHitStatuses: SkillStatusApplication[];
  resistances?: Record<string, number>;
}

/**
 * Aggregates a character's base parameters + all equipped Weapon / Armor / Accessory +N equipment stats,
 * crit rates, life steal, and on-hit status effects!
 */
export function resolveCharacterCombatProfile(
  ch?: Pick<
    GameCharacterConfig,
    'atk' | 'def' | 'mat' | 'spd' | 'luk' | 'maxHp' | 'maxMp' | 'equippedGear'
  > | null,
  skills?: GameSkillEntry[] | null
): CharacterEffectiveCombatProfile {
  const baseAtk = ch?.atk ?? 22;
  const baseDef = ch?.def ?? 12;
  const baseMat = ch?.mat ?? 20;
  const baseSpd = ch?.spd ?? 16;
  const baseLuk = ch?.luk ?? 12;
  const baseMaxHp = ch?.maxHp ?? 100;
  const baseMaxMp = ch?.maxMp ?? 45;

  let atk = baseAtk;
  let def = baseDef;
  let mat = baseMat;
  let spd = baseSpd;
  let luk = baseLuk;
  let maxHp = baseMaxHp;
  let maxMp = baseMaxMp;
  let critChanceBonus = 0;
  let critMultiplierBonus = 0;
  let lifeStealPercent = 0;
  let damageReductionPercent = 0;
  let accuracyBonus = 0;
  let evasionBonus = 0;
  const onHitStatuses: SkillStatusApplication[] = [];

  const gearList = [
    ch?.equippedGear?.weapon,
    ch?.equippedGear?.armor,
    ch?.equippedGear?.accessory,
  ];
  for (const eq of gearList) {
    if (!eq) continue;
    const eff = evaluateEquipmentEffectiveStats(eq);
    atk += eff.stats.atk ?? 0;
    def += eff.stats.def ?? 0;
    mat += eff.stats.mat ?? 0;
    spd += eff.stats.spd ?? 0;
    luk += eff.stats.luk ?? 0;
    maxHp += eff.stats.maxHp ?? 0;
    maxMp += eff.stats.maxMp ?? 0;
    critChanceBonus += eff.stats.critChance ?? 0;
    critMultiplierBonus += (eff.stats.critDamage ?? 0) / 100;
    lifeStealPercent += eff.stats.lifeSteal ?? 0;
    damageReductionPercent += eff.stats.damageReduction ?? 0;
    accuracyBonus += eff.stats.accuracy ?? 0;
    evasionBonus += eff.stats.evasion ?? 0;
    for (const st of eff.onHitStatuses) {
      onHitStatuses.push(st);
    }
  }

  if (Array.isArray(skills)) {
    for (const sk of skills) {
      if (sk.skillKind === 'Passive' && sk.passiveStats) {
        atk += sk.passiveStats.atk ?? 0;
        def += sk.passiveStats.def ?? 0;
        mat += sk.passiveStats.mat ?? 0;
        spd += sk.passiveStats.spd ?? 0;
        luk += sk.passiveStats.luk ?? 0;
        maxHp += sk.passiveStats.maxHp ?? 0;
        maxMp += sk.passiveStats.maxMp ?? 0;
        critChanceBonus += sk.passiveStats.critChance ?? 0;
        lifeStealPercent += sk.passiveStats.lifeSteal ?? 0;
        damageReductionPercent += sk.passiveStats.damageReduction ?? 0;
      }
    }
  }

  return {
    atk: Math.max(1, Math.round(atk)),
    def: Math.max(0, Math.round(def)),
    mat: Math.max(1, Math.round(mat)),
    spd: Math.max(1, Math.round(spd)),
    luk: Math.max(0, Math.round(luk)),
    maxHp: Math.max(1, Math.round(maxHp)),
    maxMp: Math.max(0, Math.round(maxMp)),
    critChanceBonus: Math.round(critChanceBonus * 10) / 10,
    critMultiplierBonus: Math.round(critMultiplierBonus * 100) / 100,
    lifeStealPercent: clamp(Math.round(lifeStealPercent * 10) / 10, 0, 80),
    damageReductionPercent: clamp(Math.round(damageReductionPercent * 10) / 10, 0, 75),
    accuracyBonus: Math.round(accuracyBonus * 10) / 10,
    evasionBonus: clamp(Math.round(evasionBonus * 10) / 10, 0, 65),
    onHitStatuses,
  };
}
