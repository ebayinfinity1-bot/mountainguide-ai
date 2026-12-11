import type { HikePlan, Lang, ScanResult, SummitEntry, Trailhead } from '@/types';

const KEYS = {
  hikes: 'mg_saved_hikes',
  scans: 'mg_saved_scans',
  summits: 'mg_summit_log',
  trailhead: 'mg_trailhead',
  lang: 'mg_lang',
  geminiKey: 'mg_gemini_key',
  ice: 'mg_ice_card',
  battery: 'mg_battery_saver',
};

function read<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T[]) : [];
  } catch {
    return [];
  }
}

function write<T>(key: string, items: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // storage full (photos) — ignore
  }
}

export const storage = {
  getHikes: (): HikePlan[] => read<HikePlan>(KEYS.hikes),
  saveHike: (plan: HikePlan): HikePlan[] => {
    const items = read<HikePlan>(KEYS.hikes);
    const next = [{ ...plan }, ...items];
    write(KEYS.hikes, next);
    return next;
  },
  deleteHike: (id: string): HikePlan[] => {
    const next = read<HikePlan>(KEYS.hikes).filter((h) => h.id !== id);
    write(KEYS.hikes, next);
    return next;
  },
  getScans: (): ScanResult[] => read<ScanResult>(KEYS.scans),
  saveScan: (scan: ScanResult): ScanResult[] => {
    const next = [{ ...scan }, ...read<ScanResult>(KEYS.scans)];
    write(KEYS.scans, next);
    return next;
  },
  deleteScan: (id: string): ScanResult[] => {
    const next = read<ScanResult>(KEYS.scans).filter((s) => s.id !== id);
    write(KEYS.scans, next);
    return next;
  },
  getSummits: (): SummitEntry[] => read<SummitEntry>(KEYS.summits),
  saveSummit: (entry: SummitEntry): SummitEntry[] => {
    const next = [{ ...entry }, ...read<SummitEntry>(KEYS.summits)];
    write(KEYS.summits, next);
    return next;
  },
  deleteSummit: (id: string): SummitEntry[] => {
    const next = read<SummitEntry>(KEYS.summits).filter((s) => s.id !== id);
    write(KEYS.summits, next);
    return next;
  },
  getTrailhead: (): Trailhead | null => {
    try {
      const raw = localStorage.getItem(KEYS.trailhead);
      return raw ? (JSON.parse(raw) as Trailhead) : null;
    } catch {
      return null;
    }
  },
  saveTrailhead: (t: Trailhead): void => {
    localStorage.setItem(KEYS.trailhead, JSON.stringify(t));
  },
  getLang: (): Lang | null => {
    const v = localStorage.getItem(KEYS.lang);
    if (v === 'en' || v === 'bs' || v === 'de' || v === 'fr' || v === 'es') return v;
    return null;
  },
  setLang: (l: Lang): void => {
    localStorage.setItem(KEYS.lang, l);
  },
  getGeminiKey: (): string => localStorage.getItem(KEYS.geminiKey) ?? '',
  setGeminiKey: (k: string): void => {
    if (k) localStorage.setItem(KEYS.geminiKey, k);
    else localStorage.removeItem(KEYS.geminiKey);
  },
  getIce: (): IceCard | null => {
    try {
      const raw = localStorage.getItem(KEYS.ice);
      return raw ? (JSON.parse(raw) as IceCard) : null;
    } catch {
      return null;
    }
  },
  saveIce: (c: IceCard | null): void => {
    if (c) localStorage.setItem(KEYS.ice, JSON.stringify(c));
    else localStorage.removeItem(KEYS.ice);
  },
  getBattery: (): boolean => localStorage.getItem(KEYS.battery) === '1',
  setBattery: (v: boolean): void => {
    if (v) localStorage.setItem(KEYS.battery, '1');
    else localStorage.removeItem(KEYS.battery);
  },
};

export interface IceCard {
  name: string;
  bloodType: string;
  allergies: string;
  meds: string;
  contactName: string;
  contactPhone: string;
  note: string;
}

export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
