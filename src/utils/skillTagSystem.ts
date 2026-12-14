import {
  CombatFormulaConfig,
  GameSkillEntry,
  LootDropTable,
  PoeSkillTag,
  SkillStatusApplication,
  SkillTagScalingConfig,
  TargetFilterConfig,
} from '../types/engine';
import { evaluateFormula } from './phase2Helpers';

export interface PoeSkillTagMeta {
  tag: PoeSkillTag;
  label: string;
  group: 'Mechanics' | 'Element' | 'Support';
  colorClass: string;
  summary: string;
}

export const POE_SKILL_TAG_CATALOG: PoeSkillTagMeta[] = [
  // Mechanics / Delivery
  {
    tag: 'Attack',
    label: 'Attack',
    group: 'Mechanics',
    colorClass: 'border-amber-500/50 bg-amber-500/15 text-amber-300',
    summary: 'Scale theo sát thương vật lý / vũ khí (a.atk).',
  },
  {
    tag: 'Spell',
    label: 'Spell',
    group: 'Mechanics',
    colorClass: 'border-sky-500/50 bg-sky-500/15 text-sky-300',
    summary: 'Scale theo sức mạnh phép thuật (a.mat).',
  },
  {
    tag: 'Melee',
    label: 'Melee',
    group: 'Mechanics',
    colorClass: 'border-orange-500/50 bg-orange-500/15 text-orange-300',
    summary: 'Cận chiến tầm gần, +20% Base Damage & Knockback.',
  },
  {
    tag: 'Projectile',
    label: 'Projectile',
    group: 'Mechanics',
    colorClass: 'border-cyan-500/50 bg-cyan-500/15 text-cyan-300',
    summary: 'Bắn đạn tầm xa theo hướng nhắm.',
  },
  {
    tag: 'AoE',
    label: 'AoE',
    group: 'Mechanics',
    colorClass: 'border-indigo-500/50 bg-indigo-500/15 text-indigo-300',
    summary: 'Gây sát thương / hiệu ứng diện rộng trong bán kính.',
  },
  {
    tag: 'Movement',
    label: 'Movement',
    group: 'Mechanics',
    colorClass: 'border-teal-500/50 bg-teal-500/15 text-teal-300',
    summary: 'Lướt nhanh (Dash) qua địa hình & né đòn.',
  },
  {
    tag: 'Channelling',
    label: 'Channelling',
    group: 'Mechanics',
    colorClass: 'border-violet-500/50 bg-violet-500/15 text-violet-300',
    summary: 'Giảm 35% hồi chiêu & tốn ít MP hơn cho mỗi nhịp.',
  },
  {
    tag: 'Recovery',
    label: 'Recovery',
    group: 'Mechanics',
    colorClass: 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300',
    summary: 'Hồi máu cho bản thân và đồng minh lân cận.',
  },
  {
    tag: 'Aura',
    label: 'Aura',
    group: 'Mechanics',
    colorClass: 'border-yellow-500/50 bg-yellow-500/15 text-yellow-200',
    summary: 'Cộng hưởng hồi phục / cường hóa vùng quanh hero.',
  },

  // Element / Damage Type
  {
    tag: 'Physical',
    label: 'Physical',
    group: 'Element',
    colorClass: 'border-slate-400/50 bg-slate-500/20 text-slate-200',
    summary: 'Sát thương thuần vật lý.',
  },
  {
    tag: 'Fire',
    label: 'Fire',
    group: 'Element',
    colorClass: 'border-red-500/50 bg-red-500/15 text-red-300',
    summary: 'Nguyên tố Hỏa · +10% Effectiveness.',
  },
  {
    tag: 'Cold',
    label: 'Cold',
    group: 'Element',
    colorClass: 'border-blue-400/50 bg-blue-500/15 text-blue-300',
    summary: 'Nguyên tố Băng · Đẩy lùi & làm chậm nhịp.',
  },
  {
    tag: 'Lightning',
    label: 'Lightning',
    group: 'Element',
    colorClass: 'border-yellow-400/50 bg-yellow-400/15 text-yellow-300',
    summary: 'Nguyên tố Lôi · +6% Crit Chance & tốc độ đạn nhanh.',
  },
  {
    tag: 'Chaos',
    label: 'Chaos',
    group: 'Element',
    colorClass: 'border-purple-500/50 bg-purple-500/20 text-purple-300',
    summary: 'Hỗn mang · Xuyên giáp phòng thủ mục tiêu.',
  },

  // Support / Modifiers (PoE-style supports)
  {
    tag: 'Critical',
    label: 'Critical',
    group: 'Support',
    colorClass: 'border-rose-500/50 bg-rose-500/15 text-rose-300',
    summary: '+18% Crit Chance & +0.45x Crit Damage Multiplier.',
  },
  {
    tag: 'DoT',
    label: 'DoT (Burn/Poison)',
    group: 'Support',
    colorClass: 'border-lime-500/50 bg-lime-500/15 text-lime-300',
    summary: 'Gây sát thương duy trì theo giây (DoT) trong 3.5s.',
  },
  {
    tag: 'Chain',
    label: 'Chain',
    group: 'Support',
    colorClass: 'border-sky-400/50 bg-sky-400/15 text-sky-200',
    summary: 'Đạn/tia nảy sang +2 mục tiêu kế cận.',
  },
  {
    tag: 'Pierce',
    label: 'Pierce',
    group: 'Support',
    colorClass: 'border-emerald-400/50 bg-emerald-400/15 text-emerald-200',
    summary: 'Đạn xuyên qua tối đa +2 kẻ địch trên đường bay.',
  },
  {
    tag: 'Leech',
    label: 'Leech',
    group: 'Support',
    colorClass: 'border-pink-500/50 bg-pink-500/15 text-pink-300',
    summary: 'Hút 8% sát thương gây ra thành HP hồi phục.',
  },
  {
    tag: 'Nova',
    label: 'Nova (360°)',
    group: 'Support',
    colorClass: 'border-fuchsia-500/50 bg-fuchsia-500/15 text-fuchsia-300',
    summary: 'Phóng vòng tròn 8 tia xung quanh người thi triển.',
  },
];

