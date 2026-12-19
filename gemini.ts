import type { Lang } from '@/types';
import { langNamesForAI } from '@/i18n';

const GEMINI_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent';

const BUILTIN_KEY = import.meta.env.VITE_GEMINI_API_KEY ?? '';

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

export async function callGemini(
  payload: GeminiPayload,
  userKey?: string
): Promise<string> {
  const key = (userKey && userKey.trim()) || BUILTIN_KEY;
  if (!key) {
    throw new GeminiError('missing-key');
  }
  let res: Response;
  try {
    res = await fetch(GEMINI_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new GeminiError('network');
  }
  if (!res.ok) {
    if (res.status === 400 || res.status === 403) {
      // likely invalid API key when user supplied one, or blocked builtin
      throw new GeminiError('auth');
    }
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
      // user cancelled or share failed; fall through to copy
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
