export type RiskLevel = 'safe' | 'caution' | 'danger';
export type ExperienceLevel = 'beginner' | 'intermediate' | 'alpine';
export type Lang = 'en' | 'bs' | 'de' | 'fr' | 'es';

export interface HourlyPoint {
  time: string;
  temp: number;
  wind: number;
  precip: number;
  storms: number;
}

export interface HikeForm {
  peakName: string;
  experience: ExperienceLevel;
  date: string;
  packWeight: string;
  bodyWeight: string;
  withDog: boolean;
  withKids: boolean;
  note: string;
}

export interface HikePlan {
  id: string;
  createdAt: string;
  peakName: string;
  lat: number;
  lon: number;
  elevation: number;
  country?: string;
  date: string;
  experience: ExperienceLevel;
  packWeightKg: number;
  bodyWeightKg: number;
  withDog: boolean;
  withKids: boolean;
  note: string;
  hourly: HourlyPoint[];
  sunset: string;
  waterLiters: number;
  turnaround: string;
  packRatio: number;
  packSafe: boolean;
  risk: RiskLevel;
  riskSummary: string;
  gear: { item: string; weightG: number; packed: boolean }[];
  tips: string[];
  sunrise: string;
}

export interface ChatMsg {
  role: 'user' | 'ai';
  text: string;
}

export interface ScanResult {
  id: string;
  createdAt: string;
  mode: ScanMode;
  note: string;
  image: string;
  identification: string;
  risk: RiskLevel;
  steps: string[];
  chat: ChatMsg[];
}

export type ScanMode = 'sky' | 'flora' | 'signs' | 'gear';

export interface SummitEntry {
  id: string;
  peakName: string;
  date: string;
  elevation: number;
  lat?: number;
  lon?: number;
  photo?: string;
  note?: string;
}

export interface Trailhead {
  lat: number;
  lon: number;
  alt?: number;
  label: string;
  savedAt: string;
}