export const DEFAULT_COMBAT_FORMULAS: CombatFormulaConfig = {
  physicalDamageFormula: 'max(1, (a.atk * 1.45 + skill.base) * skill.eff - b.def * 0.5)',
  spellDamageFormula: 'max(1, (a.mat * 1.65 + skill.base) * skill.eff - b.def * 0.25)',
  healFormula: 'max(10, a.mat * 1.5 + skill.base + a.lv * 3)',
  critChanceFormula: 'clamp(5 + a.luk * 0.45 + a.spd * 0.15 + skill.critBonus, 0, 95)',
  critMultiplierFormula: '1.5 + a.luk * 0.008 + skill.critMultBonus',
  accuracyFormula: 'clamp(92 + (a.spd - b.spd) * 0.4, 35, 100)',
  expToNextLevelFormula: 'round(100 * pow(lv, 1.45))',
  hpGrowthFormula: 'round(base + (lv - 1) * (14 + lv * 0.8))',
  mpGrowthFormula: 'round(base + (lv - 1) * (6 + lv * 0.35))',
  statGrowthFormula: 'round(base + (lv - 1) * 3.2)',
  skillGrowthFormula: 'round(skill.base * (1 + (skill.lv - 1) * 0.18))',
  dropRateFormula: 'clamp(baseChance * (1 + a.luk * 0.015 + dropBonus) * rarityMult, 0, 100)',
  goldDropFormula: 'round(baseGold * (1 + a.lv * 0.05 + a.luk * 0.01) * rarityMult)',
};

export interface FormulaFieldMeta {
  key: keyof CombatFormulaConfig;
  label: string;
  category: 'Damage' | 'Crit & Hit' | 'Growth' | 'Drop Rate';
  variablesHint: string;
}

