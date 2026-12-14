import React, { useState } from 'react';
import {
  X,
  Plus,
  Trash2,
  Volume2,
  Grid,
  Calculator,
  TrendingUp,
} from 'lucide-react';
import {
  AnimationClipMeta,
  CustomDatabaseData,
  DatabaseFieldSchema,
  FieldType,
  IconSheetConfig,
  Sprite2DAsset,
} from '../types/engine';
import {
  ICON_META,
  evalStatCurveAt,
  evaluateFormula,
  parseIconRef,
  parseStatCurve,
  parseStringArray,
} from '../utils/phase2Helpers';
import {
  BUILTIN_STATUS_EFFECTS,
  STATUS_EFFECTS_TABLE_ID,
  statusEffectToDatabaseRow,
} from '../utils/statusEffects';
import {
  BUILTIN_CRAFTING_ITEMS,
  BUILTIN_CRAFTING_RECIPES,
  CRAFTING_RECIPES_TABLE_ID,
  ITEMS_TABLE_ID,
  gameItemToDatabaseRow,
  recipeToDatabaseRow,
} from '../utils/craftingSystem';
import {
  BUILTIN_EQUIPMENT_TEMPLATES,
  EQUIPMENT_TEMPLATES_TABLE_ID,
  equipmentTemplateToDatabaseRow,
} from '../utils/equipmentSystem';
import { webAudioManager } from '../utils/audioManager';

interface DatabaseModalProps {
  database: CustomDatabaseData;
  sprites: Sprite2DAsset[];
  clips: AnimationClipMeta[];
  iconSheet: IconSheetConfig;
  embedded?: boolean;
  onChange: (next: CustomDatabaseData) => void;
  onClose: () => void;
}

const PHASE2_FIELD_TYPES: FieldType[] = [
  'String',
  'MultilineText',
  'Int',
  'Float',
  'Bool',
  'Color',
  'IconRef',
  'SpriteRef',
  'AudioRef',
  'TableRef',
  'Array',
  'StatCurve',
  'Formula',
];

const AUDIO_PRESETS = [
  'assets/audio/sfx/heal.wav',
  'assets/audio/sfx/slash.wav',
  'assets/audio/sfx/hit.wav',
  'assets/audio/sfx/dash.wav',
  'assets/audio/sfx/chest_open.wav',
  'assets/audio/sfx/coin.wav',
  'assets/audio/sfx/fire_cast.wav',
  'assets/audio/sfx/fireball.wav',
  'assets/audio/sfx/roar.wav',
  'assets/audio/sfx/chime.wav',
  'assets/audio/bgm/forest_theme.wav',
  'assets/audio/bgm/cavern_depths.wav',
  'assets/audio/bgm/title_theme.wav',
];

