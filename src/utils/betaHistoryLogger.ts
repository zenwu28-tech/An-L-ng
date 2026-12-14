export interface BetaHistoryLogEntry {
  id: string;
  timestamp: string;
  action: string;
  category: 'Playtest' | 'Crafting' | 'Database' | 'Editor' | 'Export' | 'System';
  details?: string;
}

const STORAGE_KEY = 'makerforge_closed_beta_history_logs_v1';

export function getBetaHistoryLogs(): BetaHistoryLogEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial: BetaHistoryLogEntry[] = [
        {
          id: 'log_init',
          timestamp: new Date().toISOString(),
          action: 'Closed Beta Initialized',
          category: 'System',
          details: 'MakerForge v2.0 Closed Beta build loaded successfully.',
        },
      ];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addBetaHistoryLog(
  action: string,
  category: BetaHistoryLogEntry['category'] = 'Editor',
  details?: string
): BetaHistoryLogEntry {
  const logs = getBetaHistoryLogs();
  const entry: BetaHistoryLogEntry = {
    id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    action,
    category,
    details,
  };
  logs.unshift(entry);
  // Keep up to 200 logs
  if (logs.length > 200) {
    logs.length = 200;
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(logs));
  } catch {
    // ignore quota errors
  }
  return entry;
}

export function clearBetaHistoryLogs(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
    addBetaHistoryLog('History logs cleared', 'System', 'User reset closed beta logs.');
  } catch {
    // ignore
  }
}