export const COMBAT_FORMULA_FIELDS: FormulaFieldMeta[] = [
  {
    key: 'physicalDamageFormula',
    label: 'Physical / Attack Damage',
    category: 'Damage',
    variablesHint: 'a.atk, a.mat, a.lv, b.def, skill.base, skill.eff, skill.lv',
  },
  {
    key: 'spellDamageFormula',
    label: 'Spell / Magic Damage',
    category: 'Damage',
    variablesHint: 'a.mat, a.atk, a.lv, b.def, skill.base, skill.eff, skill.lv',
  },
  {
    key: 'healFormula',
    label: 'Heal / Recovery Formula',
    category: 'Damage',
    variablesHint: 'a.mat, a.lv, skill.base, skill.eff, skill.lv',
  },
  {
    key: 'critChanceFormula',
    label: 'Critical Hit Chance (%)',
    category: 'Crit & Hit',
    variablesHint: 'a.luk, a.spd, a.lv, skill.critBonus',
  },
  {
    key: 'critMultiplierFormula',
    label: 'Critical Damage Multiplier',
    category: 'Crit & Hit',
    variablesHint: 'a.luk, skill.critMultBonus',
  },
  {
    key: 'accuracyFormula',
    label: 'Accuracy / Hit Chance (%)',
    category: 'Crit & Hit',
    variablesHint: 'a.spd, b.spd, a.luk',
  },
  {
    key: 'expToNextLevelFormula',
    label: 'EXP to Next Level',
    category: 'Growth',
    variablesHint: 'lv, base',
  },
  {
    key: 'hpGrowthFormula',
    label: 'Max HP Growth (per Level)',
    category: 'Growth',
    variablesHint: 'base, lv',
  },
  {
    key: 'mpGrowthFormula',
    label: 'Max MP Growth (per Level)',
    category: 'Growth',
    variablesHint: 'base, lv',
  },
  {
    key: 'statGrowthFormula',
    label: 'ATK / MAT / DEF / SPD Growth',
    category: 'Growth',
    variablesHint: 'base, lv',
  },
  {
    key: 'skillGrowthFormula',
    label: 'Skill Power Growth (by Gem Level)',
    category: 'Growth',
    variablesHint: 'skill.base, skill.lv',
  },
  {
    key: 'dropRateFormula',
    label: 'Item Drop Rate (%)',
    category: 'Drop Rate',
    variablesHint: 'baseChance, a.luk, a.lv, dropBonus, rarityMult',
  },
  {
    key: 'goldDropFormula',
    label: 'Gold Drop Amount',
    category: 'Drop Rate',
    variablesHint: 'baseGold, a.lv, a.luk, rarityMult',
  },
];

export function resolveCombatFormulas(
  raw?: Partial<CombatFormulaConfig> | null
): CombatFormulaConfig {
  return {
    physicalDamageFormula: raw?.physicalDamageFormula?.trim() || DEFAULT_COMBAT_FORMULAS.physicalDamageFormula,
    spellDamageFormula: raw?.spellDamageFormula?.trim() || DEFAULT_COMBAT_FORMULAS.spellDamageFormula,
    healFormula: raw?.healFormula?.trim() || DEFAULT_COMBAT_FORMULAS.healFormula,
    critChanceFormula: raw?.critChanceFormula?.trim() || DEFAULT_COMBAT_FORMULAS.critChanceFormula,
    critMultiplierFormula: raw?.critMultiplierFormula?.trim() || DEFAULT_COMBAT_FORMULAS.critMultiplierFormula,
    accuracyFormula: raw?.accuracyFormula?.trim() || DEFAULT_COMBAT_FORMULAS.accuracyFormula,
    expToNextLevelFormula: raw?.expToNextLevelFormula?.trim() || DEFAULT_COMBAT_FORMULAS.expToNextLevelFormula,
    hpGrowthFormula: raw?.hpGrowthFormula?.trim() || DEFAULT_COMBAT_FORMULAS.hpGrowthFormula,
    mpGrowthFormula: raw?.mpGrowthFormula?.trim() || DEFAULT_COMBAT_FORMULAS.mpGrowthFormula,
    statGrowthFormula: raw?.statGrowthFormula?.trim() || DEFAULT_COMBAT_FORMULAS.statGrowthFormula,
    skillGrowthFormula: raw?.skillGrowthFormula?.trim() || DEFAULT_COMBAT_FORMULAS.skillGrowthFormula,
    dropRateFormula: raw?.dropRateFormula?.trim() || DEFAULT_COMBAT_FORMULAS.dropRateFormula,
    goldDropFormula: raw?.goldDropFormula?.trim() || DEFAULT_COMBAT_FORMULAS.goldDropFormula,
  };
}