export const IconGlyph: React.FC<{ index: number; size?: number }> = ({
  index,
  size = 24,
}) => {
  const safeIdx = ((index % ICON_META.length) + ICON_META.length) % ICON_META.length;
  const meta = ICON_META[safeIdx];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className="shrink-0"
      aria-label={meta.name}
    >
      <rect width="24" height="24" rx="4" fill="#0b1120" stroke="#334155" strokeWidth="1" />
      {meta.shape === 'potion' && (
        <>
          <rect x="9" y="4" width="6" height="3" rx="1" fill="#cbd5e1" />
          <path d="M9 7h6l3 6a5 5 0 0 1-4.5 7h-3A5 5 0 0 1 6 13l3-6z" fill={meta.color} />
          <circle cx="10" cy="14" r="1.5" fill="#ffffff" opacity="0.45" />
        </>
      )}
      {meta.shape === 'leaf' && (
        <>
          <path d="M5 18C5 10 11 5 19 5c0 8-5 14-14 13z" fill={meta.color} />
          <path d="M6 18L16 8" stroke="#0f172a" strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}
      {meta.shape === 'sword' && (
        <>
          <path d="M17 4l3 3-9 9-3-3 9-9z" fill={meta.color} />
          <path d="M7 12l5 5" stroke="#eab308" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M5 19l3-3" stroke="#94a3b8" strokeWidth="2.2" strokeLinecap="round" />
        </>
      )}
      {meta.shape === 'shield' && (
        <path
          d="M12 4l7 3v5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V7l7-3z"
          fill={meta.color}
        />
      )}
      {meta.shape === 'gem' && (
        <polygon points="12,3 19,9 12,21 5,9" fill={meta.color} />
      )}
      {meta.shape === 'boot' && (
        <path d="M7 5h5v8l6 2v4H6V5z" fill={meta.color} />
      )}
      {meta.shape === 'scroll' && (
        <>
          <rect x="6" y="5" width="12" height="14" rx="2" fill={meta.color} />
          <line x1="9" y1="9" x2="15" y2="9" stroke="#0f172a" strokeWidth="1.5" />
          <line x1="9" y1="13" x2="15" y2="13" stroke="#0f172a" strokeWidth="1.5" />
        </>
      )}
      {meta.shape === 'key' && (
        <>
          <circle cx="8" cy="10" r="3.5" fill="none" stroke={meta.color} strokeWidth="2.2" />
          <path d="M11.5 10H19v3M16 10v2.5" stroke={meta.color} strokeWidth="2" />
        </>
      )}
      {meta.shape === 'orb' && (
        <>
          <circle cx="12" cy="12" r="6.5" fill={meta.color} />
          <circle cx="10" cy="10" r="2" fill="#ffffff" opacity="0.5" />
        </>
      )}
      {meta.shape === 'wand' && (
        <>
          <path d="M5 19L15 9" stroke="#92400e" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="16.5" cy="7.5" r="3.4" fill={meta.color} />
          <circle cx="15.5" cy="6.5" r="1.1" fill="#ffffff" opacity="0.7" />
        </>
      )}
      {meta.shape === 'bow' && (
        <>
          <path d="M8 4c6 3 6 13 0 16" fill="none" stroke={meta.color} strokeWidth="2.2" strokeLinecap="round" />
          <line x1="8" y1="4.5" x2="8" y2="19.5" stroke="#cbd5e1" strokeWidth="1.2" />
          <path d="M7 12h11M16 9.5l3 2.5-3 2.5" fill="none" stroke="#e2e8f0" strokeWidth="1.5" strokeLinecap="round" />
        </>
      )}
      {meta.shape === 'axe' && (
        <>
          <line x1="6" y1="19" x2="17" y2="6" stroke="#92400e" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M12 6c3.5-2 7 0 7 4s-3.5 5-6.5 3.5L12 6z" fill={meta.color} />
        </>
      )}
      {meta.shape === 'ring' && (
        <>
          <circle cx="12" cy="13.5" r="5.5" fill="none" stroke="#eab308" strokeWidth="2.4" />
          <polygon points="12,4 15,7.5 12,10 9,7.5" fill={meta.color} />
        </>
      )}
      {meta.shape === 'armor' && (
        <path
          d="M7 5l5 2 5-2 3 4-2 2v8H6v-8L4 9l3-4z"
          fill={meta.color}
        />
      )}
      {meta.shape === 'helm' && (
        <>
          <path d="M6 13a6 6 0 0 1 12 0v5h-3v-3H9v3H6v-5z" fill={meta.color} />
          <line x1="9" y1="12" x2="15" y2="12" stroke="#0b1120" strokeWidth="1.8" />
        </>
      )}
      {meta.shape === 'flame' && (
        <>
          <path
            d="M12 3c2 3 5 5.2 5 9.5a5 5 0 0 1-10 0c0-2.5 1.3-4.6 3-6.5.2 1.8 1 2.8 2 3.2-0.4-2.2 0-4.2 0-6.2z"
            fill={meta.color}
          />
          <circle cx="12" cy="14" r="2" fill="#fef08a" />
        </>
      )}
      {meta.shape === 'lightning' && (
        <polygon points="13,3 6,13 11,13 10,21 18,10 13,10" fill={meta.color} />
      )}
    </svg>
  );
};

