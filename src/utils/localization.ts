import {
  BehaviorData,
  CommonEventData,
  CustomDatabaseData,
  GameSystemConfig,
  LocalizationData,
  LocalizationEntry,
  MapData,
} from '../types/engine';

export const DEFAULT_LOCALES = [
  { code: 'vi', name: 'Tiếng Việt (Gốc)' },
  { code: 'en', name: 'English' },
  { code: 'ja', name: '日本語' },
];

export function createInitialLocalizationData(): LocalizationData {
  return {
    defaultLocale: 'vi',
    activeLocale: 'vi',
    supportedLocales: DEFAULT_LOCALES,
    entries: [],
  };
}

/**
 * Extracts translatable text from all behaviors, maps, common events, database items/skills/quests,
 * and system UI into a unified array of LocalizationEntry.
 */
export function extractLocalizationEntries(options: {
  behaviors: Record<string, BehaviorData>;
  commonEvents?: CommonEventData[];
  database?: CustomDatabaseData;
  gameSystem?: GameSystemConfig;
  maps?: MapData[];
  existingEntries?: LocalizationEntry[];
}): LocalizationEntry[] {
  const existingMap = new Map<string, LocalizationEntry>();
  if (options.existingEntries) {
    for (const entry of options.existingEntries) {
      existingMap.set(entry.key, entry);
    }
  }

  const result: LocalizationEntry[] = [];
  const addedKeys = new Set<string>();

  const register = (
    key: string,
    category: LocalizationEntry['category'],
    sourceText: string
  ) => {
    if (!sourceText || !sourceText.trim() || addedKeys.has(key)) return;
    addedKeys.add(key);
    const existing = existingMap.get(key);
    result.push({
      key,
      category,
      sourceText: sourceText.trim(),
      translations: existing ? { ...existing.translations } : {},
    });
  };

  // 1. Extract from Behaviors (Event Commands)
  if (options.behaviors) {
    for (const [bId, behavior] of Object.entries(options.behaviors)) {
      behavior.pages.forEach((page, pIdx) => {
        page.triggers.forEach((trig, tIdx) => {
          trig.commands.forEach((cmd, cIdx) => {
            const prefix = `behavior_${bId}_p${pIdx}_t${tIdx}_c${cIdx}`;
            if (cmd.type === 'ShowText') {
              if (cmd.speaker) {
                register(`${prefix}_speaker`, 'dialogue', cmd.speaker);
              }
              register(`${prefix}_text`, 'dialogue', cmd.text);
            } else if (cmd.type === 'ShowChoices') {
              cmd.branches.forEach((b, bIdx) => {
                register(`${prefix}_choice_${bIdx}`, 'choice', b.label);
              });
            } else if (cmd.type === 'ShowScrollingText') {
              register(`${prefix}_scroll`, 'dialogue', cmd.text);
            }
          });
        });
      });
    }
  }

  // 2. Extract from Common Events
  if (options.commonEvents) {
    options.commonEvents.forEach((ce) => {
      ce.commands.forEach((cmd, cIdx) => {
        const prefix = `common_${ce.id}_c${cIdx}`;
        if (cmd.type === 'ShowText') {
          if (cmd.speaker) {
            register(`${prefix}_speaker`, 'dialogue', cmd.speaker);
          }
          register(`${prefix}_text`, 'dialogue', cmd.text);
        } else if (cmd.type === 'ShowChoices') {
          cmd.branches.forEach((b, bIdx) => {
            register(`${prefix}_choice_${bIdx}`, 'choice', b.label);
          });
        }
      });
    });
  }

  // 3. Extract from Database tables
  if (options.database && options.database.tables) {
    options.database.tables.forEach((table) => {
      table.rows.forEach((row) => {
        Object.entries(row.values).forEach(([fieldKey, val]) => {
          if (
            ['name', 'title', 'description', 'objective', 'dialogue'].includes(
              fieldKey.toLowerCase()
            )
          ) {
            const cat =
              table.tableId.includes('item')
                ? 'item'
                : table.tableId.includes('skill')
                  ? 'skill'
                  : table.tableId.includes('quest')
                    ? 'quest'
                    : 'system';
            register(`db_${table.tableId}_${row.id}_${fieldKey}`, cat, val);
          }
        });
      });
    });
  }

  // 4. Extract from Game System UI
  if (options.gameSystem) {
    options.gameSystem.startingItems?.forEach((item) => {
      register(`item_${item.id}_name`, 'item', item.name);
      if (item.description) {
        register(`item_${item.id}_desc`, 'item', item.description);
      }
    });

    options.gameSystem.skills?.forEach((skill) => {
      register(`skill_${skill.id}_name`, 'skill', skill.name);
      if (skill.description) {
        register(`skill_${skill.id}_desc`, 'skill', skill.description);
      }
    });

    options.gameSystem.quests?.forEach((quest) => {
      register(`quest_${quest.id}_title`, 'quest', quest.title);
      if (quest.description) {
        register(`quest_${quest.id}_desc`, 'quest', quest.description);
      }
      quest.objectives?.forEach((obj, oIdx) => {
        register(`quest_${quest.id}_obj_${oIdx}`, 'quest', obj);
      });
    });

    const ss = options.gameSystem.startScreen;
    if (ss) {
      if (ss.titleText) register('ui_start_title', 'ui', ss.titleText);
      if (ss.subtitleText) register('ui_start_subtitle', 'ui', ss.subtitleText);
      if (ss.footerText) register('ui_start_footer', 'ui', ss.footerText);
      ss.buttons?.forEach((btn, bIdx) => {
        if (btn.label) register(`ui_start_btn_${bIdx}`, 'ui', btn.label);
      });
    }
  }

  return result;
}

