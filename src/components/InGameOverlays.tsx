import React, { useEffect, useRef, useState } from 'react';
import {
  Users,
  Backpack,
  Hammer,
  Shield,
  ArrowUp,
  Sparkles,
  ScrollText,
  BarChart3,
  Save,
  FolderOpen,
  Settings,
  X,
  Volume2,
  Play,
  RotateCcw,
  CheckCircle2,
  Circle,
} from 'lucide-react';
import {
  ActiveStatusInstance,
  CustomDatabaseData,
  EquipmentStatKey,
  GameCharacterConfig,
  GameItemEntry,
  GameMenuSectionId,
  GameQuestEntry,
  GameSystemConfig,
  HudConfig,
  HudWidgetId,
  RuntimeSaveSlot,
  Sprite2DAsset,
  SystemUiConfig,
  TermTypeConfig,
} from '../types/engine';
import { IconGlyph } from './DatabaseModal';
import {
  CRAFTING_STATIONS,
  getCraftingReadiness,
  resolveCraftableItemCatalog,
  resolveCraftingRecipeCatalog,
} from '../utils/craftingSystem';
import {
  EQUIPMENT_STAT_LABELS,
  evaluateEquipmentEffectiveStats,
  formatEquipmentDisplayName,
  getEnchantPreview,
  getEquipmentGlowStyle,
  resolveCharacterCombatProfile,
} from '../utils/equipmentSystem';

const MENU_ICON_MAP: Record<GameMenuSectionId, React.ComponentType<{ className?: string }>> = {
  character: Users,
  equipment: Shield,
  item: Backpack,
  crafting: Hammer,
  skill: Sparkles,
  quest: ScrollText,
  status: BarChart3,
  save: Save,
  load: FolderOpen,
  setting: Settings,
};

function SpriteMiniPreview({
  sprite,
  size = 44,
}: {
  sprite?: Sprite2DAsset;
  size?: number;
}) {
  if (!sprite || sprite.pixels.length === 0) {
    return (
      <div
        style={{ width: size, height: size }}
        className="flex shrink-0 items-center justify-center rounded border border-slate-700 bg-slate-900 text-xs font-bold text-slate-400"
      >
        ?
      </div>
    );
  }
  const cell = size / sprite.width;
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="shrink-0 rounded border border-slate-700 bg-slate-950"
    >
      {sprite.pixels.map((col, idx) => {
        if (!col) return null;
        const c = idx % sprite.width;
        const r = Math.floor(idx / sprite.width);
        return (
          <rect
            key={idx}
            x={c * cell}
            y={r * cell}
            width={Math.ceil(cell)}
            height={Math.ceil(cell)}
            fill={col}
          />
        );
      })}
    </svg>
  );
}

interface StartScreenOverlayProps {
  gameSystem: GameSystemConfig;
  hasAnySave: boolean;
  onStartNewGame: () => void;
  onOpenContinue: () => void;
  onOpenSettings: () => void;
  onExitGame: () => void;
  compact?: boolean;
}

