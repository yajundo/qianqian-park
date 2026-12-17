export type DailyLimit = 5 | 10 | 15 | 20 | 30 | null;

export type Settings = {
  dailyLimitMin: DailyLimit;
  english: boolean;
};

export type RoundRecord = {
  firstTryCorrect: number;
  total: number;
};

export type DayRecord = {
  usageMs: number;
  recognizeIds: string[];
  rounds: RoundRecord[];
  extensionCount: number;
  warned: boolean;
};

export type AppData = {
  days: Record<string, DayRecord>;
  roundsByCategory: Record<string, number>;
};

const SETTINGS_KEY = 'qianqian-park:settings:v1';
const DATA_KEY = 'qianqian-park:data:v1';

export const EXTENSION_MINUTES = 5;
export const MAX_EXTENSIONS_PER_DAY = 2;
export const WARNING_THRESHOLD_MS = 2 * 60 * 1000;

export const DAILY_LIMIT_OPTIONS: { value: DailyLimit; label: string }[] = [
  { value: 5, label: '5 分钟' },
  { value: 10, label: '10 分钟' },
  { value: 15, label: '15 分钟' },
  { value: 20, label: '20 分钟' },
  { value: 30, label: '30 分钟' },
  { value: null, label: '不限' },
];

const ALLOWED_LIMITS: readonly number[] = [5, 10, 15, 20, 30];

function isDailyLimit(value: unknown): value is DailyLimit {
  return value === null || (typeof value === 'number' && ALLOWED_LIMITS.includes(value));
}

export function emptyDay(): DayRecord {
  return {
    usageMs: 0,
    recognizeIds: [],
    rounds: [],
    extensionCount: 0,
    warned: false,
  };
}

export function emptyData(): AppData {
  return { days: {}, roundsByCategory: {} };
}

export function defaultSettings(): Settings {
  return { dailyLimitMin: 15, english: false };
}

export function todayKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDayKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function lastNDays(count: number, end: Date = new Date()): string[] {
  const keys: string[] = [];
  for (let offset = 0; offset < count; offset += 1) {
    keys.push(todayKey(new Date(end.getFullYear(), end.getMonth(), end.getDate() - offset)));
  }
  return keys;
}

function normalizeDay(raw: unknown): DayRecord {
  if (!raw || typeof raw !== 'object') return emptyDay();
  const value = raw as Partial<DayRecord>;
  const rounds = Array.isArray(value.rounds)
    ? value.rounds
        .filter(
          (round): round is RoundRecord =>
            !!round &&
            typeof round === 'object' &&
            typeof round.firstTryCorrect === 'number' &&
            typeof round.total === 'number' &&
            round.total > 0,
        )
        .map((round) => ({
          firstTryCorrect: Math.max(0, Math.min(round.total, Math.floor(round.firstTryCorrect))),
          total: Math.floor(round.total),
        }))
    : [];
  return {
    usageMs:
      typeof value.usageMs === 'number' && Number.isFinite(value.usageMs) && value.usageMs > 0
        ? value.usageMs
        : 0,
    recognizeIds: Array.isArray(value.recognizeIds)
      ? [...new Set(value.recognizeIds.filter((id): id is string => typeof id === 'string'))]
      : [],
    rounds,
    extensionCount:
      typeof value.extensionCount === 'number' && Number.isFinite(value.extensionCount)
        ? Math.max(0, Math.min(MAX_EXTENSIONS_PER_DAY, Math.floor(value.extensionCount)))
        : 0,
    warned: value.warned === true,
  };
}

export function loadSettings(): Settings {
  const defaults = defaultSettings();
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<Settings> | null;
    if (!parsed || typeof parsed !== 'object') return defaults;
    return {
      dailyLimitMin: isDailyLimit(parsed.dailyLimitMin) ? parsed.dailyLimitMin : defaults.dailyLimitMin,
      english: parsed.english === true,
    };
  } catch {
    return defaults;
  }
}

export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // 存储不可用时不影响当前会话使用。
  }
}