/**
 * Escapes a cell value for standard CSV format.
 */
function escapeCsv(val: string): string {
  if (val.includes(',') || val.includes('"') || val.includes('\n') || val.includes('\r')) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

/**
 * Generates an RFC 4180 compliant CSV string for export to Excel / Google Sheets.
 */
export function exportLocalizationToCsv(locData: LocalizationData): string {
  const targetLocales = locData.supportedLocales.filter(
    (l) => l.code !== locData.defaultLocale
  );
  const header = [
    'Key',
    'Category',
    `Source_${locData.defaultLocale.toUpperCase()}`,
    ...targetLocales.map((l) => `Target_${l.code.toUpperCase()}`),
  ];

  const rows: string[] = [header.map(escapeCsv).join(',')];

  for (const entry of locData.entries) {
    const row = [
      entry.key,
      entry.category,
      entry.sourceText,
      ...targetLocales.map((l) => entry.translations[l.code] || ''),
    ];
    rows.push(row.map(escapeCsv).join(','));
  }

  return '\uFEFF' + rows.join('\r\n'); // Add UTF-8 BOM for Excel compatibility
}

/**
 * Parses an imported CSV string and merges translations into the LocalizationData structure.
 */
export function importLocalizationFromCsv(
  csvText: string,
  currentData: LocalizationData
): LocalizationData {
  const cleanText = csvText.replace(/^\uFEFF/, '').trim();
  const lines = parseCsvLines(cleanText);
  if (lines.length < 2) return currentData;

  const header = lines[0].map((h) => h.trim().toLowerCase());
  const keyIdx = header.indexOf('key');
  const catIdx = header.indexOf('category');
  const sourceIdx = header.findIndex((h) => h.startsWith('source'));

  if (keyIdx === -1 || sourceIdx === -1) {
    throw new Error('Định dạng CSV không hợp lệ: Thiếu cột "Key" hoặc "Source_..."');
  }

  // Find target locale columns: e.g. "target_en" -> "en"
  const targetCols: { colIdx: number; code: string }[] = [];
  header.forEach((colName, idx) => {
    if (colName.startsWith('target_')) {
      const code = colName.replace('target_', '');
      targetCols.push({ colIdx: idx, code });
    }
  });

  const entryMap = new Map<string, LocalizationEntry>();
  for (const e of currentData.entries) {
    entryMap.set(e.key, { ...e, translations: { ...e.translations } });
  }

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i];
    if (cols.length <= keyIdx) continue;
    const key = cols[keyIdx]?.trim();
    if (!key) continue;

    const category = (catIdx !== -1 && cols[catIdx]?.trim()
      ? cols[catIdx].trim()
      : 'dialogue') as LocalizationEntry['category'];
    const sourceText = cols[sourceIdx]?.trim() || '';

    const entry = entryMap.get(key) ?? {
      key,
      category,
      sourceText,
      translations: {},
    };

    targetCols.forEach(({ colIdx, code }) => {
      if (cols.length > colIdx && cols[colIdx] !== undefined) {
        const transVal = cols[colIdx].trim();
        if (transVal) {
          entry.translations[code] = transVal;
        }
      }
    });

    entryMap.set(key, entry);
  }

  return {
    ...currentData,
    entries: Array.from(entryMap.values()),
  };
}

/**
 * Simple standard-compliant CSV tokenizer handling quotes and commas.
 */
function parseCsvLines(text: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentVal = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (inQuotes) {
      if (char === '"' && nextChar === '"') {
        currentVal += '"';
        i++; // skip escaped quote
      } else if (char === '"') {
        inQuotes = false;
      } else {
        currentVal += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === ',') {
        currentRow.push(currentVal);
        currentVal = '';
      } else if (char === '\n' || char === '\r') {
        if (char === '\r' && nextChar === '\n') {
          i++; // Skip \n in CRLF
        }
        currentRow.push(currentVal);
        rows.push(currentRow);
        currentRow = [];
        currentVal = '';
      } else {
        currentVal += char;
      }
    }
  }

  if (currentVal || currentRow.length > 0) {
    currentRow.push(currentVal);
    rows.push(currentRow);
  }

  return rows;
}

/**
 * Resolves translation for a key or fallback source text.
 */
export function translateText(
  key: string,
  fallbackText: string,
  locale: string,
  locData?: LocalizationData
): string {
  if (!locData || locale === locData.defaultLocale) return fallbackText;
  const entry = locData.entries.find((e) => e.key === key);
  if (entry && entry.translations[locale]) {
    return entry.translations[locale];
  }
  return fallbackText;
}