export function inferSkillTagsFromLegacySkill(sk: GameSkillEntry): PoeSkillTag[] {
  if (Array.isArray(sk.tags) && sk.tags.length > 0) {
    return Array.from(new Set(sk.tags));
  }
  const tags: PoeSkillTag[] = [];
  const lowerName = (sk.name || '').toLowerCase();
  const lowerType = (sk.skillType || '').toLowerCase();
  const lowerElem = (sk.element || '').toLowerCase();
  const lowerFormula = (sk.formula || '').toLowerCase();

  if (lowerName.includes('heal') || lowerName.includes('mend') || lowerType.includes('recover') || lowerType.includes('nature')) {
    tags.push('Recovery', 'Spell');
  } else if (lowerName.includes('dash') || lowerName.includes('step') || lowerType.includes('movement')) {
    tags.push('Movement', 'Attack', 'Melee');
  } else if (lowerFormula.includes('a.mat') || lowerType.includes('magic') || lowerType.includes('arcane')) {
    tags.push('Spell', 'Projectile');
  } else {
    tags.push('Attack', 'Melee');
  }

  if (lowerElem.includes('fire')) tags.push('Fire');
  else if (lowerElem.includes('ice') || lowerElem.includes('cold')) tags.push('Cold');
  else if (lowerElem.includes('lightn') || lowerElem.includes('thunder')) tags.push('Lightning');
  else if (lowerElem.includes('chaos') || lowerElem.includes('dark') || lowerElem.includes('poison')) tags.push('Chaos');
  else if (!tags.includes('Recovery')) tags.push('Physical');

  if (sk.targetFilter?.selectionMode === 'AllInBounds' && (sk.targetFilter.maxTargets ?? 1) >= 3) {
    if (!tags.includes('AoE')) tags.push('AoE');
  }
  return tags;
}

export function resolveSkillTagScaling(
  tags: PoeSkillTag[],
  existing?: SkillTagScalingConfig
): Required<SkillTagScalingConfig> {
  const has = (t: PoeSkillTag) => tags.includes(t);
  let baseDamage = 18;
  let effectiveness = 1.0;
  let damagePerLevel = 6;
  let critChanceBonus = 0;
  let critMultiplierBonus = 0;
  let aoeRadius = 0;
  let projectileCount = 0;
  let projectileSpeed = 330;
  let pierceCount = 0;
  let chainCount = 0;
  let dotDps = 0;
  let dotDuration = 0;
  let leechPercent = 0;
  let dashDistance = 0;

  if (has('Melee')) {
    baseDamage += 6;
    effectiveness += 0.2;
  }
  if (has('Spell')) {
    baseDamage += 8;
    effectiveness += 0.15;
  }
  if (has('Attack')) {
    effectiveness += 0.1;
  }
  if (has('Fire')) {
    effectiveness += 0.1;
  }
  if (has('Lightning')) {
    critChanceBonus += 6;
    projectileSpeed += 50;
  }
  if (has('Chaos')) {
    baseDamage += 5;
  }
  if (has('Projectile')) {
    projectileCount = has('Nova') ? 8 : 1;
  }
  if (has('Nova')) {
    projectileCount = Math.max(projectileCount, 8);
    effectiveness *= 0.82;
  }
  if (has('AoE')) {
    aoeRadius = 88;
  }
  if (has('Movement')) {
    dashDistance = 68;
  }
  if (has('Critical')) {
    critChanceBonus += 18;
    critMultiplierBonus += 0.45;
  }
  if (has('DoT')) {
    dotDps = 12;
    dotDuration = 3.5;
  }
  if (has('Chain')) {
    chainCount = 2;
    if (projectileCount === 0) projectileCount = 1;
  }
  if (has('Pierce')) {
    pierceCount = 2;
    if (projectileCount === 0) projectileCount = 1;
  }
  if (has('Leech')) {
    leechPercent = 8;
  }
  if (has('Channelling')) {
    effectiveness *= 0.78;
  }
  if (has('Recovery')) {
    baseDamage = Math.max(baseDamage, 28);
  }

  return {
    skillLevel: Math.max(1, existing?.skillLevel ?? 1),
    baseDamage: existing?.baseDamage ?? Math.round(baseDamage),
    damageEffectiveness:
      existing?.damageEffectiveness ?? Math.round(effectiveness * 100) / 100,
    damagePerLevel: existing?.damagePerLevel ?? damagePerLevel,
    critChanceBonus: existing?.critChanceBonus ?? critChanceBonus,
    critMultiplierBonus: existing?.critMultiplierBonus ?? critMultiplierBonus,
    aoeRadius: existing?.aoeRadius ?? aoeRadius,
    projectileCount: existing?.projectileCount ?? projectileCount,
    projectileSpeed: existing?.projectileSpeed ?? projectileSpeed,
    pierceCount: existing?.pierceCount ?? pierceCount,
    chainCount: existing?.chainCount ?? chainCount,
    dotDps: existing?.dotDps ?? dotDps,
    dotDuration: existing?.dotDuration ?? dotDuration,
    leechPercent: existing?.leechPercent ?? leechPercent,
    dashDistance: existing?.dashDistance ?? dashDistance,
    useCustomFormula: existing?.useCustomFormula ?? false,
  };
}

