import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Backpack,
  BarChart3,
  Calculator,
  Crosshair,
  Flame,
  FolderOpen,
  Hammer,
  Layout,
  Play,
  Plus,
  Rocket,
  RotateCcw,
  Save,
  ScrollText,
  Settings,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Users,
  Wand2,
  Zap,
} from 'lucide-react';
import {
  ActiveStatusInstance,
  AnimationClipMeta,
  CombatAiClass,
  CombatFormulaConfig,
  ComboChainConfig,
  ComboStepConfig,
  CompanionAiTactic,
  CompanionRoleType,
  CraftingCategory,
  CraftingRecipeConfig,
  CustomDatabaseData,
  EquipmentAffixPoolEntry,
  EquipmentAttrRange,
  EquipmentEnchantRule,
  EquipmentInstanceData,
  EquipmentRarity,
  EquipmentRuleset,
  EquipmentSlotType,
  EquipmentStatKey,
  EquipmentTemplateConfig,
  GameItemEntry,
  GameMenuSectionId,
  GameSystemConfig,
  PetCompanionConfig,
  PoeSkillTag,
  RuntimeSaveSlot,
  SkillStatusApplication,
  Sprite2DAsset,
  StatusEffectCategory,
  StatusEffectConfig,
  StatusStackPolicy,
  SystemUiConfig,
  TermTypeConfig,
} from '../types/engine';
import {
  ComboDirectorState,
  createComboDirectorState,
  stepComboDirector,
  triggerComboInput,
} from '../utils/combatSystem';
import {
  advanceStatusEffectsByTurn,
  applyStatusEffect,
  BUILTIN_STATUS_EFFECTS,
  evaluateStatusTickAmount,
  resolveStatusEffectCatalog,
  stepEntityStatusEffects,
} from '../utils/statusEffects';
import {
  BUILTIN_CRAFTING_ITEMS,
  BUILTIN_CRAFTING_RECIPES,
  CRAFTING_CATEGORIES,
  CRAFTING_STATIONS,
  ITEMS_TABLE_ID,
  executeCraftRecipe,
  gameItemToDatabaseRow,
  getCraftingReadiness,
  resolveCraftableItemCatalog,
  resolveCraftingRecipeCatalog,
} from '../utils/craftingSystem';
import { InGameMenuOverlay, StartScreenOverlay } from './InGameOverlays';
import { HudDesignerPanel } from './HudDesignerPanel';
import { TargetFilterEditor } from './TargetFilterEditor';
import { BUILT_IN_TITLE_BACKDROPS } from '../data/builtInVisualAssets';
import { evaluateFormula, ICON_META } from '../utils/phase2Helpers';
import { IconGlyph } from './DatabaseModal';
import {
  COMPANION_CLASS_OPTIONS,
  COMPANION_CLASS_PROFILES,
  COMPANION_TACTIC_OPTIONS,
  PET_CLASS_OPTIONS,
  resolveCompanionClassFromCharacter,
} from '../utils/tacticalAi';
import {
  buildFormulaForSkillTags,
  COMBAT_FORMULA_FIELDS,
  DEFAULT_COMBAT_FORMULAS,
  evaluateCharacterGrowthAtLevel,
  evaluateEffectiveDropChance,
  evaluateEffectiveGoldDrop,
  evaluateIntegratedCombatHit,
  inferSkillTagsFromLegacySkill,
  pickElementFromTags,
  pickSkillTypeFromTags,
  POE_SKILL_TAG_CATALOG,
  resolveCombatFormulas,
  resolveSkillTagScaling,
  suggestNameFromTags,
  synthesizeSkillFromTags,
} from '../utils/skillTagSystem';
import {
  attemptEquipmentEnchant,
  BUILTIN_AFFIX_POOL,
  BUILTIN_EQUIPMENT_TEMPLATES,
  EQUIPMENT_RARITY_COLORS,
  EQUIPMENT_RULESET_LABELS,
  EQUIPMENT_STAT_LABELS,
  evaluateEquipmentEffectiveStats,
  formatEquipmentDisplayName,
  getEnchantPreview,
  getEnchantRulePreset,
  getEquipmentGlowStyle,
  resolveEquipmentTemplateCatalog,
  rollEquipmentInstance,
} from '../utils/equipmentSystem';

type EditorSection =
  | 'start_game'
  | 'menu_layout'
  | 'hud'
  | 'combo_director'
  | 'formulas'
  | 'status_effects'
  | GameMenuSectionId;

interface GameSystemTabProps {
  config: GameSystemConfig;
  systemUi: SystemUiConfig;
  terms: TermTypeConfig['terms'];
  sprites: Sprite2DAsset[];
  clips?: AnimationClipMeta[];
  database?: CustomDatabaseData;
  onUpdateDatabase?: (next: CustomDatabaseData) => void;
  onChange: (next: GameSystemConfig) => void;
  onUpdateSystemUi: (next: SystemUiConfig) => void;
}

const NAV_ITEMS: {
  id: EditorSection;
  label: string;
  group: 'Title & Layout' | 'In-Game Menu Pages' | 'Combat & Combo';
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'start_game', label: 'Start Game (Title)', group: 'Title & Layout', Icon: Rocket },
  { id: 'hud', label: 'HUD & Hotkeys', group: 'Title & Layout', Icon: Crosshair },
  { id: 'menu_layout', label: 'Menu Layout & Tabs', group: 'Title & Layout', Icon: Layout },
  { id: 'character', label: 'Character', group: 'In-Game Menu Pages', Icon: Users },
  { id: 'equipment', label: 'Equipment & Enchant', group: 'In-Game Menu Pages', Icon: Shield },
  { id: 'item', label: 'Item', group: 'In-Game Menu Pages', Icon: Backpack },
  { id: 'crafting', label: 'Crafting', group: 'In-Game Menu Pages', Icon: Hammer },
  { id: 'skill', label: 'Skill', group: 'In-Game Menu Pages', Icon: Sparkles },
  { id: 'quest', label: 'Quest', group: 'In-Game Menu Pages', Icon: ScrollText },
  { id: 'status', label: 'Status', group: 'In-Game Menu Pages', Icon: BarChart3 },
  { id: 'save', label: 'Save & Load', group: 'In-Game Menu Pages', Icon: Save },
  { id: 'setting', label: 'Setting', group: 'In-Game Menu Pages', Icon: Settings },
  { id: 'combo_director', label: 'Combo Director', group: 'Combat & Combo', Icon: Zap },
  { id: 'status_effects', label: 'Status Effects', group: 'Combat & Combo', Icon: Flame },
  { id: 'formulas', label: 'Formulas & Scaling', group: 'Combat & Combo', Icon: Calculator },
];

