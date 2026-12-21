import type { Lang } from '@/types';
import { langNamesForAI } from '@/i18n';

const GEMINI_DIRECT_URL = [
  'https://',
   'generativelanguage' + '.googleapis.com',
  '/v1beta/models/gemini-2.5-flash:generateContent',
].join('');

export const POLAR_CHECKOUT_URL = [
  'https://',
  'buy.polar.sh',
  '/polar_cl_0L5IorqYjx0FKEL3HhhNJZOOoBj2jx3hLu8nr1FCkwU',
].join('');

const FREE_LIMIT = 2;
const USAGE_STORAGE_KEY = 'mountainguide_usage_count';
const CREDITS_STORAGE_KEY = 'mountainguide_paid_credits';

export class GeminiError extends Error {}

interface GeminiPart {
  text?: string;
  inline_data?: { mime_type: string; data: string };
}

interface GeminiPayload {
  contents: { role: 'user' | 'model'; parts: GeminiPart[] }[];
  systemInstruction?: { parts: GeminiPart[] };
  generationConfig?: { temperature?: number; maxOutputTokens?: number };
}

export function getRemainingFreeUses(): number {
  const used = Number(localStorage.getItem(USAGE_STORAGE_KEY) || '0');
  const paid = Number(localStorage.getItem(CREDITS_STORAGE_KEY) || '0');
  return Math.max(0, FREE_LIMIT - used) + paid;
}

export function addPaidCredits(amount: number): void {
  const paid = Number(localStorage.getItem(CREDITS_STORAGE_KEY) || '0');
  localStorage.setItem(CREDITS_STORAGE_KEY, String(paid + amount));
  window.dispatchEvent(new Event('mg-credits-updated'));
}

export function openUpgradeModal(): void {
  window.dispatchEvent(new Event('mg-open-upgrade'));
}

function consumeUse(): boolean {
  const paid = Number(localStorage.getItem(CREDITS_STORAGE_KEY) || '0');
  if (paid > 0) {
    localStorage.setItem(CREDITS_STORAGE_KEY, String(paid - 1));
    window.dispatchEvent(new Event('mg-credits-updated'));
    return true;
  }
  const used = Number(localStorage.getItem(USAGE_STORAGE_KEY) || '0');
  if (used >= FREE_LIMIT) {
    return false;
  }
  localStorage.setItem(USAGE_STORAGE_KEY, String(used + 1));
  window.dispatchEvent(new Event('mg-credits-updated'));
  return true;
}

export async function callGemini(
  payload: GeminiPayload,
  userKey?: string
): Promise<string> {
  const customKey = userKey && userKey.trim();

  if (!customKey && !consumeUse()) {
    openUpgradeModal();
    throw new GeminiError(
      'You have used your 2 free AI trail analyses. Unlock +20 credits ($4.99) or enter a license key to continue.'
    );
  }

  let res: Response;
  try {
     if (customKey && !customKey.startsWith('AQ.')) {
      res = await fetch(GEMINI_DIRECT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': customKey },
        body: JSON.stringify(payload),
      });
    } else {
      res = await fetch('/api/gemini', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    }
  } catch {
    throw new GeminiError('network');
  }

  if (!res.ok) {
    if (res.status === 400 || res.status === 403) throw new GeminiError('auth');
    if (res.status === 429) throw new GeminiError('rate');
    throw new GeminiError('http-' + res.status);
  }

  const data = await res.json();
  const text: string | undefined =
    data?.candidates?.[0]?.content?.parts?.map((p: GeminiPart) => p.text).filter(Boolean).join('\n');
  if (!text) throw new GeminiError('empty');
  return text;
}

export function languageDirective(lang: Lang, userText?: string): string {
  const base = `Always respond in ${langNamesForAI[lang]}.`;
  if (userText && userText.trim().length > 2) {
    return (
      `${base} However, if the user's text (mountain name, note, or message) is written in a ` +
      `different world language than ${langNamesForAI[lang]}, respond in exactly that same language instead.` +
      ` User text: "${userText.slice(0, 300)}"`
    );
  }
  return base;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      return true;
    } catch {
      return false;
    }
  }
}

export async function shareOrCopy(title: string, text: string): Promise<boolean> {
  const nav = navigator as Navigator & { share?: (d: { title: string; text: string }) => Promise<void> };
  if (nav.share) {
    try {
      await nav.share({ title, text });
      return true;
    } catch {
      // fall through
    }
  }
  return copyText(text);
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('read-failed'));
    reader.readAsDataURL(file);
  });
}

export function dataUrlParts(dataUrl: string): { mime: string; base64: string } {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return { mime: 'image/jpeg', base64: '' };
  return { mime: match[1], base64: match[2] };
}