export function buildFormulaForSkillTags(
  tags: PoeSkillTag[],
  scaling: SkillTagScalingConfig
): string {
  const has = (t: PoeSkillTag) => tags.includes(t);
  const eff = Math.max(0.2, Number(scaling.damageEffectiveness ?? 1));
  const base = Math.round(
    (scaling.baseDamage ?? 18) +
      ((scaling.skillLevel ?? 1) - 1) * (scaling.damagePerLevel ?? 6)
  );
  if (has('Recovery')) {
    return `max(12, a.mat * ${(1.45 * eff).toFixed(2)} + ${base})`;
  }
  const chaosArmorPen = has('Chaos') ? 0.0 : has('Spell') ? 0.25 : 0.5;
  if (has('Spell') && !has('Attack')) {
    return `max(1, (a.mat * 1.65 + ${base}) * ${eff.toFixed(2)} - b.def * ${chaosArmorPen})`;
  }
  if (has('Attack') && has('Spell')) {
    return `max(1, ((a.atk * 0.95 + a.mat * 0.95) + ${base}) * ${eff.toFixed(2)} - b.def * ${chaosArmorPen})`;
  }
  return `max(1, (a.atk * 1.45 + ${base}) * ${eff.toFixed(2)} - b.def * ${chaosArmorPen})`;
}

export function pickElementFromTags(tags: PoeSkillTag[]): string {
  if (tags.includes('Fire')) return 'Fire';
  if (tags.includes('Cold')) return 'Ice';
  if (tags.includes('Lightning')) return 'Lightning';
  if (tags.includes('Chaos')) return 'Chaos';
  if (tags.includes('Recovery')) return 'Light';
  return 'Physical';
}

export function pickSkillTypeFromTags(tags: PoeSkillTag[]): string {
  if (tags.includes('Recovery')) return 'Recovery';
  if (tags.includes('Aura')) return 'Aura';
  if (tags.includes('Movement')) return 'Movement Art';
  if (tags.includes('Spell') && !tags.includes('Attack')) return 'Spell';
  return 'Attack';
}

export function suggestNameFromTags(tags: PoeSkillTag[]): string {
  const elem = tags.includes('Fire')
    ? 'Inferno'
    : tags.includes('Cold')
      ? 'Glacial'
      : tags.includes('Lightning')
        ? 'Tempest'
        : tags.includes('Chaos')
          ? 'Void'
          : tags.includes('Recovery')
            ? 'Verdant'
            : 'Iron';
  const shape = tags.includes('Nova')
    ? 'Nova'
    : tags.includes('Chain')
      ? 'Arc'
      : tags.includes('Projectile')
        ? 'Bolt'
        : tags.includes('Movement')
          ? 'Dash'
          : tags.includes('AoE')
            ? 'Slam'
            : tags.includes('Recovery')
              ? 'Pulse'
              : tags.includes('Melee')
                ? 'Cleave'
                : 'Strike';
  return `${elem} ${shape}`;
}