export const DatabaseModal: React.FC<DatabaseModalProps> = ({
  database,
  sprites,
  clips,
  iconSheet,
  embedded = false,
  onChange,
  onClose,
}) => {
  const [activeTableIdx, setActiveTableIdx] = useState(0);
  const [selectedRowIdx, setSelectedRowIdx] = useState(0);
  const [newTableName, setNewTableName] = useState('');
  const [newColKey, setNewColKey] = useState('');
  const [newColType, setNewColType] = useState<FieldType>('String');
  const [newColRefTable, setNewColRefTable] = useState<string>(
    database.tables[0]?.tableId ?? ''
  );

  // Icon picker popup state
  const [iconPickerField, setIconPickerField] = useState<string | null>(null);
  // Array item add draft per fieldKey
  const [arrayDrafts, setArrayDrafts] = useState<Record<string, string>>({});
  // Formula sandbox variables
  const [formulaVars, setFormulaVars] = useState({
    'a.atk': 25,
    'a.mat': 20,
    'a.lvl': 12,
    'b.def': 10,
    'b.mdef': 8,
  });

  const activeTable = database.tables[activeTableIdx] ?? database.tables[0];
  const safeRowIdx = activeTable
    ? Math.min(selectedRowIdx, Math.max(0, activeTable.rows.length - 1))
    : 0;
  const activeRow = activeTable?.rows[safeRowIdx] ?? null;

  const defaultValueForType = (type: FieldType): string => {
    switch (type) {
      case 'Int':
        return '10';
      case 'Float':
        return '1.0';
      case 'Bool':
      case 'Boolean':
        return 'true';
      case 'Color':
        return '#38bdf8ff';
      case 'IconRef':
        return JSON.stringify({ sheet: iconSheet.sheetPath, index: 0 });
      case 'SpriteRef':
        return clips[0]?.clipId ?? sprites[0]?.id ?? 'spr_player';
      case 'AudioRef':
        return AUDIO_PRESETS[0];
      case 'TableRef':
      case 'Reference': {
        const refTbl = database.tables.find((t) => t.tableId === newColRefTable);
        return refTbl?.rows[0]?.id ?? '';
      }
      case 'Array':
        return '["skill_01"]';
      case 'StatCurve':
        return '{"baseVal":80,"growth":18,"exponent":1.25}';
      case 'Formula':
        return 'a.atk * 4 - b.def * 2';
      default:
        return '';
    }
  };

  const handleAddTable = () => {
    const clean = newTableName.trim();
    if (!clean) return;
    const tableId = clean.replace(/\s+/g, '');
    const next: CustomDatabaseData = {
      ...database,
      tables: [
        ...database.tables,
        {
          tableId,
          displayName: clean,
          schema: [{ fieldKey: 'name', label: 'Name', type: 'String', defaultValue: 'Entry' }],
          rows: [
            {
              id: `${tableId.toLowerCase()}_01`,
              values: { name: `${clean} 1` },
            },
          ],
        },
      ],
    };
    onChange(next);
    setActiveTableIdx(next.tables.length - 1);
    setSelectedRowIdx(0);
    setNewTableName('');
  };

  const handleAddColumn = () => {
    const key = newColKey.trim().replace(/\s+/g, '_');
    if (!key || !activeTable) return;
    if (activeTable.schema.some((f) => f.fieldKey === key)) return;

    const defVal = defaultValueForType(newColType);
    const newField: DatabaseFieldSchema = {
      fieldKey: key,
      label: newColKey.trim(),
      type: newColType,
      referenceTable: newColType === 'TableRef' ? newColRefTable : undefined,
      arrayElementType: newColType === 'Array' ? 'String' : undefined,
      defaultValue: defVal,
    };

    const nextTables = database.tables.map((t, idx) =>
      idx !== activeTableIdx
        ? t
        : {
            ...t,
            schema: [...t.schema, newField],
            rows: t.rows.map((r) => ({
              ...r,
              values: { ...r.values, [key]: defVal },
            })),
          }
    );
    onChange({ ...database, tables: nextTables });
    setNewColKey('');
  };

  const handleAddRow = () => {
    if (!activeTable) return;
    const newId = `${activeTable.tableId.toLowerCase()}_${activeTable.rows.length + 1}`;
    const values: Record<string, string> = {};
    for (const col of activeTable.schema) {
      values[col.fieldKey] = col.defaultValue;
    }
    const nextTables = database.tables.map((t, idx) =>
      idx !== activeTableIdx ? t : { ...t, rows: [...t.rows, { id: newId, values }] }
    );
    onChange({ ...database, tables: nextTables });
    setSelectedRowIdx(activeTable.rows.length);
  };

  const handleCellChange = (rowId: string, fieldKey: string, val: string) => {
    const nextTables = database.tables.map((t, idx) =>
      idx !== activeTableIdx
        ? t
        : {
            ...t,
            rows: t.rows.map((r) =>
              r.id !== rowId ? r : { ...r, values: { ...r.values, [fieldKey]: val } }
            ),
          }
    );
    onChange({ ...database, tables: nextTables });
  };

  const handleRowIdChange = (oldId: string, nextId: string) => {
    const clean = nextId.trim();
    if (!clean || !activeTable) return;
    const nextTables = database.tables.map((t, idx) =>
      idx !== activeTableIdx
        ? t
        : {
            ...t,
            rows: t.rows.map((r) => (r.id === oldId ? { ...r, id: clean } : r)),
          }
    );
    onChange({ ...database, tables: nextTables });
  };

  const handleDeleteRow = (rowId: string) => {
    const nextTables = database.tables.map((t, idx) =>
      idx !== activeTableIdx
        ? t
        : { ...t, rows: t.rows.filter((r) => r.id !== rowId) }
    );
    onChange({ ...database, tables: nextTables });
    setSelectedRowIdx((prev) => Math.max(0, prev - 1));
  };

  const renderFieldEditor = (col: DatabaseFieldSchema, rowId: string, rawVal: string) => {
    switch (col.type) {
      case 'Int':
        return (
          <input
            type="number"
            step={1}
            value={Number(rawVal) || 0}
            onChange={(e) => handleCellChange(rowId, col.fieldKey, String(parseInt(e.target.value || '0', 10)))}
            className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono tabular-nums text-xs text-slate-100 focus:border-blue-500 focus:outline-none"
          />
        );

      case 'Float':
        return (
          <input
            type="number"
            step={0.1}
            value={rawVal}
            onChange={(e) => handleCellChange(rowId, col.fieldKey, e.target.value)}
            className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono tabular-nums text-xs text-slate-100 focus:border-blue-500 focus:outline-none"
          />
        );

      case 'MultilineText':
        return (
          <textarea
            rows={3}
            value={rawVal}
            onChange={(e) => handleCellChange(rowId, col.fieldKey, e.target.value)}
            className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-xs text-slate-100 focus:border-blue-500 focus:outline-none"
          />
        );

      case 'Bool':
      case 'Boolean': {
        const checked = rawVal.toLowerCase() === 'true';
        return (
          <label className="inline-flex cursor-pointer items-center gap-2 rounded border border-slate-700 bg-[#0F172A] px-3 py-1.5 text-xs text-slate-200">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) =>
                handleCellChange(rowId, col.fieldKey, e.target.checked ? 'true' : 'false')
              }
              className="accent-blue-500"
            />
            <span className="font-mono">{checked ? 'true' : 'false'}</span>
          </label>
        );
      }

      case 'Color': {
        const hex6 = rawVal.startsWith('#') && rawVal.length >= 7 ? rawVal.slice(0, 7) : '#38bdf8';
        return (
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={hex6}
              onChange={(e) => handleCellChange(rowId, col.fieldKey, `${e.target.value}ff`)}
              className="h-8 w-10 cursor-pointer rounded border border-slate-700 bg-transparent"
            />
            <input
              type="text"
              value={rawVal}
              onChange={(e) => handleCellChange(rowId, col.fieldKey, e.target.value)}
              className="w-32 rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono text-xs text-slate-100"
            />
          </div>
        );
      }

      case 'IconRef': {
        const iconRef = parseIconRef(rawVal);
        const iconMeta = ICON_META[iconRef.index % ICON_META.length];
        const isOpen = iconPickerField === col.fieldKey;
        return (
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <IconGlyph index={iconRef.index} size={32} />
              <div className="text-xs">
                <div className="font-medium text-slate-200">{iconMeta.name}</div>
                <div className="font-mono text-[11px] text-slate-400">
                  Index #{iconRef.index} · {iconRef.sheet}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIconPickerField(isOpen ? null : col.fieldKey)}
                className="ml-auto flex items-center gap-1.5 rounded border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
              >
                <Grid className="h-3.5 w-3.5" />
                {isOpen ? 'Close Picker' : 'Pick Icon'}
              </button>
            </div>
            {isOpen && (
              <div className="grid grid-cols-8 gap-1.5 rounded border border-slate-700 bg-[#0B1120] p-2.5">
                {ICON_META.map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    title={`#${idx} ${item.name}`}
                    onClick={() => {
                      handleCellChange(
                        rowId,
                        col.fieldKey,
                        JSON.stringify({ sheet: iconSheet.sheetPath, index: idx })
                      );
                      setIconPickerField(null);
                    }}
                    className={`flex items-center justify-center rounded p-1 transition-colors ${
                      iconRef.index === idx
                        ? 'bg-blue-600/30 ring-2 ring-blue-500'
                        : 'hover:bg-slate-800'
                    }`}
                  >
                    <IconGlyph index={idx} size={26} />
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      }

      case 'SpriteRef': {
        const allOptions = [
          ...clips.map((c) => ({ id: c.clipId, label: `[Clip] ${c.name} (${c.fps} FPS)` })),
          ...sprites.map((s) => ({ id: s.id, label: `[Sprite] ${s.name}` })),
        ];
        const matchedClip = clips.find((c) => c.clipId === rawVal);
        const matchedSprite =
          sprites.find((s) => s.id === (matchedClip?.spriteId ?? rawVal)) ?? null;
        return (
          <div className="flex items-center gap-3">
            {matchedSprite && (
              <div
                className="grid h-8 w-8 shrink-0 rounded border border-slate-700 bg-slate-950"
                style={{ gridTemplateColumns: `repeat(${matchedSprite.width}, 1fr)` }}
              >
                {matchedSprite.pixels.map((p, i) => (
                  <div key={i} style={{ backgroundColor: p || 'transparent' }} />
                ))}
              </div>
            )}
            <select
              value={rawVal}
              onChange={(e) => handleCellChange(rowId, col.fieldKey, e.target.value)}
              className="flex-1 rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-xs text-slate-100"
            >
              {allOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
              {!allOptions.some((o) => o.id === rawVal) && rawVal && (
                <option value={rawVal}>{rawVal}</option>
              )}
            </select>
          </div>
        );
      }

      case 'AudioRef':
        return (
          <div className="flex items-center gap-2">
            <select
              value={AUDIO_PRESETS.includes(rawVal) ? rawVal : '__custom'}
              onChange={(e) => {
                if (e.target.value !== '__custom') {
                  handleCellChange(rowId, col.fieldKey, e.target.value);
                }
              }}
              className="w-48 rounded border border-slate-700 bg-[#0F172A] px-2 py-1.5 text-xs text-slate-200"
            >
              {AUDIO_PRESETS.map((p) => (
                <option key={p} value={p}>
                  {p.split('/').pop()}
                </option>
              ))}
              {!AUDIO_PRESETS.includes(rawVal) && <option value="__custom">Custom Path</option>}
            </select>
            <input
              type="text"
              value={rawVal}
              onChange={(e) => handleCellChange(rowId, col.fieldKey, e.target.value)}
              className="flex-1 rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono text-xs text-slate-100"
            />
            <button
              type="button"
              onClick={() => webAudioManager.playSfx(rawVal)}
              className="flex items-center gap-1 rounded bg-emerald-600/20 px-2.5 py-1.5 text-xs font-medium text-emerald-300 border border-emerald-500/30 hover:bg-emerald-600/30"
            >
              <Volume2 className="h-3.5 w-3.5" />
              Test
            </button>
          </div>
        );

      case 'TableRef':
      case 'Reference': {
        const refTable = database.tables.find((t) => t.tableId === col.referenceTable);
        return (
          <div className="flex items-center gap-2">
            <select
              value={rawVal}
              onChange={(e) => handleCellChange(rowId, col.fieldKey, e.target.value)}
              className="flex-1 rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-xs text-slate-100"
            >
              <option value="">-- Select from {col.referenceTable || 'Table'} --</option>
              {refTable?.rows.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.values.name || r.id} ({r.id})
                </option>
              ))}
            </select>
            <span className="font-mono text-[11px] text-slate-500">
              -&gt; {col.referenceTable || '?'}
            </span>
          </div>
        );
      }

      case 'Array': {
        const items = parseStringArray(rawVal);
        const draft = arrayDrafts[col.fieldKey] ?? '';
        const commitArray = (nextArr: string[]) =>
          handleCellChange(rowId, col.fieldKey, JSON.stringify(nextArr));
        return (
          <div className="space-y-2 rounded border border-slate-800 bg-[#0F172A] p-2.5">
            <div className="space-y-1.5">
              {items.map((item, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span className="w-6 font-mono text-[11px] text-slate-500">[{idx}]</span>
                  <input
                    type="text"
                    value={item}
                    onChange={(e) => {
                      const next = [...items];
                      next[idx] = e.target.value;
                      commitArray(next);
                    }}
                    className="flex-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => commitArray(items.filter((_, i) => i !== idx))}
                    className="rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-2 pt-1">
              <input
                type="text"
                value={draft}
                onChange={(e) =>
                  setArrayDrafts((prev) => ({ ...prev, [col.fieldKey]: e.target.value }))
                }
                placeholder="Add array element..."
                className="flex-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
              />
              <button
                type="button"
                onClick={() => {
                  const val = draft.trim() || `item_${items.length + 1}`;
                  commitArray([...items, val]);
                  setArrayDrafts((prev) => ({ ...prev, [col.fieldKey]: '' }));
                }}
                className="flex items-center gap-1 rounded bg-slate-800 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-700"
              >
                <Plus className="h-3 w-3" />
                Add
              </button>
            </div>
          </div>
        );
      }

      case 'StatCurve': {
        const curve = parseStatCurve(rawVal);
        const lv1 = evalStatCurveAt(curve, 1);
        const lv50 = evalStatCurveAt(curve, 50);
        const lv99 = evalStatCurveAt(curve, 99);
        const pts: string[] = [];
        const samples = 25;
        const maxVal = Math.max(1, lv99);
        for (let i = 0; i < samples; i++) {
          const lv = 1 + Math.round((i * 98) / (samples - 1));
          const val = evalStatCurveAt(curve, lv);
          const x = (i / (samples - 1)) * 280;
          const y = 74 - (val / maxVal) * 64;
          pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
        }

        const updateCurve = (patch: Partial<typeof curve>) =>
          handleCellChange(rowId, col.fieldKey, JSON.stringify({ ...curve, ...patch }));

        return (
          <div className="space-y-3 rounded border border-slate-800 bg-[#0F172A] p-3">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span className="flex items-center gap-1 font-medium text-slate-200">
                <TrendingUp className="h-3.5 w-3.5 text-blue-400" />
                Level 1 -&gt; 99 Growth Curve
              </span>
              <span className="font-mono tabular-nums text-emerald-400">
                Lv1: {lv1} · Lv50: {lv50} · Lv99: {lv99}
              </span>
            </div>

            <svg viewBox="0 0 280 80" className="h-20 w-full rounded bg-[#0B1120] p-1">
              <polyline
                fill="none"
                stroke="#3b82f6"
                strokeWidth="2.2"
                points={pts.join(' ')}
              />
            </svg>

            <div className="grid grid-cols-3 gap-2 text-[11px]">
              <div>
                <label className="mb-1 block text-slate-400">Base (Lv1)</label>
                <input
                  type="number"
                  value={curve.baseVal}
                  onChange={(e) => updateCurve({ baseVal: Number(e.target.value) || 0 })}
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-400">Growth Rate</label>
                <input
                  type="number"
                  step={1}
                  value={curve.growth}
                  onChange={(e) => updateCurve({ growth: Number(e.target.value) || 0 })}
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-400">Exponent</label>
                <input
                  type="number"
                  step={0.05}
                  value={curve.exponent}
                  onChange={(e) => updateCurve({ exponent: Number(e.target.value) || 1 })}
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono tabular-nums text-slate-100"
                />
              </div>
            </div>
          </div>
        );
      }

      case 'Formula': {
        const evalResult = evaluateFormula(rawVal, formulaVars);
        return (
          <div className="space-y-2 rounded border border-slate-800 bg-[#0F172A] p-3">
            <div className="flex items-center gap-2">
              <Calculator className="h-3.5 w-3.5 text-amber-400" />
              <input
                type="text"
                value={rawVal}
                onChange={(e) => handleCellChange(rowId, col.fieldKey, e.target.value)}
                placeholder="e.g. a.atk * 4 - b.def * 2"
                className="flex-1 rounded border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-xs text-slate-100"
              />
              <span
                className={`rounded px-2 py-1 font-mono text-xs tabular-nums ${
                  evalResult.ok
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-red-500/15 text-red-300'
                }`}
              >
                {evalResult.ok ? `= ${evalResult.value}` : evalResult.error}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
              {(['a.atk', 'a.mat', 'b.def'] as const).map((k) => (
                <label key={k} className="flex items-center gap-1 font-mono">
                  <span>{k}:</span>
                  <input
                    type="number"
                    value={formulaVars[k]}
                    onChange={(e) =>
                      setFormulaVars((prev) => ({
                        ...prev,
                        [k]: Number(e.target.value) || 0,
                      }))
                    }
                    className="w-12 rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-slate-200"
                  />
                </label>
              ))}
            </div>
          </div>
        );
      }

      case 'Enum':
        return (
          <select
            value={rawVal}
            onChange={(e) => handleCellChange(rowId, col.fieldKey, e.target.value)}
            className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-xs text-slate-100"
          >
            {(col.options ?? []).map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        );

      default:
        return (
          <input
            type="text"
            value={rawVal}
            onChange={(e) => handleCellChange(rowId, col.fieldKey, e.target.value)}
            className="w-full rounded border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-xs text-slate-100 focus:border-blue-500 focus:outline-none"
          />
        );
    }
  };

  return (
    <div
      className={
        embedded
          ? 'flex min-h-0 flex-1 bg-[#080D1A] p-4'
          : 'fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4'
      }
    >
      <div
        className={
          embedded
            ? 'flex h-full w-full flex-col rounded-lg border border-slate-800 bg-[#131B2E]'
            : 'flex h-[88vh] w-full max-w-6xl flex-col rounded-lg border border-slate-700 bg-[#131B2E] shadow-2xl'
        }
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Rich Custom Database (F9)
            </h2>
            <p className="text-xs text-slate-400">
              12+ Game Value Types · Schema &amp; Rows persisted to custom_database.json (v{database.version})
            </p>
          </div>
          {!embedded && (
            <button
              onClick={onClose}
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              aria-label="Close database"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* 3-Column Body: Tables | Rows | Rich Inspector */}
        <div className="flex min-h-0 flex-1">
          {/* 1. Tables Sidebar */}
          <div className="flex w-52 shrink-0 flex-col border-r border-slate-800 bg-[#0F172A] p-3">
            <div className="mb-2 text-xs font-medium text-slate-400">Tables</div>
            <div className="flex-1 space-y-1 overflow-y-auto">
              {database.tables.map((t, idx) => (
                <button
                  key={t.tableId}
                  onClick={() => {
                    setActiveTableIdx(idx);
                    setSelectedRowIdx(0);
                    setIconPickerField(null);
                  }}
                  className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-xs font-medium transition-colors ${
                    idx === activeTableIdx
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <span className="truncate">{t.displayName}</span>
                  <span className="font-mono tabular-nums text-[11px] opacity-80">
                    {t.rows.length}
                  </span>
                </button>
              ))}
            </div>
            <div className="mt-3 space-y-2 border-t border-slate-800 pt-3">
              <input
                type="text"
                value={newTableName}
                onChange={(e) => setNewTableName(e.target.value)}
                placeholder="New table name..."
                className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
              />
              <button
                onClick={handleAddTable}
                className="flex w-full items-center justify-center gap-1.5 rounded bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Table
              </button>
            </div>
          </div>

          {/* 2. Rows List */}
          {activeTable && (
            <div className="flex w-56 shrink-0 flex-col border-r border-slate-800 bg-[#10182B] p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400">Entries</span>
                <button
                  onClick={handleAddRow}
                  className="flex items-center gap-1 rounded bg-blue-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-blue-500"
                >
                  <Plus className="h-3 w-3" />
                  Row
                </button>
              </div>
              {activeTable.tableId === STATUS_EFFECTS_TABLE_ID && (
                <button
                  type="button"
                  onClick={() => {
                    const existingIds = new Set(activeTable.rows.map((r) => r.id));
                    const missingRows = BUILTIN_STATUS_EFFECTS.filter(
                      (s) => !existingIds.has(s.id)
                    ).map(statusEffectToDatabaseRow);
                    if (missingRows.length === 0) return;
                    const nextTables = database.tables.map((t, idx) =>
                      idx !== activeTableIdx
                        ? t
                        : { ...t, rows: [...t.rows, ...missingRows] }
                    );
                    onChange({ ...database, tables: nextTables });
                  }}
                  className="mb-2 w-full rounded border border-violet-500/40 bg-violet-500/10 px-2 py-1 text-[10px] font-medium text-violet-200 hover:bg-violet-500/20"
                >
                  + Load Presets (Poison/Stun/Burn/Freeze)
                </button>
              )}
              {activeTable.tableId === CRAFTING_RECIPES_TABLE_ID && (
                <button
                  type="button"
                  onClick={() => {
                    const existingIds = new Set(activeTable.rows.map((r) => r.id));
                    const missingRows = BUILTIN_CRAFTING_RECIPES.filter(
                      (r) => !existingIds.has(r.id)
                    ).map(recipeToDatabaseRow);
                    if (missingRows.length === 0) return;
                    const nextTables = database.tables.map((t, idx) =>
                      idx !== activeTableIdx
                        ? t
                        : { ...t, rows: [...t.rows, ...missingRows] }
                    );
                    onChange({ ...database, tables: nextTables });
                  }}
                  className="mb-2 w-full rounded border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[10px] font-medium text-amber-200 hover:bg-amber-500/20"
                >
                  + Load Crafting Recipes Presets
                </button>
              )}
              {activeTable.tableId === EQUIPMENT_TEMPLATES_TABLE_ID && (
                <button
                  type="button"
                  onClick={() => {
                    const existingIds = new Set(activeTable.rows.map((r) => r.id));
                    const missingRows = BUILTIN_EQUIPMENT_TEMPLATES.filter(
                      (tpl) => !existingIds.has(tpl.id)
                    ).map(equipmentTemplateToDatabaseRow);
                    if (missingRows.length === 0) return;
                    const nextTables = database.tables.map((t, idx) =>
                      idx !== activeTableIdx
                        ? t
                        : { ...t, rows: [...t.rows, ...missingRows] }
                    );
                    onChange({ ...database, tables: nextTables });
                  }}
                  className="mb-2 w-full rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 text-[10px] font-medium text-emerald-200 hover:bg-emerald-500/20"
                >
                  + Load Equipment Presets (MU/Lineage/DNF)
                </button>
              )}
              {activeTable.tableId === ITEMS_TABLE_ID && (
                <button
                  type="button"
                  onClick={() => {
                    const existingIds = new Set(activeTable.rows.map((r) => r.id));
                    const missingRows = BUILTIN_CRAFTING_ITEMS.filter(
                      (it) => !existingIds.has(it.id)
                    ).map(gameItemToDatabaseRow);
                    if (missingRows.length === 0) return;
                    const nextTables = database.tables.map((t, idx) =>
                      idx !== activeTableIdx
                        ? t
                        : { ...t, rows: [...t.rows, ...missingRows] }
                    );
                    onChange({ ...database, tables: nextTables });
                  }}
                  className="mb-2 w-full rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 text-[10px] font-medium text-emerald-200 hover:bg-emerald-500/20"
                >
                  + Load Crafting Materials
                </button>
              )}
              <div className="flex-1 space-y-1 overflow-y-auto">
                {activeTable.rows.map((r, idx) => {
                  const title = r.values.name || r.id;
                  return (
                    <div
                      key={r.id}
                      onClick={() => {
                        setSelectedRowIdx(idx);
                        setIconPickerField(null);
                      }}
                      className={`group flex cursor-pointer items-center justify-between rounded px-2.5 py-2 text-xs ${
                        idx === safeRowIdx
                          ? 'bg-slate-800 text-white ring-1 ring-blue-500/70'
                          : 'text-slate-300 hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium">{title}</div>
                        <div className="truncate font-mono text-[10px] text-slate-500">
                          {r.id}
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteRow(r.id);
                        }}
                        className="opacity-0 text-slate-500 hover:text-red-400 group-hover:opacity-100"
                        title="Delete entry"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3. Schema Bar + Rich Entry Form */}
          {activeTable && (
            <div className="flex min-w-0 flex-1 flex-col">
              {/* Schema Column Creator */}
              <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 bg-[#0F172A] px-4 py-2.5 text-xs">
                <span className="font-medium text-slate-400">Add Column:</span>
                <input
                  type="text"
                  value={newColKey}
                  onChange={(e) => setNewColKey(e.target.value)}
                  placeholder="Column key (e.g. manaCost)"
                  className="w-44 rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
                />
                <select
                  value={newColType}
                  onChange={(e) => setNewColType(e.target.value as FieldType)}
                  className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
                >
                  {PHASE2_FIELD_TYPES.map((ft) => (
                    <option key={ft} value={ft}>
                      {ft}
                    </option>
                  ))}
                </select>
                {newColType === 'TableRef' && (
                  <select
                    value={newColRefTable}
                    onChange={(e) => setNewColRefTable(e.target.value)}
                    className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200"
                  >
                    {database.tables.map((t) => (
                      <option key={t.tableId} value={t.tableId}>
                        Ref: {t.tableId}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  onClick={handleAddColumn}
                  className="flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Field
                </button>
              </div>

              {/* Selected Row Rich Editor */}
              <div className="flex-1 overflow-y-auto p-5">
                {!activeRow ? (
                  <div className="text-center text-xs text-slate-500">
                    No row selected. Click + Row to create an entry.
                  </div>
                ) : (
                  <div className="mx-auto max-w-3xl space-y-4">
                    <div className="flex items-center gap-4 rounded border border-slate-800 bg-[#0F172A] px-4 py-3 text-xs">
                      <span className="w-36 shrink-0 font-medium text-slate-400">
                        Row Key (ID)
                      </span>
                      <input
                        type="text"
                        value={activeRow.id}
                        onChange={(e) => handleRowIdChange(activeRow.id, e.target.value)}
                        className="flex-1 rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-slate-100"
                      />
                    </div>

                    {activeTable.schema.map((col) => {
                      const val = activeRow.values[col.fieldKey] ?? col.defaultValue;
                      return (
                        <div
                          key={col.fieldKey}
                          className="flex flex-col gap-2 rounded border border-slate-800/90 bg-[#0F172A]/60 p-3.5 text-xs sm:flex-row sm:items-start sm:gap-4"
                        >
                          <div className="w-40 shrink-0 pt-1">
                            <div className="font-medium text-slate-200">{col.label}</div>
                            <div className="mt-0.5 font-mono text-[10px] text-blue-400">
                              {col.type}
                              {col.referenceTable ? `<${col.referenceTable}>` : ''}
                            </div>
                          </div>
                          <div className="min-w-0 flex-1">
                            {renderFieldEditor(col, activeRow.id, val)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