export const GameSystemTab: React.FC<GameSystemTabProps> = ({
  config,
  systemUi,
  terms,
  sprites,
  clips = [],
  database,
  onUpdateDatabase,
  onChange,
  onUpdateSystemUi,
}) => {
  const [section, setSection] = useState<EditorSection>('start_game');
  const [selectedCharIdx, setSelectedCharIdx] = useState(0);
  const [selectedSkillIdx, setSelectedSkillIdx] = useState(0);
  const [showSkillTagCreator, setShowSkillTagCreator] = useState(false);
  const [draftCreatorTags, setDraftCreatorTags] = useState<PoeSkillTag[]>([
    'Spell',
    'Projectile',
    'Fire',
    'AoE',
  ]);
  const [draftCreatorName, setDraftCreatorName] = useState('');
  const [formulaSimState, setFormulaSimState] = useState({
    lv: 5,
    atk: 28,
    mat: 32,
    luk: 18,
    def: 12,
    spd: 20,
    dropBase: 25,
    skillLv: 3,
  });
  const [selectedQuestIdx, setSelectedQuestIdx] = useState(0);
  const [selectedRecipeIdx, setSelectedRecipeIdx] = useState(0);
  const [craftSimBag, setCraftSimBag] = useState<GameItemEntry[]>(() =>
    JSON.parse(JSON.stringify(config.startingItems ?? []))
  );
  const [craftSimGold, setCraftSimGold] = useState<number>(200);
  const [craftSimLog, setCraftSimLog] = useState<string>(
    'Craft Sandbox ready. Combine ingredients from Database to forge an output item.'
  );
  const [newDbItemDraft, setNewDbItemDraft] = useState<{
    name: string;
    category: 'Consumable' | 'Equipment' | 'KeyItem';
    healHp: number;
    price: number;
  }>({ name: '', category: 'Consumable', healHp: 50, price: 65 });
  const [selectedEquipIdx, setSelectedEquipIdx] = useState(0);
  const [equipSimItem, setEquipSimItem] = useState<EquipmentInstanceData | null>(null);
  const [equipSimProtection, setEquipSimProtection] = useState(false);
  const [equipSimBlessed, setEquipSimBlessed] = useState(false);
  const [equipSimLog, setEquipSimLog] = useState<string>(
    'Click "Roll Random Gear" to generate attributes & test +1..+15 enchanting.'
  );
  const [selectedStatusIdx, setSelectedStatusIdx] = useState(0);
  const [statusSimInstances, setStatusSimInstances] = useState<ActiveStatusInstance[]>([]);
  const [statusSimLog, setStatusSimLog] = useState<string>('Simulator ready. Apply a status to test ticks & turn durations.');
  const [selectedComboIdx, setSelectedComboIdx] = useState(0);
  const [comboSimState, setComboSimState] = useState<ComboDirectorState>(() =>
    createComboDirectorState()
  );
  const [comboSimRunning, setComboSimRunning] = useState(false);
  const [comboSimLog, setComboSimLog] = useState<string>('Ready. Click a step skill or Trigger Key to test combo window.');
  const [newResistanceKey, setNewResistanceKey] = useState('');
  const [previewSampleSlots, setPreviewSampleSlots] = useState<(RuntimeSaveSlot | null)[]>([
    {
      slotIndex: 0,
      savedAt: new Date().toISOString(),
      mapId: 'map_01',
      mapName: 'Forest Clearing',
      playerX: 160,
      playerY: 192,
      hp: systemUi.startingHp,
      mp: 45,
      gold: 150,
      level: 5,
      playSeconds: 184,
      inventory: config.startingItems,
      quests: config.quests,
      globalSwitches: {},
      globalVars: {},
    },
    null,
    null,
    null,
  ]);

  useEffect(() => {
    if (!comboSimRunning) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      setComboSimState((prev) => {
        const next: ComboDirectorState = { ...prev };
        stepComboDirector(next, config.combos ?? [], dt);
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [comboSimRunning, config.combos]);

  const moveButton = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    const list = [...config.startScreen.buttons];
    if (target < 0 || target >= list.length) return;
    [list[idx], list[target]] = [list[target], list[idx]];
    onChange({ ...config, startScreen: { ...config.startScreen, buttons: list } });
  };

  const moveMenuSection = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    const list = [...config.menuSections];
    if (target < 0 || target >= list.length) return;
    [list[idx], list[target]] = [list[target], list[idx]];
    onChange({ ...config, menuSections: list });
  };

  const renderCenterEditor = () => {
    switch (section) {
      case 'start_game':
        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  Start Game — Title Screen Designer
                </h2>
                <p className="text-xs text-slate-400">
                  Configure the title screen shown when Playtest or exported Game.exe launches
                </p>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-200">
                <input
                  type="checkbox"
                  checked={config.startScreen.enabled}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      startScreen: { ...config.startScreen, enabled: e.target.checked },
                    })
                  }
                  className="accent-blue-500"
                />
                Show Title Screen on Start
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-slate-400">Main Title</label>
                <input
                  type="text"
                  value={config.startScreen.titleText}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      startScreen: { ...config.startScreen, titleText: e.target.value },
                    })
                  }
                  className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-400">Subtitle / Tagline</label>
                <input
                  type="text"
                  value={config.startScreen.subtitleText}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      startScreen: { ...config.startScreen, subtitleText: e.target.value },
                    })
                  }
                  className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-slate-400">Footer Hint / Copyright</label>
              <input
                type="text"
                value={config.startScreen.footerText}
                onChange={(e) =>
                  onChange({
                    ...config,
                    startScreen: { ...config.startScreen, footerText: e.target.value },
                  })
                }
                className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-slate-400">Title Screen Layout</label>
              <div className="grid grid-cols-3 gap-2">
                {(['Centered', 'LeftAligned', 'ClassicBottomBox'] as const).map((lay) => (
                  <button
                    key={lay}
                    type="button"
                    onClick={() =>
                      onChange({
                        ...config,
                        startScreen: { ...config.startScreen, layout: lay },
                      })
                    }
                    className={`rounded border px-3 py-2 text-xs font-medium ${
                      config.startScreen.layout === lay
                        ? 'border-blue-500 bg-blue-600/20 text-blue-300'
                        : 'border-slate-700 bg-[#0F172A] text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {lay}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-4 gap-3">
              {(
                [
                  ['bgTopColor', 'Top BG'],
                  ['bgBottomColor', 'Bottom BG'],
                  ['titleColor', 'Title Color'],
                  ['accentColor', 'Accent'],
                ] as const
              ).map(([field, label]) => (
                <div key={field}>
                  <label className="mb-1 block text-slate-400">{label}</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={config.startScreen[field]}
                      onChange={(e) =>
                        onChange({
                          ...config,
                          startScreen: { ...config.startScreen, [field]: e.target.value },
                        })
                      }
                      className="h-8 w-9 cursor-pointer rounded border border-slate-700 bg-transparent"
                    />
                    <span className="font-mono text-[10px] text-slate-400">
                      {config.startScreen[field]}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <label className="flex items-center gap-2 text-slate-300">
              <input
                type="checkbox"
                checked={config.startScreen.showGridBackdrop}
                onChange={(e) =>
                  onChange({
                    ...config,
                    startScreen: { ...config.startScreen, showGridBackdrop: e.target.checked },
                  })
                }
                className="accent-blue-500"
              />
              Show subtle architectural grid backdrop
            </label>

            {/* Built-in Title Backdrop Art Gallery & Emblem */}
            <div className="space-y-2.5 rounded border border-slate-800 bg-[#0F172A] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-slate-200">
                    Title Backdrop Art &amp; Crest Emblem
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Choose a built-in illustrated backdrop or upload custom title key art
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <label className="cursor-pointer whitespace-nowrap rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-700">
                    Upload Image
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          if (typeof reader.result === 'string') {
                            onChange({
                              ...config,
                              startScreen: {
                                ...config.startScreen,
                                backgroundImageUrl: reader.result,
                                backdropOpacity: config.startScreen.backdropOpacity ?? 0.72,
                              },
                            });
                          }
                        };
                        reader.readAsDataURL(file);
                      }}
                    />
                  </label>
                  {config.startScreen.backgroundImageUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...config,
                          startScreen: {
                            ...config.startScreen,
                            backgroundImageUrl: undefined,
                          },
                        })
                      }
                      className="whitespace-nowrap rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-400 hover:text-slate-200"
                    >
                      Clear Art
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {BUILT_IN_TITLE_BACKDROPS.map((art) => {
                  const selected = config.startScreen.backgroundImageUrl === art.url;
                  return (
                    <button
                      key={art.id}
                      type="button"
                      onClick={() =>
                        onChange({
                          ...config,
                          startScreen: {
                            ...config.startScreen,
                            backgroundImageUrl: art.url,
                            backdropOpacity: config.startScreen.backdropOpacity ?? 0.72,
                            bgTopColor: art.recommendedTopBg,
                            bgBottomColor: art.recommendedBottomBg,
                            accentColor: art.recommendedAccent,
                          },
                        })
                      }
                      className={`group overflow-hidden rounded border text-left transition-all ${
                        selected
                          ? 'border-sky-400 ring-2 ring-sky-500/40'
                          : 'border-slate-700 hover:border-slate-500'
                      }`}
                    >
                      <div className="relative h-14 w-full bg-slate-950">
                        <img
                          src={art.url}
                          alt={art.label}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover transition-transform group-hover:scale-105"
                        />
                      </div>
                      <div className="bg-[#0B1120] px-2 py-1">
                        <div className="truncate text-[11px] font-medium text-slate-200">
                          {art.label}
                        </div>
                        <div className="truncate text-[10px] text-slate-400">
                          {art.genreHint}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="mb-1 flex items-center justify-between text-[11px] text-slate-400">
                    <span>Backdrop Opacity</span>
                    <span className="font-mono tabular-nums text-slate-200">
                      {Math.round((config.startScreen.backdropOpacity ?? 0.72) * 100)}%
                    </span>
                  </label>
                  <input
                    type="range"
                    min={0.15}
                    max={1}
                    step={0.05}
                    value={config.startScreen.backdropOpacity ?? 0.72}
                    onChange={(e) =>
                      onChange({
                        ...config,
                        startScreen: {
                          ...config.startScreen,
                          backdropOpacity: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full accent-sky-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">
                    Title Crest Emblem Icon
                  </label>
                  <div className="flex items-center gap-2">
                    {typeof config.startScreen.emblemIconIndex === 'number' &&
                    config.startScreen.emblemIconIndex >= 0 ? (
                      <IconGlyph index={config.startScreen.emblemIconIndex} size={24} />
                    ) : (
                      <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-slate-700 bg-slate-950 text-[10px] text-slate-500">
                        —
                      </div>
                    )}
                    <select
                      value={config.startScreen.emblemIconIndex ?? -1}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        onChange({
                          ...config,
                          startScreen: {
                            ...config.startScreen,
                            emblemIconIndex: val >= 0 ? val : undefined,
                          },
                        });
                      }}
                      className="min-w-0 flex-1 rounded border border-slate-700 bg-[#080D1A] px-2 py-1 text-[11px] text-slate-100"
                    >
                      <option value={-1}>No Emblem</option>
                      {ICON_META.map((item, idx) => (
                        <option key={idx} value={idx}>
                          #{idx} · {item.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </div>

            <div className="border-t border-slate-800 pt-3">
              <div className="mb-2 text-xs font-semibold text-slate-200">
                Start Screen Command Buttons (Order & Labels)
              </div>
              <div className="space-y-1.5">
                {config.startScreen.buttons.map((btn, idx) => (
                  <div
                    key={btn.id}
                    className="flex items-center gap-2 rounded border border-slate-800 bg-[#0F172A] px-2.5 py-1.5"
                  >
                    <input
                      type="checkbox"
                      checked={btn.enabled}
                      onChange={(e) => {
                        const buttons = config.startScreen.buttons.map((b, i) =>
                          i === idx ? { ...b, enabled: e.target.checked } : b
                        );
                        onChange({ ...config, startScreen: { ...config.startScreen, buttons } });
                      }}
                      className="accent-blue-500"
                    />
                    <span className="w-20 font-mono text-[10px] text-slate-400">{btn.id}</span>
                    <input
                      type="text"
                      value={btn.label}
                      onChange={(e) => {
                        const buttons = config.startScreen.buttons.map((b, i) =>
                          i === idx ? { ...b, label: e.target.value } : b
                        );
                        onChange({ ...config, startScreen: { ...config.startScreen, buttons } });
                      }}
                      className="flex-1 rounded border border-slate-700 bg-[#080D1A] px-2 py-1 text-xs text-slate-100"
                    />
                    <button
                      type="button"
                      onClick={() => moveButton(idx, -1)}
                      className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveButton(idx, 1)}
                      className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        );

      case 'menu_layout':
        return (
          <div className="space-y-4">
            <div className="border-b border-slate-800 pb-3">
              <h2 className="text-sm font-semibold text-slate-100">
                In-Game Menu Layout, Shortcut & Tab Order
              </h2>
              <p className="text-xs text-slate-400">
                Customize the pause menu opened by players during gameplay
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-slate-400">Menu Navigation Style</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['SideLeft', 'SideRight', 'TopBar'] as const).map((lay) => (
                    <button
                      key={lay}
                      type="button"
                      onClick={() => onChange({ ...config, menuLayout: lay })}
                      className={`rounded border px-2 py-1.5 text-[11px] font-medium ${
                        config.menuLayout === lay
                          ? 'border-blue-500 bg-blue-600/20 text-blue-300'
                          : 'border-slate-700 bg-[#0F172A] text-slate-300'
                      }`}
                    >
                      {lay}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="mb-1 block text-slate-400">Open Menu Key</label>
                <select
                  value={config.menuKey}
                  onChange={(e) =>
                    onChange({ ...config, menuKey: e.target.value as 'Escape' | 'M' })
                  }
                  className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-slate-100"
                >
                  <option value="M">M Key (or Escape)</option>
                  <option value="Escape">Escape Key Only</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {(
                [
                  ['menuBgColor', 'Panel BG'],
                  ['menuBorderColor', 'Border'],
                  ['menuAccentColor', 'Active Accent'],
                ] as const
              ).map(([field, label]) => (
                <div key={field}>
                  <label className="mb-1 block text-slate-400">{label}</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={config[field]}
                      onChange={(e) => onChange({ ...config, [field]: e.target.value })}
                      className="h-8 w-9 cursor-pointer rounded border border-slate-700 bg-transparent"
                    />
                    <span className="font-mono text-[10px] text-slate-400">{config[field]}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-slate-800 pt-3">
              <div className="mb-2 text-xs font-semibold text-slate-200">
                Menu Tabs (Character / Item / Skill / Quest / Status / Save / Load / Setting)
              </div>
              <div className="space-y-1.5">
                {config.menuSections.map((sec, idx) => (
                  <div
                    key={sec.id}
                    className="flex items-center gap-2 rounded border border-slate-800 bg-[#0F172A] px-2.5 py-1.5"
                  >
                    <input
                      type="checkbox"
                      checked={sec.enabled}
                      onChange={(e) => {
                        const menuSections = config.menuSections.map((s, i) =>
                          i === idx ? { ...s, enabled: e.target.checked } : s
                        );
                        onChange({ ...config, menuSections });
                      }}
                      className="accent-blue-500"
                    />
                    <span className="w-20 font-mono text-[10px] text-slate-400">{sec.id}</span>
                    <input
                      type="text"
                      value={sec.label}
                      onChange={(e) => {
                        const menuSections = config.menuSections.map((s, i) =>
                          i === idx ? { ...s, label: e.target.value } : s
                        );
                        onChange({ ...config, menuSections });
                      }}
                      className="w-32 rounded border border-slate-700 bg-[#080D1A] px-2 py-1 text-xs text-slate-100"
                    />
                    <input
                      type="text"
                      value={sec.subtitle}
                      onChange={(e) => {
                        const menuSections = config.menuSections.map((s, i) =>
                          i === idx ? { ...s, subtitle: e.target.value } : s
                        );
                        onChange({ ...config, menuSections });
                      }}
                      className="flex-1 rounded border border-slate-700 bg-[#080D1A] px-2 py-1 text-xs text-slate-300"
                    />
                    <button
                      type="button"
                      onClick={() => moveMenuSection(idx, -1)}
                      className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveMenuSection(idx, 1)}
                      className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        );

      case 'character': {
        const ch = config.characters[selectedCharIdx] ?? config.characters[0];
        const partyAi = config.partyAiConfig ?? {
          deployPartyCompanions: true,
          maxActiveAllies: 3,
          followDistance: 54,
        };
        const pets = config.pets ?? [];
        const updateChar = (patch: Partial<typeof ch>) => {
          onChange({
            ...config,
            characters: config.characters.map((c, i) =>
              i === selectedCharIdx ? { ...c, ...patch } : c
            ),
          });
        };
        const updatePet = (petId: string, patch: Partial<PetCompanionConfig>) => {
          onChange({
            ...config,
            pets: pets.map((p) => (p.id === petId ? { ...p, ...patch } : p)),
          });
        };
        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  Party Roster, Combat AI & Pets
                </h2>
                <p className="text-xs text-slate-400">
                  Cấu hình thành viên Party, Pet và AI chiến đấu tự động theo Class
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const isFirst = config.characters.length === 0;
                  const next = {
                    id: 'char_' + Math.random().toString(36).slice(2, 6),
                    name: isFirst ? 'Hero' : `Ally ${config.characters.length}`,
                    titleClass: isFirst ? 'Adventurer' : 'Ranger',
                    roleType: (isFirst ? 'Hero' : 'Ally') as CompanionRoleType,
                    combatClass: (isFirst ? 'Warrior' : 'Ranger') as CombatAiClass,
                    aiEnabled: true,
                    aiTactic: 'FollowAndAssist' as CompanionAiTactic,
                    preferredRange: isFirst ? 44 : 165,
                    healThresholdPercent: 55,
                    skillCooldown: 1.3,
                    level: 1,
                    maxHp: 100,
                    hp: 100,
                    maxMp: 40,
                    mp: 40,
                    atk: 18,
                    def: 10,
                    mat: 14,
                    spd: 15,
                    luk: 10,
                    spriteId: sprites[0]?.id ?? '',
                    weaponName: 'None',
                    armorName: 'None',
                    accessoryName: 'None',
                    bio: 'Ready to explore the world.',
                  };
                  onChange({ ...config, characters: [...config.characters, next] });
                  setSelectedCharIdx(config.characters.length);
                }}
                className="flex items-center gap-1 rounded bg-blue-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Character
              </button>
            </div>

            {/* Party AI Global Deployment Settings */}
            <div className="grid grid-cols-1 gap-2 rounded border border-slate-800 bg-[#0F172A] p-2.5 sm:grid-cols-3">
              <label className="flex items-center gap-2 text-xs text-slate-200">
                <input
                  type="checkbox"
                  checked={partyAi.deployPartyCompanions}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      partyAiConfig: { ...partyAi, deployPartyCompanions: e.target.checked },
                    })
                  }
                  className="accent-emerald-500"
                />
                Triển khai đồng đội Party vào trận
              </label>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-400">Số đồng đội tối đa:</span>
                <input
                  type="number"
                  min={0}
                  max={6}
                  value={partyAi.maxActiveAllies}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      partyAiConfig: {
                        ...partyAi,
                        maxActiveAllies: Math.max(0, Math.min(6, Number(e.target.value) || 0)),
                      },
                    })
                  }
                  className="w-16 rounded border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-xs text-slate-100"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-400">Cự ly bám theo (px):</span>
                <input
                  type="number"
                  min={32}
                  max={160}
                  value={partyAi.followDistance}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      partyAiConfig: {
                        ...partyAi,
                        followDistance: Math.max(32, Math.min(160, Number(e.target.value) || 54)),
                      },
                    })
                  }
                  className="w-16 rounded border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-xs text-slate-100"
                />
              </div>
            </div>

            {config.characters.length === 0 ? (
              <div className="rounded border border-dashed border-slate-700 bg-[#0F172A] p-6 text-center text-xs text-slate-400">
                No characters configured yet. Click Add Character above to create a hero or party member.
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {config.characters.map((c, idx) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedCharIdx(idx)}
                    className={`rounded border px-2.5 py-1 text-xs font-medium ${
                      idx === selectedCharIdx
                        ? 'border-blue-500 bg-blue-600/20 text-blue-200'
                        : 'border-slate-800 bg-[#0F172A] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {c.name} (Lv.{c.level} · {resolveCompanionClassFromCharacter(c)})
                  </button>
                ))}
              </div>
            )}

            {ch && (() => {
              const effClass = resolveCompanionClassFromCharacter(ch);
              const classProf = COMPANION_CLASS_PROFILES[effClass];
              return (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="mb-1 block text-slate-400">Name</label>
                    <input
                      type="text"
                      value={ch.name}
                      onChange={(e) => updateChar({ name: e.target.value })}
                      className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">Class / Title</label>
                    <input
                      type="text"
                      value={ch.titleClass}
                      onChange={(e) => updateChar({ titleClass: e.target.value })}
                      className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">Sprite</label>
                    <select
                      value={ch.spriteId}
                      onChange={(e) => updateChar({ spriteId: e.target.value })}
                      className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 text-slate-100"
                    >
                      {sprites.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Combat AI by Class */}
                <div className="space-y-2 rounded border border-emerald-500/20 bg-[#0F172A] p-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-emerald-300">
                      AI Chiến Đấu Thành Viên (Combat AI by Class)
                    </span>
                    <label className="flex items-center gap-1.5 text-[11px] text-slate-200">
                      <input
                        type="checkbox"
                        checked={ch.aiEnabled !== false}
                        onChange={(e) => updateChar({ aiEnabled: e.target.checked })}
                        className="accent-emerald-500"
                      />
                      Kích hoạt AI đồng đội
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Vai trò (Role)</label>
                      <select
                        value={ch.roleType ?? (selectedCharIdx === 0 ? 'Hero' : 'Ally')}
                        onChange={(e) =>
                          updateChar({ roleType: e.target.value as CompanionRoleType })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
                      >
                        <option value="Hero">Hero (Nhân vật chính)</option>
                        <option value="Ally">Party Ally (Đồng đội AI)</option>
                        <option value="Pet">Pet (Thú cưng)</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Combat Class</label>
                      <select
                        value={effClass}
                        onChange={(e) => {
                          const nextClass = e.target.value as CombatAiClass;
                          const nextProf = COMPANION_CLASS_PROFILES[nextClass];
                          updateChar({
                            combatClass: nextClass,
                            aiTactic: nextProf.defaultTactic,
                            preferredRange: nextProf.preferredRange,
                            healThresholdPercent: nextProf.healThresholdPercent,
                            skillCooldown: nextProf.skillCooldown,
                          });
                        }}
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
                      >
                        {COMPANION_CLASS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Chiến thuật AI</label>
                      <select
                        value={ch.aiTactic ?? classProf.defaultTactic}
                        onChange={(e) =>
                          updateChar({ aiTactic: e.target.value as CompanionAiTactic })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
                      >
                        {COMPANION_TACTIC_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 font-mono tabular-nums">
                    <div>
                      <label className="mb-1 block font-sans text-[11px] text-slate-400">
                        Tầm đánh ưu tiên (px)
                      </label>
                      <input
                        type="number"
                        min={24}
                        value={ch.preferredRange ?? classProf.preferredRange}
                        onChange={(e) =>
                          updateChar({ preferredRange: Math.max(24, Number(e.target.value) || 44) })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-sans text-[11px] text-slate-400">
                        Ngưỡng hồi máu (%)
                      </label>
                      <input
                        type="number"
                        min={15}
                        max={95}
                        value={ch.healThresholdPercent ?? classProf.healThresholdPercent}
                        onChange={(e) =>
                          updateChar({
                            healThresholdPercent: Math.max(
                              15,
                              Math.min(95, Number(e.target.value) || 60)
                            ),
                          })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-sans text-[11px] text-slate-400">
                        Hồi chiêu (s)
                      </label>
                      <input
                        type="number"
                        step={0.1}
                        min={0.4}
                        value={ch.skillCooldown ?? classProf.skillCooldown}
                        onChange={(e) =>
                          updateChar({
                            skillCooldown: Math.max(0.4, Number(e.target.value) || 1.2),
                          })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2 font-mono tabular-nums">
                  {(
                    [
                      ['level', 'Level'],
                      ['maxHp', 'Max HP'],
                      ['maxMp', 'Max MP'],
                      ['atk', 'ATK'],
                      ['def', 'DEF'],
                      ['mat', 'MAT'],
                      ['spd', 'SPD'],
                      ['luk', 'LUK'],
                    ] as const
                  ).map(([k, lbl]) => (
                    <div key={k}>
                      <label className="mb-1 block font-sans text-[11px] text-slate-400">
                        {lbl}
                      </label>
                      <input
                        type="number"
                        value={ch[k]}
                        onChange={(e) => {
                          const v = Math.max(1, Number(e.target.value) || 1);
                          updateChar(
                            k === 'maxHp'
                              ? { maxHp: v, hp: v }
                              : k === 'maxMp'
                                ? { maxMp: v, mp: v }
                                : { [k]: v }
                          );
                        }}
                        className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 text-slate-100"
                      />
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-slate-400">Starting Weapon</label>
                    <input
                      type="text"
                      value={ch.weaponName}
                      onChange={(e) => updateChar({ weaponName: e.target.value })}
                      className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">Starting Armor</label>
                    <input
                      type="text"
                      value={ch.armorName}
                      onChange={(e) => updateChar({ armorName: e.target.value })}
                      className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 text-slate-100"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-slate-400">Biography</label>
                  <textarea
                    rows={2}
                    value={ch.bio}
                    onChange={(e) => updateChar({ bio: e.target.value })}
                    className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-slate-100"
                  />
                </div>

                {config.characters.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      onChange({
                        ...config,
                        characters: config.characters.filter((_, i) => i !== selectedCharIdx),
                      });
                      setSelectedCharIdx(0);
                    }}
                    className="flex items-center gap-1 text-xs text-red-400 hover:text-red-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove Character
                  </button>
                )}
              </div>
              );
            })()}

            {/* Pet Companions Section */}
            <div className="space-y-3 border-t border-slate-800 pt-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-amber-300">
                    Pet Companions ({pets.length})
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Thú cưng đi theo Hero và tự động chiến đấu / hỗ trợ theo Class
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const nextPet: PetCompanionConfig = {
                      id: 'pet_' + Math.random().toString(36).slice(2, 6),
                      name: `Pet ${pets.length + 1}`,
                      combatClass: 'PetStriker',
                      tactic: 'FollowAndAssist',
                      spriteId: sprites[0]?.id ?? '',
                      level: 1,
                      maxHp: 85,
                      hp: 85,
                      atk: 18,
                      mat: 18,
                      spd: 24,
                      skillCooldown: 1.25,
                      preferredRange: 40,
                      healThresholdPercent: 65,
                      autoDeploy: true,
                    };
                    onChange({ ...config, pets: [...pets, nextPet] });
                  }}
                  className="flex items-center gap-1 rounded bg-amber-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-amber-500"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Pet
                </button>
              </div>

              {pets.length === 0 ? (
                <div className="rounded border border-dashed border-slate-800 bg-[#0F172A]/70 p-4 text-center text-[11px] text-slate-400">
                  Chưa có Pet nào. Nhấn Add Pet để thêm thú cưng chiến đấu hoặc hồi máu.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {pets.map((pet) => {
                    const pProf = COMPANION_CLASS_PROFILES[pet.combatClass];
                    return (
                      <div
                        key={pet.id}
                        className="space-y-2 rounded border border-slate-800 bg-[#0F172A] p-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={pet.name}
                              onChange={(e) => updatePet(pet.id, { name: e.target.value })}
                              className="w-36 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs font-medium text-slate-100"
                            />
                            <label className="flex items-center gap-1 text-[11px] text-slate-300">
                              <input
                                type="checkbox"
                                checked={pet.autoDeploy}
                                onChange={(e) =>
                                  updatePet(pet.id, { autoDeploy: e.target.checked })
                                }
                                className="accent-amber-500"
                              />
                              Auto-Deploy
                            </label>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              onChange({
                                ...config,
                                pets: pets.filter((p) => p.id !== pet.id),
                              })
                            }
                            className="flex items-center gap-1 text-[11px] text-red-400 hover:text-red-300"
                          >
                            <Trash2 className="h-3 w-3" />
                            Xóa Pet
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                          <div>
                            <label className="mb-1 block text-[11px] text-slate-400">Pet Class</label>
                            <select
                              value={pet.combatClass}
                              onChange={(e) => {
                                const nc = e.target.value as PetCompanionConfig['combatClass'];
                                const np = COMPANION_CLASS_PROFILES[nc];
                                updatePet(pet.id, {
                                  combatClass: nc,
                                  tactic: np.defaultTactic,
                                  preferredRange: np.preferredRange,
                                  healThresholdPercent: np.healThresholdPercent,
                                  skillCooldown: np.skillCooldown,
                                });
                              }}
                              className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
                            >
                              {PET_CLASS_OPTIONS.map((o) => (
                                <option key={o.value} value={o.value}>
                                  {o.label}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] text-slate-400">Chiến thuật</label>
                            <select
                              value={pet.tactic ?? pProf.defaultTactic}
                              onChange={(e) =>
                                updatePet(pet.id, { tactic: e.target.value as CompanionAiTactic })
                              }
                              className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
                            >
                              {COMPANION_TACTIC_OPTIONS.map((o) => (
                                <option key={o.value} value={o.value}>
                                  {o.label}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] text-slate-400">Sprite</label>
                            <select
                              value={pet.spriteId}
                              onChange={(e) => updatePet(pet.id, { spriteId: e.target.value })}
                              className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
                            >
                              {sprites.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="grid grid-cols-5 gap-2 font-mono tabular-nums">
                          {(
                            [
                              ['maxHp', 'Max HP'],
                              ['atk', 'ATK'],
                              ['mat', 'MAT'],
                              ['spd', 'SPD'],
                              ['preferredRange', 'Range'],
                            ] as const
                          ).map(([pk, plbl]) => (
                            <div key={pk}>
                              <label className="mb-1 block font-sans text-[10px] text-slate-400">
                                {plbl}
                              </label>
                              <input
                                type="number"
                                value={pet[pk]}
                                onChange={(e) => {
                                  const val = Math.max(1, Number(e.target.value) || 1);
                                  updatePet(
                                    pet.id,
                                    pk === 'maxHp' ? { maxHp: val, hp: val } : { [pk]: val }
                                  );
                                }}
                                className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        );
      }

      case 'item':
        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  Item Menu — Starting Inventory & Consumables
                </h2>
                <p className="text-xs text-slate-400">
                  Consumables can be used live from the in-game Item menu to restore HP/MP
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...config,
                    startingItems: [
                      ...config.startingItems,
                      {
                        id: 'item_' + Math.random().toString(36).slice(2, 6),
                        name: 'Forest Potion',
                        category: 'Consumable',
                        quantity: 1,
                        healHp: 50,
                        healMp: 0,
                        price: 60,
                        description: 'Restores 50 HP.',
                      },
                    ],
                  })
                }
                className="flex items-center gap-1 rounded bg-blue-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Item
              </button>
            </div>

            <div className="space-y-2.5">
              {config.startingItems.map((item, idx) => (
                <div
                  key={item.id}
                  className="space-y-2 rounded border border-slate-800 bg-[#0F172A] p-3"
                >
                  <div className="grid grid-cols-5 gap-2">
                    <input
                      type="text"
                      value={item.name}
                      onChange={(e) => {
                        const startingItems = config.startingItems.map((it, i) =>
                          i === idx ? { ...it, name: e.target.value } : it
                        );
                        onChange({ ...config, startingItems });
                      }}
                      placeholder="Item Name"
                      className="col-span-2 rounded border border-slate-700 bg-[#080D1A] px-2 py-1 text-slate-100"
                    />
                    <select
                      value={item.category}
                      onChange={(e) => {
                        const startingItems = config.startingItems.map((it, i) =>
                          i === idx
                            ? {
                                ...it,
                                category: e.target.value as 'Consumable' | 'Equipment' | 'KeyItem',
                              }
                            : it
                        );
                        onChange({ ...config, startingItems });
                      }}
                      className="rounded border border-slate-700 bg-[#080D1A] px-2 py-1 text-slate-100"
                    >
                      <option value="Consumable">Consumable</option>
                      <option value="Equipment">Equipment</option>
                      <option value="KeyItem">KeyItem</option>
                    </select>
                    <input
                      type="number"
                      min={1}
                      value={item.quantity}
                      onChange={(e) => {
                        const startingItems = config.startingItems.map((it, i) =>
                          i === idx ? { ...it, quantity: Math.max(1, Number(e.target.value) || 1) } : it
                        );
                        onChange({ ...config, startingItems });
                      }}
                      title="Quantity"
                      className="rounded border border-slate-700 bg-[#080D1A] px-2 py-1 font-mono tabular-nums text-slate-100"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...config,
                          startingItems: config.startingItems.filter((_, i) => i !== idx),
                        })
                      }
                      className="flex items-center justify-center rounded border border-slate-700 text-slate-400 hover:border-red-700 hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] text-slate-400">+HP</span>
                      <input
                        type="number"
                        value={item.healHp}
                        onChange={(e) => {
                          const startingItems = config.startingItems.map((it, i) =>
                            i === idx ? { ...it, healHp: Number(e.target.value) || 0 } : it
                          );
                          onChange({ ...config, startingItems });
                        }}
                        className="w-full rounded border border-slate-700 bg-[#080D1A] px-2 py-1 font-mono tabular-nums"
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] text-slate-400">+MP</span>
                      <input
                        type="number"
                        value={item.healMp}
                        onChange={(e) => {
                          const startingItems = config.startingItems.map((it, i) =>
                            i === idx ? { ...it, healMp: Number(e.target.value) || 0 } : it
                          );
                          onChange({ ...config, startingItems });
                        }}
                        className="w-full rounded border border-slate-700 bg-[#080D1A] px-2 py-1 font-mono tabular-nums"
                      />
                    </div>
                    <input
                      type="text"
                      value={item.description}
                      onChange={(e) => {
                        const startingItems = config.startingItems.map((it, i) =>
                          i === idx ? { ...it, description: e.target.value } : it
                        );
                        onChange({ ...config, startingItems });
                      }}
                      placeholder="Description"
                      className="col-span-2 rounded border border-slate-700 bg-[#080D1A] px-2 py-1 text-slate-300"
                    />
                  </div>
                  {item.category === 'Consumable' && (
                    <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-800/80 pt-2">
                      <span className="text-[10px] font-medium text-slate-400">
                        Cures Statuses:
                      </span>
                      {(
                        resolveStatusEffectCatalog(config, database).length > 0
                          ? resolveStatusEffectCatalog(config, database)
                          : BUILTIN_STATUS_EFFECTS
                      ).map((st) => {
                        const active = (item.cureStatusIds ?? []).includes(st.id);
                        return (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => {
                              const prev = item.cureStatusIds ?? [];
                              const nextIds = active
                                ? prev.filter((id) => id !== st.id)
                                : [...prev, st.id];
                              const startingItems = config.startingItems.map((it, i) =>
                                i === idx ? { ...it, cureStatusIds: nextIds } : it
                              );
                              onChange({ ...config, startingItems });
                            }}
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-mono transition-colors ${
                              active
                                ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-200'
                                : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {st.badge}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => {
                          const prev = item.cureStatusIds ?? [];
                          const hasAll = prev.includes('ALL');
                          const nextIds = hasAll ? prev.filter((id) => id !== 'ALL') : ['ALL'];
                          const startingItems = config.startingItems.map((it, i) =>
                            i === idx ? { ...it, cureStatusIds: nextIds } : it
                          );
                          onChange({ ...config, startingItems });
                        }}
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-mono ${
                          (item.cureStatusIds ?? []).includes('ALL')
                            ? 'border-sky-500/60 bg-sky-500/20 text-sky-200'
                            : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        ALL
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        );

      case 'crafting': {
        const systemRecipes = config.craftingRecipes ?? [];
        const itemCatalog = resolveCraftableItemCatalog(config, database, craftSimBag);
        const dbItemsTable = database?.tables?.find((t) => t.tableId === ITEMS_TABLE_ID);
        const dbItemIds = new Set((dbItemsTable?.rows ?? []).map((r) => r.id));
        const activeRecipe = systemRecipes[selectedRecipeIdx] ?? systemRecipes[0] ?? null;

        const updateRecipe = (patch: Partial<CraftingRecipeConfig>) => {
          if (!activeRecipe) return;
          onChange({
            ...config,
            craftingRecipes: systemRecipes.map((r) =>
              r.id === activeRecipe.id ? { ...r, ...patch } : r
            ),
          });
        };

        const createNewRecipe = () => {
          const defaultIng = itemCatalog[0]?.id ?? 'item_healing_herb';
          const defaultOut = itemCatalog[1]?.id ?? defaultIng;
          const nextRec: CraftingRecipeConfig = {
            id: `recipe_${Date.now().toString(36)}`,
            name: `Recipe ${systemRecipes.length + 1}`,
            category: 'Potion',
            station: 'Any',
            description: 'Combine database materials to craft a new item.',
            ingredients: [{ itemId: defaultIng, quantity: 1 }],
            resultItemId: defaultOut,
            resultQuantity: 1,
            goldCost: 0,
            successRatePercent: 100,
            unlockedByDefault: true,
            iconIndex: 0,
          };
          onChange({
            ...config,
            craftingRecipes: [...systemRecipes, nextRec],
          });
          setSelectedRecipeIdx(systemRecipes.length);
        };

        const loadRecipePresets = () => {
          const existing = new Set(systemRecipes.map((r) => r.id));
          const toAdd = BUILTIN_CRAFTING_RECIPES.filter((r) => !existing.has(r.id)).map((r) => ({
            ...r,
            ingredients: r.ingredients.map((i) => ({ ...i })),
          }));
          if (toAdd.length > 0) {
            onChange({
              ...config,
              craftingRecipes: [...systemRecipes, ...toAdd],
            });
          }
          if (database && onUpdateDatabase && dbItemsTable) {
            const missingItems = BUILTIN_CRAFTING_ITEMS.filter((it) => !dbItemIds.has(it.id)).map(
              gameItemToDatabaseRow
            );
            if (missingItems.length > 0) {
              onUpdateDatabase({
                ...database,
                tables: database.tables.map((t) =>
                  t.tableId === ITEMS_TABLE_ID
                    ? { ...t, rows: [...t.rows, ...missingItems] }
                    : t
                ),
              });
            }
          }
        };

        const handleCreateQuickDbItem = () => {
          const trimmed = newDbItemDraft.name.trim();
          if (!trimmed) return;
          const slug = trimmed
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '_')
            .replace(/^_+|_+$/g, '');
          const newId = `item_${slug || Date.now().toString(36)}`;
          const entry: GameItemEntry = {
            id: newId,
            name: trimmed,
            category: newDbItemDraft.category,
            quantity: 1,
            healHp: newDbItemDraft.category === 'Consumable' ? Math.max(0, newDbItemDraft.healHp) : 0,
            healMp: 0,
            price: Math.max(0, newDbItemDraft.price),
            iconIndex: newDbItemDraft.category === 'Equipment' ? 2 : 0,
            description: `Custom ${newDbItemDraft.category} crafted in workshop.`,
          };
          if (database && onUpdateDatabase && dbItemsTable) {
            if (!dbItemIds.has(newId)) {
              onUpdateDatabase({
                ...database,
                tables: database.tables.map((t) =>
                  t.tableId === ITEMS_TABLE_ID
                    ? { ...t, rows: [...t.rows, gameItemToDatabaseRow(entry)] }
                    : t
                ),
              });
            }
          } else {
            onChange({
              ...config,
              startingItems: [...config.startingItems, entry],
            });
          }
          if (activeRecipe) {
            updateRecipe({ resultItemId: newId });
          }
          setNewDbItemDraft({ name: '', category: 'Consumable', healHp: 50, price: 65 });
          setCraftSimLog(`Added "${trimmed}" (${newId}) to Database Items & assigned as output.`);
        };

        const dbOnlyExtras = resolveCraftingRecipeCatalog(config, database).filter(
          (r) => !systemRecipes.some((sr) => sr.id === r.id)
        );

        const activeReadiness = activeRecipe
          ? getCraftingReadiness(activeRecipe, craftSimBag, craftSimGold)
          : null;

        return (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  Item Crafting Recipes ({systemRecipes.length}
                  {dbOnlyExtras.length > 0 ? ` + ${dbOnlyExtras.length} DB` : ''})
                </h2>
                <p className="text-xs text-slate-400">
                  Combine items from Database (Items table) &amp; Bag to craft new items in Playtest
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={loadRecipePresets}
                  className="rounded border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/20"
                >
                  + Load Presets
                </button>
                <button
                  type="button"
                  onClick={createNewRecipe}
                  className="flex items-center gap-1 rounded bg-blue-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New Recipe
                </button>
              </div>
            </div>

            {systemRecipes.length === 0 ? (
              <div className="rounded border border-slate-800 bg-[#0F172A] p-6 text-center text-slate-400">
                No crafting recipes defined yet. Click{' '}
                <strong className="text-slate-200">+ New Recipe</strong> or{' '}
                <strong className="text-amber-300">+ Load Presets</strong> to begin.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                {/* Left Recipe Selector */}
                <div className="space-y-1.5 lg:col-span-4">
                  {systemRecipes.map((r, idx) => {
                    const selected = activeRecipe?.id === r.id;
                    const outItem = itemCatalog.find((it) => it.id === r.resultItemId);
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setSelectedRecipeIdx(idx)}
                        className={`flex w-full items-center justify-between gap-2 rounded border px-2.5 py-2 text-left transition-colors ${
                          selected
                            ? 'border-amber-500/60 bg-amber-500/10 text-slate-100'
                            : 'border-slate-800 bg-[#0F172A] text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-semibold">{r.name}</div>
                          <div className="truncate text-[10px] text-slate-400">
                            {r.ingredients.length} ing · -&gt; {r.resultQuantity}x{' '}
                            {outItem?.name ?? r.resultItemId}
                          </div>
                        </div>
                        <span className="shrink-0 rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[10px] text-amber-300">
                          {r.category}
                        </span>
                      </button>
                    );
                  })}
                  {dbOnlyExtras.length > 0 && (
                    <div className="rounded border border-slate-800 bg-slate-950/60 p-2 text-[10px] text-slate-400">
                      + {dbOnlyExtras.length} extra recipe(s) loaded from Database{' '}
                      <span className="font-mono text-slate-300">CraftingRecipes</span> table.
                    </div>
                  )}
                </div>

                {/* Right Recipe Inspector */}
                {activeRecipe && (
                  <div className="space-y-3 rounded border border-slate-800 bg-[#0F172A] p-3 lg:col-span-8">
                    <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
                      <span className="font-mono text-[11px] text-slate-400">
                        ID: {activeRecipe.id}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const nextList = systemRecipes.filter((r) => r.id !== activeRecipe.id);
                          onChange({ ...config, craftingRecipes: nextList });
                          setSelectedRecipeIdx(0);
                        }}
                        className="flex items-center gap-1 rounded border border-slate-700 px-2 py-1 text-[11px] text-red-400 hover:border-red-700 hover:bg-red-950/30"
                      >
                        <Trash2 className="h-3 w-3" />
                        Delete
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div className="col-span-2">
                        <label className="mb-1 block text-[11px] text-slate-400">Recipe Name</label>
                        <input
                          type="text"
                          value={activeRecipe.name}
                          onChange={(e) => updateRecipe({ name: e.target.value })}
                          className="w-full rounded border border-slate-700 bg-[#080D1A] px-2.5 py-1.5 text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] text-slate-400">Category</label>
                        <select
                          value={activeRecipe.category}
                          onChange={(e) =>
                            updateRecipe({ category: e.target.value as CraftingCategory })
                          }
                          className="w-full rounded border border-slate-700 bg-[#080D1A] px-2 py-1.5 text-slate-100"
                        >
                          {CRAFTING_CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-[11px] text-slate-400">
                          Crafting Station
                        </label>
                        <select
                          value={activeRecipe.station}
                          onChange={(e) => updateRecipe({ station: e.target.value })}
                          className="w-full rounded border border-slate-700 bg-[#080D1A] px-2 py-1.5 text-slate-100"
                        >
                          {CRAFTING_STATIONS.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex items-end pb-1">
                        <label className="flex items-center gap-2 text-xs text-slate-200">
                          <input
                            type="checkbox"
                            checked={activeRecipe.unlockedByDefault}
                            onChange={(e) => updateRecipe({ unlockedByDefault: e.target.checked })}
                          />
                          Unlocked by Default in Menu
                        </label>
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Description</label>
                      <input
                        type="text"
                        value={activeRecipe.description}
                        onChange={(e) => updateRecipe({ description: e.target.value })}
                        className="w-full rounded border border-slate-700 bg-[#080D1A] px-2.5 py-1.5 text-slate-200"
                      />
                    </div>

                    {/* Ingredients from Database */}
                    <div className="space-y-2 rounded border border-slate-800 bg-[#080D1A] p-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-sky-300">
                          Required Ingredients (from Database Items)
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const fallbackId = itemCatalog[0]?.id ?? 'item_healing_herb';
                            updateRecipe({
                              ingredients: [
                                ...activeRecipe.ingredients,
                                { itemId: fallbackId, quantity: 1 },
                              ],
                            });
                          }}
                          className="flex items-center gap-1 rounded bg-slate-800 px-2 py-1 text-[10px] font-medium text-slate-200 hover:bg-slate-700"
                        >
                          <Plus className="h-3 w-3" />
                          Add Ingredient
                        </button>
                      </div>
                      {activeRecipe.ingredients.length === 0 ? (
                        <div className="text-[11px] text-slate-500">
                          No ingredients added yet. Add at least 1 Database item.
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          {activeRecipe.ingredients.map((ing, ingIdx) => (
                            <div key={ingIdx} className="flex items-center gap-2">
                              <select
                                value={ing.itemId}
                                onChange={(e) => {
                                  const nextIngs = activeRecipe.ingredients.map((row, idx) =>
                                    idx === ingIdx ? { ...row, itemId: e.target.value } : row
                                  );
                                  updateRecipe({ ingredients: nextIngs });
                                }}
                                className="flex-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
                              >
                                {itemCatalog.map((it) => (
                                  <option key={it.id} value={it.id}>
                                    {it.name} ({it.id}) {dbItemIds.has(it.id) ? '[DB]' : '[Bag]'}
                                  </option>
                                ))}
                                {!itemCatalog.some((it) => it.id === ing.itemId) && (
                                  <option value={ing.itemId}>{ing.itemId} (Custom ID)</option>
                                )}
                              </select>
                              <span className="text-[10px] text-slate-400">Qty</span>
                              <input
                                type="number"
                                min={1}
                                max={99}
                                value={ing.quantity}
                                onChange={(e) => {
                                  const nextQty = Math.max(1, Number(e.target.value) || 1);
                                  const nextIngs = activeRecipe.ingredients.map((row, idx) =>
                                    idx === ingIdx ? { ...row, quantity: nextQty } : row
                                  );
                                  updateRecipe({ ingredients: nextIngs });
                                }}
                                className="w-16 rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-xs text-slate-100"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  updateRecipe({
                                    ingredients: activeRecipe.ingredients.filter(
                                      (_, idx) => idx !== ingIdx
                                    ),
                                  })
                                }
                                className="rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-red-400"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Result Item & Costs */}
                    <div className="grid grid-cols-4 gap-2 rounded border border-slate-800 bg-[#080D1A] p-2.5">
                      <div className="col-span-2">
                        <label className="mb-1 block text-[11px] font-semibold text-emerald-300">
                          Result Item (Output)
                        </label>
                        <select
                          value={activeRecipe.resultItemId}
                          onChange={(e) => updateRecipe({ resultItemId: e.target.value })}
                          className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-100"
                        >
                          {itemCatalog.map((it) => (
                            <option key={it.id} value={it.id}>
                              {it.name} ({it.id})
                            </option>
                          ))}
                          {!itemCatalog.some((it) => it.id === activeRecipe.resultItemId) && (
                            <option value={activeRecipe.resultItemId}>
                              {activeRecipe.resultItemId}
                            </option>
                          )}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] text-slate-400">Output Qty</label>
                        <input
                          type="number"
                          min={1}
                          max={99}
                          value={activeRecipe.resultQuantity}
                          onChange={(e) =>
                            updateRecipe({
                              resultQuantity: Math.max(1, Number(e.target.value) || 1),
                            })
                          }
                          className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 font-mono text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] text-slate-400">Gold Cost</label>
                        <input
                          type="number"
                          min={0}
                          value={activeRecipe.goldCost}
                          onChange={(e) =>
                            updateRecipe({ goldCost: Math.max(0, Number(e.target.value) || 0) })
                          }
                          className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 font-mono text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] text-slate-400">
                          Success Rate (%)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={activeRecipe.successRatePercent}
                          onChange={(e) =>
                            updateRecipe({
                              successRatePercent: Math.max(
                                1,
                                Math.min(100, Number(e.target.value) || 100)
                              ),
                            })
                          }
                          className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 font-mono text-slate-100"
                        />
                      </div>
                      <div className="col-span-3 flex items-end justify-end">
                        <span className="text-[10px] text-slate-400">
                          Need a new item? Create one straight into Database below:
                        </span>
                      </div>
                    </div>

                    {/* Quick Create Database Item */}
                    <div className="space-y-1.5 rounded border border-slate-800 bg-slate-950/60 p-2.5">
                      <div className="text-[11px] font-semibold text-slate-300">
                        + Quick Create Item in Database
                      </div>
                      <div className="grid grid-cols-5 gap-2">
                        <input
                          type="text"
                          value={newDbItemDraft.name}
                          onChange={(e) =>
                            setNewDbItemDraft((p) => ({ ...p, name: e.target.value }))
                          }
                          placeholder="New Item Name..."
                          className="col-span-2 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
                        />
                        <select
                          value={newDbItemDraft.category}
                          onChange={(e) =>
                            setNewDbItemDraft((p) => ({
                              ...p,
                              category: e.target.value as 'Consumable' | 'Equipment' | 'KeyItem',
                            }))
                          }
                          className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
                        >
                          <option value="Consumable">Consumable</option>
                          <option value="Equipment">Equipment</option>
                          <option value="KeyItem">Material / Key</option>
                        </select>
                        <input
                          type="number"
                          min={0}
                          value={newDbItemDraft.price}
                          onChange={(e) =>
                            setNewDbItemDraft((p) => ({
                              ...p,
                              price: Math.max(0, Number(e.target.value) || 0),
                            }))
                          }
                          title="Price"
                          placeholder="Price"
                          className="rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-xs text-slate-100"
                        />
                        <button
                          type="button"
                          onClick={handleCreateQuickDbItem}
                          disabled={!newDbItemDraft.name.trim()}
                          className="rounded bg-emerald-600 px-2 py-1 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-40"
                        >
                          Add to DB
                        </button>
                      </div>
                    </div>

                    {/* Live Craft Sandbox */}
                    <div className="space-y-2 rounded border border-slate-800 bg-[#080D1A] p-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-amber-300">
                          Craft Sandbox · Gold: {craftSimGold}
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setCraftSimBag(JSON.parse(JSON.stringify(config.startingItems ?? [])));
                              setCraftSimGold(200);
                              setCraftSimLog('Sandbox bag reset to starting items.');
                            }}
                            className="rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[10px] text-slate-200 hover:bg-slate-700"
                          >
                            Reset Bag
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              let nextBag = [...craftSimBag];
                              for (const ing of activeRecipe.ingredients) {
                                const def = itemCatalog.find((it) => it.id === ing.itemId) ?? {
                                  id: ing.itemId,
                                  name: ing.itemId,
                                  category: 'KeyItem' as const,
                                  quantity: 1,
                                  healHp: 0,
                                  healMp: 0,
                                  price: 10,
                                  description: 'Material',
                                };
                                const idx = nextBag.findIndex((b) => b.id === def.id);
                                if (idx >= 0) {
                                  nextBag = nextBag.map((b, i) =>
                                    i === idx ? { ...b, quantity: b.quantity + ing.quantity } : b
                                  );
                                } else {
                                  nextBag.push({ ...def, quantity: ing.quantity });
                                }
                              }
                              setCraftSimBag(nextBag);
                              setCraftSimGold((g) => Math.max(g, activeRecipe.goldCost + 50));
                              setCraftSimLog(`Granted materials for ${activeRecipe.name}.`);
                            }}
                            className="rounded border border-sky-500/40 bg-sky-500/10 px-2 py-1 text-[10px] text-sky-200 hover:bg-sky-500/20"
                          >
                            + Grant Materials
                          </button>
                          <button
                            type="button"
                            disabled={!activeReadiness?.canCraft}
                            onClick={() => {
                              const res = executeCraftRecipe(
                                activeRecipe,
                                craftSimBag,
                                craftSimGold,
                                itemCatalog
                              );
                              setCraftSimBag(res.nextInventory);
                              setCraftSimGold(res.nextGold);
                              setCraftSimLog(res.message);
                            }}
                            className="rounded bg-amber-600 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-amber-500 disabled:opacity-40"
                          >
                            Test Craft
                          </button>
                        </div>
                      </div>
                      {activeReadiness && (
                        <div className="flex flex-wrap gap-1.5">
                          {activeReadiness.ingredientStatus.map((st) => {
                            const label =
                              itemCatalog.find((it) => it.id === st.itemId)?.name ?? st.itemId;
                            return (
                              <span
                                key={st.itemId}
                                className={`rounded border px-2 py-0.5 font-mono text-[10px] ${
                                  st.satisfied
                                    ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                                    : 'border-red-500/50 bg-red-500/15 text-red-300'
                                }`}
                              >
                                {label}: {st.owned}/{st.required}
                              </span>
                            );
                          })}
                        </div>
                      )}
                      <div className="font-mono text-[10px] text-slate-300">{craftSimLog}</div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      }

      case 'equipment': {
        const systemTemplates = config.equipmentTemplates ?? [];
        const dbExtras = resolveEquipmentTemplateCatalog(config, database).filter(
          (t) => !systemTemplates.some((st) => st.id === t.id)
        );
        const safeIdx = Math.min(selectedEquipIdx, Math.max(0, systemTemplates.length - 1));
        const activeTpl = systemTemplates[safeIdx] ?? systemTemplates[0];
        const statusCatalog = resolveStatusEffectCatalog(config, database);
        const itemCatalog = resolveCraftableItemCatalog(config, database);

        const updateTemplate = (patch: Partial<EquipmentTemplateConfig>) => {
          if (!activeTpl) return;
          const nextList = systemTemplates.map((t) =>
            t.id === activeTpl.id ? { ...t, ...patch } : t
          );
          onChange({ ...config, equipmentTemplates: nextList });
        };

        const updateEnchantRule = (patch: Partial<EquipmentEnchantRule>) => {
          if (!activeTpl) return;
          updateTemplate({ enchantRule: { ...activeTpl.enchantRule, ...patch } });
        };

        const loadPresetTemplates = () => {
          const existing = new Set(systemTemplates.map((t) => t.id));
          const missing = BUILTIN_EQUIPMENT_TEMPLATES.filter((t) => !existing.has(t.id));
          if (missing.length === 0) return;
          onChange({
            ...config,
            equipmentTemplates: [
              ...systemTemplates,
              ...JSON.parse(JSON.stringify(missing)),
            ],
          });
        };

        const createNewTemplate = (ruleset: EquipmentRuleset = 'MU_Online') => {
          const newId = `equip_custom_${Date.now().toString(36)}`;
          const rule = getEnchantRulePreset(ruleset, 'Weapon');
          const created: EquipmentTemplateConfig = {
            id: newId,
            name:
              ruleset === 'MU_Online'
                ? 'Soulbringer Blade'
                : ruleset === 'Lineage'
                  ? 'Knight Oath Longsword'
                  : ruleset === 'DNF'
                    ? 'Overclocked Beam Saber'
                    : 'Forged Gear Template',
            slot: 'Weapon',
            subType: 'Sword',
            ruleset,
            rarity: ruleset === 'MU_Online' ? 'Excellent' : ruleset === 'DNF' ? 'Epic' : 'Rare',
            levelReq: 1,
            iconIndex: 2,
            price: 380,
            description: 'Procedural random range gear with +1..+15 enchant growth.',
            attrRanges: [
              { stat: 'atk', min: 14, max: 24, growthPerLevel: 3, growthPercentPerLevel: 12 },
              { stat: 'critChance', min: 4, max: 9, growthPerLevel: 0.6 },
              { stat: 'critDamage', min: 10, max: 25, growthPerLevel: 2.5 },
            ],
            minRandomAffixes: 1,
            maxRandomAffixes: 3,
            affixPool: JSON.parse(JSON.stringify(BUILTIN_AFFIX_POOL.slice(0, 6))),
            enchantRule: rule,
          };
          const nextList = [...systemTemplates, created];
          onChange({ ...config, equipmentTemplates: nextList });
          setSelectedEquipIdx(nextList.length - 1);
          setEquipSimItem(rollEquipmentInstance(created));
        };

        const simTarget =
          equipSimItem && equipSimItem.templateId === activeTpl?.id
            ? equipSimItem
            : activeTpl
              ? rollEquipmentInstance(activeTpl, { rng: () => 0.55 })
              : null;
        const simEval = simTarget ? evaluateEquipmentEffectiveStats(simTarget) : null;
        const simGlow = simTarget ? getEquipmentGlowStyle(simTarget) : null;
        const simPreview = simTarget
          ? getEnchantPreview(simTarget, {
              useProtectionSeal: equipSimProtection,
              useBlessedScroll: equipSimBlessed,
            })
          : null;

        return (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  Equipment Generator &amp; Enchant Forge ({systemTemplates.length}
                  {dbExtras.length > 0 ? ` + ${dbExtras.length} DB` : ''})
                </h2>
                <p className="text-xs text-slate-400">
                  Configure random attribute ranges, crit/status affixes, and MU Online / Lineage / DNF +1..+15 growth rules
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={loadPresetTemplates}
                  className="rounded border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-500/20"
                >
                  + Load MU / Lineage / DNF
                </button>
                <button
                  type="button"
                  onClick={() => createNewTemplate('MU_Online')}
                  className="flex items-center gap-1 rounded bg-blue-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New Equipment
                </button>
              </div>
            </div>

            {systemTemplates.length === 0 ? (
              <div className="rounded border border-slate-800 bg-[#0F172A] p-6 text-center text-slate-400">
                No equipment templates defined yet. Click{' '}
                <strong className="text-slate-200">+ New Equipment</strong> or{' '}
                <strong className="text-emerald-300">+ Load MU / Lineage / DNF</strong> to start.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                {/* Left Template Selector */}
                <div className="space-y-1.5 lg:col-span-4">
                  {systemTemplates.map((tpl, idx) => {
                    const selected = activeTpl?.id === tpl.id;
                    const color = EQUIPMENT_RARITY_COLORS[tpl.rarity] ?? '#cbd5e1';
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => {
                          setSelectedEquipIdx(idx);
                          setEquipSimItem(rollEquipmentInstance(tpl));
                        }}
                        className={`flex w-full items-center justify-between gap-2 rounded border px-2.5 py-2 text-left transition-colors ${
                          selected
                            ? 'border-blue-500/70 bg-blue-500/10 text-slate-100'
                            : 'border-slate-800 bg-[#0F172A] text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-semibold" style={{ color }}>
                            {tpl.name}
                          </div>
                          <div className="truncate text-[10px] text-slate-400">
                            {tpl.slot} · {tpl.ruleset.replace('_', ' ')} · Max +{tpl.enchantRule.maxLevel}
                          </div>
                        </div>
                        <span className="shrink-0 font-mono text-[10px] tabular-nums text-slate-400">
                          {tpl.attrRanges.length} stats
                        </span>
                      </button>
                    );
                  })}
                  {dbExtras.length > 0 && (
                    <div className="rounded border border-slate-800 bg-slate-950/60 p-2 text-[10px] text-slate-400">
                      + {dbExtras.length} template(s) synced from Database{' '}
                      <span className="font-mono text-slate-300">EquipmentTemplates</span>.
                    </div>
                  )}
                </div>

                {/* Right Equipment Template Inspector */}
                {activeTpl && (
                  <div className="space-y-3 rounded border border-slate-800 bg-[#0F172A] p-3 lg:col-span-8">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
                      <span className="font-mono text-[11px] text-slate-400">
                        ID: {activeTpl.id}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            updateEnchantRule(getEnchantRulePreset(activeTpl.ruleset, activeTpl.slot))
                          }
                          className="rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[10px] text-slate-200 hover:bg-slate-700"
                        >
                          Apply {activeTpl.ruleset.replace('_', ' ')} Defaults
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const nextList = systemTemplates.filter((t) => t.id !== activeTpl.id);
                            onChange({ ...config, equipmentTemplates: nextList });
                            setSelectedEquipIdx(0);
                          }}
                          className="flex items-center gap-1 rounded border border-slate-700 px-2 py-1 text-[11px] text-red-400 hover:border-red-700 hover:bg-red-950/30"
                        >
                          <Trash2 className="h-3 w-3" />
                          Delete
                        </button>
                      </div>
                    </div>

                    {/* Core Identity */}
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      <div className="col-span-2">
                        <label className="mb-1 block text-[11px] text-slate-400">Base Name</label>
                        <input
                          type="text"
                          value={activeTpl.name}
                          onChange={(e) => updateTemplate({ name: e.target.value })}
                          className="w-full rounded border border-slate-700 bg-[#080D1A] px-2.5 py-1.5 text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] text-slate-400">Slot</label>
                        <select
                          value={activeTpl.slot}
                          onChange={(e) =>
                            updateTemplate({ slot: e.target.value as EquipmentSlotType })
                          }
                          className="w-full rounded border border-slate-700 bg-[#080D1A] px-2 py-1.5 text-slate-100"
                        >
                          <option value="Weapon">Weapon</option>
                          <option value="Armor">Armor</option>
                          <option value="Accessory">Accessory</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] text-slate-400">Rarity</label>
                        <select
                          value={activeTpl.rarity}
                          onChange={(e) =>
                            updateTemplate({ rarity: e.target.value as EquipmentRarity })
                          }
                          className="w-full rounded border border-slate-700 bg-[#080D1A] px-2 py-1.5 text-slate-100"
                        >
                          {(['Common', 'Magic', 'Rare', 'Excellent', 'Epic', 'Mythic'] as EquipmentRarity[]).map(
                            (rar) => (
                              <option key={rar} value={rar}>
                                {rar}
                              </option>
                            )
                          )}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-[11px] text-slate-400">
                          Inspiration Ruleset (MU / Lineage / DNF)
                        </label>
                        <select
                          value={activeTpl.ruleset}
                          onChange={(e) => {
                            const nextRule = e.target.value as EquipmentRuleset;
                            updateTemplate({
                              ruleset: nextRule,
                              enchantRule: getEnchantRulePreset(nextRule, activeTpl.slot),
                            });
                          }}
                          className="w-full rounded border border-slate-700 bg-[#080D1A] px-2 py-1.5 text-slate-100"
                        >
                          {(Object.keys(EQUIPMENT_RULESET_LABELS) as EquipmentRuleset[]).map((r) => (
                            <option key={r} value={r}>
                              {EQUIPMENT_RULESET_LABELS[r]}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] text-slate-400">SubType</label>
                        <input
                          type="text"
                          value={activeTpl.subType}
                          onChange={(e) => updateTemplate({ subType: e.target.value })}
                          className="w-full rounded border border-slate-700 bg-[#080D1A] px-2 py-1.5 text-slate-100"
                        />
                      </div>
                    </div>

                    {/* Random Attribute Ranges */}
                    <div className="space-y-2 rounded border border-slate-800 bg-[#080D1A] p-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-sky-300">
                          Random Base Attribute Ranges &amp; +1 Growth
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const nextRange: EquipmentAttrRange = {
                              stat: 'atk',
                              min: 5,
                              max: 12,
                              growthPerLevel: 2,
                              growthPercentPerLevel: 10,
                            };
                            updateTemplate({ attrRanges: [...activeTpl.attrRanges, nextRange] });
                          }}
                          className="flex items-center gap-1 rounded bg-slate-800 px-2 py-1 text-[10px] text-slate-200 hover:bg-slate-700"
                        >
                          <Plus className="h-3 w-3" />
                          Add Stat Range
                        </button>
                      </div>
                      <div className="space-y-1.5">
                        {activeTpl.attrRanges.map((rg, rIdx) => (
                          <div
                            key={rIdx}
                            className="grid grid-cols-12 items-center gap-1.5 text-[11px]"
                          >
                            <select
                              value={rg.stat}
                              onChange={(e) => {
                                const next = activeTpl.attrRanges.map((row, idx) =>
                                  idx === rIdx
                                    ? { ...row, stat: e.target.value as EquipmentStatKey }
                                    : row
                                );
                                updateTemplate({ attrRanges: next });
                              }}
                              className="col-span-4 rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-slate-100"
                            >
                              {(Object.keys(EQUIPMENT_STAT_LABELS) as EquipmentStatKey[]).map(
                                (k) => (
                                  <option key={k} value={k}>
                                    {EQUIPMENT_STAT_LABELS[k]}
                                  </option>
                                )
                              )}
                            </select>
                            <input
                              type="number"
                              step={0.5}
                              value={rg.min}
                              title="Min Base Roll"
                              onChange={(e) => {
                                const next = activeTpl.attrRanges.map((row, idx) =>
                                  idx === rIdx ? { ...row, min: Number(e.target.value) || 0 } : row
                                );
                                updateTemplate({ attrRanges: next });
                              }}
                              className="col-span-2 rounded border border-slate-700 bg-slate-900 px-1.5 py-1 font-mono tabular-nums text-slate-100"
                            />
                            <input
                              type="number"
                              step={0.5}
                              value={rg.max}
                              title="Max Base Roll"
                              onChange={(e) => {
                                const next = activeTpl.attrRanges.map((row, idx) =>
                                  idx === rIdx ? { ...row, max: Number(e.target.value) || 0 } : row
                                );
                                updateTemplate({ attrRanges: next });
                              }}
                              className="col-span-2 rounded border border-slate-700 bg-slate-900 px-1.5 py-1 font-mono tabular-nums text-slate-100"
                            />
                            <input
                              type="number"
                              step={0.5}
                              value={rg.growthPerLevel}
                              title="Flat +Growth per +1 Enchant"
                              onChange={(e) => {
                                const next = activeTpl.attrRanges.map((row, idx) =>
                                  idx === rIdx
                                    ? { ...row, growthPerLevel: Number(e.target.value) || 0 }
                                    : row
                                );
                                updateTemplate({ attrRanges: next });
                              }}
                              className="col-span-2 rounded border border-slate-700 bg-slate-900 px-1.5 py-1 font-mono tabular-nums text-emerald-300"
                            />
                            <input
                              type="number"
                              step={1}
                              value={rg.growthPercentPerLevel ?? 0}
                              title="% Growth per +1 Enchant"
                              onChange={(e) => {
                                const next = activeTpl.attrRanges.map((row, idx) =>
                                  idx === rIdx
                                    ? {
                                        ...row,
                                        growthPercentPerLevel: Number(e.target.value) || 0,
                                      }
                                    : row
                                );
                                updateTemplate({ attrRanges: next });
                              }}
                              className="col-span-1 rounded border border-slate-700 bg-slate-900 px-1 py-1 font-mono tabular-nums text-amber-300"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateTemplate({
                                  attrRanges: activeTpl.attrRanges.filter((_, idx) => idx !== rIdx),
                                })
                              }
                              className="col-span-1 flex justify-center rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-red-400"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        ))}
                        <div className="grid grid-cols-12 gap-1.5 text-[10px] text-slate-500">
                          <span className="col-span-4">Stat</span>
                          <span className="col-span-2">Min</span>
                          <span className="col-span-2">Max</span>
                          <span className="col-span-2">+Flat/Lv</span>
                          <span className="col-span-2">+%/Lv</span>
                        </div>
                      </div>
                    </div>

                    {/* Random Affix Pool (Stats / Crit / On-Hit Status / Effect) */}
                    <div className="space-y-2 rounded border border-slate-800 bg-[#080D1A] p-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-violet-300">
                          Random Affix &amp; Status Pool ({activeTpl.minRandomAffixes}–
                          {activeTpl.maxRandomAffixes} rolled)
                        </span>
                        <div className="flex items-center gap-1.5">
                          <label className="flex items-center gap-1 text-[10px] text-slate-400">
                            Min
                            <input
                              type="number"
                              min={0}
                              max={8}
                              value={activeTpl.minRandomAffixes}
                              onChange={(e) =>
                                updateTemplate({
                                  minRandomAffixes: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="w-10 rounded border border-slate-700 bg-slate-900 px-1 py-0.5 font-mono tabular-nums text-slate-100"
                            />
                          </label>
                          <label className="flex items-center gap-1 text-[10px] text-slate-400">
                            Max
                            <input
                              type="number"
                              min={0}
                              max={8}
                              value={activeTpl.maxRandomAffixes}
                              onChange={(e) =>
                                updateTemplate({
                                  maxRandomAffixes: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="w-10 rounded border border-slate-700 bg-slate-900 px-1 py-0.5 font-mono tabular-nums text-slate-100"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              const nextAff: EquipmentAffixPoolEntry = {
                                id: `aff_${Date.now().toString(36)}`,
                                label: 'On-Hit Burn Spark',
                                kind: 'StatusOnHit',
                                minVal: 1,
                                maxVal: 1,
                                growthPerLevel: 0,
                                statusId: statusCatalog[0]?.id ?? 'status_burn',
                                chanceMin: 12,
                                chanceMax: 24,
                                chanceGrowthPerLevel: 1.5,
                                durationTurns: 3,
                                weight: 10,
                              };
                              updateTemplate({ affixPool: [...activeTpl.affixPool, nextAff] });
                            }}
                            className="flex items-center gap-1 rounded bg-slate-800 px-2 py-1 text-[10px] text-slate-200 hover:bg-slate-700"
                          >
                            <Plus className="h-3 w-3" />
                            Add Affix
                          </button>
                        </div>
                      </div>
                      <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
                        {activeTpl.affixPool.map((aff, aIdx) => (
                          <div
                            key={`${aff.id}_${aIdx}`}
                            className="grid grid-cols-12 items-center gap-1.5 rounded border border-slate-800/80 bg-slate-900/60 p-1.5 text-[11px]"
                          >
                            <input
                              type="text"
                              value={aff.label}
                              onChange={(e) => {
                                const next = activeTpl.affixPool.map((row, idx) =>
                                  idx === aIdx ? { ...row, label: e.target.value } : row
                                );
                                updateTemplate({ affixPool: next });
                              }}
                              className="col-span-4 rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-slate-100"
                            />
                            <select
                              value={aff.kind}
                              onChange={(e) => {
                                const kind = e.target.value as EquipmentAffixPoolEntry['kind'];
                                const next = activeTpl.affixPool.map((row, idx) =>
                                  idx === aIdx
                                    ? {
                                        ...row,
                                        kind,
                                        stat:
                                          kind === 'Crit'
                                            ? 'critChance'
                                            : kind === 'Stat'
                                              ? row.stat ?? 'atk'
                                              : undefined,
                                        statusId:
                                          kind === 'StatusOnHit'
                                            ? row.statusId ?? statusCatalog[0]?.id ?? 'status_burn'
                                            : undefined,
                                      }
                                    : row
                                );
                                updateTemplate({ affixPool: next });
                              }}
                              className="col-span-2 rounded border border-slate-700 bg-slate-950 px-1 py-1 text-slate-100"
                            >
                              <option value="Stat">Stat</option>
                              <option value="Crit">Crit</option>
                              <option value="StatusOnHit">Status</option>
                              <option value="SpecialEffect">Effect</option>
                            </select>
                            {aff.kind === 'StatusOnHit' ? (
                              <>
                                <select
                                  value={aff.statusId ?? 'status_burn'}
                                  onChange={(e) => {
                                    const next = activeTpl.affixPool.map((row, idx) =>
                                      idx === aIdx ? { ...row, statusId: e.target.value } : row
                                    );
                                    updateTemplate({ affixPool: next });
                                  }}
                                  className="col-span-3 rounded border border-slate-700 bg-slate-950 px-1 py-1 text-slate-100"
                                >
                                  {statusCatalog.map((st) => (
                                    <option key={st.id} value={st.id}>
                                      {st.name}
                                    </option>
                                  ))}
                                </select>
                                <input
                                  type="number"
                                  value={aff.chanceMin ?? 12}
                                  title="Min Trigger %"
                                  onChange={(e) => {
                                    const next = activeTpl.affixPool.map((row, idx) =>
                                      idx === aIdx
                                        ? { ...row, chanceMin: Number(e.target.value) || 0 }
                                        : row
                                    );
                                    updateTemplate({ affixPool: next });
                                  }}
                                  className="col-span-1 rounded border border-slate-700 bg-slate-950 px-1 py-1 font-mono tabular-nums text-slate-100"
                                />
                                <input
                                  type="number"
                                  value={aff.chanceMax ?? 25}
                                  title="Max Trigger %"
                                  onChange={(e) => {
                                    const next = activeTpl.affixPool.map((row, idx) =>
                                      idx === aIdx
                                        ? { ...row, chanceMax: Number(e.target.value) || 0 }
                                        : row
                                    );
                                    updateTemplate({ affixPool: next });
                                  }}
                                  className="col-span-1 rounded border border-slate-700 bg-slate-950 px-1 py-1 font-mono tabular-nums text-slate-100"
                                />
                              </>
                            ) : (
                              <>
                                <select
                                  value={aff.stat ?? 'atk'}
                                  onChange={(e) => {
                                    const next = activeTpl.affixPool.map((row, idx) =>
                                      idx === aIdx
                                        ? { ...row, stat: e.target.value as EquipmentStatKey }
                                        : row
                                    );
                                    updateTemplate({ affixPool: next });
                                  }}
                                  className="col-span-3 rounded border border-slate-700 bg-slate-950 px-1 py-1 text-slate-100"
                                >
                                  {(Object.keys(EQUIPMENT_STAT_LABELS) as EquipmentStatKey[]).map(
                                    (k) => (
                                      <option key={k} value={k}>
                                        {EQUIPMENT_STAT_LABELS[k]}
                                      </option>
                                    )
                                  )}
                                </select>
                                <input
                                  type="number"
                                  step={0.5}
                                  value={aff.minVal}
                                  title="Min Value"
                                  onChange={(e) => {
                                    const next = activeTpl.affixPool.map((row, idx) =>
                                      idx === aIdx
                                        ? { ...row, minVal: Number(e.target.value) || 0 }
                                        : row
                                    );
                                    updateTemplate({ affixPool: next });
                                  }}
                                  className="col-span-1 rounded border border-slate-700 bg-slate-950 px-1 py-1 font-mono tabular-nums text-slate-100"
                                />
                                <input
                                  type="number"
                                  step={0.5}
                                  value={aff.maxVal}
                                  title="Max Value"
                                  onChange={(e) => {
                                    const next = activeTpl.affixPool.map((row, idx) =>
                                      idx === aIdx
                                        ? { ...row, maxVal: Number(e.target.value) || 0 }
                                        : row
                                    );
                                    updateTemplate({ affixPool: next });
                                  }}
                                  className="col-span-1 rounded border border-slate-700 bg-slate-950 px-1 py-1 font-mono tabular-nums text-slate-100"
                                />
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                updateTemplate({
                                  affixPool: activeTpl.affixPool.filter((_, idx) => idx !== aIdx),
                                })
                              }
                              className="col-span-1 flex justify-center rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-red-400"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Enchant Rules & Fail Risk */}
                    <div className="space-y-2 rounded border border-slate-800 bg-[#080D1A] p-2.5">
                      <div className="text-[11px] font-semibold text-amber-300">
                        Enchant Upgrade Rules (+0 to +{activeTpl.enchantRule.maxLevel})
                      </div>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        <div>
                          <label className="mb-1 block text-[10px] text-slate-400">Max +N</label>
                          <input
                            type="number"
                            min={1}
                            max={20}
                            value={activeTpl.enchantRule.maxLevel}
                            onChange={(e) =>
                              updateEnchantRule({
                                maxLevel: Math.max(1, Math.min(20, Number(e.target.value) || 15)),
                              })
                            }
                            className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[10px] text-slate-400">Safe Limit</label>
                          <input
                            type="number"
                            min={0}
                            max={15}
                            value={activeTpl.enchantRule.safeLevel}
                            onChange={(e) =>
                              updateEnchantRule({
                                safeLevel: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[10px] text-slate-400">Growth Curve</label>
                          <select
                            value={activeTpl.enchantRule.growthMode}
                            onChange={(e) =>
                              updateEnchantRule({
                                growthMode: e.target.value as EquipmentEnchantRule['growthMode'],
                              })
                            }
                            className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-100"
                          >
                            <option value="Exponential">Exponential (MU)</option>
                            <option value="Linear">Linear (Lineage)</option>
                            <option value="StepBreak">StepBreak (DNF)</option>
                          </select>
                        </div>
                        <div>
                          <label className="mb-1 block text-[10px] text-slate-400">Fail Penalty</label>
                          <select
                            value={activeTpl.enchantRule.onFailBehavior}
                            onChange={(e) =>
                              updateEnchantRule({
                                onFailBehavior: e.target.value as EquipmentEnchantRule['onFailBehavior'],
                              })
                            }
                            className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-100"
                          >
                            <option value="Keep">Keep Level</option>
                            <option value="Downgrade1">Drop -1 (MU)</option>
                            <option value="ResetSafe">Reset to Safe (DNF)</option>
                            <option value="Destroy">Break Item (Lineage)</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        <div>
                          <label className="mb-1 block text-[10px] text-slate-400">+Stat % / Lv</label>
                          <input
                            type="number"
                            value={activeTpl.enchantRule.statGrowthPercentPerLevel}
                            onChange={(e) =>
                              updateEnchantRule({
                                statGrowthPercentPerLevel: Number(e.target.value) || 0,
                              })
                            }
                            className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[10px] text-slate-400">+Crit % / Lv</label>
                          <input
                            type="number"
                            step={0.1}
                            value={activeTpl.enchantRule.critGrowthPerLevel}
                            onChange={(e) =>
                              updateEnchantRule({ critGrowthPerLevel: Number(e.target.value) || 0 })
                            }
                            className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[10px] text-slate-400">Decay % / Lv</label>
                          <input
                            type="number"
                            value={activeTpl.enchantRule.decayPercentPerLevel}
                            onChange={(e) =>
                              updateEnchantRule({
                                decayPercentPerLevel: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[10px] text-slate-400">Material Item</label>
                          <select
                            value={activeTpl.enchantRule.materialItemId ?? ''}
                            onChange={(e) => updateEnchantRule({ materialItemId: e.target.value })}
                            className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-100"
                          >
                            <option value="">None (Gold Only)</option>
                            {itemCatalog.map((it) => (
                              <option key={it.id} value={it.id}>
                                {it.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>

                    {/* Live Roll & +1..+15 Enchant Simulator */}
                    {simTarget && simEval && simGlow && simPreview && (
                      <div className="space-y-2.5 rounded border border-slate-800 bg-[#080D1A] p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div
                              className="text-sm font-semibold"
                              style={{ color: simGlow.hex }}
                            >
                              {formatEquipmentDisplayName(simTarget)}
                            </div>
                            <div className="font-mono text-[10px] tabular-nums text-slate-400">
                              {simTarget.rarity} · Grade {simTarget.gradePercent}% · {simGlow.tierLabel} · Power {simEval.powerScore}
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                const rolled = rollEquipmentInstance(activeTpl);
                                setEquipSimItem(rolled);
                                setEquipSimLog(
                                  `Rolled ${formatEquipmentDisplayName(rolled)} (Grade ${rolled.gradePercent}%, ${rolled.affixes.length} affixes).`
                                );
                              }}
                              className="flex items-center gap-1 rounded border border-sky-500/40 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-200 hover:bg-sky-500/25"
                            >
                              <RotateCcw className="h-3 w-3" />
                              Roll Random Gear
                            </button>
                            <button
                              type="button"
                              disabled={!simPreview.canAttempt}
                              onClick={() => {
                                const res = attemptEquipmentEnchant(simTarget, 999999, {
                                  useProtectionSeal: equipSimProtection,
                                  useBlessedScroll: equipSimBlessed,
                                  skipCostCheck: true,
                                });
                                if (res.updatedEquipment) {
                                  setEquipSimItem(res.updatedEquipment);
                                } else {
                                  setEquipSimItem(rollEquipmentInstance(activeTpl));
                                }
                                setEquipSimLog(res.message);
                              }}
                              className="flex items-center gap-1 rounded bg-amber-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-500 disabled:opacity-40"
                            >
                              <ArrowUp className="h-3 w-3" />
                              +1 Enchant ({simPreview.successPercent}%)
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-300">
                          <label className="flex items-center gap-1.5">
                            <input
                              type="checkbox"
                              checked={equipSimProtection}
                              onChange={(e) => setEquipSimProtection(e.target.checked)}
                            />
                            Protection Seal
                          </label>
                          <label className="flex items-center gap-1.5">
                            <input
                              type="checkbox"
                              checked={equipSimBlessed}
                              onChange={(e) => setEquipSimBlessed(e.target.checked)}
                            />
                            Blessed Scroll (+12% / +2 Jump)
                          </label>
                          <span className="font-mono text-[10px] tabular-nums text-slate-400">
                            Risk: {simPreview.failOutcomeLabel} · Cost: {simPreview.goldCost}G
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-1.5 font-mono text-[11px] tabular-nums">
                          {(Object.entries(simEval.stats) as [EquipmentStatKey, number][]).map(
                            ([k, val]) =>
                              val ? (
                                <span
                                  key={k}
                                  className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-emerald-300"
                                >
                                  {EQUIPMENT_STAT_LABELS[k]} +{val}
                                </span>
                              ) : null
                          )}
                          {simEval.onHitStatuses.map((st, idx) => (
                            <span
                              key={idx}
                              className="rounded border border-violet-500/40 bg-violet-500/15 px-2 py-0.5 text-violet-200"
                            >
                              On-Hit {st.statusId.replace(/^status_/, '')} {st.chancePercent}% ({st.durationTurns}t)
                            </span>
                          ))}
                        </div>

                        {simTarget.affixes.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 text-[10px] text-sky-200">
                            {simTarget.affixes.map((aff, idx) => (
                              <span
                                key={idx}
                                className="rounded border border-sky-500/30 bg-sky-500/10 px-2 py-0.5"
                              >
                                {aff.label}
                              </span>
                            ))}
                          </div>
                        )}

                        {/* +0 to +15 Scaling Milestone Strip */}
                        <div className="grid grid-cols-5 gap-1 pt-1 text-center font-mono text-[10px] tabular-nums">
                          {[0, 4, 7, 10, activeTpl.enchantRule.maxLevel].map((lv) => {
                            const milestone = evaluateEquipmentEffectiveStats(simTarget, lv);
                            const mainKey = activeTpl.attrRanges[0]?.stat ?? 'atk';
                            return (
                              <div
                                key={lv}
                                className={`rounded border px-1.5 py-1 ${
                                  simTarget.enchantLevel === lv
                                    ? 'border-amber-500/60 bg-amber-500/15 text-amber-200'
                                    : 'border-slate-800 bg-slate-900/70 text-slate-400'
                                }`}
                              >
                                <div className="font-semibold">+{lv}</div>
                                <div>
                                  {EQUIPMENT_STAT_LABELS[mainKey].split(' ')[0]}{' '}
                                  {milestone.stats[mainKey] ?? 0}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        <div className="font-mono text-[10px] text-slate-300">{equipSimLog}</div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      }

      case 'skill': {
        const sk = config.skills[selectedSkillIdx] ?? config.skills[0];
        const updateSkill = (patch: Partial<typeof sk>) => {
          if (!sk) return;
          onChange({
            ...config,
            skills: config.skills.map((s, i) =>
              i === selectedSkillIdx ? { ...s, ...patch } : s
            ),
          });
        };
        const resolvedFormulas = resolveCombatFormulas(config.formulas);
        const poeTagPresets: { label: string; name: string; tags: PoeSkillTag[] }[] = [
          { label: 'Fireball AoE', name: 'Inferno Fireball', tags: ['Spell', 'Projectile', 'Fire', 'AoE', 'DoT'] },
          { label: 'Frost Cleave', name: 'Glacial Cleave', tags: ['Attack', 'Melee', 'Cold', 'AoE'] },
          { label: 'Arc Chain', name: 'Tempest Arc', tags: ['Spell', 'Projectile', 'Lightning', 'Chain', 'Critical'] },
          { label: 'Nova Barrage', name: 'Astral Nova', tags: ['Spell', 'Projectile', 'Nova', 'Pierce', 'Chaos'] },
          { label: 'Blood Strike', name: 'Crimson Reave', tags: ['Attack', 'Melee', 'Physical', 'Critical', 'Leech'] },
          { label: 'Sanctuary Pulse', name: 'Verdant Pulse', tags: ['Recovery', 'Spell', 'AoE', 'Aura'] },
        ];
        const previewBuilt = synthesizeSkillFromTags(draftCreatorTags, {
          name: draftCreatorName.trim() || undefined,
        });

        const toggleSkillTag = (tag: PoeSkillTag) => {
          if (!sk) return;
          const curTags = inferSkillTagsFromLegacySkill(sk);
          const nextTags = curTags.includes(tag)
            ? curTags.filter((t) => t !== tag)
            : [...curTags, tag];
          const safeTags: PoeSkillTag[] = nextTags.length > 0 ? nextTags : ['Attack', 'Physical'];
          const nextScaling = resolveSkillTagScaling(safeTags, {
            skillLevel: sk.tagScaling?.skillLevel ?? 1,
            useCustomFormula: sk.tagScaling?.useCustomFormula ?? false,
          });
          const nextFormula = nextScaling.useCustomFormula
            ? sk.formula
            : buildFormulaForSkillTags(safeTags, nextScaling);
          updateSkill({
            tags: safeTags,
            tagScaling: nextScaling,
            element: pickElementFromTags(safeTags),
            skillType: pickSkillTypeFromTags(safeTags),
            formula: nextFormula,
          });
        };

        return (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  Skill Menu — PoE Tag Builder & Spellbook
                </h2>
                <p className="text-xs text-slate-400">
                  Tạo Skill bằng chọn Skill Tags kiểu Path of Exile và tinh chỉnh công thức
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSection('formulas')}
                  className="flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/20"
                >
                  <Calculator className="h-3.5 w-3.5" />
                  Edit Formulas
                </button>
                <button
                  type="button"
                  onClick={() => setShowSkillTagCreator((v) => !v)}
                  className={`flex items-center gap-1 rounded px-2.5 py-1.5 text-xs font-medium ${
                    showSkillTagCreator
                      ? 'bg-violet-600 text-white'
                      : 'border border-violet-500/50 bg-violet-500/15 text-violet-200 hover:bg-violet-500/25'
                  }`}
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  Create by Tags (PoE)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const created = synthesizeSkillFromTags(['Attack', 'Melee', 'Physical']);
                    onChange({
                      ...config,
                      skills: [...config.skills, created],
                    });
                    setSelectedSkillIdx(config.skills.length);
                  }}
                  className="flex items-center gap-1 rounded bg-blue-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Skill
                </button>
              </div>
            </div>

            {showSkillTagCreator && (
              <div className="space-y-3 rounded-lg border border-violet-500/40 bg-[#0B1120] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-violet-200">
                      Path of Exile Skill Tag Synthesizer
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Chọn các Skill Tags để tự động tổng hợp cơ chế, scaling, target & công thức
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {poeTagPresets.map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => {
                          setDraftCreatorTags(p.tags);
                          setDraftCreatorName(p.name);
                        }}
                        className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] text-slate-300 hover:border-violet-400 hover:text-violet-200"
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">
                      Tên Skill (để trống = tự đặt theo Tag)
                    </label>
                    <input
                      type="text"
                      placeholder={suggestNameFromTags(draftCreatorTags)}
                      value={draftCreatorName}
                      onChange={(e) => setDraftCreatorName(e.target.value)}
                      className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-100"
                    />
                  </div>
                  <div className="rounded border border-slate-800 bg-slate-950/70 px-2.5 py-1.5 text-[11px] text-slate-300">
                    <div>
                      Preview: <span className="font-semibold text-violet-200">{previewBuilt.name}</span> ·{' '}
                      <span className="text-sky-300">{previewBuilt.skillType}</span> ·{' '}
                      <span className="text-amber-300">{previewBuilt.element}</span>
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] text-emerald-300">
                      {previewBuilt.mpCost} MP · CD {previewBuilt.cooldown}s · {previewBuilt.formula}
                    </div>
                  </div>
                </div>

                {(['Mechanics', 'Element', 'Support'] as const).map((group) => (
                  <div key={group} className="space-y-1">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      {group} Tags
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {POE_SKILL_TAG_CATALOG.filter((t) => t.group === group).map((meta) => {
                        const active = draftCreatorTags.includes(meta.tag);
                        return (
                          <button
                            key={meta.tag}
                            type="button"
                            title={meta.summary}
                            onClick={() =>
                              setDraftCreatorTags((prev) =>
                                prev.includes(meta.tag)
                                  ? prev.filter((x) => x !== meta.tag)
                                  : [...prev, meta.tag]
                              )
                            }
                            className={`rounded border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                              active
                                ? meta.colorClass
                                : 'border-slate-800 bg-slate-950 text-slate-500 hover:text-slate-300'
                            }`}
                          >
                            {meta.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}

                <div className="flex items-center justify-between pt-1">
                  <div className="font-mono text-[10px] text-slate-400">
                    Base {previewBuilt.tagScaling?.baseDamage} · Eff{' '}
                    {Math.round((previewBuilt.tagScaling?.damageEffectiveness ?? 1) * 100)}% · Proj{' '}
                    {previewBuilt.tagScaling?.projectileCount ?? 0} · AoE{' '}
                    {previewBuilt.tagScaling?.aoeRadius ?? 0}px · Crit+
                    {previewBuilt.tagScaling?.critChanceBonus ?? 0}%
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const created = synthesizeSkillFromTags(draftCreatorTags, {
                        name: draftCreatorName.trim() || undefined,
                      });
                      onChange({
                        ...config,
                        skills: [...config.skills, created],
                      });
                      setSelectedSkillIdx(config.skills.length);
                      setDraftCreatorName('');
                      setShowSkillTagCreator(false);
                    }}
                    className="flex items-center gap-1 rounded bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-500"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Synthesize & Add Skill
                  </button>
                </div>
              </div>
            )}

            {config.skills.length === 0 ? (
              <div className="rounded border border-dashed border-slate-700 bg-[#0F172A] p-6 text-center text-xs text-slate-400">
                Chưa có Skill nào. Bấm <strong>Create by Tags (PoE)</strong> hoặc <strong>Add Skill</strong> để tạo kỹ năng mới.
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {config.skills.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedSkillIdx(idx)}
                    className={`rounded border px-2.5 py-1 text-xs font-medium ${
                      idx === selectedSkillIdx
                        ? 'border-blue-500 bg-blue-600/20 text-blue-200'
                        : 'border-slate-800 bg-[#0F172A] text-slate-400'
                    }`}
                  >
                    {s.name} ({s.mpCost} MP)
                  </button>
                ))}
              </div>
            )}

            {sk && (() => {
              const skTags = inferSkillTagsFromLegacySkill(sk);
              const skScaling = resolveSkillTagScaling(skTags, sk.tagScaling);
              const leadChar = config.characters[0];
              const hitPreview = evaluateIntegratedCombatHit({
                formulas: resolvedFormulas,
                skill: sk,
                attacker: {
                  atk: leadChar?.atk ?? 24,
                  mat: leadChar?.mat ?? 28,
                  def: leadChar?.def ?? 12,
                  spd: leadChar?.spd ?? 20,
                  luk: leadChar?.luk ?? 16,
                  level: leadChar?.level ?? 5,
                },
                defender: { def: 10, spd: 12, level: 3 },
                randomRoll: 0.99,
              });
              const critDamagePreview = Math.max(
                1,
                Math.round(hitPreview.rawDamage * hitPreview.critMultiplier)
              );
              return (
              <div className="space-y-3">
                {/* Active Skill Tags Selector */}
                <div className="space-y-2 rounded border border-violet-500/30 bg-[#0F172A] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-violet-300">
                      Skill Tags (Path of Exile Gem Tags)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const rebuilt = synthesizeSkillFromTags(skTags, {
                          id: sk.id,
                          name: sk.name,
                          clipId: sk.clipId,
                          iconIndex: sk.iconIndex,
                          description: sk.description,
                          tagScaling: {
                            ...skScaling,
                            useCustomFormula: false,
                          },
                        });
                        updateSkill(rebuilt);
                      }}
                      className="rounded border border-violet-500/40 bg-violet-500/15 px-2 py-0.5 text-[10px] font-medium text-violet-200 hover:bg-violet-500/25"
                    >
                      Auto-Sync Stats & Formula from Tags
                    </button>
                  </div>
                  {(['Mechanics', 'Element', 'Support'] as const).map((group) => (
                    <div key={group} className="flex flex-wrap items-center gap-1">
                      <span className="w-16 shrink-0 text-[10px] font-semibold uppercase text-slate-500">
                        {group}:
                      </span>
                      {POE_SKILL_TAG_CATALOG.filter((t) => t.group === group).map((meta) => {
                        const active = skTags.includes(meta.tag);
                        return (
                          <button
                            key={meta.tag}
                            type="button"
                            title={meta.summary}
                            onClick={() => toggleSkillTag(meta.tag)}
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                              active
                                ? meta.colorClass
                                : 'border-slate-800 bg-slate-950/80 text-slate-500 hover:text-slate-300'
                            }`}
                          >
                            {meta.label}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                  <div className="grid grid-cols-3 gap-2 pt-1 sm:grid-cols-6 font-mono tabular-nums">
                    <div>
                      <label className="mb-0.5 block font-sans text-[10px] text-slate-400">Gem Lv</label>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={skScaling.skillLevel}
                        onChange={(e) => {
                          const nextSc = { ...skScaling, skillLevel: Math.max(1, Number(e.target.value) || 1) };
                          updateSkill({
                            tagScaling: nextSc,
                            formula: nextSc.useCustomFormula ? sk.formula : buildFormulaForSkillTags(skTags, nextSc),
                          });
                        }}
                        className="w-full rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-xs text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block font-sans text-[10px] text-slate-400">Base Dmg</label>
                      <input
                        type="number"
                        min={0}
                        value={skScaling.baseDamage}
                        onChange={(e) => {
                          const nextSc = { ...skScaling, baseDamage: Math.max(0, Number(e.target.value) || 0) };
                          updateSkill({
                            tagScaling: nextSc,
                            formula: nextSc.useCustomFormula ? sk.formula : buildFormulaForSkillTags(skTags, nextSc),
                          });
                        }}
                        className="w-full rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-xs text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block font-sans text-[10px] text-slate-400">Eff (x)</label>
                      <input
                        type="number"
                        step={0.05}
                        min={0.2}
                        value={skScaling.damageEffectiveness}
                        onChange={(e) => {
                          const nextSc = { ...skScaling, damageEffectiveness: Math.max(0.2, Number(e.target.value) || 1) };
                          updateSkill({
                            tagScaling: nextSc,
                            formula: nextSc.useCustomFormula ? sk.formula : buildFormulaForSkillTags(skTags, nextSc),
                          });
                        }}
                        className="w-full rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-xs text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block font-sans text-[10px] text-slate-400">Proj #</label>
                      <input
                        type="number"
                        min={0}
                        max={16}
                        value={skScaling.projectileCount}
                        onChange={(e) =>
                          updateSkill({
                            tagScaling: { ...skScaling, projectileCount: Math.max(0, Math.min(16, Number(e.target.value) || 0)) },
                          })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-xs text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block font-sans text-[10px] text-slate-400">AoE (px)</label>
                      <input
                        type="number"
                        min={0}
                        step={8}
                        value={skScaling.aoeRadius}
                        onChange={(e) =>
                          updateSkill({
                            tagScaling: { ...skScaling, aoeRadius: Math.max(0, Number(e.target.value) || 0) },
                          })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-xs text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block font-sans text-[10px] text-slate-400">Crit+ (%)</label>
                      <input
                        type="number"
                        min={-20}
                        max={95}
                        value={skScaling.critChanceBonus}
                        onChange={(e) =>
                          updateSkill({
                            tagScaling: { ...skScaling, critChanceBonus: Number(e.target.value) || 0 },
                          })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-xs text-slate-100"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 font-mono tabular-nums">
                    <div>
                      <label className="mb-0.5 block font-sans text-[10px] text-slate-400">Pierce #</label>
                      <input
                        type="number"
                        min={0}
                        max={10}
                        value={skScaling.pierceCount}
                        onChange={(e) =>
                          updateSkill({
                            tagScaling: { ...skScaling, pierceCount: Math.max(0, Number(e.target.value) || 0) },
                          })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-xs text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block font-sans text-[10px] text-slate-400">Chain #</label>
                      <input
                        type="number"
                        min={0}
                        max={8}
                        value={skScaling.chainCount}
                        onChange={(e) =>
                          updateSkill({
                            tagScaling: { ...skScaling, chainCount: Math.max(0, Number(e.target.value) || 0) },
                          })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-xs text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block font-sans text-[10px] text-slate-400">DoT DPS</label>
                      <input
                        type="number"
                        min={0}
                        value={skScaling.dotDps}
                        onChange={(e) =>
                          updateSkill({
                            tagScaling: {
                              ...skScaling,
                              dotDps: Math.max(0, Number(e.target.value) || 0),
                              dotDuration: skScaling.dotDuration || 3.5,
                            },
                          })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-xs text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block font-sans text-[10px] text-slate-400">Leech (%)</label>
                      <input
                        type="number"
                        min={0}
                        max={50}
                        value={skScaling.leechPercent}
                        onChange={(e) =>
                          updateSkill({
                            tagScaling: { ...skScaling, leechPercent: Math.max(0, Math.min(50, Number(e.target.value) || 0)) },
                          })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-xs text-slate-100"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded bg-slate-950/70 px-2.5 py-1.5 font-mono text-[10px]">
                    <span className="text-emerald-300">
                      Est. Hit: {hitPreview.rawDamage} · Crit ({hitPreview.critChancePercent}% × {hitPreview.critMultiplier}x):{' '}
                      <strong className="text-amber-300">{critDamagePreview}</strong>
                      {hitPreview.leechHeal > 0 ? ` · Leech +${hitPreview.leechHeal} HP` : ''}
                      {hitPreview.dotDps > 0 ? ` · DoT ${hitPreview.dotDps}/s×${hitPreview.dotDuration}s` : ''}
                    </span>
                    <label className="flex items-center gap-1 font-sans text-[10px] text-slate-300">
                      <input
                        type="checkbox"
                        checked={skScaling.useCustomFormula}
                        onChange={(e) =>
                          updateSkill({
                            tagScaling: { ...skScaling, useCustomFormula: e.target.checked },
                          })
                        }
                        className="accent-sky-500"
                      />
                      Custom Formula Override
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="mb-1 block text-slate-400">Skill Name</label>
                    <input
                      type="text"
                      value={sk.name}
                      onChange={(e) => updateSkill({ name: e.target.value })}
                      className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">Skill Type</label>
                    <input
                      type="text"
                      value={sk.skillType}
                      onChange={(e) => updateSkill({ skillType: e.target.value })}
                      className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">Element</label>
                    <input
                      type="text"
                      value={sk.element}
                      onChange={(e) => updateSkill({ element: e.target.value })}
                      className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 text-slate-100"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="mb-1 block text-slate-400">MP Cost</label>
                    <input
                      type="number"
                      min={0}
                      value={sk.mpCost}
                      onChange={(e) => updateSkill({ mpCost: Math.max(0, Number(e.target.value) || 0) })}
                      className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">Cooldown (s)</label>
                    <input
                      type="number"
                      step={0.1}
                      min={0}
                      value={sk.cooldown}
                      onChange={(e) => updateSkill({ cooldown: Math.max(0, Number(e.target.value) || 0) })}
                      className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">Formula</label>
                    <input
                      type="text"
                      value={sk.formula}
                      onChange={(e) =>
                        updateSkill({
                          formula: e.target.value,
                          tagScaling: { ...skScaling, useCustomFormula: true },
                        })
                      }
                      className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 font-mono text-sky-300"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Animation Clip (Director VFX + Hitbox)</label>
                  <select
                    value={sk.clipId ?? ''}
                    onChange={(e) => updateSkill({ clipId: e.target.value })}
                    className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 text-slate-100"
                  >
                    <option value="">(Use Default / None)</option>
                    {clips.map((c) => (
                      <option key={c.clipId} value={c.clipId}>
                        {c.name} ({c.clipId})
                      </option>
                    ))}
                  </select>
                  {(() => {
                    const matchedClip = clips.find((c) => c.clipId === sk.clipId);
                    if (!matchedClip) return null;
                    return (
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 rounded border border-slate-800 bg-[#0B1120] px-2.5 py-1.5 font-mono text-[10px] tabular-nums text-slate-300">
                        <span>Layers: {matchedClip.layers?.length ?? 0}</span>
                        <span>Hitbox Cues: {matchedClip.hitboxCues?.length ?? 0}</span>
                        <span className="text-violet-300">
                          VFX Cues: {matchedClip.vfxCues?.length ?? 0}
                        </span>
                        <span>Anchor: {matchedClip.mvPosition ?? 'Center'}</span>
                        {(matchedClip.hue ?? 0) !== 0 && (
                          <span>Hue: {matchedClip.hue}°</span>
                        )}
                        {matchedClip.hideTarget && (
                          <span className="text-amber-300">HideTarget</span>
                        )}
                      </div>
                    );
                  })()}
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Skill Menu Icon</label>
                  <div className="flex items-center gap-2">
                    {typeof sk.iconIndex === 'number' && sk.iconIndex >= 0 ? (
                      <IconGlyph index={sk.iconIndex} size={26} />
                    ) : (
                      <div className="flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded border border-slate-700 bg-slate-950 text-[10px] text-slate-500">
                        —
                      </div>
                    )}
                    <select
                      value={sk.iconIndex ?? -1}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        updateSkill({ iconIndex: val >= 0 ? val : undefined });
                      }}
                      className="min-w-0 flex-1 rounded border border-slate-700 bg-[#0F172A] px-2 py-1 text-xs text-slate-100"
                    >
                      <option value={-1}>No Icon</option>
                      {ICON_META.map((item, idx) => (
                        <option key={idx} value={idx}>
                          #{idx} · {item.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Description</label>
                  <textarea
                    rows={2}
                    value={sk.description}
                    onChange={(e) => updateSkill({ description: e.target.value })}
                    className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-slate-100"
                  />
                </div>

                {/* Applied Status Effects on Hit */}
                {(() => {
                  const catalog =
                    resolveStatusEffectCatalog(config, database).length > 0
                      ? resolveStatusEffectCatalog(config, database)
                      : BUILTIN_STATUS_EFFECTS;
                  const apps = sk.statusEffects ?? [];
                  return (
                    <div className="space-y-2 rounded border border-slate-800 bg-[#0B1120] p-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-violet-300">
                          Status Effects Applied on Hit
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const first = catalog[0] ?? BUILTIN_STATUS_EFFECTS[0];
                            const nextApp: SkillStatusApplication = {
                              statusId: first.id,
                              chancePercent: 75,
                              durationTurns: first.durationTurns,
                              stacks: 1,
                            };
                            updateSkill({ statusEffects: [...apps, nextApp] });
                          }}
                          className="rounded border border-violet-500/40 bg-violet-500/15 px-2 py-0.5 text-[10px] font-medium text-violet-200 hover:bg-violet-500/25"
                        >
                          + Add Status
                        </button>
                      </div>
                      {apps.length === 0 ? (
                        <div className="text-[10px] text-slate-500">
                          No status effects attached (add Poison, Stun, Burn, Freeze, or custom statuses).
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          {apps.map((app, aIdx) => (
                            <div key={aIdx} className="grid grid-cols-12 items-center gap-1.5 text-[11px]">
                              <select
                                value={app.statusId}
                                onChange={(e) => {
                                  const found = catalog.find((s) => s.id === e.target.value);
                                  updateSkill({
                                    statusEffects: apps.map((row, idx) =>
                                      idx === aIdx
                                        ? {
                                            ...row,
                                            statusId: e.target.value,
                                            durationTurns: found?.durationTurns ?? row.durationTurns,
                                          }
                                        : row
                                    ),
                                  });
                                }}
                                className="col-span-5 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-100"
                              >
                                {catalog.map((s) => (
                                  <option key={s.id} value={s.id}>
                                    [{s.badge}] {s.name}
                                  </option>
                                ))}
                              </select>
                              <div className="col-span-3 flex items-center gap-1">
                                <input
                                  type="number"
                                  min={1}
                                  max={100}
                                  value={app.chancePercent}
                                  onChange={(e) =>
                                    updateSkill({
                                      statusEffects: apps.map((row, idx) =>
                                        idx === aIdx
                                          ? {
                                              ...row,
                                              chancePercent: Math.max(1, Math.min(100, Number(e.target.value) || 1)),
                                            }
                                          : row
                                      ),
                                    })
                                  }
                                  className="w-full rounded border border-slate-700 bg-slate-900 px-1.5 py-1 font-mono text-slate-100"
                                />
                                <span className="text-[10px] text-slate-400">%</span>
                              </div>
                              <div className="col-span-3 flex items-center gap-1">
                                <input
                                  type="number"
                                  min={1}
                                  max={30}
                                  value={app.durationTurns ?? 3}
                                  onChange={(e) =>
                                    updateSkill({
                                      statusEffects: apps.map((row, idx) =>
                                        idx === aIdx
                                          ? {
                                              ...row,
                                              durationTurns: Math.max(1, Number(e.target.value) || 1),
                                            }
                                          : row
                                      ),
                                    })
                                  }
                                  className="w-full rounded border border-slate-700 bg-slate-900 px-1.5 py-1 font-mono text-slate-100"
                                />
                                <span className="text-[10px] text-slate-400">turns</span>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  updateSkill({
                                    statusEffects: apps.filter((_, idx) => idx !== aIdx),
                                  })
                                }
                                className="col-span-1 text-center text-slate-500 hover:text-red-400"
                                title="Remove Status Trigger"
                              >
                                ×
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}

                <TargetFilterEditor
                  title="Skill Target Selection"
                  showRange
                  value={sk.targetFilter}
                  onChange={(tf) => updateSkill({ targetFilter: tf })}
                />

                {config.skills.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onChange({
                        ...config,
                        skills: config.skills.filter((_, i) => i !== selectedSkillIdx),
                      });
                      setSelectedSkillIdx(0);
                    }}
                    className="flex items-center gap-1 text-xs text-red-400 hover:text-red-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove Skill
                  </button>
                )}
              </div>
              );
            })()}
          </div>
        );
      }

      case 'formulas': {
        const formulas = resolveCombatFormulas(config.formulas);
        const updateFormulaField = (key: keyof CombatFormulaConfig, value: string) => {
          onChange({
            ...config,
            formulas: {
              ...formulas,
              [key]: value,
            },
          });
        };
        const sampleVars: Record<string, number> = {
          'a.atk': formulaSimState.atk,
          'a.mat': formulaSimState.mat,
          'a.def': 12,
          'a.spd': formulaSimState.spd,
          'a.luk': formulaSimState.luk,
          'a.lv': formulaSimState.lv,
          'b.def': formulaSimState.def,
          'b.spd': 14,
          'b.lv': Math.max(1, formulaSimState.lv - 1),
          'skill.base': 24,
          'skill.eff': 1.25,
          'skill.lv': formulaSimState.skillLv,
          'skill.critBonus': 8,
          'skill.critMultBonus': 0.25,
          lv: formulaSimState.lv,
          base: 100,
          baseChance: formulaSimState.dropBase,
          baseGold: 30,
          dropBonus: 0,
          rarityMult: 1,
        };
        const growthPreview = evaluateCharacterGrowthAtLevel(formulas, formulaSimState.lv, {
          hp: 100,
          mp: 45,
          atk: 18,
          mat: 18,
          def: 10,
          spd: 14,
        });
        const simHitPhys = evaluateIntegratedCombatHit({
          formulas,
          attacker: {
            atk: formulaSimState.atk,
            mat: formulaSimState.mat,
            spd: formulaSimState.spd,
            luk: formulaSimState.luk,
            level: formulaSimState.lv,
          },
          defender: { def: formulaSimState.def, spd: 14, level: 3 },
          randomRoll: 0.99,
        });
        const simDrop = evaluateEffectiveDropChance(
          formulas,
          formulaSimState.dropBase,
          formulaSimState.luk,
          formulaSimState.lv
        );
        const simGold = evaluateEffectiveGoldDrop(
          formulas,
          30,
          formulaSimState.luk,
          formulaSimState.lv
        );

        return (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <h2 className="flex items-center gap-1.5 text-sm font-semibold text-slate-100">
                  <SlidersHorizontal className="h-4 w-4 text-amber-400" />
                  Integrated Formulas — Damage, Growth, Crit & Drop Rate
                </h2>
                <p className="text-xs text-slate-400">
                  Tất cả công thức chiến đấu, chí mạng, tăng cấp và tỷ lệ rơi đồ đều tích hợp sẵn và có thể chỉnh sửa trực tiếp
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...config,
                    formulas: { ...DEFAULT_COMBAT_FORMULAS },
                  })
                }
                className="flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Defaults
              </button>
            </div>

            {(['Damage', 'Crit & Hit', 'Growth', 'Drop Rate'] as const).map((cat) => (
              <div key={cat} className="space-y-2.5 rounded-lg border border-slate-800 bg-[#0F172A] p-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                  {cat}
                </div>
                {COMBAT_FORMULA_FIELDS.filter((f) => f.category === cat).map((field) => {
                  const val = formulas[field.key];
                  const check = evaluateFormula(val, sampleVars);
                  return (
                    <div key={field.key} className="space-y-1 rounded border border-slate-800/80 bg-[#0B1120] p-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="text-xs font-medium text-slate-200">
                          {field.label}
                        </label>
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                              check.ok
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : 'bg-rose-500/20 text-rose-300'
                            }`}
                          >
                            {check.ok ? `Sample: ${check.value}` : `Err: ${check.error}`}
                          </span>
                          {val !== DEFAULT_COMBAT_FORMULAS[field.key] && (
                            <button
                              type="button"
                              onClick={() =>
                                updateFormulaField(field.key, DEFAULT_COMBAT_FORMULAS[field.key])
                              }
                              className="text-[10px] text-slate-400 hover:text-slate-200"
                            >
                              Reset
                            </button>
                          )}
                        </div>
                      </div>
                      <input
                        type="text"
                        value={val}
                        onChange={(e) => updateFormulaField(field.key, e.target.value)}
                        className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1 font-mono text-xs text-sky-300"
                      />
                      <div className="font-mono text-[10px] text-slate-500">
                        Vars: {field.variablesHint} · Functions: min, max, clamp, round, floor, ceil, pow, sqrt
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}

            {/* Live Integrated Formula Sandbox */}
            <div className="space-y-2.5 rounded-lg border border-amber-500/30 bg-[#0B1120] p-3">
              <div className="text-xs font-semibold text-amber-300">
                Live Formula Sandbox (Kiểm thử Damage, Growth, Crit & Drop Rate)
              </div>
              <div className="grid grid-cols-4 gap-2 font-mono text-[11px] tabular-nums">
                {(
                  [
                    ['lv', 'Hero Lv'],
                    ['atk', 'ATK'],
                    ['mat', 'MAT'],
                    ['luk', 'LUK'],
                    ['def', 'Target DEF'],
                    ['spd', 'SPD'],
                    ['dropBase', 'Base Drop %'],
                    ['skillLv', 'Skill Lv'],
                  ] as const
                ).map(([k, lbl]) => (
                  <div key={k}>
                    <label className="mb-0.5 block font-sans text-[10px] text-slate-400">{lbl}</label>
                    <input
                      type="number"
                      value={formulaSimState[k]}
                      onChange={(e) =>
                        setFormulaSimState((prev) => ({
                          ...prev,
                          [k]: Math.max(0, Number(e.target.value) || 0),
                        }))
                      }
                      className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-slate-100"
                    />
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2 rounded border border-slate-800 bg-slate-950/80 p-2.5 font-mono text-[11px] text-slate-200 sm:grid-cols-4">
                <div>
                  <div className="text-[10px] text-slate-400">Physical Hit</div>
                  <div className="text-emerald-300">{simHitPhys.rawDamage} DMG</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Crit Rate / Mult</div>
                  <div className="text-amber-300">
                    {simHitPhys.critChancePercent}% · {simHitPhys.critMultiplier}x
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">EXP / HP@Lv.{formulaSimState.lv}</div>
                  <div className="text-sky-300">
                    {growthPreview.expToNext} EXP · {growthPreview.maxHp} HP
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Drop Rate / Gold</div>
                  <div className="text-violet-300">
                    {simDrop.toFixed(1)}% · {simGold}g
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      }

      case 'status_effects': {
        const list = config.statusEffects ?? [];
        const dbResolved = resolveStatusEffectCatalog(config, database);
        const safeIdx = Math.min(selectedStatusIdx, Math.max(0, list.length - 1));
        const activeStatus = list[safeIdx] ?? null;

        const updateStatus = (patch: Partial<StatusEffectConfig>) => {
          if (!activeStatus) return;
          onChange({
            ...config,
            statusEffects: list.map((s, idx) => (idx === safeIdx ? { ...s, ...patch } : s)),
          });
        };

        const createCustomStatus = () => {
          const nextNum = list.length + 1;
          const created: StatusEffectConfig = {
            id: `status_custom_${Math.random().toString(36).slice(2, 6)}`,
            name: `Custom Curse ${nextNum}`,
            badge: `CS${nextNum}`,
            category: 'DoT',
            description: 'Custom status effect with configurable tick damage & turn duration.',
            color: '#ec4899',
            durationTurns: 3,
            secondsPerTurn: 1.5,
            tickDamageFormula: 'max(5, round(target.maxHp * 0.05 * stacks))',
            tickIntervalSeconds: 1.0,
            preventsMovement: false,
            preventsAction: false,
            breaksOnDamage: false,
            moveSpeedMultiplier: 1.0,
            attackMultiplier: 1.0,
            damageTakenMultiplier: 1.0,
            maxStacks: 3,
            stackPolicy: 'Stack',
          };
          onChange({ ...config, statusEffects: [...list, created] });
          setSelectedStatusIdx(list.length);
        };

        const loadPresets = () => {
          const existing = new Set(list.map((s) => s.id));
          const missing = BUILTIN_STATUS_EFFECTS.filter((s) => !existing.has(s.id)).map((s) => ({
            ...s,
          }));
          if (missing.length === 0) return;
          onChange({ ...config, statusEffects: [...list, ...missing] });
        };

        return (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  Custom Status Effects — DoT, Control & Turn Durations
                </h2>
                <p className="text-xs text-slate-400">
                  Configure Poison, Stun, Burn, Freeze, or custom statuses with tick damage formulas, turn timers &amp; Database sync ({dbResolved.length} active in runtime catalog)
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={loadPresets}
                  className="rounded border border-violet-500/40 bg-violet-500/15 px-2.5 py-1.5 text-[11px] font-medium text-violet-200 hover:bg-violet-500/25"
                >
                  Load Built-in Presets
                </button>
                <button
                  type="button"
                  onClick={createCustomStatus}
                  className="flex items-center gap-1 rounded bg-blue-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New Status
                </button>
              </div>
            </div>

            {list.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-700 bg-[#0F172A] p-6 text-center text-xs text-slate-400">
                No status effects configured in System yet. Click &quot;Load Built-in Presets&quot; to add Poison, Stun, Burn &amp; Freeze, or &quot;New Status&quot; to build your own.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                {/* Status List */}
                <div className="space-y-1.5 lg:col-span-4">
                  {list.map((st, idx) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setSelectedStatusIdx(idx)}
                      className={`flex w-full items-center justify-between rounded border px-3 py-2 text-left text-xs transition-colors ${
                        idx === safeIdx
                          ? 'border-blue-500 bg-blue-600/20 text-slate-100'
                          : 'border-slate-800 bg-[#0F172A] text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="rounded px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-950"
                          style={{ backgroundColor: st.color }}
                        >
                          {st.badge}
                        </span>
                        <span className="truncate font-medium">{st.name}</span>
                      </div>
                      <span className="font-mono text-[10px] text-slate-400">
                        {st.durationTurns}t · {st.category}
                      </span>
                    </button>
                  ))}
                </div>

                {/* Status Inspector */}
                {activeStatus && (
                  <div className="space-y-3 rounded-lg border border-slate-800 bg-[#0F172A] p-3.5 lg:col-span-8">
                    <div className="grid grid-cols-12 gap-2.5">
                      <div className="col-span-5">
                        <label className="mb-1 block text-[11px] text-slate-400">Status Name</label>
                        <input
                          type="text"
                          value={activeStatus.name}
                          onChange={(e) => updateStatus({ name: e.target.value })}
                          className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-100"
                        />
                      </div>
                      <div className="col-span-2">
                        <label className="mb-1 block text-[11px] text-slate-400">Badge</label>
                        <input
                          type="text"
                          maxLength={6}
                          value={activeStatus.badge}
                          onChange={(e) => updateStatus({ badge: e.target.value.toUpperCase() })}
                          className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-xs text-slate-100"
                        />
                      </div>
                      <div className="col-span-3">
                        <label className="mb-1 block text-[11px] text-slate-400">Category</label>
                        <select
                          value={activeStatus.category}
                          onChange={(e) =>
                            updateStatus({ category: e.target.value as StatusEffectCategory })
                          }
                          className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100"
                        >
                          <option value="DoT">DoT (Damage over Time)</option>
                          <option value="Control">Control (Stun / Freeze)</option>
                          <option value="Debuff">Debuff</option>
                          <option value="Buff">Buff / Regen</option>
                        </select>
                      </div>
                      <div className="col-span-2">
                        <label className="mb-1 block text-[11px] text-slate-400">Color</label>
                        <input
                          type="color"
                          value={activeStatus.color.slice(0, 7)}
                          onChange={(e) => updateStatus({ color: e.target.value })}
                          className="h-7 w-full cursor-pointer rounded border border-slate-700 bg-transparent"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      <div>
                        <label className="mb-1 block text-[11px] text-slate-400">Duration (Turns)</label>
                        <input
                          type="number"
                          min={1}
                          max={50}
                          value={activeStatus.durationTurns}
                          onChange={(e) =>
                            updateStatus({ durationTurns: Math.max(1, Number(e.target.value) || 1) })
                          }
                          className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-xs text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] text-slate-400">Sec / Turn</label>
                        <input
                          type="number"
                          min={0.25}
                          step={0.25}
                          value={activeStatus.secondsPerTurn}
                          onChange={(e) =>
                            updateStatus({
                              secondsPerTurn: Math.max(0.25, Number(e.target.value) || 1.0),
                            })
                          }
                          className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-xs text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] text-slate-400">Tick Interval (s)</label>
                        <input
                          type="number"
                          min={0}
                          step={0.1}
                          value={activeStatus.tickIntervalSeconds}
                          onChange={(e) =>
                            updateStatus({
                              tickIntervalSeconds: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-xs text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] text-slate-400">Stack Policy</label>
                        <select
                          value={activeStatus.stackPolicy}
                          onChange={(e) =>
                            updateStatus({ stackPolicy: e.target.value as StatusStackPolicy })
                          }
                          className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100"
                        >
                          <option value="Refresh">Refresh Timer</option>
                          <option value="Stack">Stack Power</option>
                          <option value="Extend">Extend Turns</option>
                          <option value="Ignore">Ignore if Active</option>
                        </select>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] text-slate-400">
                          Tick Damage / Heal Formula (vars: target.maxHp, caster.atk, caster.mat, stacks, turns)
                        </label>
                        <span className="font-mono text-[10px] text-emerald-300">
                          Sample Tick:{' '}
                          {evaluateStatusTickAmount(
                            {
                              statusId: activeStatus.id,
                              name: activeStatus.name,
                              badge: activeStatus.badge,
                              category: activeStatus.category,
                              color: activeStatus.color,
                              remainingTurns: activeStatus.durationTurns,
                              secondsPerTurn: activeStatus.secondsPerTurn,
                              remainingSeconds: activeStatus.durationTurns * activeStatus.secondsPerTurn,
                              tickTimer: 0,
                              tickIntervalSeconds: activeStatus.tickIntervalSeconds,
                              stacks: 1,
                              casterAtk: 26,
                              casterMat: 28,
                              casterLv: 5,
                              preventsMovement: activeStatus.preventsMovement,
                              preventsAction: activeStatus.preventsAction,
                              breaksOnDamage: Boolean(activeStatus.breaksOnDamage),
                              moveSpeedMultiplier: activeStatus.moveSpeedMultiplier,
                              attackMultiplier: activeStatus.attackMultiplier,
                              damageTakenMultiplier: activeStatus.damageTakenMultiplier,
                              tickDamageFormula: activeStatus.tickDamageFormula,
                            },
                            { maxHp: 120, hp: 100, def: 10, lv: 5 }
                          )}{' '}
                          {activeStatus.category === 'Buff' ? 'HP' : 'DMG'}
                        </span>
                      </div>
                      <input
                        type="text"
                        value={activeStatus.tickDamageFormula}
                        onChange={(e) => updateStatus({ tickDamageFormula: e.target.value })}
                        className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-sky-300"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      <div>
                        <label className="mb-1 block text-[11px] text-slate-400">Move Speed Mult</label>
                        <input
                          type="number"
                          step={0.05}
                          min={0}
                          max={2}
                          value={activeStatus.moveSpeedMultiplier}
                          onChange={(e) =>
                            updateStatus({
                              moveSpeedMultiplier: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-xs text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] text-slate-400">Attack Mult</label>
                        <input
                          type="number"
                          step={0.05}
                          min={0}
                          max={3}
                          value={activeStatus.attackMultiplier}
                          onChange={(e) =>
                            updateStatus({
                              attackMultiplier: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-xs text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] text-slate-400">Dmg Taken Mult</label>
                        <input
                          type="number"
                          step={0.05}
                          min={0.1}
                          max={4}
                          value={activeStatus.damageTakenMultiplier}
                          onChange={(e) =>
                            updateStatus({
                              damageTakenMultiplier: Math.max(0.1, Number(e.target.value) || 1),
                            })
                          }
                          className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-xs text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] text-slate-400">Max Stacks</label>
                        <input
                          type="number"
                          min={1}
                          max={20}
                          value={activeStatus.maxStacks}
                          onChange={(e) =>
                            updateStatus({ maxStacks: Math.max(1, Number(e.target.value) || 1) })
                          }
                          className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-xs text-slate-100"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-200">
                      <label className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={activeStatus.preventsMovement}
                          onChange={(e) => updateStatus({ preventsMovement: e.target.checked })}
                          className="accent-blue-500"
                        />
                        Prevents Movement
                      </label>
                      <label className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={activeStatus.preventsAction}
                          onChange={(e) => updateStatus({ preventsAction: e.target.checked })}
                          className="accent-blue-500"
                        />
                        Prevents Attacks &amp; Skills
                      </label>
                      <label className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={Boolean(activeStatus.breaksOnDamage)}
                          onChange={(e) => updateStatus({ breaksOnDamage: e.target.checked })}
                          className="accent-blue-500"
                        />
                        Breaks on Damage
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          onChange({
                            ...config,
                            statusEffects: list.filter((_, idx) => idx !== safeIdx),
                          });
                          setSelectedStatusIdx(0);
                        }}
                        className="ml-auto flex items-center gap-1 text-red-400 hover:text-red-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    </div>

                    {/* Interactive Status Simulator */}
                    <div className="space-y-2 rounded border border-violet-500/30 bg-slate-950/80 p-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-violet-300">
                          Tick &amp; Turn Duration Sandbox
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const next = [...statusSimInstances];
                              const res = applyStatusEffect(next, activeStatus, {
                                casterAtk: 26,
                                casterMat: 30,
                                casterLv: 5,
                              });
                              setStatusSimInstances(next);
                              setStatusSimLog(
                                `${res.reason.toUpperCase()}: ${activeStatus.name} (${res.instance.remainingTurns} turns, x${res.instance.stacks})`
                              );
                            }}
                            className="rounded bg-violet-600 px-2 py-1 text-[10px] font-medium text-white hover:bg-violet-500"
                          >
                            Apply {activeStatus.badge}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const next = statusSimInstances.map((s) => ({ ...s }));
                              const res = advanceStatusEffectsByTurn(next, {
                                maxHp: 120,
                                hp: 100,
                                def: 10,
                                lv: 5,
                              });
                              setStatusSimInstances(next);
                              setStatusSimLog(
                                res.ticks.length > 0
                                  ? `Turn Tick: ${res.ticks.map((t) => `${t.badge} ${t.isHeal ? '+' : '-'}${t.amount}`).join(', ')}`
                                  : `Advanced 1 turn (${next.length} active)`
                              );
                            }}
                            className="rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[10px] text-slate-200 hover:bg-slate-700"
                          >
                            +1 Turn
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const next = statusSimInstances.map((s) => ({ ...s }));
                              const res = stepEntityStatusEffects(next, 0.5, {
                                maxHp: 120,
                                hp: 100,
                                def: 10,
                                lv: 5,
                              });
                              setStatusSimInstances(next);
                              setStatusSimLog(
                                res.ticks.length > 0
                                  ? `0.5s Real-Time Tick: ${res.ticks.map((t) => `${t.badge} ${t.isHeal ? '+' : '-'}${t.amount}`).join(', ')}`
                                  : `Stepped +0.5s (${next.length} active)`
                              );
                            }}
                            className="rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[10px] text-slate-200 hover:bg-slate-700"
                          >
                            +0.5s Tick
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setStatusSimInstances([]);
                              setStatusSimLog('Cleared active sandbox statuses.');
                            }}
                            className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[10px] text-slate-400 hover:text-slate-200"
                          >
                            Clear
                          </button>
                        </div>
                      </div>
                      <div className="font-mono text-[10px] text-slate-300">{statusSimLog}</div>
                      {statusSimInstances.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {statusSimInstances.map((inst) => (
                            <span
                              key={inst.statusId}
                              className="rounded px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-950"
                              style={{ backgroundColor: inst.color }}
                            >
                              {inst.badge} x{inst.stacks} · {inst.remainingTurns}t ({inst.remainingSeconds.toFixed(1)}s)
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      }

      case 'combo_director': {
        const combos = config.combos ?? [];
        const activeCombo = combos[selectedComboIdx] ?? combos[0] ?? null;

        const updateCombo = (patch: Partial<ComboChainConfig>) => {
          if (!activeCombo) return;
          onChange({
            ...config,
            combos: combos.map((c) => (c.id === activeCombo.id ? { ...c, ...patch } : c)),
          });
        };

        const updateStep = (stepIdx: number, patch: Partial<ComboStepConfig>) => {
          if (!activeCombo) return;
          const nextSteps = activeCombo.steps.map((s, idx) =>
            idx === stepIdx ? { ...s, ...patch, stepIndex: idx } : { ...s, stepIndex: idx }
          );
          updateCombo({ steps: nextSteps });
        };

        const moveStep = (stepIdx: number, dir: -1 | 1) => {
          if (!activeCombo) return;
          const target = stepIdx + dir;
          if (target < 0 || target >= activeCombo.steps.length) return;
          const next = [...activeCombo.steps];
          [next[stepIdx], next[target]] = [next[target], next[stepIdx]];
          updateCombo({
            steps: next.map((s, idx) => ({ ...s, stepIndex: idx })),
          });
        };

        const runComboSimTrigger = (inputCode: string, requestedSkillId?: string) => {
          setComboSimRunning(true);
          setComboSimState((prev) => {
            const next: ComboDirectorState = { ...prev };
            const res = triggerComboInput(
              next,
              combos,
              inputCode,
              requestedSkillId
            );
            setComboSimLog(
              res.accepted && res.step
                ? `Executed Step ${res.step.stepIndex + 1} (${res.step.skillId}) x${res.step.damageMultiplier.toFixed(2)} — ${res.reason}`
                : `Blocked: ${res.reason}`
            );
            return next;
          });
        };

        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  Combo Director — Multi-Step Action Chains
                </h2>
                <p className="text-xs text-slate-400">
                  Configure skill sequences, per-step input windows, allowed follow-ups, and combo finishers
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const defaultSkill = config.skills[0]?.id ?? 'skill_slash';
                  const newCombo: ComboChainConfig = {
                    id: 'combo_' + Math.random().toString(36).slice(2, 6),
                    name: 'New Combo Chain',
                    triggerInput: 'KeyJ',
                    autoResetOnTimeout: true,
                    finisherCooldown: 0.75,
                    steps: [
                      {
                        stepIndex: 0,
                        skillId: defaultSkill,
                        clipId: clips[0]?.clipId ?? '',
                        inputWindowStart: 0.12,
                        inputWindowEnd: 0.75,
                        allowedNextSkillIds: [defaultSkill],
                        damageMultiplier: 1.0,
                        isFinisher: false,
                      },
                      {
                        stepIndex: 1,
                        skillId: config.skills[1]?.id ?? defaultSkill,
                        clipId: clips[0]?.clipId ?? '',
                        inputWindowStart: 0.15,
                        inputWindowEnd: 0.8,
                        allowedNextSkillIds: [],
                        damageMultiplier: 1.8,
                        isFinisher: true,
                      },
                    ],
                  };
                  onChange({ ...config, combos: [...combos, newCombo] });
                  setSelectedComboIdx(combos.length);
                }}
                className="flex items-center gap-1 whitespace-nowrap rounded bg-blue-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Combo
              </button>
            </div>

            {combos.length === 0 ? (
              <div className="rounded border border-slate-800 bg-[#0F172A] p-4 text-center text-xs text-slate-400">
                No combo chains defined yet. Click Add Combo to create a multi-step sequence.
              </div>
            ) : (
              <>
                <div className="flex flex-wrap gap-1.5">
                  {combos.map((c, idx) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedComboIdx(idx)}
                      className={`rounded border px-2.5 py-1 text-xs font-medium ${
                        idx === selectedComboIdx
                          ? 'border-blue-500 bg-blue-600/20 text-blue-200'
                          : 'border-slate-800 bg-[#0F172A] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {c.name} · {c.steps.length} steps
                    </button>
                  ))}
                </div>

                {activeCombo && (
                  <div className="space-y-4">
                    {/* Chain Settings */}
                    <div className="grid grid-cols-2 gap-2.5 rounded border border-slate-800 bg-[#0F172A] p-3">
                      <div>
                        <label className="mb-1 block text-slate-400">Combo Name</label>
                        <input
                          type="text"
                          value={activeCombo.name}
                          onChange={(e) => updateCombo({ name: e.target.value })}
                          className="w-full rounded border border-slate-700 bg-[#0B1120] px-2 py-1 text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-slate-400">Trigger Key</label>
                        <select
                          value={activeCombo.triggerInput}
                          onChange={(e) => updateCombo({ triggerInput: e.target.value })}
                          className="w-full rounded border border-slate-700 bg-[#0B1120] px-2 py-1 font-mono text-slate-100"
                        >
                          <option value="KeyJ">KeyJ (Attack)</option>
                          <option value="KeyF">KeyF (Action/Slash)</option>
                          <option value="Space">Space</option>
                          <option value="Digit1">Digit1 (Skill Slot 1)</option>
                          <option value="Digit2">Digit2 (Skill Slot 2)</option>
                          <option value="Digit3">Digit3 (Skill Slot 3)</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-slate-400">Finisher Cooldown (s)</label>
                        <input
                          type="number"
                          min={0}
                          max={10}
                          step={0.05}
                          value={activeCombo.finisherCooldown}
                          onChange={(e) =>
                            updateCombo({
                              finisherCooldown: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-full rounded border border-slate-700 bg-[#0B1120] px-2 py-1 font-mono tabular-nums text-slate-100"
                        />
                      </div>
                      <div className="flex items-end justify-between gap-2 pb-1">
                        <label className="flex items-center gap-2 text-xs text-slate-200">
                          <input
                            type="checkbox"
                            checked={activeCombo.autoResetOnTimeout}
                            onChange={(e) =>
                              updateCombo({ autoResetOnTimeout: e.target.checked })
                            }
                            className="accent-blue-500"
                          />
                          Auto-Reset on Window Timeout
                        </label>
                        {combos.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              onChange({
                                ...config,
                                combos: combos.filter((c) => c.id !== activeCombo.id),
                              });
                              setSelectedComboIdx(0);
                            }}
                            className="flex items-center gap-1 text-xs text-red-400 hover:text-red-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Interactive Input Window Sandbox */}
                    <div className="rounded border border-slate-800 bg-[#0B1120] p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Zap className="h-3.5 w-3.5 text-amber-400" />
                          <span className="font-semibold text-slate-200">
                            Live Input Window Sandbox
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => runComboSimTrigger(activeCombo.triggerInput)}
                            className="flex items-center gap-1 whitespace-nowrap rounded bg-amber-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-500"
                          >
                            <Play className="h-3 w-3" />
                            Trigger ({activeCombo.triggerInput})
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setComboSimRunning(false);
                              setComboSimState(createComboDirectorState());
                              setComboSimLog('Combo Director reset.');
                            }}
                            className="flex items-center gap-1 whitespace-nowrap rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] text-slate-300 hover:bg-slate-700"
                          >
                            <RotateCcw className="h-3 w-3" />
                            Reset
                          </button>
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400">
                        <span>
                          Step:{' '}
                          {comboSimState.activeComboId === activeCombo.id
                            ? `${comboSimState.currentStepIndex + 1} / ${activeCombo.steps.length}`
                            : 'Idle'}
                        </span>
                        <span>Elapsed: {comboSimState.stepElapsed.toFixed(2)}s</span>
                        <span>Cooldown: {comboSimState.finisherCooldownTimer.toFixed(2)}s</span>
                      </div>
                      <div className="text-[11px] text-sky-300">{comboSimLog}</div>
                    </div>

                    {/* Steps List */}
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-200">
                          Combo Steps ({activeCombo.steps.length})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const nextIdx = activeCombo.steps.length;
                            const defaultSkill = config.skills[0]?.id ?? 'skill_slash';
                            updateCombo({
                              steps: [
                                ...activeCombo.steps,
                                {
                                  stepIndex: nextIdx,
                                  skillId: defaultSkill,
                                  clipId: clips[0]?.clipId ?? '',
                                  inputWindowStart: 0.15,
                                  inputWindowEnd: 0.85,
                                  allowedNextSkillIds: [],
                                  damageMultiplier: Number((1 + nextIdx * 0.25).toFixed(2)),
                                  isFinisher: false,
                                },
                              ],
                            });
                          }}
                          className="flex items-center gap-1 whitespace-nowrap rounded border border-slate-700 bg-[#0F172A] px-2 py-1 text-[11px] font-medium text-slate-200 hover:border-blue-500"
                        >
                          <Plus className="h-3 w-3" />
                          Add Step
                        </button>
                      </div>

                      {activeCombo.steps.map((step, sIdx) => {
                        const maxWindowBar = Math.max(1.5, step.inputWindowEnd + 0.25);
                        const startPct = Math.min(100, (step.inputWindowStart / maxWindowBar) * 100);
                        const widthPct = Math.max(
                          3,
                          Math.min(
                            100 - startPct,
                            ((step.inputWindowEnd - step.inputWindowStart) / maxWindowBar) * 100
                          )
                        );
                        const isSimCurrent =
                          comboSimState.activeComboId === activeCombo.id &&
                          comboSimState.currentStepIndex === sIdx;

                        return (
                          <div
                            key={`${activeCombo.id}_step_${sIdx}`}
                            className={`rounded border p-3 space-y-2.5 ${
                              isSimCurrent
                                ? 'border-amber-500 bg-amber-950/20'
                                : 'border-slate-800 bg-[#0F172A]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-xs font-bold tabular-nums text-sky-300">
                                  STEP {sIdx + 1}
                                </span>
                                {step.isFinisher && (
                                  <span className="rounded bg-rose-900/50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300 border border-rose-700/50">
                                    FINISHER
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    runComboSimTrigger(activeCombo.triggerInput, step.skillId)
                                  }
                                  className="rounded border border-slate-700 bg-[#0B1120] px-2 py-0.5 text-[10px] text-amber-300 hover:border-amber-500"
                                  title="Test triggering this skill in the sandbox"
                                >
                                  Test Skill
                                </button>
                                <button
                                  type="button"
                                  disabled={sIdx === 0}
                                  onClick={() => moveStep(sIdx, -1)}
                                  className="rounded border border-slate-700 p-1 text-slate-300 disabled:opacity-30"
                                >
                                  <ArrowUp className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={sIdx === activeCombo.steps.length - 1}
                                  onClick={() => moveStep(sIdx, 1)}
                                  className="rounded border border-slate-700 p-1 text-slate-300 disabled:opacity-30"
                                >
                                  <ArrowDown className="h-3 w-3" />
                                </button>
                                {activeCombo.steps.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateCombo({
                                        steps: activeCombo.steps
                                          .filter((_, i) => i !== sIdx)
                                          .map((st, idx) => ({ ...st, stepIndex: idx })),
                                      })
                                    }
                                    className="rounded border border-slate-700 p-1 text-red-400 hover:bg-red-950/40"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-2.5">
                              <div>
                                <label className="mb-1 block text-slate-400">Skill</label>
                                <select
                                  value={step.skillId}
                                  onChange={(e) => updateStep(sIdx, { skillId: e.target.value })}
                                  className="w-full rounded border border-slate-700 bg-[#0B1120] px-2 py-1 text-slate-100"
                                >
                                  {config.skills.map((s) => (
                                    <option key={s.id} value={s.id}>
                                      {s.name} ({s.id})
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label className="mb-1 block text-slate-400">Animation Clip</label>
                                <select
                                  value={step.clipId ?? ''}
                                  onChange={(e) => updateStep(sIdx, { clipId: e.target.value })}
                                  className="w-full rounded border border-slate-700 bg-[#0B1120] px-2 py-1 text-slate-100"
                                >
                                  <option value="">(Use Skill Default)</option>
                                  {clips.map((c) => (
                                    <option key={c.clipId} value={c.clipId}>
                                      {c.name} ({c.clipId})
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>

                            <div className="grid grid-cols-4 gap-2">
                              <div>
                                <label className="mb-1 block text-slate-400">Window Start (s)</label>
                                <input
                                  type="number"
                                  min={0}
                                  max={10}
                                  step={0.05}
                                  value={step.inputWindowStart}
                                  onChange={(e) => {
                                    const val = Math.max(0, Number(e.target.value) || 0);
                                    updateStep(sIdx, {
                                      inputWindowStart: val,
                                      inputWindowEnd: Math.max(val, step.inputWindowEnd),
                                    });
                                  }}
                                  className="w-full rounded border border-slate-700 bg-[#0B1120] px-2 py-1 font-mono tabular-nums text-slate-100"
                                />
                              </div>
                              <div>
                                <label className="mb-1 block text-slate-400">Window End (s)</label>
                                <input
                                  type="number"
                                  min={0}
                                  max={10}
                                  step={0.05}
                                  value={step.inputWindowEnd}
                                  onChange={(e) => {
                                    const val = Math.max(
                                      step.inputWindowStart,
                                      Number(e.target.value) || 0
                                    );
                                    updateStep(sIdx, { inputWindowEnd: val });
                                  }}
                                  className="w-full rounded border border-slate-700 bg-[#0B1120] px-2 py-1 font-mono tabular-nums text-slate-100"
                                />
                              </div>
                              <div>
                                <label className="mb-1 block text-slate-400">Damage Mult</label>
                                <input
                                  type="number"
                                  min={0.1}
                                  max={10}
                                  step={0.05}
                                  value={step.damageMultiplier}
                                  onChange={(e) =>
                                    updateStep(sIdx, {
                                      damageMultiplier: Math.max(0.1, Number(e.target.value) || 1),
                                    })
                                  }
                                  className="w-full rounded border border-slate-700 bg-[#0B1120] px-2 py-1 font-mono tabular-nums text-slate-100"
                                />
                              </div>
                              <div className="flex items-end pb-1.5">
                                <label className="flex items-center gap-1.5 text-slate-200">
                                  <input
                                    type="checkbox"
                                    checked={step.isFinisher}
                                    onChange={(e) =>
                                      updateStep(sIdx, {
                                        isFinisher: e.target.checked,
                                        allowedNextSkillIds: e.target.checked
                                          ? []
                                          : step.allowedNextSkillIds,
                                      })
                                    }
                                    className="accent-rose-500"
                                  />
                                  Is Finisher
                                </label>
                              </div>
                            </div>

                            {/* Input Window Bar */}
                            <div className="space-y-1">
                              <div className="relative h-2.5 w-full overflow-hidden rounded bg-[#080D1A] border border-slate-800">
                                <div
                                  className="absolute top-0 bottom-0 bg-emerald-500/50 border-x border-emerald-400"
                                  style={{ left: `${startPct}%`, width: `${widthPct}%` }}
                                />
                                {isSimCurrent && (
                                  <div
                                    className="absolute top-0 bottom-0 w-0.5 bg-amber-400"
                                    style={{
                                      left: `${Math.min(
                                        99,
                                        (comboSimState.stepElapsed / maxWindowBar) * 100
                                      )}%`,
                                    }}
                                  />
                                )}
                              </div>
                            </div>

                            {!step.isFinisher && (
                              <div>
                                <label className="mb-1 block text-slate-400">
                                  Allowed Next Skills (Empty = Any Next Skill)
                                </label>
                                <div className="flex flex-wrap gap-2">
                                  {config.skills.map((skOpt) => {
                                    const checked = step.allowedNextSkillIds.includes(skOpt.id);
                                    return (
                                      <label
                                        key={skOpt.id}
                                        className="flex items-center gap-1.5 rounded border border-slate-800 bg-[#0B1120] px-2 py-1 text-[11px] text-slate-300"
                                      >
                                        <input
                                          type="checkbox"
                                          checked={checked}
                                          onChange={(e) => {
                                            const nextAllowed = e.target.checked
                                              ? [...step.allowedNextSkillIds, skOpt.id]
                                              : step.allowedNextSkillIds.filter(
                                                  (id) => id !== skOpt.id
                                                );
                                            updateStep(sIdx, {
                                              allowedNextSkillIds: nextAllowed,
                                            });
                                          }}
                                          className="accent-blue-500"
                                        />
                                        {skOpt.name}
                                      </label>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        );
      }

      case 'quest': {
        const q = config.quests[selectedQuestIdx] ?? config.quests[0];
        const updateQuest = (patch: Partial<typeof q>) => {
          onChange({
            ...config,
            quests: config.quests.map((item, i) =>
              i === selectedQuestIdx ? { ...item, ...patch } : item
            ),
          });
        };
        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  Quest Menu — Mission & Objective Tracker
                </h2>
                <p className="text-xs text-slate-400">
                  Manage active/completed quests and objectives displayed to players
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onChange({
                    ...config,
                    quests: [
                      ...config.quests,
                      {
                        id: 'quest_' + Math.random().toString(36).slice(2, 6),
                        title: 'New Adventure Quest',
                        giver: 'Village Elder',
                        status: 'Active',
                        rewardGold: 100,
                        objectives: ['Explore the Forest Clearing'],
                        description: 'Investigate rumors beyond the ruins.',
                      },
                    ],
                  });
                  setSelectedQuestIdx(config.quests.length);
                }}
                className="flex items-center gap-1 rounded bg-blue-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Quest
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {config.quests.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedQuestIdx(idx)}
                  className={`rounded border px-2.5 py-1 text-xs font-medium ${
                    idx === selectedQuestIdx
                      ? 'border-blue-500 bg-blue-600/20 text-blue-200'
                      : 'border-slate-800 bg-[#0F172A] text-slate-400'
                  }`}
                >
                  {item.title}
                </button>
              ))}
            </div>

            {q && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-slate-400">Quest Title</label>
                    <input
                      type="text"
                      value={q.title}
                      onChange={(e) => updateQuest({ title: e.target.value })}
                      className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">Quest Giver</label>
                    <input
                      type="text"
                      value={q.giver}
                      onChange={(e) => updateQuest({ giver: e.target.value })}
                      className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 text-slate-100"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-slate-400">Status</label>
                    <select
                      value={q.status}
                      onChange={(e) =>
                        updateQuest({ status: e.target.value as 'Active' | 'Completed' })
                      }
                      className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 text-slate-100"
                    >
                      <option value="Active">Active</option>
                      <option value="Completed">Completed</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">Reward {terms.currencyUnit}</label>
                    <input
                      type="number"
                      min={0}
                      value={q.rewardGold}
                      onChange={(e) => updateQuest({ rewardGold: Math.max(0, Number(e.target.value) || 0) })}
                      className="w-full rounded border border-slate-700 bg-[#0F172A] px-2 py-1 font-mono tabular-nums"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Description</label>
                  <textarea
                    rows={2}
                    value={q.description}
                    onChange={(e) => updateQuest({ description: e.target.value })}
                    className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Objectives (one per line)</label>
                  <textarea
                    rows={3}
                    value={q.objectives.join('\n')}
                    onChange={(e) =>
                      updateQuest({
                        objectives: e.target.value
                          .split('\n')
                          .map((line) => line.trim())
                          .filter(Boolean),
                      })
                    }
                    className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-slate-100"
                  />
                </div>
              </div>
            )}
          </div>
        );
      }

      case 'status':
        return (
          <div className="space-y-4">
            <div className="border-b border-slate-800 pb-3">
              <h2 className="text-sm font-semibold text-slate-100">
                Status Menu — Attribute Panels & Resistances
              </h2>
              <p className="text-xs text-slate-400">
                Control which combat and equipment panels appear in the Status screen
              </p>
            </div>

            <div className="space-y-2">
              <label className="flex items-center gap-2 text-slate-200">
                <input
                  type="checkbox"
                  checked={config.statusDisplay.showEquipment}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      statusDisplay: { ...config.statusDisplay, showEquipment: e.target.checked },
                    })
                  }
                  className="accent-blue-500"
                />
                Show Equipped Weapon & Armor
              </label>
              <label className="flex items-center gap-2 text-slate-200">
                <input
                  type="checkbox"
                  checked={config.statusDisplay.showElementalRates}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      statusDisplay: {
                        ...config.statusDisplay,
                        showElementalRates: e.target.checked,
                      },
                    })
                  }
                  className="accent-blue-500"
                />
                Show Elemental Resistance Rates
              </label>
              <label className="flex items-center gap-2 text-slate-200">
                <input
                  type="checkbox"
                  checked={config.statusDisplay.showPlaytime}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      statusDisplay: { ...config.statusDisplay, showPlaytime: e.target.checked },
                    })
                  }
                  className="accent-blue-500"
                />
                Show Playtime & Gold Summary
              </label>
            </div>

            <div className="border-t border-slate-800 pt-3">
              <div className="mb-2 text-xs font-semibold text-slate-200">
                Default Elemental Rates (%)
              </div>
              <div className="space-y-2">
                {Object.entries(config.statusDisplay.resistances).map(([el, val]) => (
                  <div key={el} className="flex items-center gap-2">
                    <span className="w-28 text-slate-300">{el}</span>
                    <input
                      type="number"
                      value={val}
                      onChange={(e) =>
                        onChange({
                          ...config,
                          statusDisplay: {
                            ...config.statusDisplay,
                            resistances: {
                              ...config.statusDisplay.resistances,
                              [el]: Number(e.target.value) || 0,
                            },
                          },
                        })
                      }
                      className="w-24 rounded border border-slate-700 bg-[#0F172A] px-2 py-1 font-mono tabular-nums"
                    />
                    <span className="text-slate-400">%</span>
                  </div>
                ))}
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={newResistanceKey}
                    onChange={(e) => setNewResistanceKey(e.target.value)}
                    placeholder="New element..."
                    className="rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1 text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newResistanceKey.trim()) return;
                      onChange({
                        ...config,
                        statusDisplay: {
                          ...config.statusDisplay,
                          resistances: {
                            ...config.statusDisplay.resistances,
                            [newResistanceKey.trim()]: 100,
                          },
                        },
                      });
                      setNewResistanceKey('');
                    }}
                    className="rounded bg-blue-600 px-3 py-1 text-xs font-medium text-white hover:bg-blue-500"
                  >
                    Add Element
                  </button>
                </div>
              </div>
            </div>
          </div>
        );

      case 'save':
      case 'load':
        return (
          <div className="space-y-4">
            <div className="border-b border-slate-800 pb-3">
              <h2 className="text-sm font-semibold text-slate-100">
                Save & Load System Configuration
              </h2>
              <p className="text-xs text-slate-400">
                Players can save progress in Playtest and resume from Title Screen → Load Game
              </p>
            </div>

            <div>
              <label className="mb-1 block text-slate-400">
                Maximum Save Slots ({config.saveConfig.maxSlots})
              </label>
              <input
                type="range"
                min={2}
                max={8}
                value={config.saveConfig.maxSlots}
                onChange={(e) =>
                  onChange({
                    ...config,
                    saveConfig: { ...config.saveConfig, maxSlots: Number(e.target.value) },
                  })
                }
                className="w-full accent-blue-500"
              />
            </div>

            <div className="space-y-2">
              <label className="flex items-center gap-2 text-slate-200">
                <input
                  type="checkbox"
                  checked={config.saveConfig.allowAutoSave}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      saveConfig: { ...config.saveConfig, allowAutoSave: e.target.checked },
                    })
                  }
                  className="accent-blue-500"
                />
                Enable Auto-Save Metadata
              </label>
              <label className="flex items-center gap-2 text-slate-200">
                <input
                  type="checkbox"
                  checked={config.saveConfig.showLocationPreview}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      saveConfig: {
                        ...config.saveConfig,
                        showLocationPreview: e.target.checked,
                      },
                    })
                  }
                  className="accent-blue-500"
                />
                Show Map Name & Level on Save Slots
              </label>
              <label className="flex items-center gap-2 text-slate-200">
                <input
                  type="checkbox"
                  checked={config.saveConfig.showPlaytime}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      saveConfig: { ...config.saveConfig, showPlaytime: e.target.checked },
                    })
                  }
                  className="accent-blue-500"
                />
                Show Playtime Timestamp on Save Slots
              </label>
            </div>
          </div>
        );

      case 'setting':
        return (
          <div className="space-y-4">
            <div className="border-b border-slate-800 pb-3">
              <h2 className="text-sm font-semibold text-slate-100">
                Setting Menu — Player Options
              </h2>
              <p className="text-xs text-slate-400">
                Choose which runtime controls players can adjust inside the Setting menu
              </p>
            </div>

            <div className="space-y-2">
              {(
                [
                  ['allowBgmSlider', 'Allow BGM Volume Slider'],
                  ['allowSfxSlider', 'Allow SFX Volume Slider'],
                  ['allowTextSpeed', 'Allow Dialogue Typewriter Speed Selector'],
                  ['allowHudToggle', 'Allow HUD HP/Gold Visibility Toggle'],
                  ['allowReturnToTitle', 'Show "Return to Title Screen" Button'],
                ] as const
              ).map(([field, label]) => (
                <label key={field} className="flex items-center gap-2 text-slate-200">
                  <input
                    type="checkbox"
                    checked={config.settingsConfig[field]}
                    onChange={(e) =>
                      onChange({
                        ...config,
                        settingsConfig: {
                          ...config.settingsConfig,
                          [field]: e.target.checked,
                        },
                      })
                    }
                    className="accent-blue-500"
                  />
                  {label}
                </label>
              ))}
            </div>

            <div className="border-t border-slate-800 pt-3">
              <label className="mb-1.5 block text-slate-400">Default Typewriter Speed</label>
              <div className="grid grid-cols-3 gap-2">
                {(['Normal', 'Fast', 'Instant'] as const).map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() =>
                      onChange({
                        ...config,
                        settingsConfig: { ...config.settingsConfig, defaultTextSpeed: sp },
                      })
                    }
                    className={`rounded border px-3 py-1.5 text-xs font-medium ${
                      config.settingsConfig.defaultTextSpeed === sp
                        ? 'border-blue-500 bg-blue-600/20 text-blue-300'
                        : 'border-slate-700 bg-[#0F172A] text-slate-300'
                    }`}
                  >
                    {sp}
                  </button>
                ))}
              </div>
            </div>
          </div>
        );
    }
  };

  const previewMenuTab: GameMenuSectionId =
    section === 'start_game' || section === 'menu_layout' || section === 'hud'
      ? config.menuSections.find((s) => s.enabled)?.id ?? 'character'
      : section === 'combo_director' || section === 'formulas' || section === 'status_effects'
        ? 'skill'
        : section;

  return (
    <div className="flex flex-1 overflow-hidden bg-[#080D1A] text-xs">
      {/* Left Section Selector */}
      <aside className="w-56 shrink-0 overflow-y-auto border-r border-slate-800 bg-[#0F172A] p-3">
        <div className="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Title & Layout
        </div>
        <div className="space-y-1">
          {NAV_ITEMS.filter((i) => i.group === 'Title & Layout').map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id)}
              className={`flex w-full items-center gap-2 rounded px-2.5 py-2 text-left font-medium transition-colors ${
                section === id
                  ? 'bg-blue-600/20 text-blue-300 border border-blue-500/40'
                  : 'text-slate-300 hover:bg-slate-800/70'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          ))}
        </div>

        <div className="mb-2 mt-4 px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          In-Game Menu Pages
        </div>
        <div className="space-y-1">
          {NAV_ITEMS.filter((i) => i.group === 'In-Game Menu Pages').map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id)}
              className={`flex w-full items-center gap-2 rounded px-2.5 py-2 text-left font-medium transition-colors ${
                section === id
                  ? 'bg-blue-600/20 text-blue-300 border border-blue-500/40'
                  : 'text-slate-300 hover:bg-slate-800/70'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => setSection('load')}
            className={`flex w-full items-center gap-2 rounded px-2.5 py-2 text-left font-medium transition-colors ${
              section === 'load'
                ? 'bg-blue-600/20 text-blue-300 border border-blue-500/40'
                : 'text-slate-300 hover:bg-slate-800/70'
            }`}
          >
            <FolderOpen className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Load</span>
          </button>
        </div>

        <div className="mb-2 mt-4 px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Combat & Combo
        </div>
        <div className="space-y-1">
          {NAV_ITEMS.filter((i) => i.group === 'Combat & Combo').map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id)}
              className={`flex w-full items-center gap-2 rounded px-2.5 py-2 text-left font-medium transition-colors ${
                section === id
                  ? 'bg-blue-600/20 text-blue-300 border border-blue-500/40'
                  : 'text-slate-300 hover:bg-slate-800/70'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          ))}
        </div>
      </aside>

      {section === 'hud' ? (
        <HudDesignerPanel
          gameSystem={config}
          systemUi={systemUi}
          terms={terms}
          sprites={sprites}
          onChangeGameSystem={onChange}
        />
      ) : (
        <>
          {/* Center Editor */}
          <main className="flex-1 overflow-y-auto p-6">
            <div className="mx-auto max-w-2xl rounded-lg border border-slate-800 bg-[#131B2E] p-5">
              {renderCenterEditor()}
            </div>
          </main>

          {/* Right Interactive Preview */}
          <aside className="hidden w-[440px] shrink-0 flex-col border-l border-slate-800 bg-[#0B1120] p-4 xl:flex">
        <div className="mb-2 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-slate-100">
              {section === 'start_game'
                ? 'Live Start Game Preview'
                : 'Live In-Game Menu Preview'}
            </div>
            <div className="text-[11px] text-slate-400">
              Interactive preview matches exact Playtest UI
            </div>
          </div>
          <span className="font-mono text-[10px] text-slate-400">
            {section === 'start_game' ? config.startScreen.layout : config.menuLayout}
          </span>
        </div>

        <div className="relative flex-1 overflow-hidden rounded-lg border border-slate-800 bg-[#080D1A]">
          {section === 'start_game' ? (
            <StartScreenOverlay
              compact
              gameSystem={config}
              hasAnySave={previewSampleSlots.some(Boolean)}
              onStartNewGame={() => {}}
              onOpenContinue={() => setSection('load')}
              onOpenSettings={() => setSection('setting')}
              onExitGame={() => {}}
            />
          ) : (
            <InGameMenuOverlay
              key={previewMenuTab}
              gameSystem={config}
              systemUi={systemUi}
              terms={terms}
              sprites={sprites}
              initialSection={previewMenuTab}
              liveHp={config.characters[0]?.hp ?? systemUi.startingHp}
              liveMaxHp={config.characters[0]?.maxHp ?? systemUi.startingHp}
              liveMp={config.characters[0]?.mp ?? 45}
              liveMaxMp={config.characters[0]?.maxMp ?? 45}
              liveGold={systemUi.startingGold}
              liveMapName="Forest Clearing"
              playSeconds={184}
              inventory={config.startingItems}
              database={database}
              quests={config.quests}
              saveSlots={previewSampleSlots}
              onSaveSlot={(slotIdx) => {
                setPreviewSampleSlots((prev) => {
                  const next = [...prev];
                  next[slotIdx] = {
                    slotIndex: slotIdx,
                    savedAt: new Date().toISOString(),
                    mapId: 'map_01',
                    mapName: 'Forest Clearing',
                    playerX: 160,
                    playerY: 192,
                    hp: config.characters[0]?.hp ?? systemUi.startingHp,
                    mp: config.characters[0]?.mp ?? 45,
                    gold: systemUi.startingGold,
                    level: config.characters[0]?.level ?? 5,
                    playSeconds: 184,
                    inventory: config.startingItems,
                    quests: config.quests,
                    globalSwitches: {},
                    globalVars: {},
                  };
                  return next;
                });
              }}
              onUpdateSystemUi={(patch) => onUpdateSystemUi({ ...systemUi, ...patch })}
              onClose={() => {}}
            />
          )}
          </div>
        </aside>
        </>
      )}
    </div>
  );
};