export function loadData(): AppData {
  try {
    const raw = localStorage.getItem(DATA_KEY);
    if (!raw) return emptyData();
    const parsed = JSON.parse(raw) as Partial<AppData> | null;
    if (!parsed || typeof parsed !== 'object') return emptyData();

    const days: Record<string, DayRecord> = {};
    if (parsed.days && typeof parsed.days === 'object') {
      for (const [key, value] of Object.entries(parsed.days)) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(key)) {
          days[key] = normalizeDay(value);
        }
      }
    }

    const roundsByCategory: Record<string, number> = {};
    if (parsed.roundsByCategory && typeof parsed.roundsByCategory === 'object') {
      for (const [categoryId, value] of Object.entries(parsed.roundsByCategory)) {
        if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
          roundsByCategory[categoryId] = Math.floor(value);
        }
      }
    }

    return { days, roundsByCategory };
  } catch {
    return emptyData();
  }
}

export function saveData(data: AppData): void {
  try {
    localStorage.setItem(DATA_KEY, JSON.stringify(data));
  } catch {
    // 存储不可用时不影响当前会话使用。
  }
}

export function getDay(data: AppData, dayKey: string): DayRecord {
  return data.days[dayKey] ?? emptyDay();
}

export function getEffectiveLimitMs(settings: Settings, day: DayRecord): number | null {
  if (settings.dailyLimitMin === null) return null;
  const extraMinutes = day.extensionCount * EXTENSION_MINUTES;
  return (settings.dailyLimitMin + extraMinutes) * 60 * 1000;
}

export function getRemainingMs(settings: Settings, day: DayRecord): number | null {
  const limit = getEffectiveLimitMs(settings, day);
  if (limit === null) return null;
  return limit - day.usageMs;
}

function updateDay(data: AppData, dayKey: string, update: (day: DayRecord) => DayRecord): AppData {
  const current = getDay(data, dayKey);
  return {
    ...data,
    days: {
      ...data.days,
      [dayKey]: update(current),
    },
  };
}

export function addUsage(data: AppData, dayKey: string, deltaMs: number): AppData {
  if (!(deltaMs > 0)) return data;
  return updateDay(data, dayKey, (day) => ({
    ...day,
    usageMs: day.usageMs + deltaMs,
  }));
}

export function markDayWarned(data: AppData, dayKey: string): AppData {
  return updateDay(data, dayKey, (day) => ({ ...day, warned: true }));
}

export function recordRecognizeTap(data: AppData, dayKey: string, itemId: string): AppData {
  return updateDay(data, dayKey, (day) =>
    day.recognizeIds.includes(itemId)
      ? day
      : { ...day, recognizeIds: [...day.recognizeIds, itemId] },
  );
}

export function recordRound(
  data: AppData,
  dayKey: string,
  categoryId: string,
  firstTryCorrect: number,
  total: number,
): AppData {
  const withRound = updateDay(data, dayKey, (day) => ({
    ...day,
    rounds: [...day.rounds, { firstTryCorrect, total }],
  }));
  return {
    ...withRound,
    roundsByCategory: {
      ...withRound.roundsByCategory,
      [categoryId]: (withRound.roundsByCategory[categoryId] ?? 0) + 1,
    },
  };
}

export function incrementExtension(data: AppData, dayKey: string): AppData {
  return updateDay(data, dayKey, (day) => ({
    ...day,
    extensionCount: Math.min(MAX_EXTENSIONS_PER_DAY, day.extensionCount + 1),
  }));
}

export function summarizeRounds(rounds: RoundRecord[]): {
  firstTryCorrect: number;
  total: number;
  accuracy: number | null;
} {
  const firstTryCorrect = rounds.reduce((sum, round) => sum + round.firstTryCorrect, 0);
  const total = rounds.reduce((sum, round) => sum + round.total, 0);
  return {
    firstTryCorrect,
    total,
    accuracy: total > 0 ? firstTryCorrect / total : null,
  };
}

export function formatMinutes(usageMs: number): number {
  return Math.floor(usageMs / 60000);
}

export function formatAccuracy(accuracy: number | null): string {
  if (accuracy === null) return '暂无';
  return `${Math.round(accuracy * 100)}%`;
}
