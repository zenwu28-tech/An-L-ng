export interface StatCurveValue {
  baseVal: number;
  growth: number;
  exponent: number;
}

export interface IconRefValue {
  sheet: string;
  index: number;
}

export function parseStatCurve(raw: string): StatCurveValue {
  try {
    const parsed = JSON.parse(raw);
    return {
      baseVal: typeof parsed.baseVal === 'number' ? parsed.baseVal : 80,
      growth: typeof parsed.growth === 'number' ? parsed.growth : 18,
      exponent: typeof parsed.exponent === 'number' ? parsed.exponent : 1.25,
    };
  } catch {
    return { baseVal: 80, growth: 18, exponent: 1.25 };
  }
}

export function evalStatCurveAt(curve: StatCurveValue, level: number): number {
  const lv = Math.max(1, level);
  return Math.round(curve.baseVal + curve.growth * Math.pow(lv - 1, curve.exponent));
}

export function parseIconRef(raw: string): IconRefValue {
  try {
    const parsed = JSON.parse(raw);
    return {
      sheet: typeof parsed.sheet === 'string' ? parsed.sheet : 'assets/icons/iconset.png',
      index: typeof parsed.index === 'number' ? parsed.index : 0,
    };
  } catch {
    const asNum = Number(raw);
    return {
      sheet: 'assets/icons/iconset.png',
      index: Number.isFinite(asNum) ? asNum : 0,
    };
  }
}

export function parseStringArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.map((x) => String(x));
  } catch {
    // ignore
  }
  return raw ? [raw] : [];
}

export function evaluateFormula(
  expr: string,
  vars: Record<string, number>
): { ok: true; value: number } | { ok: false; error: string } {
  const s = expr.trim();
  if (!s) return { ok: true, value: 0 };
  let pos = 0;

  const skipWs = () => {
    while (pos < s.length && /\s/.test(s[pos])) pos++;
  };

  const parsePrimary = (): number => {
    skipWs();
    if (pos >= s.length) throw new Error('Unexpected end');
    if (s[pos] === '(') {
      pos++;
      const v = parseExpr();
      skipWs();
      if (s[pos] === ')') pos++;
      else throw new Error('Missing )');
      return v;
    }
    if (s[pos] === '-') {
      pos++;
      return -parsePrimary();
    }
    if ((s[pos] >= '0' && s[pos] <= '9') || s[pos] === '.') {
      const start = pos;
      while (pos < s.length && ((s[pos] >= '0' && s[pos] <= '9') || s[pos] === '.')) pos++;
      const num = Number(s.slice(start, pos));
      if (!Number.isFinite(num)) throw new Error('Invalid number');
      return num;
    }
    if (/[a-zA-Z_]/.test(s[pos])) {
      const start = pos;
      while (pos < s.length && /[a-zA-Z0-9_.]/.test(s[pos])) pos++;
      const ident = s.slice(start, pos);
      skipWs();
      if (pos < s.length && s[pos] === '(') {
        pos++;
        const args: number[] = [];
        skipWs();
        if (pos < s.length && s[pos] !== ')') {
          args.push(parseExpr());
          while (true) {
            skipWs();
            if (pos < s.length && s[pos] === ',') {
              pos++;
              args.push(parseExpr());
            } else {
              break;
            }
          }
        }
        skipWs();
        if (pos < s.length && s[pos] === ')') pos++;
        else throw new Error(`Missing ) in ${ident}(...)`);
        const fn = ident.toLowerCase();
        if (fn === 'min') return args.length ? Math.min(...args) : 0;
        if (fn === 'max') return args.length ? Math.max(...args) : 0;
        if (fn === 'clamp') {
          const v = args[0] ?? 0;
          const lo = args[1] ?? 0;
          const hi = args[2] ?? 100;
          return Math.max(lo, Math.min(hi, v));
        }
        if (fn === 'round') return Math.round(args[0] ?? 0);
        if (fn === 'floor') return Math.floor(args[0] ?? 0);
        if (fn === 'ceil') return Math.ceil(args[0] ?? 0);
        if (fn === 'abs') return Math.abs(args[0] ?? 0);
        if (fn === 'sqrt') return Math.sqrt(Math.max(0, args[0] ?? 0));
        if (fn === 'pow') return Math.pow(args[0] ?? 0, args[1] ?? 1);
        throw new Error(`Unknown function: ${ident}`);
      }
      if (ident in vars) return vars[ident];
      throw new Error(`Unknown variable: ${ident}`);
    }
    throw new Error(`Unexpected char '${s[pos]}'`);
  };

  const parseTerm = (): number => {
    let val = parsePrimary();
    while (true) {
      skipWs();
      if (s[pos] === '*') {
        pos++;
        val *= parsePrimary();
      } else if (s[pos] === '/') {
        pos++;
        const d = parsePrimary();
        val = d === 0 ? 0 : val / d;
      } else if (s[pos] === '%') {
        pos++;
        const d = parsePrimary();
        val = d === 0 ? 0 : val % d;
      } else {
        break;
      }
    }
    return val;
  };

  const parseExpr = (): number => {
    let val = parseTerm();
    while (true) {
      skipWs();
      if (s[pos] === '+') {
        pos++;
        val += parseTerm();
      } else if (s[pos] === '-') {
        pos++;
        val -= parseTerm();
      } else {
        break;
      }
    }
    return val;
  };

  try {
    const res = parseExpr();
    skipWs();
    if (pos < s.length) throw new Error(`Unexpected '${s.slice(pos)}'`);
    return { ok: true, value: Math.round(res * 100) / 100 };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Syntax error' };
  }
}