export function synthesizeSkillFromTags(
  tags: PoeSkillTag[],
  overrides?: Partial<GameSkillEntry>
): GameSkillEntry {
  const uniqueTags: PoeSkillTag[] =
    tags.length > 0 ? Array.from(new Set(tags)) : ['Attack', 'Melee', 'Physical'];
  const scaling = resolveSkillTagScaling(uniqueTags, overrides?.tagScaling);
  const has = (t: PoeSkillTag) => uniqueTags.includes(t);

  const mpCost =
    overrides?.mpCost ??
    Math.max(
      0,
      Math.round(
        (has('Spell') ? 10 : has('Recovery') ? 12 : 6) +
          (has('AoE') ? 4 : 0) +
          (has('Nova') ? 6 : 0) +
          (has('Chain') ? 3 : 0) -
          (has('Channelling') ? 3 : 0)
      )
    );

  const cooldown =
    overrides?.cooldown ??
    Math.max(
      0.25,
      Math.round(
        ((has('Movement') ? 0.75 : has('Recovery') ? 2.2 : 1.1) +
          (has('Nova') ? 0.6 : 0) +
          (has('AoE') ? 0.3 : 0)) *
          (has('Channelling') ? 0.65 : 1) *
          100
      ) / 100
    );

  const element = pickElementFromTags(uniqueTags);
  const skillType = pickSkillTypeFromTags(uniqueTags);
  const name = overrides?.name?.trim() || suggestNameFromTags(uniqueTags);
  const formula =
    scaling.useCustomFormula && overrides?.formula
      ? overrides.formula
      : buildFormulaForSkillTags(uniqueTags, scaling);

  const targetFilter: TargetFilterConfig = overrides?.targetFilter ?? {
    categories: has('Recovery') ? ['Player'] : ['Enemy'],
    selectionMode: has('AoE') || has('Nova') ? 'AllInBounds' : 'Nearest',
    maxTargets: has('Nova') ? 8 : has('AoE') ? 6 : has('Chain') ? 3 : 1,
    rangePx: has('AoE')
      ? Math.max(64, scaling.aoeRadius)
      : has('Projectile')
        ? 240
        : has('Recovery')
          ? 120
          : 72,
  };

  const iconIndex =
    overrides?.iconIndex ??
    (has('Fire')
      ? 44
      : has('Cold')
        ? 11
        : has('Lightning')
          ? 46
          : has('Chaos')
            ? 27
            : has('Recovery')
              ? 4
              : has('Movement')
                ? 20
                : 10);

  const autoStatusEffects: SkillStatusApplication[] = [];
  if (has('Fire') && has('DoT')) {
    autoStatusEffects.push({ statusId: 'status_burn', chancePercent: 75, durationTurns: 3, stacks: 1 });
  }
  if (has('Chaos') && has('DoT')) {
    autoStatusEffects.push({ statusId: 'status_poison', chancePercent: 80, durationTurns: 4, stacks: 1 });
  }
  if (has('Cold')) {
    autoStatusEffects.push({ statusId: 'status_freeze', chancePercent: 35, durationTurns: 2, stacks: 1 });
  }
  if (has('Lightning') && has('Critical')) {
    autoStatusEffects.push({ statusId: 'status_stun', chancePercent: 25, durationTurns: 1, stacks: 1 });
  }

  return {
    id: overrides?.id || 'skill_' + Math.random().toString(36).slice(2, 7),
    name,
    skillType,
    element,
    mpCost,
    cooldown,
    formula,
    description:
      overrides?.description?.trim() ||
      `[${uniqueTags.join(' · ')}] Lv.${scaling.skillLevel} skill.`,
    iconIndex,
    clipId: overrides?.clipId,
    targetFilter,
    tags: uniqueTags,
    tagScaling: scaling,
    statusEffects: overrides?.statusEffects ?? (autoStatusEffects.length > 0 ? autoStatusEffects : undefined),
  };
}

export interface CombatDamageEvaluationInput {
  formulas?: Partial<CombatFormulaConfig> | null;
  skill?: GameSkillEntry | null;
  attacker: {
    atk: number;
    mat: number;
    def?: number;
    spd: number;
    luk: number;
    level: number;
    critChanceBonus?: number;
    critMultiplierBonus?: number;
    leechBonusPercent?: number;
  };
  defender?: {
    def?: number;
    spd?: number;
    level?: number;
  };
  comboMultiplier?: number;
  randomRoll?: number; // 0..1 for deterministic tests
}

export interface CombatDamageEvaluationResult {
  rawDamage: number;
  finalDamage: number;
  isCrit: boolean;
  critChancePercent: number;
  critMultiplier: number;
  accuracyPercent: number;
  skillEffectiveBase: number;
  leechHeal: number;
  dotDps: number;
  dotDuration: number;
}