export const StartScreenOverlay: React.FC<StartScreenOverlayProps> = ({
  gameSystem,
  hasAnySave,
  onStartNewGame,
  onOpenContinue,
  onOpenSettings,
  onExitGame,
  compact = false,
}) => {
  const s = gameSystem.startScreen;
  const enabledButtons = s.buttons.filter((b) => b.enabled);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [s.backgroundImageUrl]);

  const handleAction = (id: 'new_game' | 'continue' | 'setting' | 'exit') => {
    if (id === 'new_game') onStartNewGame();
    else if (id === 'continue') onOpenContinue();
    else if (id === 'setting') onOpenSettings();
    else onExitGame();
  };

  const backdropAlpha = Math.max(0.15, Math.min(1, s.backdropOpacity ?? 0.72));

  return (
    <div
      style={{
        background: `linear-gradient(160deg, ${s.bgTopColor} 0%, ${s.bgBottomColor} 100%)`,
      }}
      className="absolute inset-0 z-20 flex flex-col justify-between overflow-hidden p-6 select-none"
    >
      {s.backgroundImageUrl && !imgFailed && (
        <>
          <img
            src={s.backgroundImageUrl}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            style={{ opacity: backdropAlpha }}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          />
          <div
            aria-hidden="true"
            style={{
              background: `linear-gradient(180deg, ${s.bgTopColor}cc 0%, ${s.bgTopColor}66 45%, ${s.bgBottomColor}e6 100%)`,
            }}
            className="pointer-events-none absolute inset-0"
          />
        </>
      )}

      {s.showGridBackdrop && (
        <div
          aria-hidden="true"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.04) 1px, transparent 1px)',
            backgroundSize: '32px 32px',
          }}
          className="pointer-events-none absolute inset-0"
        />
      )}

      <div className="relative z-10 flex items-center justify-between text-[11px] text-slate-300 drop-shadow">
        <span className="font-mono">{gameSystem.characters[0]?.name ?? 'Hero'} · Lv.{gameSystem.characters[0]?.level ?? 1}</span>
        <span>{gameSystem.menuKey} Menu</span>
      </div>

      <div
        className={`relative z-10 flex flex-1 flex-col justify-center ${
          s.layout === 'LeftAligned'
            ? 'items-start pl-6 text-left'
            : s.layout === 'ClassicBottomBox'
              ? 'items-center justify-end pb-4 text-center'
              : 'items-center text-center'
        }`}
      >
        <div className={s.layout === 'ClassicBottomBox' ? 'mb-6' : 'mb-7'}>
          {typeof s.emblemIconIndex === 'number' && s.emblemIconIndex >= 0 && (
            <div
              className={`mb-2.5 flex ${
                s.layout === 'LeftAligned' ? 'justify-start' : 'justify-center'
              }`}
            >
              <div className="rounded-lg border border-slate-700/80 bg-slate-950/75 p-1.5 shadow-lg">
                <IconGlyph index={s.emblemIconIndex} size={compact ? 26 : 34} />
              </div>
            </div>
          )}
          <h1
            style={{ color: s.titleColor, textShadow: '0 2px 14px rgba(0,0,0,0.85)' }}
            className={`font-bold tracking-tight ${compact ? 'text-2xl' : 'text-4xl'}`}
          >
            {s.titleText}
          </h1>
          {s.subtitleText && (
            <p
              style={{ color: s.accentColor, textShadow: '0 1px 8px rgba(0,0,0,0.85)' }}
              className="mt-1.5 text-xs font-medium tracking-wide"
            >
              {s.subtitleText}
            </p>
          )}
        </div>

        <div
          style={{
            borderColor: gameSystem.menuBorderColor,
            backgroundColor: `${gameSystem.menuBgColor}dd`,
          }}
          className={`w-full rounded-md border p-2.5 shadow-2xl ${
            s.layout === 'ClassicBottomBox' ? 'max-w-md grid grid-cols-2 gap-2' : 'max-w-xs space-y-1.5'
          }`}
        >
          {enabledButtons.map((btn, idx) => {
            const disabled = btn.id === 'continue' && !hasAnySave;
            return (
              <button
                key={btn.id}
                type="button"
                disabled={disabled}
                onClick={() => handleAction(btn.id)}
                style={
                  idx === 0
                    ? { backgroundColor: s.accentColor, color: '#080D1A' }
                    : undefined
                }
                className={`flex w-full items-center justify-between rounded px-3.5 py-2 text-xs font-semibold transition-colors ${
                  idx === 0
                    ? 'hover:opacity-90'
                    : 'bg-slate-900/80 text-slate-100 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40'
                }`}
              >
                <span className="flex items-center gap-2">
                  {idx === 0 && <Play className="h-3 w-3 fill-current" />}
                  {btn.label}
                </span>
                {btn.id === 'continue' && !hasAnySave && (
                  <span className="text-[10px] font-normal opacity-75">Empty</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="relative z-10 text-center text-[11px] text-slate-400">
        {s.footerText}
      </div>
    </div>
  );
};

interface InGameMenuOverlayProps {
  gameSystem: GameSystemConfig;
  systemUi: SystemUiConfig;
  terms: TermTypeConfig['terms'];
  sprites: Sprite2DAsset[];
  initialSection?: GameMenuSectionId;
  restrictSection?: GameMenuSectionId | null;
  liveHp: number;
  liveMaxHp: number;
  liveMp: number;
  liveMaxMp: number;
  liveGold: number;
  liveMapName: string;
  playSeconds: number;
  inventory: GameItemEntry[];
  database?: CustomDatabaseData;
  craftingStationFilter?: string;
  quests: GameQuestEntry[];
  characters?: GameCharacterConfig[];
  saveSlots: (RuntimeSaveSlot | null)[];
  onUseItem?: (itemId: string) => void;
  onEquipItem?: (itemId: string, charIndex?: number) => { success: boolean; message: string } | void;
  onUnequipSlot?: (slot: 'weapon' | 'armor' | 'accessory', charIndex?: number) => void;
  onEnchantItem?: (
    target:
      | { kind: 'bag'; itemId: string }
      | { kind: 'equipped'; slot: 'weapon' | 'armor' | 'accessory'; charIndex: number },
    opts?: { useProtectionSeal?: boolean; useBlessedScroll?: boolean }
  ) => { success: boolean; message: string } | void;
  onCraftRecipe?: (recipeId: string) => { success: boolean; message: string } | void;
  onCastSkill?: (skillId: string) => void;
  onSaveSlot?: (slotIdx: number) => void;
  onLoadSlot?: (slotIdx: number) => void;
  onUpdateSystemUi?: (patch: Partial<SystemUiConfig>) => void;
  onTextSpeedChange?: (speed: 'Normal' | 'Fast' | 'Instant') => void;
  textSpeed?: 'Normal' | 'Fast' | 'Instant';
  onReturnToTitle?: () => void;
  onClose: () => void;
}

export const InGameMenuOverlay: React.FC<InGameMenuOverlayProps> = ({
  gameSystem,
  systemUi,
  terms,
  sprites,
  initialSection,
  restrictSection = null,
  liveHp,
  liveMaxHp,
  liveMp,
  liveMaxMp,
  liveGold,
  liveMapName,
  playSeconds,
  inventory,
  database,
  craftingStationFilter,
  quests,
  characters,
  saveSlots,
  onUseItem,
  onEquipItem,
  onUnequipSlot,
  onEnchantItem,
  onCraftRecipe,
  onCastSkill,
  onSaveSlot,
  onLoadSlot,
  onUpdateSystemUi,
  onTextSpeedChange,
  textSpeed = gameSystem.settingsConfig.defaultTextSpeed,
  onReturnToTitle,
  onClose,
}) => {
  const enabledTabs = gameSystem.menuSections.filter((m) => m.enabled);
  const defaultTab =
    restrictSection ??
    initialSection ??
    enabledTabs[0]?.id ??
    'character';
  const [activeSection, setActiveSection] = useState<GameMenuSectionId>(defaultTab);
  const [selectedCharIdx, setSelectedCharIdx] = useState(0);
  const [itemCategory, setItemCategory] = useState<'All' | 'Consumable' | 'Equipment' | 'KeyItem'>('All');
  const [stationFilter, setStationFilter] = useState<string>(
    craftingStationFilter && craftingStationFilter !== 'Any' ? craftingStationFilter : 'All'
  );
  const [useProtectionSeal, setUseProtectionSeal] = useState(false);
  const [useBlessedScroll, setUseBlessedScroll] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const partyCharacters = characters && characters.length > 0 ? characters : gameSystem.characters;
  const currentTab: GameMenuSectionId = restrictSection ?? activeSection;
  const selectedChar =
    partyCharacters[Math.min(selectedCharIdx, Math.max(0, partyCharacters.length - 1))];

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const notify = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback((cur) => (cur === msg ? null : cur)), 2500);
  };

  const renderSectionNav = () => {
    if (restrictSection) return null;
    if (gameSystem.menuLayout === 'TopBar') {
      return (
        <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-800 bg-slate-950/60 px-3 py-2">
          {enabledTabs.map((tab) => {
            const Icon = MENU_ICON_MAP[tab.id];
            const active = currentTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSection(tab.id)}
                style={active ? { borderColor: gameSystem.menuAccentColor, color: gameSystem.menuAccentColor } : undefined}
                className={`flex items-center gap-1.5 rounded border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-slate-900'
                    : 'border-transparent text-slate-300 hover:bg-slate-800/60'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      );
    }

    return (
      <div
        className={`flex w-44 shrink-0 flex-col justify-between bg-slate-950/65 p-2.5 ${
          gameSystem.menuLayout === 'SideRight' ? 'order-2 border-l border-slate-800' : 'border-r border-slate-800'
        }`}
      >
        <div className="space-y-1">
          {enabledTabs.map((tab) => {
            const Icon = MENU_ICON_MAP[tab.id];
            const active = currentTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSection(tab.id)}
                style={active ? { borderColor: gameSystem.menuAccentColor, color: gameSystem.menuAccentColor } : undefined}
                className={`flex w-full items-center gap-2 rounded border px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                  active
                    ? 'bg-slate-900'
                    : 'border-transparent text-slate-300 hover:bg-slate-800/70'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="space-y-1 border-t border-slate-800 pt-2 text-[11px] font-mono tabular-nums text-slate-300">
          <div className="flex justify-between">
            <span className="text-slate-400">{terms.currencyUnit}</span>
            <span className="text-amber-400">{liveGold}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Time</span>
            <span>{formatTime(playSeconds)}</span>
          </div>
          <div className="truncate text-[10px] text-slate-400">{liveMapName}</div>
        </div>
      </div>
    );
  };

  const renderContent = () => {
    switch (currentTab) {
      case 'character':
        return (
          <div className="space-y-3">
            {partyCharacters.length === 0 ? (
              <div className="rounded border border-slate-800 bg-slate-950/60 p-4 text-center text-slate-400">
                No characters configured yet.
              </div>
            ) : (
              partyCharacters.map((ch, idx) => {
                const hp = idx === 0 ? liveHp : ch.hp;
                const maxHp = idx === 0 ? liveMaxHp : ch.maxHp;
                const mp = idx === 0 ? liveMp : ch.mp;
                const maxMp = idx === 0 ? liveMaxMp : ch.maxMp;
                const exp = ch.exp ?? 0;
                const nextExp = ch.nextLevelExp ?? Math.max(100, ch.level * 100);
                const spr = sprites.find((s) => s.id === ch.spriteId);
                return (
                  <div
                    key={ch.id}
                    onClick={() => setSelectedCharIdx(idx)}
                    className={`cursor-pointer rounded border p-3 transition-colors ${
                      selectedCharIdx === idx
                        ? 'border-blue-500/80 bg-slate-900/90'
                        : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <SpriteMiniPreview sprite={spr} size={46} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="truncate font-semibold text-slate-100">
                            {ch.name}{' '}
                            <span className="text-[11px] font-normal text-slate-400">
                              · {ch.titleClass}
                            </span>
                          </div>
                          <span className="font-mono text-xs tabular-nums text-amber-300">
                            Lv.{ch.level} · EXP {exp}/{nextExp}
                          </span>
                        </div>
                        <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] font-mono tabular-nums">
                          <div>
                            <div className="mb-0.5 flex justify-between text-emerald-400">
                              <span>{terms.hpLabel}</span>
                              <span>
                                {hp}/{maxHp}
                              </span>
                            </div>
                            <div className="h-1.5 overflow-hidden rounded bg-slate-800">
                              <div
                                className="h-full bg-emerald-500"
                                style={{ width: `${Math.min(100, Math.round((hp / Math.max(1, maxHp)) * 100))}%` }}
                              />
                            </div>
                          </div>
                          <div>
                            <div className="mb-0.5 flex justify-between text-sky-400">
                              <span>MP</span>
                              <span>
                                {mp}/{maxMp}
                              </span>
                            </div>
                            <div className="h-1.5 overflow-hidden rounded bg-slate-800">
                              <div
                                className="h-full bg-sky-500"
                                style={{ width: `${Math.min(100, Math.round((mp / Math.max(1, maxMp)) * 100))}%` }}
                              />
                            </div>
                          </div>
                        </div>
                        <p className="mt-2 text-[11px] text-slate-400">{ch.bio}</p>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        );

      case 'item': {
        const filtered = inventory.filter(
          (i) => i.quantity > 0 && (itemCategory === 'All' || i.category === itemCategory)
        );
        return (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {(['All', 'Consumable', 'Equipment', 'KeyItem'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setItemCategory(cat)}
                    className={`rounded px-2.5 py-1 text-[11px] font-medium ${
                      itemCategory === cat
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              {!restrictSection && (
                <button
                  type="button"
                  onClick={() => setActiveSection('crafting')}
                  className="flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25"
                >
                  <Hammer className="h-3 w-3" />
                  Craft Items
                </button>
              )}
            </div>
            {filtered.length === 0 ? (
              <div className="rounded border border-slate-800 bg-slate-950/60 p-4 text-center text-slate-400">
                Bag is empty in this category.
              </div>
            ) : (
              <div className="space-y-1.5">
                {filtered.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded border border-slate-800 bg-slate-950/70 px-3 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-slate-100">{item.name}</span>
                        <span className="text-[10px] text-slate-400">· {item.category}</span>
                      </div>
                      <div className="text-[11px] text-slate-400">{item.description}</div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-xs tabular-nums text-amber-300">
                        x{item.quantity}
                      </span>
                      {item.category === 'Consumable' && onUseItem && (
                        <button
                          type="button"
                          onClick={() => {
                            onUseItem(item.id);
                            notify(`Used ${item.name}`);
                          }}
                          className="rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500"
                        >
                          Use
                        </button>
                      )}
                      {item.category === 'Equipment' && onEquipItem && (
                        <button
                          type="button"
                          onClick={() => {
                            const res = onEquipItem(item.id, selectedCharIdx);
                            notify(
                              res && typeof res === 'object' && 'message' in res
                                ? res.message
                                : `Equipped ${item.name}`
                            );
                          }}
                          className="rounded bg-sky-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-sky-500"
                        >
                          Equip
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      }

      case 'equipment': {
        const gearBag = inventory.filter((i) => i.quantity > 0 && i.category === 'Equipment');
        const effectiveProfile = selectedChar ? resolveCharacterCombatProfile(selectedChar) : null;
        const slotsMeta: {
          key: 'weapon' | 'armor' | 'accessory';
          label: string;
          legacyName: string;
        }[] = [
          { key: 'weapon', label: 'Weapon', legacyName: selectedChar?.weaponName ?? 'None' },
          { key: 'armor', label: 'Armor', legacyName: selectedChar?.armorName ?? 'None' },
          { key: 'accessory', label: 'Accessory', legacyName: selectedChar?.accessoryName ?? 'None' },
        ];

        return (
          <div className="space-y-3">
            {/* Character Switcher & Total Effective Combat Profile */}
            {selectedChar && effectiveProfile && (
              <div className="rounded border border-slate-800 bg-slate-950/75 p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-slate-100">
                      {selectedChar.name} · Gear &amp; +15 Enchant Anvil
                    </div>
                    <div className="font-mono text-[10px] tabular-nums text-slate-400">
                      ATK {effectiveProfile.atk} · DEF {effectiveProfile.def} · MAT {effectiveProfile.mat} · Crit +{effectiveProfile.critChanceBonus}% · Lifesteal {effectiveProfile.lifeStealPercent}%
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] tabular-nums text-amber-300">
                      {terms.currencyUnit}: {liveGold}
                    </span>
                    {partyCharacters.length > 1 && (
                      <div className="flex gap-1">
                        {partyCharacters.map((c, idx) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => setSelectedCharIdx(idx)}
                            className={`rounded px-2 py-0.5 text-[10px] ${
                              idx === selectedCharIdx
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-900 text-slate-400'
                            }`}
                          >
                            {c.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 border-t border-slate-800/80 pt-2 text-[11px] text-slate-300">
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={useProtectionSeal}
                      onChange={(e) => setUseProtectionSeal(e.target.checked)}
                    />
                    Protection Seal (Safe from Drop/Break)
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={useBlessedScroll}
                      onChange={(e) => setUseBlessedScroll(e.target.checked)}
                    />
                    Blessed Scroll (+12% / +2 Jump)
                  </label>
                </div>
              </div>
            )}

            {/* Equipped Slots */}
            {selectedChar && (
              <div className="space-y-2">
                {slotsMeta.map(({ key, label, legacyName }) => {
                  const eq = selectedChar.equippedGear?.[key];
                  const evalStats = eq ? evaluateEquipmentEffectiveStats(eq) : null;
                  const glow = eq ? getEquipmentGlowStyle(eq) : null;
                  const preview = eq
                    ? getEnchantPreview(eq, { useProtectionSeal, useBlessedScroll })
                    : null;
                  return (
                    <div
                      key={key}
                      className="rounded border border-slate-800 bg-slate-950/75 p-2.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="text-[10px] uppercase tracking-wide text-slate-500">
                            {label}
                          </div>
                          {eq && glow ? (
                            <div className="truncate font-semibold" style={{ color: glow.hex }}>
                              {formatEquipmentDisplayName(eq)}{' '}
                              <span className="font-mono text-[10px] font-normal text-slate-400">
                                · {eq.rarity} · {eq.gradePercent}% · {eq.ruleset.replace('_', ' ')}
                              </span>
                            </div>
                          ) : (
                            <div className="truncate text-xs text-slate-300">
                              {legacyName !== 'None' ? legacyName : 'Empty Slot'}
                            </div>
                          )}
                        </div>
                        {eq && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            {onEnchantItem && preview && (
                              <button
                                type="button"
                                disabled={!preview.canAttempt || liveGold < preview.goldCost}
                                onClick={() => {
                                  const res = onEnchantItem(
                                    { kind: 'equipped', slot: key, charIndex: selectedCharIdx },
                                    { useProtectionSeal, useBlessedScroll }
                                  );
                                  if (res && 'message' in res) notify(res.message);
                                }}
                                className="flex items-center gap-1 rounded bg-amber-600 px-2 py-1 text-[10px] font-semibold text-white hover:bg-amber-500 disabled:opacity-40"
                              >
                                <ArrowUp className="h-3 w-3" />
                                {preview.canAttempt
                                  ? `+1 (${preview.successPercent}% · ${preview.goldCost}G)`
                                  : 'MAX'}
                              </button>
                            )}
                            {onUnequipSlot && (
                              <button
                                type="button"
                                onClick={() => {
                                  onUnequipSlot(key, selectedCharIdx);
                                  notify(`Unequipped ${label}`);
                                }}
                                className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[10px] text-slate-300 hover:bg-slate-800"
                              >
                                Unequip
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {eq && evalStats && (
                        <div className="flex flex-wrap gap-1 font-mono text-[10px] tabular-nums">
                          {(Object.entries(evalStats.stats) as [EquipmentStatKey, number][]).map(
                            ([sk, sv]) =>
                              sv ? (
                                <span
                                  key={sk}
                                  className="rounded border border-slate-800 bg-slate-900 px-1.5 py-0.5 text-emerald-300"
                                >
                                  {EQUIPMENT_STAT_LABELS[sk]} +{sv}
                                </span>
                              ) : null
                          )}
                          {evalStats.onHitStatuses.map((st, idx) => (
                            <span
                              key={idx}
                              className="rounded border border-violet-500/40 bg-violet-500/15 px-1.5 py-0.5 text-violet-200"
                            >
                              {st.statusId.replace(/^status_/, '').toUpperCase()} {st.chancePercent}%
                            </span>
                          ))}
                          {preview && preview.canAttempt && (
                            <span className="text-slate-400">
                              Risk: {preview.failOutcomeLabel}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Bag Equipment */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-300">
                Equipment in Bag ({gearBag.length})
              </div>
              {gearBag.length === 0 ? (
                <div className="rounded border border-slate-800 bg-slate-950/60 p-3 text-center text-[11px] text-slate-400">
                  No unequipped gear in bag. Defeat monsters, craft gear, or trigger equipment events.
                </div>
              ) : (
                gearBag.map((item) => {
                  const eq = item.equipmentData;
                  const glow = eq ? getEquipmentGlowStyle(eq) : null;
                  const preview = eq
                    ? getEnchantPreview(eq, { useProtectionSeal, useBlessedScroll })
                    : null;
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 rounded border border-slate-800 bg-slate-950/70 px-3 py-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div
                          className="truncate text-xs font-semibold"
                          style={{ color: glow?.hex ?? '#f1f5f9' }}
                        >
                          {eq ? formatEquipmentDisplayName(eq) : item.name}
                        </div>
                        <div className="truncate text-[10px] text-slate-400">
                          {item.description}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {eq && onEnchantItem && preview && (
                          <button
                            type="button"
                            disabled={!preview.canAttempt || liveGold < preview.goldCost}
                            onClick={() => {
                              const res = onEnchantItem(
                                { kind: 'bag', itemId: item.id },
                                { useProtectionSeal, useBlessedScroll }
                              );
                              if (res && 'message' in res) notify(res.message);
                            }}
                            className="rounded border border-amber-500/40 bg-amber-500/15 px-2 py-1 text-[10px] font-semibold text-amber-200 hover:bg-amber-500/25 disabled:opacity-40"
                          >
                            {preview.canAttempt ? `+1 (${preview.successPercent}%)` : 'MAX'}
                          </button>
                        )}
                        {onEquipItem && (
                          <button
                            type="button"
                            onClick={() => {
                              const res = onEquipItem(item.id, selectedCharIdx);
                              notify(
                                res && typeof res === 'object' && 'message' in res
                                  ? res.message
                                  : `Equipped ${item.name}`
                              );
                            }}
                            className="rounded bg-sky-600 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-sky-500"
                          >
                            Equip
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      }

      case 'crafting': {
        const allRecipes = resolveCraftingRecipeCatalog(gameSystem, database).filter(
          (r) => r.unlockedByDefault !== false
        );
        const itemCatalog = resolveCraftableItemCatalog(gameSystem, database, inventory);
        const visibleRecipes = allRecipes.filter(
          (r) =>
            stationFilter === 'All' ||
            r.station === 'Any' ||
            r.station.toLowerCase() === stationFilter.toLowerCase()
        );
        const stationTabs = ['All', ...CRAFTING_STATIONS.filter((s) => s !== 'Any')];

        return (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                {stationTabs.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStationFilter(st)}
                    className={`rounded px-2 py-1 text-[10px] font-medium ${
                      stationFilter === st
                        ? 'bg-amber-600 text-white'
                        : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
              <span className="font-mono text-[11px] text-amber-300">
                {terms.currencyUnit}: {liveGold}
              </span>
            </div>

            {visibleRecipes.length === 0 ? (
              <div className="rounded border border-slate-800 bg-slate-950/60 p-4 text-center text-slate-400">
                No crafting recipes available at this station.
              </div>
            ) : (
              <div className="space-y-2">
                {visibleRecipes.map((rec) => {
                  const readiness = getCraftingReadiness(rec, inventory, liveGold);
                  const outItem = itemCatalog.find((it) => it.id === rec.resultItemId);
                  return (
                    <div
                      key={rec.id}
                      className="space-y-2 rounded border border-slate-800 bg-slate-950/75 p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 flex-1 items-center gap-2.5">
                          {typeof (outItem?.iconIndex ?? rec.iconIndex) === 'number' && (
                            <IconGlyph index={(outItem?.iconIndex ?? rec.iconIndex)!} size={26} />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-slate-100">{rec.name}</span>
                              <span className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[9px] text-amber-300">
                                {rec.station}
                              </span>
                              <span className="text-[10px] text-emerald-300">
                                -&gt; {rec.resultQuantity}x {outItem?.name ?? rec.resultItemId}
                              </span>
                            </div>
                            <div className="mt-0.5 text-[11px] text-slate-400">
                              {rec.description}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={!readiness.canCraft || !onCraftRecipe}
                          onClick={() => {
                            const res = onCraftRecipe?.(rec.id);
                            notify(
                              res && typeof res === 'object' && 'message' in res
                                ? res.message
                                : `Crafted ${rec.name}`
                            );
                          }}
                          className="shrink-0 rounded bg-amber-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-amber-500 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          Craft{rec.goldCost > 0 ? ` (${rec.goldCost}G)` : ''}
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {readiness.ingredientStatus.map((ing) => {
                          const ingName =
                            itemCatalog.find((it) => it.id === ing.itemId)?.name ?? ing.itemId;
                          return (
                            <span
                              key={ing.itemId}
                              className={`rounded border px-2 py-0.5 font-mono text-[10px] ${
                                ing.satisfied
                                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                                  : 'border-red-500/40 bg-red-500/10 text-red-300'
                              }`}
                            >
                              {ingName} {ing.owned}/{ing.required}
                            </span>
                          );
                        })}
                        {rec.successRatePercent < 100 && (
                          <span className="font-mono text-[10px] text-slate-400">
                            · {rec.successRatePercent}% chance
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      }

      case 'skill':
        return (
          <div className="space-y-2">
            {gameSystem.skills.map((sk) => (
              <div
                key={sk.id}
                className="flex items-center justify-between gap-3 rounded border border-slate-800 bg-slate-950/70 px-3 py-2.5"
              >
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  {typeof sk.iconIndex === 'number' && sk.iconIndex >= 0 && (
                    <IconGlyph index={sk.iconIndex} size={26} />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-medium text-slate-100">{sk.name}</span>
                      <span className="text-[10px] text-slate-400">
                        · {sk.skillType} · {sk.element}
                      </span>
                      {(sk.tags ?? []).map((t) => (
                        <span
                          key={t}
                          className="rounded border border-violet-500/30 bg-violet-500/10 px-1 py-0.2 text-[9px] font-medium text-violet-200"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">{sk.description}</div>
                  <div className="mt-1 font-mono text-[10px] text-sky-400">
                    Formula: {sk.formula} · CD {sk.cooldown}s
                  </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono text-xs tabular-nums text-sky-300">
                    {sk.mpCost} MP
                  </span>
                  {onCastSkill && (
                    <button
                      type="button"
                      disabled={liveMp < sk.mpCost}
                      onClick={() => {
                        onCastSkill(sk.id);
                        notify(`Cast ${sk.name}`);
                      }}
                      className="rounded bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-500 disabled:opacity-40"
                    >
                      Cast
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        );

      case 'quest':
        return (
          <div className="space-y-2.5">
            {quests.map((q) => (
              <div
                key={q.id}
                className="rounded border border-slate-800 bg-slate-950/70 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="font-semibold text-slate-100">{q.title}</div>
                  <span
                    className={`font-mono text-[11px] ${
                      q.status === 'Completed' ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  >
                    {q.status} · +{q.rewardGold} {terms.currencyUnit}
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  Giver: {q.giver} — {q.description}
                </div>
                <ul className="mt-2 space-y-1">
                  {q.objectives.map((obj, oi) => (
                    <li
                      key={oi}
                      className="flex items-center gap-1.5 text-[11px] text-slate-300"
                    >
                      {q.status === 'Completed' ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      ) : (
                        <Circle className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                      )}
                      <span>{obj}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        );

      case 'status': {
        if (!selectedChar) {
          return <div className="text-slate-400">No character selected.</div>;
        }
        const effectiveProfile = resolveCharacterCombatProfile(selectedChar);
        return (
          <div className="space-y-3">
            <div className="flex items-center justify-between rounded border border-slate-800 bg-slate-950/70 p-3">
              <div className="flex items-center gap-3">
                <SpriteMiniPreview
                  sprite={sprites.find((s) => s.id === selectedChar.spriteId)}
                  size={48}
                />
                <div>
                  <div className="text-sm font-semibold text-slate-100">
                    {selectedChar.name}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {selectedChar.titleClass} · Lv.{selectedChar.level}
                  </div>
                </div>
              </div>
              {partyCharacters.length > 1 && (
                <div className="flex gap-1">
                  {partyCharacters.map((c, idx) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedCharIdx(idx)}
                      className={`rounded px-2 py-1 text-[11px] ${
                        idx === selectedCharIdx
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-900 text-slate-400'
                      }`}
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 font-mono text-xs tabular-nums">
              {[
                ['ATK', effectiveProfile.atk],
                ['DEF', effectiveProfile.def],
                ['MAT', effectiveProfile.mat],
                ['SPD', effectiveProfile.spd],
                ['LUK', effectiveProfile.luk],
                ['Crit+', `+${effectiveProfile.critChanceBonus}%`],
                ['Lifesteal', `${effectiveProfile.lifeStealPercent}%`],
                ['DR%', `${effectiveProfile.damageReductionPercent}%`],
                ['EXP', `${selectedChar.exp ?? 0}/${selectedChar.nextLevelExp ?? Math.max(100, selectedChar.level * 100)}`],
              ].map(([k, v]) => (
                <div
                  key={String(k)}
                  className="flex items-center justify-between rounded border border-slate-800 bg-slate-950/60 px-2.5 py-1.5"
                >
                  <span className="text-slate-400">{k}</span>
                  <span className="font-semibold text-slate-100">{v}</span>
                </div>
              ))}
            </div>

            {gameSystem.statusDisplay.showEquipment && (
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="rounded border border-slate-800 bg-slate-950/60 px-3 py-2">
                  <div className="text-[10px] text-slate-400">Weapon</div>
                  <div className="truncate font-medium text-slate-100">{selectedChar.weaponName}</div>
                </div>
                <div className="rounded border border-slate-800 bg-slate-950/60 px-3 py-2">
                  <div className="text-[10px] text-slate-400">Armor</div>
                  <div className="truncate font-medium text-slate-100">{selectedChar.armorName}</div>
                </div>
                <div className="rounded border border-slate-800 bg-slate-950/60 px-3 py-2">
                  <div className="text-[10px] text-slate-400">Accessory</div>
                  <div className="truncate font-medium text-slate-100">{selectedChar.accessoryName || 'None'}</div>
                </div>
              </div>
            )}

            {gameSystem.statusDisplay.showElementalRates && (
              <div className="rounded border border-slate-800 bg-slate-950/60 p-3">
                <div className="mb-2 text-[11px] font-medium text-slate-300">
                  Elemental Rates (%)
                </div>
                <div className="grid grid-cols-2 gap-2 font-mono text-[11px] tabular-nums">
                  {Object.entries(gameSystem.statusDisplay.resistances).map(([el, pct]) => (
                    <div key={el} className="flex justify-between text-slate-300">
                      <span className="text-slate-400">{el}</span>
                      <span>{pct}%</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      }

      case 'save':
      case 'load': {
        const isSave = currentTab === 'save';
        return (
          <div className="space-y-2">
            {Array.from({ length: gameSystem.saveConfig.maxSlots }, (_, idx) => {
              const slot = saveSlots[idx] ?? null;
              return (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-3 rounded border border-slate-800 bg-slate-950/70 px-3 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-100">
                        Slot {idx + 1}
                      </span>
                      {slot ? (
                        <span className="text-[11px] text-emerald-400">
                          · {slot.mapName} · Lv.{slot.level}
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-500">· Empty</span>
                      )}
                    </div>
                    {slot && (
                      <div className="mt-0.5 font-mono text-[10px] tabular-nums text-slate-400">
                        {terms.hpLabel} {slot.hp} · {terms.currencyUnit} {slot.gold}
                        {gameSystem.saveConfig.showPlaytime && ` · ${formatTime(slot.playSeconds)}`}
                        {` · ${new Date(slot.savedAt).toLocaleTimeString()}`}
                      </div>
                    )}
                  </div>

                  {isSave ? (
                    <button
                      type="button"
                      onClick={() => {
                        onSaveSlot?.(idx);
                        notify(`Saved to Slot ${idx + 1}`);
                      }}
                      className="rounded bg-amber-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-amber-500"
                    >
                      Save
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!slot}
                      onClick={() => {
                        onLoadSlot?.(idx);
                        notify(`Loaded Slot ${idx + 1}`);
                      }}
                      className="rounded bg-blue-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-blue-500 disabled:opacity-40"
                    >
                      Load
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        );
      }

      case 'setting':
        return (
          <div className="space-y-3 text-xs">
            {gameSystem.settingsConfig.allowBgmSlider && (
              <div className="rounded border border-slate-800 bg-slate-950/60 p-3">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-slate-300">
                    <Volume2 className="h-3.5 w-3.5 text-blue-400" />
                    BGM Volume
                  </span>
                  <span className="font-mono tabular-nums text-slate-200">
                    {systemUi.bgmVolume}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={systemUi.bgmVolume}
                  onChange={(e) =>
                    onUpdateSystemUi?.({ bgmVolume: Number(e.target.value) })
                  }
                  className="w-full accent-blue-500"
                />
              </div>
            )}

            {gameSystem.settingsConfig.allowSfxSlider && (
              <div className="rounded border border-slate-800 bg-slate-950/60 p-3">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-slate-300">
                    <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
                    SFX Volume
                  </span>
                  <span className="font-mono tabular-nums text-slate-200">
                    {systemUi.sfxVolume}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={systemUi.sfxVolume}
                  onChange={(e) =>
                    onUpdateSystemUi?.({ sfxVolume: Number(e.target.value) })
                  }
                  className="w-full accent-emerald-500"
                />
              </div>
            )}

            {gameSystem.settingsConfig.allowTextSpeed && (
              <div className="flex items-center justify-between rounded border border-slate-800 bg-slate-950/60 p-3">
                <span className="text-slate-300">Dialogue Speed</span>
                <div className="flex gap-1">
                  {(['Normal', 'Fast', 'Instant'] as const).map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => onTextSpeedChange?.(sp)}
                      className={`rounded px-2.5 py-1 text-[11px] font-medium ${
                        textSpeed === sp
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-900 text-slate-400 hover:bg-slate-800'
                      }`}
                    >
                      {sp}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {gameSystem.settingsConfig.allowHudToggle && (
              <div className="flex items-center justify-between rounded border border-slate-800 bg-slate-950/60 p-3">
                <span className="text-slate-300">Show HUD {terms.hpLabel} & {terms.currencyUnit}</span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSystemUi?.({
                      showHudHp: !systemUi.showHudHp,
                      showHudGold: !systemUi.showHudHp,
                    })
                  }
                  className={`rounded px-3 py-1 text-[11px] font-medium ${
                    systemUi.showHudHp
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {systemUi.showHudHp ? 'Visible' : 'Hidden'}
                </button>
              </div>
            )}

            {gameSystem.settingsConfig.allowReturnToTitle && onReturnToTitle && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={onReturnToTitle}
                  className="flex items-center gap-1.5 rounded border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Return to Title Screen
                </button>
              </div>
            )}
          </div>
        );
    }
  };

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]">
      <div
        style={{
          backgroundColor: gameSystem.menuBgColor,
          borderColor: gameSystem.menuBorderColor,
        }}
        className="flex h-full max-h-[450px] w-full max-w-[700px] flex-col overflow-hidden rounded-lg border-2 text-xs text-slate-100 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950/75 px-4 py-2.5">
          <div className="flex items-center gap-2">
            <span
              style={{ color: gameSystem.menuAccentColor }}
              className="text-sm font-semibold"
            >
              {gameSystem.menuSections.find((s) => s.id === currentTab)?.label ?? 'Menu'}
            </span>
            <span className="text-[11px] text-slate-400">
              · {gameSystem.menuSections.find((s) => s.id === currentTab)?.subtitle ?? ''}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {feedback && (
              <span className="font-mono text-[11px] text-emerald-400">{feedback}</span>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              title="Close Menu"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div
          className={`flex flex-1 overflow-hidden ${
            gameSystem.menuLayout === 'TopBar' ? 'flex-col' : 'flex-row'
          }`}
        >
          {renderSectionNav()}
          <div className="flex-1 overflow-y-auto p-4">{renderContent()}</div>
        </div>
      </div>
    </div>
  );
};

interface CustomHudOverlayProps {
  hud: HudConfig;
  gameSystem: GameSystemConfig;
  systemUi: SystemUiConfig;
  terms: TermTypeConfig['terms'];
  sprites: Sprite2DAsset[];
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  gold: number;
  mapName: string;
  timerVisible?: boolean;
  timerSeconds?: number;
  dashUnlocked?: boolean;
  dashCd?: number;
  skillCooldowns?: Record<number, number>;
  designMode?: boolean;
  selectedWidgetId?: HudWidgetId | null;
  onSelectWidget?: (id: HudWidgetId) => void;
  onWidgetMouseDown?: (id: HudWidgetId, e: React.MouseEvent) => void;
  onTriggerSkillSlot?: (slotIndex: number) => void;
  onOpenMenu?: () => void;
  leadCharacter?: GameCharacterConfig;
  activeStatuses?: ActiveStatusInstance[];
}

export const CustomHudOverlay: React.FC<CustomHudOverlayProps> = ({
  hud,
  gameSystem,
  systemUi,
  terms,
  sprites,
  hp,
  maxHp,
  mp,
  maxMp,
  gold,
  mapName,
  timerVisible = false,
  timerSeconds = 0,
  dashUnlocked = false,
  dashCd = 0,
  skillCooldowns = {},
  designMode = false,
  selectedWidgetId = null,
  onSelectWidget,
  onWidgetMouseDown,
  onTriggerSkillSlot,
  onOpenMenu,
  leadCharacter,
  activeStatuses = [],
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) {
        setScale(rect.width / 800);
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  if (!hud.enabled && !designMode) return null;

  const lead = leadCharacter ?? gameSystem.characters[0];
  const leadSprite = sprites.find((s) => s.id === lead?.spriteId) ?? sprites[0];
  const hpPct = maxHp > 0 ? Math.max(0, Math.min(100, (hp / maxHp) * 100)) : 0;
  const mpPct = maxMp > 0 ? Math.max(0, Math.min(100, (mp / maxMp) * 100)) : 0;
  const opacityFrac = Math.max(0.2, Math.min(1, hud.opacity / 100));

  const widgetWrapClass = (id: HudWidgetId) =>
    designMode
      ? `pointer-events-auto absolute select-none cursor-move transition-shadow ${
          selectedWidgetId === id
            ? 'ring-2 ring-sky-400 shadow-[0_0_0_2px_rgba(14,165,233,0.25)]'
            : 'hover:ring-1 hover:ring-slate-400/70'
        }`
      : 'pointer-events-auto absolute select-none';

  const handleMouseDown = (id: HudWidgetId, e: React.MouseEvent) => {
    if (!designMode) return;
    e.stopPropagation();
    onSelectWidget?.(id);
    onWidgetMouseDown?.(id, e);
  };

  const renderBarFill = (
    pct: number,
    w: HudConfig['widgets']['hpBar'],
    label: string,
    valText: string
  ) => {
    const isCircleOrSeg = w.styleVariant === 'Segmented';
    const isBeveled = w.styleVariant === 'Beveled';
    return (
      <div
        style={{
          backgroundColor: w.bgColor,
          borderColor: w.borderColor,
          opacity: opacityFrac,
        }}
        className={`relative flex h-full w-full items-center overflow-hidden border px-2 ${
          isBeveled ? 'rounded-md shadow-inner' : 'rounded-sm'
        }`}
      >
        <div
          style={{
            width: `${pct}%`,
            backgroundColor: w.fillColor,
            backgroundImage: isCircleOrSeg
              ? 'repeating-linear-gradient(90deg, transparent, transparent 14px, rgba(0,0,0,0.32) 14px, rgba(0,0,0,0.32) 17px)'
              : isBeveled
                ? 'linear-gradient(180deg, rgba(255,255,255,0.22) 0%, rgba(0,0,0,0.12) 100%)'
                : undefined,
          }}
          className="absolute inset-y-0 left-0 transition-all duration-150"
        />
        {w.showText && (
          <div
            style={{ color: w.textColor }}
            className="relative z-10 flex w-full items-center justify-between text-[11px] font-bold drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]"
          >
            <span>{label}</span>
            <span className="font-mono tabular-nums">{valText}</span>
          </div>
        )}
      </div>
    );
  };

  const { avatar, hpBar, mpBar, goldBadge, skillBar, quickMenuBtn } = hud.widgets;
  const isVerticalSkills = skillBar.styleVariant === 'Vertical';
  const menuHotkey =
    hud.hotkeys.find((h) => h.actionId === 'open_menu')?.keyLabel ?? gameSystem.menuKey;

  return (
    <div ref={hostRef} className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
      <div
        style={{
          width: 800,
          height: 544,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
        }}
        className="relative"
      >
        {designMode && hud.snapToGrid && (
          <div
            aria-hidden="true"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(56,189,248,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(56,189,248,0.08) 1px, transparent 1px)',
              backgroundSize: `${hud.gridSize * 2}px ${hud.gridSize * 2}px`,
            }}
            className="pointer-events-none absolute inset-0"
          />
        )}

        {/* 1. HERO AVATAR */}
        {(avatar.visible || designMode) && (
          <div
            onMouseDown={(e) => handleMouseDown('avatar', e)}
            style={{
              left: avatar.x,
              top: avatar.y,
              width: avatar.width,
              height: avatar.height,
              backgroundColor: avatar.bgColor,
              borderColor: avatar.borderColor,
              opacity: avatar.visible ? opacityFrac : 0.3,
            }}
            className={`${widgetWrapClass('avatar')} flex items-center justify-center border-2 shadow-lg ${
              avatar.styleVariant === 'Circle' ? 'rounded-full' : 'rounded-lg'
            }`}
          >
            <SpriteMiniPreview
              sprite={leadSprite}
              size={Math.max(24, Math.min(avatar.width, avatar.height) - 12)}
            />
            {avatar.showText && (
              <div
                style={{ backgroundColor: avatar.fillColor, color: '#020617' }}
                className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 rounded px-1.5 py-0.5 font-mono text-[9px] font-extrabold leading-none shadow whitespace-nowrap"
              >
                Lv.{lead?.level ?? 1}
              </div>
            )}
          </div>
        )}

        {/* 2. HP BAR */}
        {(hpBar.visible || designMode) && (systemUi.showHudHp || designMode) && (
          <div
            onMouseDown={(e) => handleMouseDown('hpBar', e)}
            style={{
              left: hpBar.x,
              top: hpBar.y,
              width: hpBar.width,
              height: hpBar.height,
              opacity: hpBar.visible ? 1 : 0.3,
            }}
            className={widgetWrapClass('hpBar')}
          >
            {renderBarFill(hpPct, hpBar, terms.hpLabel, `${hp} / ${maxHp}`)}
          </div>
        )}

        {/* 3. MP BAR */}
        {(mpBar.visible || designMode) && (
          <div
            onMouseDown={(e) => handleMouseDown('mpBar', e)}
            style={{
              left: mpBar.x,
              top: mpBar.y,
              width: mpBar.width,
              height: mpBar.height,
              opacity: mpBar.visible ? 1 : 0.3,
            }}
            className={widgetWrapClass('mpBar')}
          >
            {renderBarFill(mpPct, mpBar, 'MP', `${mp} / ${maxMp}`)}
          </div>
        )}

        {/* ACTIVE STATUS EFFECTS STRIP */}
        {!designMode && activeStatuses.length > 0 && (
          <div
            style={{
              left: mpBar.x,
              top: mpBar.y + mpBar.height + 6,
            }}
            className="pointer-events-none absolute flex flex-wrap gap-1.5"
          >
            {activeStatuses.map((st) => (
              <div
                key={st.statusId}
                style={{
                  borderColor: st.color,
                  backgroundColor: 'rgba(2, 6, 23, 0.88)',
                }}
                className="flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold shadow-md"
              >
                <span
                  className="rounded px-1 text-[9px] font-black text-slate-950"
                  style={{ backgroundColor: st.color }}
                >
                  {st.badge}
                </span>
                {st.stacks > 1 && <span className="text-slate-100">x{st.stacks}</span>}
                <span style={{ color: st.color }}>{st.remainingTurns}t</span>
              </div>
            ))}
          </div>
        )}

        {/* 4. GOLD & MAP INFO BADGE */}
        {(goldBadge.visible || designMode) && (systemUi.showHudGold || designMode) && (
          <div
            onMouseDown={(e) => handleMouseDown('goldBadge', e)}
            style={{
              left: goldBadge.x,
              top: goldBadge.y,
              width: goldBadge.width,
              height: goldBadge.height,
              backgroundColor: goldBadge.bgColor,
              borderColor: goldBadge.borderColor,
              opacity: goldBadge.visible ? opacityFrac : 0.3,
            }}
            className={`${widgetWrapClass('goldBadge')} flex items-center justify-between rounded-md border px-2.5 shadow-md`}
          >
            <div className="min-w-0">
              <div className="truncate text-[10px] font-medium text-slate-400">{mapName}</div>
              <div
                style={{ color: goldBadge.textColor }}
                className="font-mono text-xs font-bold tabular-nums"
              >
                {gold} {terms.currencyUnit}
              </div>
            </div>
            {(timerVisible || dashUnlocked) && (
              <div className="ml-2 text-right font-mono text-[10px] leading-tight">
                {timerVisible && (
                  <div className="text-yellow-300">
                    {Math.floor(timerSeconds / 60)}:{String(timerSeconds % 60).padStart(2, '0')}
                  </div>
                )}
                {dashUnlocked && (
                  <div className="text-sky-400">
                    {dashCd > 0 ? `${dashCd}s` : 'Dash'}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* 5. SKILL BAR / SKILL SLOTS */}
        {(skillBar.visible || designMode) && (
          <div
            onMouseDown={(e) => handleMouseDown('skillBar', e)}
            style={{
              left: skillBar.x,
              top: skillBar.y,
              backgroundColor: skillBar.bgColor,
              borderColor: skillBar.borderColor,
              opacity: skillBar.visible ? opacityFrac : 0.3,
              gap: hud.skillSlotGap,
            }}
            className={`${widgetWrapClass('skillBar')} flex rounded-lg border p-1.5 shadow-xl ${
              isVerticalSkills ? 'flex-col' : 'flex-row items-center'
            }`}
          >
            {hud.skillSlots.map((slot) => {
              const linked = gameSystem.skills.find((s) => s.id === slot.skillId);
              const cd = skillCooldowns[slot.slotIndex] ?? 0;
              const mpCost = linked?.mpCost ?? 0;
              const lowMp = !designMode && mp < mpCost;
              return (
                <button
                  key={slot.slotIndex}
                  type="button"
                  onClick={(e) => {
                    if (designMode) return;
                    e.stopPropagation();
                    onTriggerSkillSlot?.(slot.slotIndex);
                  }}
                  style={{
                    width: hud.skillSlotSize,
                    height: hud.skillSlotSize,
                    borderColor: cd > 0 ? '#475569' : slot.accentColor,
                  }}
                  title={
                    linked
                      ? `${linked.name} (${linked.mpCost} MP) [${slot.hotkeyLabel}]`
                      : slot.label
                  }
                  className={`relative flex shrink-0 flex-col items-center justify-center overflow-hidden rounded-md border-2 bg-slate-900/95 transition-transform ${
                    designMode ? 'cursor-move' : 'hover:scale-105 active:scale-95'
                  } ${lowMp ? 'opacity-50' : ''}`}
                >
                  <span className="text-sm leading-none">{slot.iconSymbol || '✦'}</span>
                  {skillBar.showText && (
                    <span className="mt-0.5 max-w-full truncate px-0.5 text-[9px] font-semibold text-slate-200">
                      {slot.label || linked?.name || 'Skill'}
                    </span>
                  )}
                  {hud.showHotkeyBadges && (
                    <span
                      style={{ backgroundColor: slot.accentColor }}
                      className="absolute left-0.5 top-0.5 rounded px-1 font-mono text-[8px] font-extrabold text-slate-950 leading-tight"
                    >
                      {slot.hotkeyLabel}
                    </span>
                  )}
                  {hud.showSkillMpCost && mpCost > 0 && (
                    <span className="absolute bottom-0.5 right-0.5 font-mono text-[8px] font-bold text-sky-300 leading-none">
                      {mpCost}
                    </span>
                  )}
                  {hud.showSkillCooldowns && cd > 0 && (
                    <div className="absolute inset-0 flex items-center justify-center bg-slate-950/80 font-mono text-xs font-bold text-amber-300 tabular-nums">
                      {cd.toFixed(1)}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* 6. QUICK MENU BUTTON */}
        {(quickMenuBtn.visible || designMode) && (
          <button
            type="button"
            onMouseDown={(e) => handleMouseDown('quickMenuBtn', e)}
            onClick={(e) => {
              if (designMode) return;
              e.stopPropagation();
              onOpenMenu?.();
            }}
            style={{
              left: quickMenuBtn.x,
              top: quickMenuBtn.y,
              width: quickMenuBtn.width,
              height: quickMenuBtn.height,
              backgroundColor: quickMenuBtn.bgColor,
              borderColor: quickMenuBtn.borderColor,
              color: quickMenuBtn.textColor,
              opacity: quickMenuBtn.visible ? opacityFrac : 0.3,
            }}
            className={`${widgetWrapClass('quickMenuBtn')} flex items-center justify-center rounded-md border text-[11px] font-semibold shadow-md hover:brightness-110`}
          >
            Menu [{menuHotkey}]
          </button>
        )}
      </div>
    </div>
  );
};

