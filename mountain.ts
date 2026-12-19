import type { HikeForm, HourlyPoint, RiskLevel } from '@/types';

/* ---- geocoding (Open-Meteo) ---- */
export interface GeoResult {
  name: string;
  lat: number;
  lon: number;
  elevation: number;
  country?: string;
}

export async function geocodePeak(query: string): Promise<GeoResult> {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    query
  )}&count=1&language=en&format=json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('geo-http');
  const data = await res.json();
  const hit = data?.results?.[0];
  if (!hit) throw new Error('geo-not-found');
  return {
    name: hit.name ?? query,
    lat: hit.latitude,
    lon: hit.longitude,
    elevation: hit.elevation ?? 0,
    country: hit.country,
  };
}

/* ---- forecast (Open-Meteo) ---- */
export async function fetchHourly(
  lat: number,
  lon: number,
  date: string
): Promise<HourlyPoint[]> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&hourly=temperature_2m,wind_speed_10m,precipitation_probability,` +
    `cape&start_date=${date}&end_date=${date}&timezone=auto`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('weather-http');
  const data = await res.json();
  const h = data?.hourly;
  if (!h?.time) throw new Error('weather-shape');
  const out: HourlyPoint[] = [];
  for (let i = 0; i < h.time.length; i++) {
    // CAPE > ~1000 J/kg indicates thunderstorm potential
    const cape = h.cape?.[i] ?? 0;
    out.push({
      time: h.time[i],
      temp: Math.round(h.temperature_2m?.[i] ?? 0),
      wind: Math.round(h.wind_speed_10m?.[i] ?? 0),
      precip: h.precipitation_probability?.[i] ?? 0,
      storms: capeToStormRisk(cape),
    });
  }
  return out;
}

function capeToStormRisk(cape: number): number {
  if (cape <= 0) return 0;
  const pct = Math.min(100, Math.round((cape / 2500) * 100));
  return pct;
}

/* ---- sunrise/sunset via Open-Meteo ---- */
export async function fetchSunTimes(
  lat: number,
  lon: number,
  date: string
): Promise<{ sunrise: string; sunset: string }> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&daily=sunrise,sunset&start_date=${date}&end_date=${date}&timezone=auto`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('sun-http');
  const data = await res.json();
  const d = data?.daily;
  if (!d?.sunrise?.[0] || !d?.sunset?.[0]) throw new Error('sun-shape');
  return { sunrise: d.sunrise[0], sunset: d.sunset[0] };
}

/* ---- calculations ---- */
export function calcWaterLiters(form: {
  packWeight: string;
  bodyWeight: string;
  experience: string;
  withDog: boolean;
  withKids: boolean;
}): number {
  const body = parseFloat(form.bodyWeight) || 70;
  // base: ~0.5 L per 4h + effort factor by level
  const effort = { beginner: 1.0, intermediate: 1.15, alpine: 1.3 }[form.experience] ?? 1;
  let liters = 2 * effort * (body / 70);
  if (form.withKids) liters *= 1.15;
  if (form.withDog) liters += 0.5; // water for the dog (they don't carry their own)
  return Math.round(liters * 10) / 10;
}

export function calcPackRatio(packWeightKg: number, bodyWeightKg: number): number {
  if (!bodyWeightKg) return 0;
  return packWeightKg / bodyWeightKg;
}

export function packVerdict(packWeightKg: number, bodyWeightKg: number): { ratio: number; safe: boolean } {
  const ratio = calcPackRatio(packWeightKg, bodyWeightKg);
  // 15% ideal, 20% hard limit
  return { ratio, safe: ratio <= 0.2 };
}

/** Turnaround = sunset minus safety buffer depending on experience level. */
export function calcTurnaround(sunset: string, experience: string): string {
  const buffersH: Record<string, number> = { beginner: 3, intermediate: 2.5, alpine: 2 };
  const buf = buffersH[experience] ?? 3;
  const [time, tzPart] = sunset.includes('T') ? [sunset.split('T')[1], sunset] : [sunset, sunset];
  const hm = time.split(':');
  const h = parseInt(hm[0], 10);
  const m = parseInt(hm[1] ?? '0', 10);
  let totalMin = h * 60 + m - Math.round(buf * 60);
  if (totalMin < 0) totalMin += 24 * 60;
  const nh = Math.floor(totalMin / 60);
  const nm = totalMin % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  void tzPart;
  return `${pad(nh)}:${pad(nm)}`;
}

/* ---- risk color helper ---- */
export const riskMeta: Record<RiskLevel, { bg: string; text: string; border: string; label: string }> = {
  safe: { bg: 'bg-emerald-900/40', text: 'text-emerald-300', border: 'border-emerald-600', label: 'Safe' },
  caution: { bg: 'bg-amber-900/40', text: 'text-amber-300', border: 'border-amber-600', label: 'Caution' },
  danger: { bg: 'bg-red-900/40', text: 'text-red-300', border: 'border-red-600', label: 'Danger' },
};

export function parseRisk(text: string): RiskLevel {
  const m = text.match(/RISK:\s*(safe|caution|danger)/i);
  if (m) return m[1].toLowerCase() as RiskLevel;
  const lower = text.toLowerCase();
  if (lower.includes('danger') || lower.includes('danger')) return 'danger';
  if (lower.includes('caution') || lower.includes('warning')) return 'caution';
  return 'safe';
}

export function stripRiskLine(text: string): string {
  return text.replace(/RISK:\s*(safe|caution|danger)\s*/i, '').trim();
}
