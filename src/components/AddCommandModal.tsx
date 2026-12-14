import React, { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import {
  AnimationClipMeta,
  AnimationPosition,
  CommandCategory,
  CommonEventData,
  CraftingRecipeConfig,
  EquipmentRuleset,
  EquipmentTemplateConfig,
  EventCommand,
  JsonScriptAsset,
  MoveRouteStep,
  ParticlePresetConfig,
  StatusEffectConfig,
  TintBlendMode,
  TintPresetKind,
  TriggerType,
} from '../types/engine';
import { INITIAL_ANIMATION_CLIPS, INITIAL_PARTICLE_SYSTEM } from '../data/initialProject';
import { TINT_LIGHTING_PRESETS, mergeWeatherPresets } from '../utils/environmentPresets';
import { BUILTIN_STATUS_EFFECTS } from '../utils/statusEffects';
import { BUILTIN_CRAFTING_RECIPES, CRAFTING_STATIONS } from '../utils/craftingSystem';
import { BUILTIN_EQUIPMENT_TEMPLATES, EQUIPMENT_RULESET_LABELS } from '../utils/equipmentSystem';

interface AddCommandModalProps {
  entityName: string;
  initialTrigger?: TriggerType;
  editingCommand?: EventCommand | null;
  commonEvents: CommonEventData[];
  jsonScripts: JsonScriptAsset[];
  particlePresets?: ParticlePresetConfig[];
  clips?: AnimationClipMeta[];
  statusEffects?: StatusEffectConfig[];
  craftingRecipes?: CraftingRecipeConfig[];
  equipmentTemplates?: EquipmentTemplateConfig[];
  onSave: (trigger: TriggerType, command: EventCommand, isEdit: boolean) => void;
  onClose: () => void;
}

const CATEGORIES: { id: CommandCategory; label: string; types: EventCommand['type'][] }[] = [
  {
    id: 'message',
    label: 'Message & UI',
    types: ['ShowText', 'ShowChoices', 'InputNumber', 'ShowScrollingText'],
  },
  {
    id: 'flow',
    label: 'Flow Control',
    types: [
      'IfCondition',
      'Loop',
      'BreakLoop',
      'Wait',
      'Label',
      'JumpToLabel',
      'ExitEventProcessing',
    ],
  },
  {
    id: 'progression',
    label: 'Progression & Data',
    types: [
      'ControlSwitches',
      'ControlSelfSwitch',
      'ControlVariables',
      'ControlTimer',
      'ApplyStatusEffect',
      'CureStatusEffect',
      'OpenCraftingMenu',
      'CraftItem',
      'GrantRandomEquipment',
      'OpenEnchantMenu',
      'SaveGame',
      'LoadGame',
    ],
  },
  {
    id: 'movement',
    label: 'Movement & Physics',
    types: [
      'SetMoveRoute',
      'SetVelocity',
      'ApplyForce',
      'TransferPlayer',
      'SpawnEntity',
      'DestroyEntity',
    ],
  },
  {
    id: 'audio_visual',
    label: 'Audio & Visual',
    types: [
      'PlayBGM',
      'FadeOutBGM',
      'PlaySE',
      'PlayParticleEffect',
      'SetMapWeather',
      'ShowPicture',
      'MovePicture',
      'ErasePicture',
      'TintScreen',
      'FlashScreen',
      'ShakeScreen',
      'PlayAnimation',
    ],
  },
  {
    id: 'advanced',
    label: 'Advanced & Call JSON',
    types: [
      'CallCommonEvent',
      'CallEntityEvent',
      'CallJson',
      'RunPluginCommand',
      'RunCustomScript',
    ],
  },
];

function findCategoryForType(t?: EventCommand['type']): CommandCategory {
  if (!t) return 'message';
  return CATEGORIES.find((c) => c.types.includes(t))?.id ?? 'message';
}

export const AddCommandModal: React.FC<AddCommandModalProps> = ({
  entityName,
  initialTrigger = 'EveryFrame',
  editingCommand = null,
  commonEvents,
  jsonScripts,
  particlePresets = INITIAL_PARTICLE_SYSTEM.presets,
  clips = INITIAL_ANIMATION_CLIPS,
  statusEffects = BUILTIN_STATUS_EFFECTS,
  craftingRecipes = BUILTIN_CRAFTING_RECIPES,
  equipmentTemplates = BUILTIN_EQUIPMENT_TEMPLATES,
  onSave,
  onClose,
}) => {
  const isEdit = Boolean(editingCommand);
  const [trigger, setTrigger] = useState<TriggerType>(initialTrigger);
  const [activeCategory, setActiveCategory] = useState<CommandCategory>(
    findCategoryForType(editingCommand?.type)
  );
  const [cmdType, setCmdType] = useState<EventCommand['type']>(
    editingCommand?.type ?? 'ShowText'
  );

  // Message & UI states
  const [speaker, setSpeaker] = useState(
    editingCommand?.type === 'ShowText' ? editingCommand.speaker : entityName
  );
  const [faceId, setFaceId] = useState(
    editingCommand?.type === 'ShowText' ? editingCommand.faceId ?? '' : ''
  );
  const [textPos, setTextPos] = useState<'Top' | 'Middle' | 'Bottom'>(
    editingCommand?.type === 'ShowText' ? editingCommand.position : 'Bottom'
  );
  const [typeSpeed, setTypeSpeed] = useState(
    editingCommand?.type === 'ShowText' ? String(editingCommand.typewriterSpeed) : '48'
  );
  const [textBody, setTextBody] = useState(
    editingCommand?.type === 'ShowText'
      ? editingCommand.text
      : editingCommand?.type === 'ShowScrollingText'
        ? editingCommand.text
        : 'Welcome to Forest Clearing!'
  );
  const [choicePrompt, setChoicePrompt] = useState(
    editingCommand?.type === 'ShowChoices' ? editingCommand.prompt : 'Choose an action:'
  );
  const [choiceLabels, setChoiceLabels] = useState<string[]>(
    editingCommand?.type === 'ShowChoices'
      ? editingCommand.branches.map((b) => b.label)
      : ['Accept Quest', 'Decline']
  );
  const [inputVarKey, setInputVarKey] = useState(
    editingCommand?.type === 'InputNumber' ? editingCommand.variableKey : 'passcode'
  );
  const [inputDigits, setInputDigits] = useState(
    editingCommand?.type === 'InputNumber' ? String(editingCommand.digits) : '4'
  );
  const [scrollSpeed, setScrollSpeed] = useState(
    editingCommand?.type === 'ShowScrollingText'
      ? String(editingCommand.scrollSpeed)
      : '42'
  );

  // Flow Control states
  const [ifSource, setIfSource] = useState<
    'Switch' | 'SelfSwitch' | 'Variable' | 'KeyInput' | 'Formula'
  >(editingCommand?.type === 'IfCondition' ? editingCommand.sourceType : 'Variable');
  const [ifKey, setIfKey] = useState(
    editingCommand?.type === 'IfCondition' ? editingCommand.key : 'gold'
  );
  const [ifOp, setIfOp] = useState<
    'Equals' | 'NotEquals' | 'Greater' | 'GreaterOrEqual' | 'Less' | 'LessOrEqual'
  >(editingCommand?.type === 'IfCondition' ? editingCommand.operator : 'GreaterOrEqual');
  const [ifCompareVal, setIfCompareVal] = useState(
    editingCommand?.type === 'IfCondition' ? editingCommand.compareValue : '10'
  );
  const [loopCount, setLoopCount] = useState(
    editingCommand?.type === 'Loop' ? String(editingCommand.repeatCount) : '3'
  );
  const [waitSec, setWaitSec] = useState(
    editingCommand?.type === 'Wait' ? String(editingCommand.seconds) : '0.5'
  );
  const [waitFrames, setWaitFrames] = useState(
    editingCommand?.type === 'Wait' ? String(editingCommand.frames ?? 0) : '0'
  );
  const [labelName, setLabelName] = useState(
    editingCommand?.type === 'Label' || editingCommand?.type === 'JumpToLabel'
      ? editingCommand.labelName
      : 'checkpoint'
  );

  // Progression & Data
  const [switchKey, setSwitchKey] = useState(
    editingCommand?.type === 'ControlSwitches' ? editingCommand.switchKey : 'switch_01'
  );
  const [switchOp, setSwitchOp] = useState<'On' | 'Off' | 'Toggle'>(
    editingCommand?.type === 'ControlSwitches' ? editingCommand.operation : 'On'
  );
  const [ssTarget, setSsTarget] = useState(
    editingCommand?.type === 'ControlSelfSwitch' ? editingCommand.targetInstanceId : 'Self'
  );
  const [ssKey, setSsKey] = useState<'A' | 'B' | 'C' | 'D'>(
    editingCommand?.type === 'ControlSelfSwitch' ? editingCommand.key : 'A'
  );
  const [ssVal, setSsVal] = useState(
    editingCommand?.type === 'ControlSelfSwitch' ? editingCommand.value : true
  );
  const [varKey, setVarKey] = useState(
    editingCommand?.type === 'ControlVariables' ? editingCommand.variableKey : 'gold'
  );
  const [varOp, setVarOp] = useState<
    'Set' | 'Add' | 'Subtract' | 'Multiply' | 'Divide' | 'Mod'
  >(editingCommand?.type === 'ControlVariables' ? editingCommand.operation : 'Add');
  const [varOperand, setVarOperand] = useState<
    'Constant' | 'Variable' | 'Random' | 'Database' | 'DeltaTime' | 'Arg'
  >(editingCommand?.type === 'ControlVariables' ? editingCommand.operandType : 'Constant');
  const [varVal, setVarVal] = useState(
    editingCommand?.type === 'ControlVariables' ? editingCommand.value : '50'
  );
  const [randMin, setRandMin] = useState(
    editingCommand?.type === 'ControlVariables'
      ? String(editingCommand.randomMin ?? 1)
      : '1'
  );
  const [randMax, setRandMax] = useState(
    editingCommand?.type === 'ControlVariables'
      ? String(editingCommand.randomMax ?? 10)
      : '10'
  );
  const [dbTable, setDbTable] = useState(
    editingCommand?.type === 'ControlVariables'
      ? editingCommand.databaseTable ?? 'Items'
      : 'Items'
  );
  const [dbRowId, setDbRowId] = useState(
    editingCommand?.type === 'ControlVariables'
      ? editingCommand.databaseRowId ?? 'item_healing_herb'
      : 'item_healing_herb'
  );
  const [dbField, setDbField] = useState(
    editingCommand?.type === 'ControlVariables'
      ? editingCommand.databaseField ?? 'price'
      : 'price'
  );
  const [timerAction, setTimerAction] = useState<'Start' | 'Stop' | 'Hide'>(
    editingCommand?.type === 'ControlTimer' ? editingCommand.action : 'Start'
  );
  const [timerSeconds, setTimerSeconds] = useState(
    editingCommand?.type === 'ControlTimer' ? String(editingCommand.seconds) : '60'
  );
  const [saveLoadMode, setSaveLoadMode] = useState<string>(
    editingCommand?.type === 'SaveGame' || editingCommand?.type === 'LoadGame'
      ? editingCommand.mode
      : 'OpenMenu'
  );
  const [saveSlotNumber, setSaveSlotNumber] = useState(
    editingCommand?.type === 'SaveGame' || editingCommand?.type === 'LoadGame'
      ? String((editingCommand.slotIndex ?? 0) + 1)
      : '1'
  );
  const [saveShowToast, setSaveShowToast] = useState(
    editingCommand?.type === 'SaveGame' ? editingCommand.showToast : true
  );
  const [statusTarget, setStatusTarget] = useState<'Player' | 'Self' | 'Other'>(
    editingCommand?.type === 'ApplyStatusEffect' || editingCommand?.type === 'CureStatusEffect'
      ? editingCommand.target
      : 'Player'
  );
  const [statusId, setStatusId] = useState<string>(
    editingCommand?.type === 'ApplyStatusEffect' || editingCommand?.type === 'CureStatusEffect'
      ? editingCommand.statusId
      : statusEffects[0]?.id ?? 'status_poison'
  );
  const [statusTurns, setStatusTurns] = useState<string>(
    editingCommand?.type === 'ApplyStatusEffect' && editingCommand.durationTurns
      ? String(editingCommand.durationTurns)
      : '3'
  );
  const [statusStacks, setStatusStacks] = useState<string>(
    editingCommand?.type === 'ApplyStatusEffect' && editingCommand.stacks
      ? String(editingCommand.stacks)
      : '1'
  );
  const [craftStation, setCraftStation] = useState<string>(
    editingCommand?.type === 'OpenCraftingMenu'
      ? editingCommand.stationFilter ?? 'Any'
      : 'Any'
  );
  const [craftTitle, setCraftTitle] = useState<string>(
    editingCommand?.type === 'OpenCraftingMenu' ? editingCommand.title ?? '' : ''
  );
  const [craftRecipeId, setCraftRecipeId] = useState<string>(
    editingCommand?.type === 'CraftItem'
      ? editingCommand.recipeId
      : craftingRecipes[0]?.id ?? BUILTIN_CRAFTING_RECIPES[0].id
  );
  const [craftCount, setCraftCount] = useState<string>(
    editingCommand?.type === 'CraftItem' && editingCommand.count
      ? String(editingCommand.count)
      : '1'
  );
  const [equipTemplateId, setEquipTemplateId] = useState<string>(
    editingCommand?.type === 'GrantRandomEquipment'
      ? editingCommand.templateId
      : equipmentTemplates[0]?.id ?? BUILTIN_EQUIPMENT_TEMPLATES[0].id
  );
  const [equipRulesetOverride, setEquipRulesetOverride] = useState<string>(
    editingCommand?.type === 'GrantRandomEquipment'
      ? editingCommand.rulesetOverride ?? ''
      : ''
  );
  const [equipMinEnchant, setEquipMinEnchant] = useState<string>(
    editingCommand?.type === 'GrantRandomEquipment' && typeof editingCommand.minEnchant === 'number'
      ? String(editingCommand.minEnchant)
      : '0'
  );
  const [equipMaxEnchant, setEquipMaxEnchant] = useState<string>(
    editingCommand?.type === 'GrantRandomEquipment' && typeof editingCommand.maxEnchant === 'number'
      ? String(editingCommand.maxEnchant)
      : '3'
  );
  const [equipAutoEquip, setEquipAutoEquip] = useState<boolean>(
    editingCommand?.type === 'GrantRandomEquipment' ? Boolean(editingCommand.autoEquip) : false
  );
  const [enchantMenuTitle, setEnchantMenuTitle] = useState<string>(
    editingCommand?.type === 'OpenEnchantMenu' ? editingCommand.title ?? '' : ''
  );

  // Movement & Physics
  const [moveTarget, setMoveTarget] = useState(
    editingCommand?.type === 'SetMoveRoute' ? editingCommand.targetInstanceId : 'Self'
  );
  const [moveWait, setMoveWait] = useState(
    editingCommand?.type === 'SetMoveRoute' ? editingCommand.waitForCompletion : true
  );
  const [moveSteps, setMoveSteps] = useState<MoveRouteStep[]>(
    editingCommand?.type === 'SetMoveRoute'
      ? editingCommand.steps
      : [
          { action: 'MoveRight', value: 32 },
          { action: 'MoveDown', value: 32 },
        ]
  );
  const [velTarget, setVelTarget] = useState<'Self' | 'Other' | 'Player'>(
    editingCommand?.type === 'SetVelocity' ? editingCommand.target : 'Self'
  );
  const [vx, setVx] = useState(
    editingCommand?.type === 'SetVelocity'
      ? String(editingCommand.vx)
      : editingCommand?.type === 'SpawnEntity'
        ? String(editingCommand.initialVelocityX)
        : '0'
  );
  const [vy, setVy] = useState(
    editingCommand?.type === 'SetVelocity'
      ? String(editingCommand.vy)
      : editingCommand?.type === 'SpawnEntity'
        ? String(editingCommand.initialVelocityY)
        : '-120'
  );
  const [velMode, setVelMode] = useState<'Override' | 'Impulse'>(
    editingCommand?.type === 'SetVelocity' ? editingCommand.mode : 'Override'
  );
  const [transferMapId, setTransferMapId] = useState(
    editingCommand?.type === 'TransferPlayer' ? editingCommand.targetMapId : 'map_02'
  );
  const [transferX, setTransferX] = useState(
    editingCommand?.type === 'TransferPlayer' ? String(editingCommand.targetX) : '128'
  );
  const [transferY, setTransferY] = useState(
    editingCommand?.type === 'TransferPlayer' ? String(editingCommand.targetY) : '256'
  );
  const [spawnPrefab, setSpawnPrefab] = useState(
    editingCommand?.type === 'SpawnEntity' ? editingCommand.prefabId : 'prefab_fireball'
  );
  const [destroyTarget, setDestroyTarget] = useState(
    editingCommand?.type === 'DestroyEntity' ? editingCommand.targetInstanceId : 'Self'
  );

  // Audio & Visual
  const [audioId, setAudioId] = useState(
    editingCommand?.type === 'PlayBGM' || editingCommand?.type === 'PlaySE'
      ? editingCommand.audioId
      : 'assets/audio/sfx/chime.wav'
  );
  const [audioVol, setAudioVol] = useState(
    editingCommand?.type === 'PlayBGM' || editingCommand?.type === 'PlaySE'
      ? String(editingCommand.volume)
      : '0.9'
  );
  const [fadeDur, setFadeDur] = useState(
    editingCommand?.type === 'FadeOutBGM' ? String(editingCommand.duration) : '1.5'
  );
  const [picId, setPicId] = useState(
    editingCommand?.type === 'ShowPicture' ||
      editingCommand?.type === 'MovePicture' ||
      editingCommand?.type === 'ErasePicture'
      ? String(editingCommand.pictureId)
      : '1'
  );
  const [picPath, setPicPath] = useState(
    editingCommand?.type === 'ShowPicture'
      ? editingCommand.imagePath
      : 'assets/pictures/portrait.png'
  );
  const [picX, setPicX] = useState(
    editingCommand?.type === 'ShowPicture'
      ? String(editingCommand.x)
      : editingCommand?.type === 'MovePicture'
        ? String(editingCommand.targetX)
        : '400'
  );
  const [picY, setPicY] = useState(
    editingCommand?.type === 'ShowPicture'
      ? String(editingCommand.y)
      : editingCommand?.type === 'MovePicture'
        ? String(editingCommand.targetY)
        : '240'
  );
  const [fxColor, setFxColor] = useState(
    editingCommand?.type === 'TintScreen' || editingCommand?.type === 'FlashScreen'
      ? editingCommand.color
      : '#0b1536'
  );
  const [fxIntensity, setFxIntensity] = useState(
    editingCommand?.type === 'TintScreen' ? String(editingCommand.intensity) : '0.62'
  );
  const [fxDur, setFxDur] = useState(
    editingCommand?.type === 'TintScreen' ||
      editingCommand?.type === 'FlashScreen' ||
      editingCommand?.type === 'ShakeScreen'
      ? String(editingCommand.duration)
      : '0.8'
  );
  const [tintPreset, setTintPreset] = useState<TintPresetKind>(
    editingCommand?.type === 'TintScreen' ? editingCommand.preset ?? 'Custom' : 'Night'
  );
  const [tintBlendMode, setTintBlendMode] = useState<TintBlendMode>(
    editingCommand?.type === 'TintScreen' ? editingCommand.blendMode ?? 'normal' : 'multiply'
  );
  const [tintWait, setTintWait] = useState<boolean>(
    editingCommand?.type === 'TintScreen' ? Boolean(editingCommand.waitForCompletion) : false
  );
  const [shakePower, setShakePower] = useState(
    editingCommand?.type === 'ShakeScreen' ? String(editingCommand.power) : '6'
  );
  const [animClipId, setAnimClipId] = useState(
    editingCommand?.type === 'PlayAnimation'
      ? editingCommand.clipId
      : clips[0]?.clipId ?? 'clip_hero_slash'
  );
  const [animPositionOverride, setAnimPositionOverride] = useState<string>(
    editingCommand?.type === 'PlayAnimation' ? editingCommand.positionOverride ?? '' : ''
  );
  const [animHueOverride, setAnimHueOverride] = useState<string>(
    editingCommand?.type === 'PlayAnimation' && typeof editingCommand.hueOverride === 'number'
      ? String(editingCommand.hueOverride)
      : ''
  );
  const [animDealDamage, setAnimDealDamage] = useState<boolean>(
    editingCommand?.type === 'PlayAnimation' ? editingCommand.dealDamage !== false : true
  );
  const [vfxPresetId, setVfxPresetId] = useState(
    editingCommand?.type === 'PlayParticleEffect'
      ? editingCommand.presetId
      : particlePresets[0]?.id ?? 'fx_arcane_nova'
  );
  const [vfxTarget, setVfxTarget] = useState<'Player' | 'Self' | 'Center' | 'Screen'>(
    editingCommand?.type === 'PlayParticleEffect' ? editingCommand.target : 'Player'
  );
  const [vfxOffsetX, setVfxOffsetX] = useState(
    editingCommand?.type === 'PlayParticleEffect' ? String(editingCommand.offsetX) : '0'
  );
  const [vfxOffsetY, setVfxOffsetY] = useState(
    editingCommand?.type === 'PlayParticleEffect' ? String(editingCommand.offsetY) : '0'
  );
  const [weatherPresetId, setWeatherPresetId] = useState(
    editingCommand?.type === 'SetMapWeather' ? editingCommand.presetId : 'fx_weather_rain'
  );
  const [weatherIntensity, setWeatherIntensity] = useState(
    editingCommand?.type === 'SetMapWeather' && typeof editingCommand.intensity === 'number'
      ? String(editingCommand.intensity)
      : '1'
  );

  // Advanced & CallJson
  const [commonEventId, setCommonEventId] = useState(
    editingCommand?.type === 'CallCommonEvent'
      ? editingCommand.commonEventId
      : commonEvents[0]?.id ?? 'ce_unlock_dash_reward'
  );
  const [entitySelector, setEntitySelector] = useState(
    editingCommand?.type === 'CallEntityEvent' ? editingCommand.targetSelector : 'ent_totem_01'
  );
  const [entityTrigger, setEntityTrigger] = useState<TriggerType>(
    editingCommand?.type === 'CallEntityEvent' ? editingCommand.triggerType : 'OnInteract'
  );
  const [callJsonPath, setCallJsonPath] = useState(
    editingCommand?.type === 'CallJson'
      ? editingCommand.filePath
      : jsonScripts[0]?.filePath ?? 'data/cutscenes/chest_reward.json'
  );
  const [callJsonParams, setCallJsonParams] = useState<{ key: string; value: string }[]>(
    editingCommand?.type === 'CallJson'
      ? Object.entries(editingCommand.parameters).map(([key, value]) => ({ key, value }))
      : Object.entries(jsonScripts[0]?.parameters ?? { itemId: 'item_healing_herb', amount: '2' }).map(
          ([key, value]) => ({ key, value })
        )
  );
  const [pluginCmdId, setPluginCmdId] = useState(
    editingCommand?.type === 'RunPluginCommand' ? editingCommand.commandId : 'UnlockDash'
  );
  const [dashSpeed, setDashSpeed] = useState(
    editingCommand?.type === 'RunPluginCommand'
      ? editingCommand.parameters.speed ?? '460'
      : '460'
  );
  const [dashCooldown, setDashCooldown] = useState(
    editingCommand?.type === 'RunPluginCommand'
      ? editingCommand.parameters.cooldown ?? '0.75'
      : '0.75'
  );
  const [scriptExpr, setScriptExpr] = useState(
    editingCommand?.type === 'RunCustomScript'
      ? editingCommand.scriptExpression
      : 'self.vx = Math.cos(time * 2) * 110;'
  );

  const handleSelectCategory = (cat: CommandCategory) => {
    setActiveCategory(cat);
    const catDef = CATEGORIES.find((c) => c.id === cat);
    if (catDef && !catDef.types.includes(cmdType)) {
      setCmdType(catDef.types[0]);
    }
  };

  const handleSelectJsonPreset = (filePath: string) => {
    setCallJsonPath(filePath);
    const found = jsonScripts.find((s) => s.filePath === filePath);
    if (found) {
      setCallJsonParams(
        Object.entries(found.parameters).map(([key, value]) => ({ key, value }))
      );
    }
  };

  const buildCommand = (): EventCommand => {
    const id = editingCommand?.id ?? 'cmd_' + Math.random().toString(36).slice(2, 8);
    switch (cmdType) {
      case 'ShowText':
        return {
          id,
          type: 'ShowText',
          speaker: speaker || entityName,
          faceId,
          position: textPos,
          typewriterSpeed: Number(typeSpeed) || 45,
          text: textBody,
        };
      case 'ShowChoices':
        return {
          id,
          type: 'ShowChoices',
          prompt: choicePrompt,
          cancelType: -1,
          branches: choiceLabels.map((lbl, idx) => ({
            label: lbl || `Choice ${idx + 1}`,
            commands:
              editingCommand?.type === 'ShowChoices'
                ? editingCommand.branches[idx]?.commands ?? []
                : [],
          })),
        };
      case 'InputNumber':
        return {
          id,
          type: 'InputNumber',
          variableKey: inputVarKey || 'passcode',
          digits: Math.max(1, Math.min(8, Number(inputDigits) || 4)),
        };
      case 'ShowScrollingText':
        return {
          id,
          type: 'ShowScrollingText',
          text: textBody,
          scrollSpeed: Number(scrollSpeed) || 42,
        };
      case 'IfCondition':
        return {
          id,
          type: 'IfCondition',
          sourceType: ifSource,
          key: ifKey,
          operator: ifOp,
          compareValue: ifCompareVal,
          thenCommands:
            editingCommand?.type === 'IfCondition' ? editingCommand.thenCommands : [],
          elseCommands:
            editingCommand?.type === 'IfCondition' ? editingCommand.elseCommands : [],
        };
      case 'Loop':
        return {
          id,
          type: 'Loop',
          repeatCount: Math.max(0, Number(loopCount) || 0),
          commands: editingCommand?.type === 'Loop' ? editingCommand.commands : [],
        };
      case 'BreakLoop':
        return { id, type: 'BreakLoop' };
      case 'Wait':
        return {
          id,
          type: 'Wait',
          seconds: Math.max(0, Number(waitSec) || 0),
          frames: Math.max(0, Number(waitFrames) || 0),
        };
      case 'Label':
        return { id, type: 'Label', labelName: labelName || 'start' };
      case 'JumpToLabel':
        return { id, type: 'JumpToLabel', labelName: labelName || 'start' };
      case 'ExitEventProcessing':
        return { id, type: 'ExitEventProcessing' };
      case 'ControlSwitches':
        return { id, type: 'ControlSwitches', switchKey, operation: switchOp };
      case 'ControlSelfSwitch':
        return {
          id,
          type: 'ControlSelfSwitch',
          targetInstanceId: ssTarget || 'Self',
          key: ssKey,
          value: ssVal,
        };
      case 'ControlVariables':
        return {
          id,
          type: 'ControlVariables',
          variableKey: varKey || 'gold',
          operation: varOp,
          operandType: varOperand,
          value: varVal,
          randomMin: Number(randMin) || 1,
          randomMax: Number(randMax) || 10,
          databaseTable: dbTable,
          databaseRowId: dbRowId,
          databaseField: dbField,
        };
      case 'ControlTimer':
        return {
          id,
          type: 'ControlTimer',
          action: timerAction,
          seconds: Number(timerSeconds) || 60,
        };
      case 'SaveGame':
        return {
          id,
          type: 'SaveGame',
          mode:
            saveLoadMode === 'Slot' || saveLoadMode === 'QuickSave'
              ? saveLoadMode
              : 'OpenMenu',
          slotIndex: Math.max(0, Math.min(7, (Number(saveSlotNumber) || 1) - 1)),
          showToast: saveShowToast,
        };
      case 'LoadGame':
        return {
          id,
          type: 'LoadGame',
          mode:
            saveLoadMode === 'Slot' || saveLoadMode === 'QuickLoad'
              ? saveLoadMode
              : 'OpenMenu',
          slotIndex: Math.max(0, Math.min(7, (Number(saveSlotNumber) || 1) - 1)),
        };
      case 'ApplyStatusEffect':
        return {
          id,
          type: 'ApplyStatusEffect',
          target: statusTarget,
          statusId: statusId || 'status_poison',
          durationTurns: Math.max(1, Number(statusTurns) || 3),
          stacks: Math.max(1, Number(statusStacks) || 1),
        };
      case 'CureStatusEffect':
        return {
          id,
          type: 'CureStatusEffect',
          target: statusTarget,
          statusId: statusId || 'ALL',
        };
      case 'OpenCraftingMenu':
        return {
          id,
          type: 'OpenCraftingMenu',
          stationFilter: craftStation || 'Any',
          title: craftTitle.trim() || undefined,
        };
      case 'CraftItem':
        return {
          id,
          type: 'CraftItem',
          recipeId: craftRecipeId || craftingRecipes[0]?.id || 'recipe_elixir_vitality',
          count: Math.max(1, Number(craftCount) || 1),
        };
      case 'GrantRandomEquipment':
        return {
          id,
          type: 'GrantRandomEquipment',
          templateId:
            equipTemplateId || equipmentTemplates[0]?.id || BUILTIN_EQUIPMENT_TEMPLATES[0].id,
          rulesetOverride: equipRulesetOverride
            ? (equipRulesetOverride as EquipmentRuleset)
            : undefined,
          minEnchant: Math.max(0, Number(equipMinEnchant) || 0),
          maxEnchant: Math.max(0, Number(equipMaxEnchant) || 0),
          autoEquip: equipAutoEquip,
        };
      case 'OpenEnchantMenu':
        return {
          id,
          type: 'OpenEnchantMenu',
          title: enchantMenuTitle.trim() || undefined,
        };
      case 'SetMoveRoute':
        return {
          id,
          type: 'SetMoveRoute',
          targetInstanceId: moveTarget || 'Self',
          waitForCompletion: moveWait,
          steps: moveSteps,
        };
      case 'SetVelocity':
        return {
          id,
          type: 'SetVelocity',
          target: velTarget,
          vx: Number(vx) || 0,
          vy: Number(vy) || 0,
          mode: velMode,
        };
      case 'ApplyForce':
        return {
          id,
          type: 'ApplyForce',
          target: velTarget === 'Other' ? 'Other' : 'Self',
          forceX: Number(vx) || 0,
          forceY: Number(vy) || 0,
        };
      case 'TransferPlayer':
        return {
          id,
          type: 'TransferPlayer',
          targetMapId: transferMapId || 'map_02',
          targetX: Number(transferX) || 128,
          targetY: Number(transferY) || 256,
          useFade: true,
        };
      case 'SpawnEntity':
        return {
          id,
          type: 'SpawnEntity',
          prefabId: spawnPrefab || 'prefab_fireball',
          spawnOffsetX: -18,
          spawnOffsetY: 4,
          initialVelocityX: Number(vx) || -180,
          initialVelocityY: Number(vy) || 0,
        };
      case 'DestroyEntity':
        return { id, type: 'DestroyEntity', targetInstanceId: destroyTarget || 'Self' };
      case 'PlayBGM':
        return { id, type: 'PlayBGM', audioId, volume: Number(audioVol) || 0.8 };
      case 'FadeOutBGM':
        return { id, type: 'FadeOutBGM', duration: Number(fadeDur) || 1.5 };
      case 'PlaySE':
        return { id, type: 'PlaySE', audioId, volume: Number(audioVol) || 0.9 };
      case 'ShowPicture':
        return {
          id,
          type: 'ShowPicture',
          pictureId: Number(picId) || 1,
          imagePath: picPath,
          x: Number(picX) || 400,
          y: Number(picY) || 240,
          opacity: 1,
        };
      case 'MovePicture':
        return {
          id,
          type: 'MovePicture',
          pictureId: Number(picId) || 1,
          targetX: Number(picX) || 400,
          targetY: Number(picY) || 200,
          targetOpacity: 1,
          duration: 0.5,
          waitForCompletion: true,
        };
      case 'ErasePicture':
        return { id, type: 'ErasePicture', pictureId: Number(picId) || 1 };
      case 'TintScreen': {
        const parsedIntensity = Number(fxIntensity);
        const safeIntensity =
          tintPreset === 'Clear'
            ? 0
            : Number.isFinite(parsedIntensity)
              ? Math.max(0, Math.min(0.95, parsedIntensity))
              : 0.45;
        const parsedDur = Number(fxDur);
        return {
          id,
          type: 'TintScreen',
          color: fxColor,
          intensity: safeIntensity,
          duration: Number.isFinite(parsedDur) ? Math.max(0, parsedDur) : 0.6,
          waitForCompletion: tintWait,
          preset: tintPreset,
          blendMode: tintBlendMode,
        };
      }
      case 'FlashScreen':
        return {
          id,
          type: 'FlashScreen',
          color: fxColor,
          duration: Number(fxDur) || 0.25,
          waitForCompletion: false,
        };
      case 'ShakeScreen':
        return {
          id,
          type: 'ShakeScreen',
          power: Number(shakePower) || 5,
          speed: 22,
          duration: Number(fxDur) || 0.35,
          waitForCompletion: false,
        };
      case 'PlayAnimation':
        return {
          id,
          type: 'PlayAnimation',
          clipId: animClipId,
          targetInstanceId: destroyTarget || 'Self',
          waitForCompletion: false,
          positionOverride: animPositionOverride
            ? (animPositionOverride as AnimationPosition)
            : undefined,
          hueOverride:
            animHueOverride.trim() !== '' && Number.isFinite(Number(animHueOverride))
              ? Number(animHueOverride)
              : undefined,
          dealDamage: animDealDamage,
        };
      case 'PlayParticleEffect':
        return {
          id,
          type: 'PlayParticleEffect',
          presetId: vfxPresetId,
          target: vfxTarget,
          offsetX: Number(vfxOffsetX) || 0,
          offsetY: Number(vfxOffsetY) || 0,
          waitForCompletion: false,
        };
      case 'SetMapWeather': {
        const mult = Number(weatherIntensity);
        return {
          id,
          type: 'SetMapWeather',
          presetId: weatherPresetId,
          intensity: Number.isFinite(mult) && mult > 0 ? Math.max(0.25, Math.min(3, mult)) : 1,
        };
      }
      case 'CallCommonEvent':
        return { id, type: 'CallCommonEvent', commonEventId };
      case 'CallEntityEvent':
        return {
          id,
          type: 'CallEntityEvent',
          targetSelector: entitySelector,
          triggerType: entityTrigger,
        };
      case 'CallJson': {
        const params: Record<string, string> = {};
        for (const p of callJsonParams) {
          if (p.key.trim()) params[p.key.trim()] = p.value;
        }
        return { id, type: 'CallJson', filePath: callJsonPath, parameters: params };
      }
      case 'RunPluginCommand':
        return {
          id,
          type: 'RunPluginCommand',
          commandId: pluginCmdId || 'UnlockDash',
          parameters: { speed: dashSpeed || '460', cooldown: dashCooldown || '0.75' },
        };
      case 'RunCustomScript':
        return { id, type: 'RunCustomScript', scriptExpression: scriptExpr };
    }
  };

  const currentCatTypes =
    CATEGORIES.find((c) => c.id === activeCategory)?.types ?? [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSave(trigger, buildCommand(), isEdit);
          onClose();
        }}
        className="flex max-h-[88vh] w-full max-w-3xl flex-col rounded-lg border border-slate-700 bg-[#131B2E] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              {isEdit ? 'Edit Event Command' : '+ Add Event Command (RPG Maker MV + CallJson)'}
            </h2>
            <p className="text-xs text-slate-400">
              Target Entity: {entityName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Trigger + 6 Category Tabs */}
        <div className="border-b border-slate-800 bg-[#0F172A] px-5 pt-3">
          <div className="mb-3 flex items-center gap-3 text-xs">
            <label className="font-medium text-slate-300">Trigger Block:</label>
            <select
              value={trigger}
              disabled={isEdit}
              onChange={(e) => setTrigger(e.target.value as TriggerType)}
              className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100 disabled:opacity-60"
            >
              <option value="EveryFrame">EveryFrame (Immediate 60 FPS)</option>
              <option value="OnCollide">OnCollide (Physics)</option>
              <option value="OnInteract">OnInteract (Coroutine Stack)</option>
            </select>
          </div>

          <div className="flex flex-wrap gap-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleSelectCategory(cat.id)}
                className={`rounded-t px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  activeCategory === cat.id
                    ? 'bg-[#131B2E] text-blue-400 border-t border-x border-slate-700'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Body: Left command selector + Right parameter fields */}
        <div className="grid min-h-0 flex-1 grid-cols-12 overflow-hidden text-xs">
          <div className="col-span-4 overflow-y-auto border-r border-slate-800 bg-[#0B1120] p-3 space-y-1">
            {currentCatTypes.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setCmdType(t)}
                className={`w-full rounded px-2.5 py-2 text-left font-mono transition-colors ${
                  cmdType === t
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="col-span-8 overflow-y-auto p-4 space-y-3">
            {cmdType === 'ShowText' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-slate-400">Speaker</label>
                    <input
                      value={speaker}
                      onChange={(e) => setSpeaker(e.target.value)}
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">Window Position</label>
                    <select
                      value={textPos}
                      onChange={(e) =>
                        setTextPos(e.target.value as 'Top' | 'Middle' | 'Bottom')
                      }
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                    >
                      <option value="Top">Top</option>
                      <option value="Middle">Middle</option>
                      <option value="Bottom">Bottom</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-slate-400">Face ID (Optional)</label>
                    <input
                      value={faceId}
                      onChange={(e) => setFaceId(e.target.value)}
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">Typewriter (chars/s)</label>
                    <input
                      type="number"
                      value={typeSpeed}
                      onChange={(e) => setTypeSpeed(e.target.value)}
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono tabular-nums text-slate-100"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Message Text (supports $param)</label>
                  <textarea
                    rows={4}
                    value={textBody}
                    onChange={(e) => setTextBody(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                  />
                </div>
              </>
            )}

            {cmdType === 'ShowChoices' && (
              <>
                <div>
                  <label className="mb-1 block text-slate-400">Choice Prompt</label>
                  <input
                    value={choicePrompt}
                    onChange={(e) => setChoicePrompt(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                  />
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Branches (up to 6)</span>
                    {choiceLabels.length < 6 && (
                      <button
                        type="button"
                        onClick={() =>
                          setChoiceLabels((p) => [...p, `Choice ${p.length + 1}`])
                        }
                        className="flex items-center gap-1 rounded bg-slate-800 px-2 py-1 text-blue-400 hover:bg-slate-700"
                      >
                        <Plus className="h-3 w-3" /> Add Choice
                      </button>
                    )}
                  </div>
                  {choiceLabels.map((lbl, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="w-16 text-slate-500">#{idx + 1}</span>
                      <input
                        value={lbl}
                        onChange={(e) =>
                          setChoiceLabels((prev) =>
                            prev.map((x, i) => (i === idx ? e.target.value : x))
                          )
                        }
                        className="flex-1 rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-slate-100"
                      />
                      {choiceLabels.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setChoiceLabels((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-1 text-slate-500 hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}

            {cmdType === 'InputNumber' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-slate-400">Store in Variable</label>
                  <input
                    value={inputVarKey}
                    onChange={(e) => setInputVarKey(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Digits (1-8)</label>
                  <input
                    type="number"
                    min={1}
                    max={8}
                    value={inputDigits}
                    onChange={(e) => setInputDigits(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                  />
                </div>
              </div>
            )}

            {cmdType === 'ShowScrollingText' && (
              <>
                <div>
                  <label className="mb-1 block text-slate-400">Scroll Speed (px/s)</label>
                  <input
                    type="number"
                    value={scrollSpeed}
                    onChange={(e) => setScrollSpeed(e.target.value)}
                    className="w-40 rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Intro / Credits Text</label>
                  <textarea
                    rows={5}
                    value={textBody}
                    onChange={(e) => setTextBody(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                  />
                </div>
              </>
            )}

            {cmdType === 'IfCondition' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-slate-400">Condition Source</label>
                  <select
                    value={ifSource}
                    onChange={(e) => setIfSource(e.target.value as typeof ifSource)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                  >
                    <option value="Switch">GlobalSwitch</option>
                    <option value="SelfSwitch">SelfSwitch</option>
                    <option value="Variable">Variable</option>
                    <option value="KeyInput">KeyInput</option>
                    <option value="Formula">Formula</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Key / Formula</label>
                  <input
                    value={ifKey}
                    onChange={(e) => setIfKey(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Operator</label>
                  <select
                    value={ifOp}
                    onChange={(e) => setIfOp(e.target.value as typeof ifOp)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                  >
                    <option value="Equals">Equals</option>
                    <option value="NotEquals">NotEquals</option>
                    <option value="Greater">Greater</option>
                    <option value="GreaterOrEqual">GreaterOrEqual</option>
                    <option value="Less">Less</option>
                    <option value="LessOrEqual">LessOrEqual</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Compare Value</label>
                  <input
                    value={ifCompareVal}
                    onChange={(e) => setIfCompareVal(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                  />
                </div>
              </div>
            )}

            {cmdType === 'Loop' && (
              <div>
                <label className="mb-1 block text-slate-400">
                  Repeat Count (0 = Infinite until BreakLoop)
                </label>
                <input
                  type="number"
                  min={0}
                  value={loopCount}
                  onChange={(e) => setLoopCount(e.target.value)}
                  className="w-40 rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                />
              </div>
            )}

            {cmdType === 'Wait' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-slate-400">Seconds</label>
                  <input
                    type="number"
                    step={0.05}
                    value={waitSec}
                    onChange={(e) => setWaitSec(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Frames (overrides sec if &gt; 0)</label>
                  <input
                    type="number"
                    value={waitFrames}
                    onChange={(e) => setWaitFrames(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                  />
                </div>
              </div>
            )}

            {(cmdType === 'Label' || cmdType === 'JumpToLabel') && (
              <div>
                <label className="mb-1 block text-slate-400">Label Name</label>
                <input
                  value={labelName}
                  onChange={(e) => setLabelName(e.target.value)}
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                />
              </div>
            )}

            {(cmdType === 'BreakLoop' || cmdType === 'ExitEventProcessing') && (
              <p className="text-slate-400">
                No parameters needed. {cmdType} immediately alters the current Coroutine frame.
              </p>
            )}

            {cmdType === 'ControlSwitches' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-slate-400">Global Switch Key</label>
                  <input
                    value={switchKey}
                    onChange={(e) => setSwitchKey(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Operation</label>
                  <select
                    value={switchOp}
                    onChange={(e) => setSwitchOp(e.target.value as typeof switchOp)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                  >
                    <option value="On">On</option>
                    <option value="Off">Off</option>
                    <option value="Toggle">Toggle</option>
                  </select>
                </div>
              </div>
            )}

            {cmdType === 'ControlSelfSwitch' && (
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-slate-400">Target Entity</label>
                  <input
                    value={ssTarget}
                    onChange={(e) => setSsTarget(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Self Switch</label>
                  <select
                    value={ssKey}
                    onChange={(e) => setSsKey(e.target.value as 'A' | 'B' | 'C' | 'D')}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                  >
                    <option value="A">A</option>
                    <option value="B">B</option>
                    <option value="C">C</option>
                    <option value="D">D</option>
                  </select>
                </div>
                <div className="flex items-end pb-1.5">
                  <label className="flex items-center gap-2 text-slate-200">
                    <input
                      type="checkbox"
                      checked={ssVal}
                      onChange={(e) => setSsVal(e.target.checked)}
                      className="accent-blue-500"
                    />
                    Enabled (ON)
                  </label>
                </div>
              </div>
            )}

            {cmdType === 'ControlVariables' && (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="mb-1 block text-slate-400">Variable Key</label>
                    <input
                      value={varKey}
                      onChange={(e) => setVarKey(e.target.value)}
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">Operation</label>
                    <select
                      value={varOp}
                      onChange={(e) => setVarOp(e.target.value as typeof varOp)}
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                    >
                      <option value="Set">Set</option>
                      <option value="Add">Add</option>
                      <option value="Subtract">Subtract</option>
                      <option value="Multiply">Multiply</option>
                      <option value="Divide">Divide</option>
                      <option value="Mod">Mod</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">Operand Source</label>
                    <select
                      value={varOperand}
                      onChange={(e) => setVarOperand(e.target.value as typeof varOperand)}
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                    >
                      <option value="Constant">Constant</option>
                      <option value="Variable">Variable</option>
                      <option value="Random">Random Range</option>
                      <option value="Database">Database Field</option>
                      <option value="DeltaTime">DeltaTime</option>
                      <option value="Arg">CallJson $Arg</option>
                    </select>
                  </div>
                </div>
                {varOperand === 'Random' ? (
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="number"
                      value={randMin}
                      onChange={(e) => setRandMin(e.target.value)}
                      placeholder="Min"
                      className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                    />
                    <input
                      type="number"
                      value={randMax}
                      onChange={(e) => setRandMax(e.target.value)}
                      placeholder="Max"
                      className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                    />
                  </div>
                ) : varOperand === 'Database' ? (
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      value={dbTable}
                      onChange={(e) => setDbTable(e.target.value)}
                      placeholder="Table"
                      className="rounded border border-slate-700 bg-slate-900 px-2 py-1.5 font-mono text-slate-100"
                    />
                    <input
                      value={dbRowId}
                      onChange={(e) => setDbRowId(e.target.value)}
                      placeholder="Row ID"
                      className="rounded border border-slate-700 bg-slate-900 px-2 py-1.5 font-mono text-slate-100"
                    />
                    <input
                      value={dbField}
                      onChange={(e) => setDbField(e.target.value)}
                      placeholder="Field"
                      className="rounded border border-slate-700 bg-slate-900 px-2 py-1.5 font-mono text-slate-100"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="mb-1 block text-slate-400">Operand Value / Key</label>
                    <input
                      value={varVal}
                      onChange={(e) => setVarVal(e.target.value)}
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                    />
                  </div>
                )}
              </div>
            )}

            {cmdType === 'ControlTimer' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-slate-400">Action</label>
                  <select
                    value={timerAction}
                    onChange={(e) => setTimerAction(e.target.value as typeof timerAction)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                  >
                    <option value="Start">Start</option>
                    <option value="Stop">Stop</option>
                    <option value="Hide">Hide</option>
                  </select>
                </div>
                {timerAction === 'Start' && (
                  <div>
                    <label className="mb-1 block text-slate-400">Seconds</label>
                    <input
                      type="number"
                      value={timerSeconds}
                      onChange={(e) => setTimerSeconds(e.target.value)}
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                    />
                  </div>
                )}
              </div>
            )}

            {(cmdType === 'SaveGame' || cmdType === 'LoadGame') && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-slate-400">Mode</label>
                    <select
                      value={saveLoadMode}
                      onChange={(e) => setSaveLoadMode(e.target.value)}
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                    >
                      <option value="OpenMenu">OpenMenu (Player picks slot)</option>
                      <option value="Slot">Slot (Direct Save/Load slot)</option>
                      <option value={cmdType === 'SaveGame' ? 'QuickSave' : 'QuickLoad'}>
                        {cmdType === 'SaveGame' ? 'QuickSave (Slot 1)' : 'QuickLoad (Slot 1)'}
                      </option>
                    </select>
                  </div>
                  {saveLoadMode === 'Slot' && (
                    <div>
                      <label className="mb-1 block text-slate-400">Slot Number (1–8)</label>
                      <input
                        type="number"
                        min={1}
                        max={8}
                        value={saveSlotNumber}
                        onChange={(e) => setSaveSlotNumber(e.target.value)}
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                      />
                    </div>
                  )}
                </div>
                {cmdType === 'SaveGame' && (
                  <label className="flex items-center gap-2 text-slate-200">
                    <input
                      type="checkbox"
                      checked={saveShowToast}
                      onChange={(e) => setSaveShowToast(e.target.checked)}
                      className="accent-blue-500"
                    />
                    Play Save Chime &amp; Show Feedback
                  </label>
                )}
              </div>
            )}

            {(cmdType === 'ApplyStatusEffect' || cmdType === 'CureStatusEffect') && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-slate-400">Target</label>
                  <select
                    value={statusTarget}
                    onChange={(e) =>
                      setStatusTarget(e.target.value as 'Player' | 'Self' | 'Other')
                    }
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                  >
                    <option value="Player">Player</option>
                    <option value="Self">Self</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div className={cmdType === 'CureStatusEffect' ? 'col-span-3' : 'col-span-1'}>
                  <label className="mb-1 block text-slate-400">Status Effect</label>
                  <select
                    value={statusId}
                    onChange={(e) => setStatusId(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                  >
                    {cmdType === 'CureStatusEffect' && (
                      <option value="ALL">ALL (Cure All Statuses)</option>
                    )}
                    {(statusEffects.length > 0 ? statusEffects : BUILTIN_STATUS_EFFECTS).map((s) => (
                      <option key={s.id} value={s.id}>
                        [{s.badge}] {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                {cmdType === 'ApplyStatusEffect' && (
                  <>
                    <div>
                      <label className="mb-1 block text-slate-400">Turns</label>
                      <input
                        type="number"
                        min={1}
                        max={30}
                        value={statusTurns}
                        onChange={(e) => setStatusTurns(e.target.value)}
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-slate-400">Stacks</label>
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={statusStacks}
                        onChange={(e) => setStatusStacks(e.target.value)}
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                      />
                    </div>
                  </>
                )}
              </div>
            )}

            {cmdType === 'OpenCraftingMenu' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-slate-400">Station Filter</label>
                  <select
                    value={craftStation}
                    onChange={(e) => setCraftStation(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                  >
                    {CRAFTING_STATIONS.map((st) => (
                      <option key={st} value={st}>
                        {st === 'Any' ? 'All Stations (Any)' : st}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Optional Header Title</label>
                  <input
                    type="text"
                    value={craftTitle}
                    onChange={(e) => setCraftTitle(e.target.value)}
                    placeholder="e.g. Village Alchemy Bench"
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                  />
                </div>
              </div>
            )}

            {cmdType === 'CraftItem' && (
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="mb-1 block text-slate-400">Recipe</label>
                  <select
                    value={craftRecipeId}
                    onChange={(e) => setCraftRecipeId(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                  >
                    {(craftingRecipes.length > 0
                      ? craftingRecipes
                      : BUILTIN_CRAFTING_RECIPES
                    ).map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.station})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Repeat Count</label>
                  <input
                    type="number"
                    min={1}
                    max={99}
                    value={craftCount}
                    onChange={(e) => setCraftCount(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                  />
                </div>
              </div>
            )}

            {cmdType === 'GrantRandomEquipment' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-slate-400">Equipment Template</label>
                    <select
                      value={equipTemplateId}
                      onChange={(e) => setEquipTemplateId(e.target.value)}
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                    >
                      {(equipmentTemplates.length > 0
                        ? equipmentTemplates
                        : BUILTIN_EQUIPMENT_TEMPLATES
                      ).map((tpl) => (
                        <option key={tpl.id} value={tpl.id}>
                          {tpl.name} ({tpl.slot} · {tpl.ruleset.replace('_', ' ')})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">Ruleset Override</label>
                    <select
                      value={equipRulesetOverride}
                      onChange={(e) => setEquipRulesetOverride(e.target.value)}
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                    >
                      <option value="">Use Template Default</option>
                      {(Object.keys(EQUIPMENT_RULESET_LABELS) as EquipmentRuleset[]).map((r) => (
                        <option key={r} value={r}>
                          {EQUIPMENT_RULESET_LABELS[r]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="mb-1 block text-slate-400">Min +Enchant</label>
                    <input
                      type="number"
                      min={0}
                      max={15}
                      value={equipMinEnchant}
                      onChange={(e) => setEquipMinEnchant(e.target.value)}
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">Max +Enchant</label>
                    <input
                      type="number"
                      min={0}
                      max={15}
                      value={equipMaxEnchant}
                      onChange={(e) => setEquipMaxEnchant(e.target.value)}
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                    />
                  </div>
                  <div className="flex items-end pb-1">
                    <label className="flex items-center gap-2 text-slate-200">
                      <input
                        type="checkbox"
                        checked={equipAutoEquip}
                        onChange={(e) => setEquipAutoEquip(e.target.checked)}
                        className="accent-blue-500"
                      />
                      Auto-Equip
                    </label>
                  </div>
                </div>
              </div>
            )}

            {cmdType === 'OpenEnchantMenu' && (
              <div>
                <label className="mb-1 block text-slate-400">Optional Forge Header Title</label>
                <input
                  type="text"
                  value={enchantMenuTitle}
                  onChange={(e) => setEnchantMenuTitle(e.target.value)}
                  placeholder="e.g. Chaos Goblin Anvil (+15)"
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                />
              </div>
            )}

            {cmdType === 'SetMoveRoute' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <input
                    value={moveTarget}
                    onChange={(e) => setMoveTarget(e.target.value)}
                    placeholder="Self / Player / InstanceId"
                    className="flex-1 rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                  />
                  <label className="flex items-center gap-2 text-slate-300">
                    <input
                      type="checkbox"
                      checked={moveWait}
                      onChange={(e) => setMoveWait(e.target.checked)}
                      className="accent-blue-500"
                    />
                    Wait For Completion
                  </label>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(['MoveLeft', 'MoveRight', 'MoveUp', 'MoveDown', 'Jump'] as const).map(
                    (act) => (
                      <button
                        key={act}
                        type="button"
                        onClick={() =>
                          setMoveSteps((p) => [...p, { action: act, value: 32 }])
                        }
                        className="rounded bg-slate-800 px-2.5 py-1 text-slate-200 hover:bg-slate-700"
                      >
                        + {act}
                      </button>
                    )
                  )}
                </div>
                <div className="space-y-1">
                  {moveSteps.map((s, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between rounded bg-slate-900 px-2.5 py-1 font-mono"
                    >
                      <span>
                        {idx + 1}. {s.action} ({s.value}px)
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setMoveSteps((p) => p.filter((_, i) => i !== idx))
                        }
                        className="text-slate-500 hover:text-red-400"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(cmdType === 'SetVelocity' || cmdType === 'ApplyForce') && (
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-slate-400">Target</label>
                  <select
                    value={velTarget}
                    onChange={(e) => setVelTarget(e.target.value as typeof velTarget)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                  >
                    <option value="Self">Self</option>
                    <option value="Other">Other</option>
                    <option value="Player">Player</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">X</label>
                  <input
                    type="number"
                    value={vx}
                    onChange={(e) => setVx(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Y</label>
                  <input
                    type="number"
                    value={vy}
                    onChange={(e) => setVy(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                  />
                </div>
                {cmdType === 'SetVelocity' && (
                  <div className="col-span-3">
                    <select
                      value={velMode}
                      onChange={(e) => setVelMode(e.target.value as 'Override' | 'Impulse')}
                      className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                    >
                      <option value="Override">Override</option>
                      <option value="Impulse">Impulse</option>
                    </select>
                  </div>
                )}
              </div>
            )}

            {cmdType === 'TransferPlayer' && (
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-slate-400">Target Map ID</label>
                  <input
                    value={transferMapId}
                    onChange={(e) => setTransferMapId(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Target X (px)</label>
                  <input
                    type="number"
                    value={transferX}
                    onChange={(e) => setTransferX(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Target Y (px)</label>
                  <input
                    type="number"
                    value={transferY}
                    onChange={(e) => setTransferY(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                  />
                </div>
              </div>
            )}

            {cmdType === 'SpawnEntity' && (
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-slate-400">Prefab ID</label>
                  <input
                    value={spawnPrefab}
                    onChange={(e) => setSpawnPrefab(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Vx</label>
                  <input
                    type="number"
                    value={vx}
                    onChange={(e) => setVx(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Vy</label>
                  <input
                    type="number"
                    value={vy}
                    onChange={(e) => setVy(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                  />
                </div>
              </div>
            )}

            {cmdType === 'DestroyEntity' && (
              <div>
                <label className="mb-1 block text-slate-400">Target Instance ID</label>
                <input
                  value={destroyTarget}
                  onChange={(e) => setDestroyTarget(e.target.value)}
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                />
              </div>
            )}

            {(cmdType === 'PlayBGM' || cmdType === 'PlaySE') && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-slate-400">Audio File Path</label>
                  <input
                    value={audioId}
                    onChange={(e) => setAudioId(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Volume (0-1)</label>
                  <input
                    type="number"
                    step={0.1}
                    value={audioVol}
                    onChange={(e) => setAudioVol(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                  />
                </div>
              </div>
            )}

            {cmdType === 'FadeOutBGM' && (
              <div>
                <label className="mb-1 block text-slate-400">Fade Duration (s)</label>
                <input
                  type="number"
                  step={0.1}
                  value={fadeDur}
                  onChange={(e) => setFadeDur(e.target.value)}
                  className="w-40 rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                />
              </div>
            )}

            {(cmdType === 'ShowPicture' ||
              cmdType === 'MovePicture' ||
              cmdType === 'ErasePicture') && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-slate-400">Picture ID</label>
                  <input
                    type="number"
                    value={picId}
                    onChange={(e) => setPicId(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                  />
                </div>
                {cmdType === 'ShowPicture' && (
                  <div>
                    <label className="mb-1 block text-slate-400">Image Path</label>
                    <input
                      value={picPath}
                      onChange={(e) => setPicPath(e.target.value)}
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                    />
                  </div>
                )}
                {cmdType !== 'ErasePicture' && (
                  <>
                    <div>
                      <label className="mb-1 block text-slate-400">X</label>
                      <input
                        type="number"
                        value={picX}
                        onChange={(e) => setPicX(e.target.value)}
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-slate-400">Y</label>
                      <input
                        type="number"
                        value={picY}
                        onChange={(e) => setPicY(e.target.value)}
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                      />
                    </div>
                  </>
                )}
              </div>
            )}

            {(cmdType === 'TintScreen' ||
              cmdType === 'FlashScreen' ||
              cmdType === 'ShakeScreen') && (
              <div className="space-y-3">
                {cmdType === 'TintScreen' && (
                  <div className="rounded border border-slate-800 bg-slate-900/70 p-2.5">
                    <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      Lighting Atmosphere Preset
                    </label>
                    <div className="grid grid-cols-5 gap-1.5">
                      {TINT_LIGHTING_PRESETS.map((tp) => {
                        const active = tintPreset === tp.preset;
                        return (
                          <button
                            key={tp.preset}
                            type="button"
                            onClick={() => {
                              setTintPreset(tp.preset);
                              setFxColor(tp.color);
                              setFxIntensity(String(tp.intensity));
                              setFxDur(String(tp.duration));
                              setTintBlendMode(tp.blendMode);
                            }}
                            className={`flex flex-col items-center gap-1 rounded border px-2 py-1.5 text-[11px] font-medium transition ${
                              active
                                ? 'border-blue-500 bg-blue-600/20 text-blue-200'
                                : 'border-slate-700 bg-slate-950/60 text-slate-300 hover:border-slate-500'
                            }`}
                            title={tp.description}
                          >
                            <span
                              className="h-3 w-8 rounded-sm border border-white/20"
                              style={{
                                background:
                                  tp.preset === 'Shine'
                                    ? 'linear-gradient(135deg, #fef9c3, #f59e0b)'
                                    : tp.preset === 'Night'
                                      ? 'linear-gradient(135deg, #1e3a8a, #020617)'
                                      : tp.preset === 'Sunset'
                                        ? 'linear-gradient(180deg, #6b21a8, #ea580c)'
                                        : 'linear-gradient(135deg, #334155, #0f172a)',
                              }}
                            />
                            <span>{tp.label}</span>
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => setTintPreset('Custom')}
                        className={`flex flex-col items-center justify-center gap-1 rounded border px-2 py-1.5 text-[11px] font-medium transition ${
                          tintPreset === 'Custom'
                            ? 'border-blue-500 bg-blue-600/20 text-blue-200'
                            : 'border-slate-700 bg-slate-950/60 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        <span
                          className="h-3 w-8 rounded-sm border border-white/20"
                          style={{ backgroundColor: fxColor }}
                        />
                        <span>Custom</span>
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-3">
                  {cmdType !== 'ShakeScreen' ? (
                    <div>
                      <label className="mb-1 block text-slate-400">Color</label>
                      <input
                        type="color"
                        value={fxColor}
                        onChange={(e) => {
                          setFxColor(e.target.value);
                          if (cmdType === 'TintScreen') setTintPreset('Custom');
                        }}
                        className="h-9 w-full rounded border border-slate-700 bg-slate-900"
                      />
                    </div>
                  ) : (
                    <div>
                      <label className="mb-1 block text-slate-400">Shake Power (px)</label>
                      <input
                        type="number"
                        value={shakePower}
                        onChange={(e) => setShakePower(e.target.value)}
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                      />
                    </div>
                  )}
                  {cmdType === 'TintScreen' && (
                    <div>
                      <label className="mb-1 block text-slate-400">Intensity (0-0.95)</label>
                      <input
                        type="number"
                        min={0}
                        max={0.95}
                        step={0.05}
                        value={fxIntensity}
                        onChange={(e) => setFxIntensity(e.target.value)}
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                      />
                    </div>
                  )}
                  <div>
                    <label className="mb-1 block text-slate-400">Transition (s)</label>
                    <input
                      type="number"
                      min={0}
                      step={0.05}
                      value={fxDur}
                      onChange={(e) => setFxDur(e.target.value)}
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                    />
                  </div>
                </div>

                {cmdType === 'TintScreen' && (
                  <div className="grid grid-cols-2 items-center gap-3">
                    <div>
                      <label className="mb-1 block text-slate-400">Blend Mode</label>
                      <select
                        value={tintBlendMode}
                        onChange={(e) => setTintBlendMode(e.target.value as TintBlendMode)}
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                      >
                        <option value="normal">Normal (Overlay)</option>
                        <option value="multiply">Multiply (Dark / Night)</option>
                        <option value="screen">Screen (Sun / Shine)</option>
                        <option value="lighter">Additive (Bloom)</option>
                      </select>
                    </div>
                    <label className="mt-4 flex cursor-pointer items-center gap-2 text-slate-200">
                      <input
                        type="checkbox"
                        checked={tintWait}
                        onChange={(e) => setTintWait(e.target.checked)}
                        className="accent-blue-500"
                      />
                      Wait for Transition Completion
                    </label>
                  </div>
                )}
              </div>
            )}

            {cmdType === 'PlayAnimation' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-slate-400">Director Animation Clip</label>
                    <select
                      value={animClipId}
                      onChange={(e) => setAnimClipId(e.target.value)}
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                    >
                      {clips.map((c) => (
                        <option key={c.clipId} value={c.clipId}>
                          {c.name} ({c.clipId})
                        </option>
                      ))}
                      {!clips.some((c) => c.clipId === animClipId) && animClipId && (
                        <option value={animClipId}>{animClipId}</option>
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">Target Entity</label>
                    <div className="flex gap-1.5">
                      <select
                        value={
                          destroyTarget === 'Player' ||
                          destroyTarget === 'Self' ||
                          destroyTarget === 'Other'
                            ? destroyTarget
                            : 'Custom'
                        }
                        onChange={(e) => {
                          if (e.target.value !== 'Custom') setDestroyTarget(e.target.value);
                        }}
                        className="w-28 rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-slate-100"
                      >
                        <option value="Self">Self</option>
                        <option value="Player">Player</option>
                        <option value="Other">Other</option>
                        <option value="Custom">Custom ID</option>
                      </select>
                      <input
                        value={destroyTarget}
                        onChange={(e) => setDestroyTarget(e.target.value)}
                        placeholder="Instance ID"
                        className="flex-1 rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="mb-1 block text-slate-400">MV Anchor Override</label>
                    <select
                      value={animPositionOverride}
                      onChange={(e) => setAnimPositionOverride(e.target.value)}
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-slate-100"
                    >
                      <option value="">Use Clip Default</option>
                      <option value="Head">Head</option>
                      <option value="Center">Center</option>
                      <option value="Feet">Feet</option>
                      <option value="Screen">Screen</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">Hue Override (-180..180)</label>
                    <input
                      type="number"
                      min={-180}
                      max={180}
                      placeholder="Clip default"
                      value={animHueOverride}
                      onChange={(e) => setAnimHueOverride(e.target.value)}
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                    />
                  </div>
                  <div className="flex items-end pb-1.5">
                    <label className="flex cursor-pointer items-center gap-2 text-slate-200">
                      <input
                        type="checkbox"
                        checked={animDealDamage}
                        onChange={(e) => setAnimDealDamage(e.target.checked)}
                        className="accent-blue-500"
                      />
                      Trigger Hitbox Cues
                    </label>
                  </div>
                </div>
              </div>
            )}

            {cmdType === 'PlayParticleEffect' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-slate-400">VFX / Particle Preset</label>
                  <select
                    value={vfxPresetId}
                    onChange={(e) => setVfxPresetId(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                  >
                    {particlePresets.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.category})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Anchor Target</label>
                  <select
                    value={vfxTarget}
                    onChange={(e) => setVfxTarget(e.target.value as typeof vfxTarget)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                  >
                    <option value="Player">Player</option>
                    <option value="Self">Self Event</option>
                    <option value="Center">Map Center</option>
                    <option value="Screen">Screen Overlay</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Offset X (px)</label>
                  <input
                    type="number"
                    value={vfxOffsetX}
                    onChange={(e) => setVfxOffsetX(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Offset Y (px)</label>
                  <input
                    type="number"
                    value={vfxOffsetY}
                    onChange={(e) => setVfxOffsetY(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                  />
                </div>
              </div>
            )}

            {cmdType === 'SetMapWeather' && (
              <div className="space-y-3">
                <div>
                  <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Quick Weather Type
                  </label>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[
                      { id: '', label: 'Clear' },
                      { id: 'fx_weather_wind', label: 'Wind' },
                      { id: 'fx_weather_storm', label: 'Storm' },
                      { id: 'fx_weather_rain', label: 'Rain' },
                      { id: 'fx_weather_snow', label: 'Snow' },
                    ].map((w) => (
                      <button
                        key={w.label}
                        type="button"
                        onClick={() => setWeatherPresetId(w.id)}
                        className={`rounded border px-2 py-1.5 text-xs font-medium transition ${
                          weatherPresetId === w.id
                            ? 'border-blue-500 bg-blue-600/20 text-blue-200'
                            : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        {w.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2">
                    <label className="mb-1 block text-slate-400">Map Weather Preset</label>
                    <select
                      value={weatherPresetId}
                      onChange={(e) => setWeatherPresetId(e.target.value)}
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-2 text-slate-100"
                    >
                      <option value="">Clear Weather (None)</option>
                      {mergeWeatherPresets(particlePresets)
                        .filter((p) => p.category === 'weather' || p.emitterMode === 'area_fullscreen')
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.id})
                          </option>
                        ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">Intensity (0.25 - 3x)</label>
                    <input
                      type="number"
                      min={0.25}
                      max={3}
                      step={0.25}
                      value={weatherIntensity}
                      onChange={(e) => setWeatherIntensity(e.target.value)}
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-2 font-mono text-slate-100"
                    />
                  </div>
                </div>
              </div>
            )}

            {cmdType === 'CallCommonEvent' && (
              <div>
                <label className="mb-1 block text-slate-400">Global Common Event</label>
                <select
                  value={commonEventId}
                  onChange={(e) => setCommonEventId(e.target.value)}
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-2 text-slate-100"
                >
                  {commonEvents.map((ce) => (
                    <option key={ce.id} value={ce.id}>
                      {ce.name} ({ce.id})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {cmdType === 'CallEntityEvent' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-slate-400">Target InstanceId / Tag</label>
                  <input
                    value={entitySelector}
                    onChange={(e) => setEntitySelector(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Trigger Type</label>
                  <select
                    value={entityTrigger}
                    onChange={(e) => setEntityTrigger(e.target.value as TriggerType)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                  >
                    <option value="OnInteract">OnInteract</option>
                    <option value="OnCollide">OnCollide</option>
                    <option value="EveryFrame">EveryFrame</option>
                  </select>
                </div>
              </div>
            )}

            {cmdType === 'CallJson' && (
              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-slate-400">
                    Select Reusable JSON Script (Confined to Project data/)
                  </label>
                  <select
                    value={callJsonPath}
                    onChange={(e) => handleSelectJsonPreset(e.target.value)}
                    className="mb-2 w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-blue-300"
                  >
                    {jsonScripts.map((s) => (
                      <option key={s.filePath} value={s.filePath}>
                        {s.filePath} — {s.name}
                      </option>
                    ))}
                  </select>
                  <input
                    value={callJsonPath}
                    onChange={(e) => setCallJsonPath(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                  />
                </div>

                <div className="space-y-2 border-t border-slate-800 pt-3">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">
                      Parameters Injected into ExecutionFrame ($key)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setCallJsonParams((p) => [...p, { key: 'param', value: '1' }])
                      }
                      className="flex items-center gap-1 rounded bg-slate-800 px-2 py-1 text-blue-400 hover:bg-slate-700"
                    >
                      <Plus className="h-3 w-3" /> Add Parameter
                    </button>
                  </div>
                  {callJsonParams.map((p, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2">
                      <input
                        value={p.key}
                        onChange={(e) =>
                          setCallJsonParams((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, key: e.target.value } : x
                            )
                          )
                        }
                        placeholder="key"
                        className="col-span-5 rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-amber-300"
                      />
                      <input
                        value={p.value}
                        onChange={(e) =>
                          setCallJsonParams((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, value: e.target.value } : x
                            )
                          )
                        }
                        placeholder="value"
                        className="col-span-6 rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-slate-100"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setCallJsonParams((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="col-span-1 flex items-center justify-center text-slate-500 hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {cmdType === 'RunPluginCommand' && (
              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-slate-400">Plugin Command ID</label>
                  <input
                    value={pluginCmdId}
                    onChange={(e) => setPluginCmdId(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-emerald-300"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-slate-400">Dash Speed (px/s)</label>
                    <input
                      type="number"
                      value={dashSpeed}
                      onChange={(e) => setDashSpeed(e.target.value)}
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-400">Cooldown (s)</label>
                    <input
                      type="number"
                      step={0.05}
                      value={dashCooldown}
                      onChange={(e) => setDashCooldown(e.target.value)}
                      className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                    />
                  </div>
                </div>
              </div>
            )}

            {cmdType === 'RunCustomScript' && (
              <div>
                <label className="mb-1 block text-slate-400">Script Expression</label>
                <textarea
                  rows={4}
                  value={scriptExpr}
                  onChange={(e) => setScriptExpr(e.target.value)}
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                />
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-800 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded bg-blue-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
          >
            {isEdit ? 'Save Command' : 'Insert Command'}
          </button>
        </div>
      </form>
    </div>
  );
};