export function evaluateIntegratedCombatHit(
  input: CombatDamageEvaluationInput
): CombatDamageEvaluationResult {
  const f = resolveCombatFormulas(input.formulas);
  const sk = input.skill;
  const tags = sk ? inferSkillTagsFromLegacySkill(sk) : (['Attack', 'Physical'] as PoeSkillTag[]);
  const scaling = sk
    ? resolveSkillTagScaling(tags, sk.tagScaling)
    : resolveSkillTagScaling(tags);

  const skillLv = Math.max(1, scaling.skillLevel);
  const growthEval = evaluateFormula(f.skillGrowthFormula, {
    'skill.base': scaling.baseDamage,
    'skill.lv': skillLv,
    lv: skillLv,
  });
  const skillEffectiveBase = growthEval.ok
    ? growthEval.value
    : scaling.baseDamage * (1 + (skillLv - 1) * 0.18);

  const vars: Record<string, number> = {
    'a.atk': input.attacker.atk,
    'a.mat': input.attacker.mat,
    'a.def': input.attacker.def ?? 10,
    'a.spd': input.attacker.spd,
    'a.luk': input.attacker.luk,
    'a.lv': Math.max(1, input.attacker.level),
    'b.def': input.defender?.def ?? 8,
    'b.spd': input.defender?.spd ?? 12,
    'b.lv': Math.max(1, input.defender?.level ?? 1),
    'skill.base': skillEffectiveBase,
    'skill.eff': scaling.damageEffectiveness,
    'skill.lv': skillLv,
    'skill.critBonus': scaling.critChanceBonus + (input.attacker.critChanceBonus ?? 0),
    'skill.critMultBonus': scaling.critMultiplierBonus + (input.attacker.critMultiplierBonus ?? 0),
  };

  let dmgExpr = f.physicalDamageFormula;
  if (sk) {
    if (scaling.useCustomFormula && sk.formula.trim()) {
      dmgExpr = sk.formula;
    } else if (tags.includes('Recovery')) {
      dmgExpr = f.healFormula;
    } else if (tags.includes('Spell') && !tags.includes('Attack')) {
      dmgExpr = f.spellDamageFormula;
    } else if (tags.includes('Chaos')) {
      dmgExpr = sk.formula?.trim() || f.spellDamageFormula;
    } else if (sk.formula?.trim() && !sk.tags?.length) {
      dmgExpr = sk.formula;
    }
  }

  const dmgRes = evaluateFormula(dmgExpr, vars);
  const baseValue = Math.max(
    1,
    dmgRes.ok ? dmgRes.value : input.attacker.atk * 1.4
  );

  const critChanceRes = evaluateFormula(f.critChanceFormula, vars);
  const critChancePercent = Math.max(
    0,
    Math.min(100, critChanceRes.ok ? critChanceRes.value : 5)
  );
  const critMultRes = evaluateFormula(f.critMultiplierFormula, vars);
  const critMultiplier = Math.max(
    1,
    critMultRes.ok ? critMultRes.value : 1.5
  );
  const accRes = evaluateFormula(f.accuracyFormula, vars);
  const accuracyPercent = Math.max(
    10,
    Math.min(100, accRes.ok ? accRes.value : 95)
  );

  const roll = input.randomRoll ?? Math.random();
  const isCrit = !tags.includes('Recovery') && roll * 100 < critChancePercent;
  const comboMult = Math.max(0.1, input.comboMultiplier ?? 1);
  const rawDamage = baseValue * comboMult;
  const finalDamage = Math.max(
    1,
    Math.round(rawDamage * (isCrit ? critMultiplier : 1))
  );
  const effectiveLeechPct = scaling.leechPercent + (input.attacker.leechBonusPercent ?? 0);
  const leechHeal =
    effectiveLeechPct > 0 && !tags.includes('Recovery')
      ? Math.max(1, Math.round((finalDamage * effectiveLeechPct) / 100))
      : 0;

  return {
    rawDamage: Math.round(rawDamage),
    finalDamage,
    isCrit,
    critChancePercent: Math.round(critChancePercent * 10) / 10,
    critMultiplier: Math.round(critMultiplier * 100) / 100,
    accuracyPercent: Math.round(accuracyPercent * 10) / 10,
    skillEffectiveBase: Math.round(skillEffectiveBase),
    leechHeal,
    dotDps: scaling.dotDps,
    dotDuration: scaling.dotDuration,
  };
}