export const ICON_META = [
  { name: 'Crimson Potion', color: '#ef4444', shape: 'potion' },
  { name: 'Mana Elixir', color: '#38bdf8', shape: 'potion' },
  { name: 'Antidote', color: '#a855f7', shape: 'potion' },
  { name: 'Golden Elixir', color: '#facc15', shape: 'potion' },
  { name: 'Healing Herb', color: '#22c55e', shape: 'leaf' },
  { name: 'Frost Lotus', color: '#67e8f9', shape: 'leaf' },
  { name: 'Fire Blossom', color: '#f97316', shape: 'leaf' },
  { name: 'Sunberry', color: '#fbbf24', shape: 'orb' },
  { name: 'Iron Dagger', color: '#cbd5e1', shape: 'sword' },
  { name: 'Bronze Sword', color: '#d97706', shape: 'sword' },
  { name: 'Flame Blade', color: '#f97316', shape: 'sword' },
  { name: 'Frost Saber', color: '#38bdf8', shape: 'sword' },
  { name: 'Steel Greatsword', color: '#60a5fa', shape: 'sword' },
  { name: 'Shadow Katana', color: '#c084fc', shape: 'sword' },
  { name: 'Oak Shield', color: '#b45309', shape: 'shield' },
  { name: 'Knight Buckler', color: '#94a3b8', shape: 'shield' },
  { name: 'Ruby Gem', color: '#f43f5e', shape: 'gem' },
  { name: 'Sapphire Gem', color: '#3b82f6', shape: 'gem' },
  { name: 'Emerald Gem', color: '#10b981', shape: 'gem' },
  { name: 'Diamond Shard', color: '#e2e8f0', shape: 'gem' },
  { name: 'Dash Boots', color: '#38bdf8', shape: 'boot' },
  { name: 'Hermes Greaves', color: '#fbbf24', shape: 'boot' },
  { name: 'Rune Scroll', color: '#fde68a', shape: 'scroll' },
  { name: 'Spell Tome', color: '#818cf8', shape: 'scroll' },
  { name: 'Skeleton Key', color: '#eab308', shape: 'key' },
  { name: 'Dungeon Key', color: '#94a3b8', shape: 'key' },
  { name: 'Fireball Orb', color: '#fb7185', shape: 'orb' },
  { name: 'Arcane Core', color: '#a855f7', shape: 'orb' },
  { name: 'Gold Coin', color: '#facc15', shape: 'orb' },
  { name: 'Slime Gel', color: '#84cc16', shape: 'orb' },
  { name: 'Totem Seal', color: '#f97316', shape: 'shield' },
  { name: 'Crown Relic', color: '#fbbf24', shape: 'gem' },
  { name: 'Ember Staff', color: '#fb923c', shape: 'wand' },
  { name: 'Glacier Rod', color: '#38bdf8', shape: 'wand' },
  { name: 'Oak Longbow', color: '#d97706', shape: 'bow' },
  { name: 'Hunter Crossbow', color: '#94a3b8', shape: 'bow' },
  { name: 'Battle Axe', color: '#cbd5e1', shape: 'axe' },
  { name: 'Berserk Cleaver', color: '#ef4444', shape: 'axe' },
  { name: 'Emerald Ring', color: '#10b981', shape: 'ring' },
  { name: 'Royal Signet', color: '#facc15', shape: 'ring' },
  { name: 'Ranger Cuirass', color: '#22c55e', shape: 'armor' },
  { name: 'Knight Plate', color: '#94a3b8', shape: 'armor' },
  { name: 'Vanguard Helm', color: '#cbd5e1', shape: 'helm' },
  { name: 'Dragon Crown', color: '#f59e0b', shape: 'helm' },
  { name: 'Blaze Surge', color: '#f97316', shape: 'flame' },
  { name: 'Inferno Nova', color: '#ef4444', shape: 'flame' },
  { name: 'Storm Bolt', color: '#fde047', shape: 'lightning' },
  { name: 'Tempest Arc', color: '#38bdf8', shape: 'lightning' },
] as const;

export function playPreviewAudio(audioPath: string) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const lower = audioPath.toLowerCase();

    if (lower.includes('heal') || lower.includes('potion')) {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1046.5, ctx.currentTime + 0.18);
    } else if (lower.includes('slash') || lower.includes('hit')) {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(360, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(95, ctx.currentTime + 0.14);
    } else if (lower.includes('dash')) {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(660, ctx.currentTime + 0.12);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(660, ctx.currentTime + 0.15);
    }

    gain.gain.setValueAtTime(0.14, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.23);
  } catch {
    // Web Audio blocked or unavailable
  }
}
