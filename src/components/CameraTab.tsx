import { useRef, useState } from 'react';
import {
  Camera, CloudSun, Sprout, Signpost, StickyNote, ScanEye, RotateCcw,
  Save, Send, ShieldAlert, Footprints, MessageCircle, 
} from 'lucide-react';
import { Card, SectionTitle, RiskBadge, Spinner, Alert, TextArea, TextField } from '@/components/ui';
import { callGemini, languageDirective, GeminiError, fileToDataUrl, dataUrlParts } from '@/lib/gemini';
import { storage, uid } from '@/lib/storage';
import { getDict } from '@/i18n';
import type { ChatMsg, Lang, RiskLevel, ScanMode, ScanResult } from '@/types';

interface Props {
  lang: Lang;
  onSaved: () => void;
}

export function CameraTab({ lang, onSaved }: Props) {
  const t = getDict(lang).camera;
  const tc = getDict(lang).common;
  const [mode, setMode] = useState<ScanMode>('sky');
  const [note, setNote] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [savedMsg, setSavedMsg] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const modes: { id: ScanMode; label: string; icon: React.ReactNode }[] = [
    { id: 'sky', label: t.modeSky, icon: <CloudSun size={16} /> },
    { id: 'flora', label: t.modeFlora, icon: <Sprout size={16} /> },
    { id: 'signs', label: t.modeSigns, icon: <Signpost size={16} /> },
    { id: 'gear', label: t.modeGear, icon: <Footprints size={16} /> },
  ];

  async function onPick(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    try {
      const dataUrl = await fileToDataUrl(file);
      setImage(dataUrl);
      setResult(null);
      setError('');
    } catch {
      setError(tc.error);
    }
  }

  async function scan() {
    if (!image) {
      setError(t.needPhoto);
      return;
    }
    setError('');
    setSavedMsg(false);
    setLoading(true);
    try {
      const { mime, base64 } = dataUrlParts(image);
      const prompt = buildScanPrompt(mode, note, lang);
      const text = await callGemini(
        {
          contents: [
            {
              role: 'user',
              parts: [
                { text: prompt },
                { inline_data: { mime_type: mime, data: base64 } },
              ],
            },
          ],
          generationConfig: { temperature: 0.4, maxOutputTokens: 1200 },
        },
        storage.getGeminiKey()
      );
      const risk = parseRisk(text);
      const parsed = parseScanResult(text);
      setResult({
        id: uid(),
        createdAt: new Date().toISOString(),
        mode,
        note,
        image,
        identification: parsed.identification,
        risk,
        steps: parsed.steps,
        chat: [],
      });
    } catch (e) {
      if (e instanceof GeminiError && e.message === 'auth') setError(tc.error + ': Gemini API key rejected.');
      else if (e instanceof GeminiError && e.message === 'rate') setError(tc.error + ': rate limit â€” try again shortly.');
      else setError(tc.error);
    } finally {
      setLoading(false);
    }
  }

  async function sendChat() {
    if (!result || !chatInput.trim()) return;
    const msg = chatInput.trim();
    setChatInput('');
    const chat: ChatMsg[] = [...result.chat, { role: 'user' as const, text: msg }];
    setResult({ ...result, chat });
    setChatLoading(true);
    try {
      const { mime, base64 } = dataUrlParts(result.image);
      const history = result.chat
        .map((c) => ({ role: c.role === 'user' ? ('user' as const) : ('model' as const), parts: [{ text: c.text }] }));
      const text = await callGemini(
        {
          contents: [
            {
              role: 'user',
              parts: [
                { text: 'Trail photo scan. Initial analysis:\n' + result.identification + '\n\n' + languageDirective(lang, msg) },
                { inline_data: { mime_type: mime, data: base64 } },
              ],
            },
            ...history,
            { role: 'user', parts: [{ text: msg }] },
          ],
          generationConfig: { temperature: 0.5, maxOutputTokens: 600 },
        },
        storage.getGeminiKey()
      );
      const updated = { ...result, chat: [...chat, { role: 'ai' as const, text }] };
      setResult(updated);
      requestAnimationFrame(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }));
    } catch {
      setError(tc.error);
    } finally {
      setChatLoading(false);
    }
  }

  function saveOffline() {
    if (!result) return;
    storage.saveScan(result);
    setSavedMsg(true);
    onSaved();
  }

  function reset() {
    setImage(null);
    setResult(null);
    setNote('');
    setError('');
    setChatInput('');
  }

  return (
    <div className="space-y-4 pb-4">
      <Card className="p-4">
        <SectionTitle icon={<Camera size={16} />}>{t.title}</SectionTitle>
        <p className="mt-1 text-xs text-slate-400">{t.subtitle}</p>

        <div className="mt-3 space-y-3">
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold uppercase tracking-wide text-slate-400">{t.modes}</span>
            {modes.map((m) => (
              <button
                key={m.id}
                onClick={() => setMode(m.id)}
                className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                  mode === m.id ? 'border-emerald-500 bg-emerald-500/15 text-emerald-200' : 'border-slate-700 bg-slate-800/60 text-slate-300'
                }`}
              >
                {m.icon}
                {m.label}
              </button>
            ))}
          </div>

          {!image ? (
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => cameraRef.current?.click()}
                className="flex items-center justify-center gap-2 rounded-xl border border-emerald-600 bg-emerald-950/50 px-3 py-4 text-sm font-semibold text-emerald-200"
              >
                <Camera size={18} /> {t.takePhoto}
              </button>
              <button
                onClick={() => fileRef.current?.click()}
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-600 bg-slate-800 px-3 py-4 text-sm font-semibold text-slate-200"
              >
                <Footprints size={18} /> {tc.save}
              </button>
            </div>
          ) : (
            <div className="relative overflow-hidden rounded-xl border border-slate-700">
              <img src={image} alt="trail" className="max-h-72 w-full object-cover" />
              <button
                onClick={() => setImage(null)}
                className="absolute right-2 top-2 flex items-center gap-1 rounded-lg bg-slate-950/80 px-2.5 py-1.5 text-xs text-slate-200"
              >
                <RotateCcw size={13} /> {t.retake}
              </button>
            </div>
          )}
          <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => onPick(e.target.files)} />
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => onPick(e.target.files)} />

          <TextArea label={t.note} value={note} onChange={setNote} placeholder={t.notePh} />

          <button
            onClick={scan}
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-50"
          >
            {loading ? <Spinner /> : <ScanEye size={18} />}
            {loading ? t.scanning : t.scan}
          </button>
        </div>
      </Card>

      {error && <Alert kind="error">{error}</Alert>}
      {savedMsg && <Alert kind="success">{t.savedOffline}</Alert>}

      {result && (
        <>
          <Card className={`border-l-4 p-4 ${result.risk === 'danger' ? 'border-l-red-500' : result.risk === 'caution' ? 'border-l-amber-500' : 'border-l-emerald-500'}`}>
            <div className="flex items-start justify-between gap-2">
              <SectionTitle icon={<ShieldAlert size={16} />}>{t.result}</SectionTitle>
              <RiskBadge level={result.risk} label={result.risk === 'safe' ? 'Safe' : result.risk === 'caution' ? 'Caution' : 'Danger'} />
            </div>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-200">{result.identification}</p>
          </Card>

          <Card className="p-4">
            <SectionTitle icon={<Footprints size={16} />}>{t.steps}</SectionTitle>
            <ol className="mt-3 space-y-2">
              {result.steps.map((s, i) => (
                <li key={i} className="flex gap-2.5 text-sm text-slate-200">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-900 text-xs font-bold text-emerald-300">{i + 1}</span>
                  <span className="pt-0.5">{s}</span>
                </li>
              ))}
            </ol>
          </Card>

          <Card className="p-4">
            <SectionTitle icon={<MessageCircle size={16} />}>{t.followUp}</SectionTitle>
            <div className="mt-3 max-h-72 space-y-2 overflow-y-auto">
              {result.chat.map((c, i) => (
                <div key={i} className={`flex ${c.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm ${
                      c.role === 'user' ? 'rounded-br-sm bg-emerald-700 text-white' : 'rounded-bl-sm bg-slate-800 text-slate-200'
                    }`}
                  >
                    {c.text}
                  </div>
                </div>
              ))}
              {chatLoading && (
                <div className="flex justify-start">
                  <div className="rounded-2xl rounded-bl-sm bg-slate-800 px-3 py-2">
                    <Spinner className="h-4 w-4 text-emerald-400" />
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>
            <div className="mt-3 flex gap-2">
              <input
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && sendChat()}
                placeholder={t.askPh}
                className="flex-1 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2.5 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-emerald-500"
              />
              <button
                onClick={sendChat}
                disabled={chatLoading || !chatInput.trim()}
                className="rounded-xl bg-emerald-600 px-3.5 text-white transition-colors hover:bg-emerald-500 disabled:opacity-40"
              >
                <Send size={17} />
              </button>
            </div>
          </Card>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={saveOffline}
              className="flex items-center justify-center gap-2 rounded-xl border border-emerald-600 bg-emerald-950/50 px-4 py-3 font-semibold text-emerald-200 transition-colors hover:bg-emerald-900/60"
            >
              <Save size={18} /> {t.saveOffline}
            </button>
            <button
              onClick={reset}
              className="flex items-center justify-center gap-2 rounded-xl border border-slate-600 bg-slate-800 px-4 py-3 font-semibold text-slate-200 transition-colors hover:bg-slate-700"
            >
              <RotateCcw size={18} /> {t.clear}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function buildScanPrompt(mode: ScanMode, note: string, lang: Lang): string {
  const modeText =
    mode === 'sky'
      ? 'Analyze the sky and clouds for hikers: cloud types, storm development, incoming weather fronts.'
      : mode === 'flora'
      ? 'Identify trail plants, mushrooms (flag toxicity clearly!), or animal tracks. Never give foraging confirmation for uncertain species.'
      : 'Analyze trail signs, terrain features, or hiking gear shown: readability, correctness, terrain hazards, gear condition.';
const gearText =
    mode === 'gear'
      ? ' Inspect boot soles and gear condition closely: tread wear percentage, worn-out lugs or cracks, sole delamination, lace/strap wear, and whether this gear is still safe for the next hike or needs replacing.'
      : '';
  return `You are an expert mountain guide reviewing a photo a hiker took on the trail. ${modeText}${gearText}
${note ? `Hiker's note: "${note}"` : ''}

Reply ONLY in this exact format:
RISK: <safe|caution|danger>
IDENTIFICATION: <2-5 sentences: what is shown, named identification where possible, any immediate concern for a hiker>
STEPS: <one actionable step per line, 3-5 concrete mountain-safety steps>

${languageDirective(lang, note)}`;
}

function parseRisk(text: string): RiskLevel {
  const m = text.match(/RISK:\s*(safe|caution|danger)/i);
  if (m) return m[1].toLowerCase() as RiskLevel;
  const lower = text.toLowerCase();
  if (lower.includes('danger')) return 'danger';
  if (lower.includes('caution')) return 'caution';
  return 'safe';
}

function parseScanResult(text: string): { identification: string; steps: string[] } {
  const idMatch = text.match(/IDENTIFICATION:\s*([\s\S]*?)(?=\nSTEPS:|$)/i);
  const stepsMatch = text.match(/STEPS:\s*([\s\S]*?)$/i);
  const identification = idMatch?.[1]?.trim() ?? text.trim();
  const steps: string[] = [];
  if (stepsMatch) {
    for (const line of stepsMatch[1].split('\n')) {
      const clean = line.replace(/^\s*[-â€˘*\d.]+\s*/, '').trim();
      if (clean.length > 3) steps.push(clean);
    }
  }
  return { identification, steps };
}