export function evaluateCharacterGrowthAtLevel(
  formulas: Partial<CombatFormulaConfig> | null | undefined,
  level: number,
  bases: { hp: number; mp: number; atk: number; mat: number; def: number; spd: number }
): {
  expToNext: number;
  maxHp: number;
  maxMp: number;
  atk: number;
  mat: number;
  def: number;
  spd: number;
} {
  const f = resolveCombatFormulas(formulas);
  const lv = Math.max(1, level);
  const evalNum = (expr: string, base: number, fallback: number) => {
    const res = evaluateFormula(expr, { base, lv });
    return Math.max(1, Math.round(res.ok ? res.value : fallback));
  };
  return {
    expToNext: evalNum(f.expToNextLevelFormula, 100, Math.round(100 * Math.pow(lv, 1.45))),
    maxHp: evalNum(f.hpGrowthFormula, bases.hp, bases.hp + (lv - 1) * 18),
    maxMp: evalNum(f.mpGrowthFormula, bases.mp, bases.mp + (lv - 1) * 8),
    atk: evalNum(f.statGrowthFormula, bases.atk, bases.atk + (lv - 1) * 3),
    mat: evalNum(f.statGrowthFormula, bases.mat, bases.mat + (lv - 1) * 3),
    def: evalNum(f.statGrowthFormula, bases.def, bases.def + (lv - 1) * 2),
    spd: evalNum(f.statGrowthFormula, bases.spd, bases.spd + (lv - 1) * 2),
  };
}

export function evaluateEffectiveDropChance(
  formulas: Partial<CombatFormulaConfig> | null | undefined,
  baseChancePercent: number,
  attackerLuk: number,
  attackerLevel: number,
  dropBonus = 0,
  rarityMult = 1
): number {
  const f = resolveCombatFormulas(formulas);
  const res = evaluateFormula(f.dropRateFormula, {
    baseChance: Math.max(0, baseChancePercent),
    'a.luk': attackerLuk,
    'a.lv': Math.max(1, attackerLevel),
    dropBonus,
    rarityMult,
  });
  return Math.max(0, Math.min(100, res.ok ? res.value : baseChancePercent));
}

export function evaluateEffectiveGoldDrop(
  formulas: Partial<CombatFormulaConfig> | null | undefined,
  baseGold: number,
  attackerLuk: number,
  attackerLevel: number,
  rarityMult = 1
): number {
  const f = resolveCombatFormulas(formulas);
  const res = evaluateFormula(f.goldDropFormula, {
    baseGold: Math.max(0, baseGold),
    'a.luk': attackerLuk,
    'a.lv': Math.max(1, attackerLevel),
    rarityMult,
  });
  return Math.max(0, Math.round(res.ok ? res.value : baseGold));
}

export function evaluateLootDropsWithFormulas(
  table: LootDropTable,
  formulas: Partial<CombatFormulaConfig> | null | undefined,
  attackerLuk: number,
  attackerLevel: number,
  rarityMult = 1,
  randomFn: () => number = Math.random
): {
  gold: number;
  items: { itemId: string; itemName: string; quantity: number; effectiveChance: number }[];
} {
  let gold = 0;
  const goldChance = evaluateEffectiveDropChance(
    formulas,
    table.goldChancePercent ?? 100,
    attackerLuk,
    attackerLevel,
    0,
    rarityMult
  );
  if (randomFn() * 100 <= goldChance) {
    const minG = Math.max(0, table.goldMin);
    const maxG = Math.max(minG, table.goldMax);
    const rawGold = minG + Math.floor(randomFn() * (maxG - minG + 1));
    gold = evaluateEffectiveGoldDrop(formulas, rawGold, attackerLuk, attackerLevel, rarityMult);
  }

  const items: { itemId: string; itemName: string; quantity: number; effectiveChance: number }[] = [];
  if (table.drops && table.drops.length > 0) {
    for (const drop of table.drops) {
      const effectiveChance = evaluateEffectiveDropChance(
        formulas,
        drop.chancePercent,
        attackerLuk,
        attackerLevel,
        0,
        rarityMult
      );
      if (randomFn() * 100 <= effectiveChance) {
        const minQ = Math.max(1, drop.minQty || 1);
        const maxQ = Math.max(minQ, drop.maxQty || 1);
        const qty = minQ + Math.floor(randomFn() * (maxQ - minQ + 1));
        items.push({
          itemId: drop.itemId,
          itemName: drop.itemName || drop.itemId,
          quantity: qty,
          effectiveChance: Math.round(effectiveChance * 10) / 10,
        });
      }
    }
  }

  return { gold, items };
}
