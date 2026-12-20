import { useState } from 'react';
import {
  Mountain, MapPin, Droplets, Sunset, Sunrise, Wind, CloudRain, Zap, Thermometer,
  Backpack, Scale, Dog, Users, StickyNote, Sparkles, ShieldAlert, ListChecks,
  Route, Save, AlertTriangle, Clock, Lightbulb, Package, Timer, Flame, Cookie,
  Signpost, Ruler,
} from 'lucide-react';
const Signs = Signpost;
import { Card, SectionTitle, RiskBadge, Spinner, StatTile, Toggle, Alert, TextField, TextArea, SelectField } from '@/components/ui';
import { callGemini, languageDirective, GeminiError, copyText, shareOrCopy } from '@/lib/gemini';
import {
  geocodePeak, fetchHourly, fetchSunTimes, calcWaterLiters, packVerdict,
  calcTurnaround, parseRisk, stripRiskLine,
} from '@/lib/mountain';
import { naismith, formatDuration, trailCalories, snackBars, subtractFromClock } from '@/lib/tracking';
import { storage, uid } from '@/lib/storage';
import { getDict } from '@/i18n';
import type { HikeForm, HikePlan, HourlyPoint, Lang, ExperienceLevel } from '@/types';

interface Props {
  lang: Lang;
  onSaved: () => void;
}

const todayStr = () => new Date().toISOString().slice(0, 10);

export function PlannerTab({ lang, onSaved }: Props) {
  const t = getDict(lang).planner;
  const tc = getDict(lang).common;
  const [form, setForm] = useState<HikeForm>({
    peakName: '',
    experience: 'beginner',
    date: todayStr(),
    packWeight: '10',
    bodyWeight: '75',
    withDog: false,
    withKids: false,
    note: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [plan, setPlan] = useState<HikePlan | null>(null);
  const [savedMsg, setSavedMsg] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [selectedHour, setSelectedHour] = useState<number | null>(null);
  const [keyInput, setKeyInput] = useState(storage.getGeminiKey());
  const [routeKm, setRouteKm] = useState('');
  const [routeGain, setRouteGain] = useState('');

  const set = <K extends keyof HikeForm>(k: K, v: HikeForm[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  const kmNum = parseFloat(routeKm) || 0;
  const gainNum = parseFloat(routeGain) || 0;
  const bodyNum = parseFloat(form.bodyWeight) || 70;
  const packNum = parseFloat(form.packWeight) || 0;
  const routeEstimate =
    kmNum > 0
      ? {
          ...naismith(kmNum, gainNum),
          kcal: trailCalories(kmNum, gainNum, bodyNum, packNum),
          bars: snackBars(trailCalories(kmNum, gainNum, bodyNum, packNum)),
        }
      : null;

  async function analyze() {
    if (!form.peakName.trim()) {
      setError(t.noPeak);
      return;
    }
    setError('');
    setSavedMsg(false);
    setLoading(true);
    setPlan(null);
    try {
      const geo = await geocodePeak(form.peakName.trim());
      const date = form.date || todayStr();
      const [hourly, sun] = await Promise.all([
        fetchHourly(geo.lat, geo.lon, date),
        fetchSunTimes(geo.lat, geo.lon, date),
      ]);

      const water = calcWaterLiters(form);
      const packKg = parseFloat(form.packWeight) || 0;
      const bodyKg = parseFloat(form.bodyWeight) || 0;
      const pack = packVerdict(packKg, bodyKg);
      const turnaround = calcTurnaround(sun.sunset, form.experience);

      const prompt = buildPrompt(form, geo, hourly, sun, water, pack, lang, date);
      const aiText = await callGemini(
        {
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.4, maxOutputTokens: 1400 },
        },
        keyInput
      );

      const risk = parseRisk(aiText);
      const clean = stripRiskLine(aiText);
      const parsed = parseAiSections(clean);

      const newPlan: HikePlan = {
        id: uid(),
        createdAt: new Date().toISOString(),
        peakName: geo.name,
        lat: geo.lat,
        lon: geo.lon,
        elevation: Math.round(geo.elevation),
        country: geo.country,
        date,
        experience: form.experience,
        packWeightKg: packKg,
        bodyWeightKg: bodyKg,
        withDog: form.withDog,
        withKids: form.withKids,
        note: form.note,
        hourly,
        sunset: sun.sunset,
        sunrise: sun.sunrise,
        waterLiters: water,
        turnaround,
        packRatio: Math.round(pack.ratio * 100),
        packSafe: pack.safe,
        risk,
        riskSummary: parsed.summary,
        gear: parsed.gear.map((g) => ({ ...g, packed: false })),
        tips: parsed.tips,
      };
      setPlan(newPlan);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (msg === 'geo-not-found' || msg === 'geo-http') setError(t.geoFailed);
      else if (e instanceof GeminiError && e.message === 'auth')
        setError(tc.error + ': Gemini API key rejected. Add your own free key below.');
      else if (e instanceof GeminiError && e.message === 'rate')
        setError(tc.error + ': Gemini rate limit reached. Try again in a minute or add your own key.');
      else if (e instanceof GeminiError && e.message === 'missing-key')
        setError(tc.error + ': No Gemini API key available. Add one below.');
      else setError(tc.error + ' (' + msg + ')');
    } finally {
      setLoading(false);
    }
  }

  async function saveOffline() {
    if (!plan) return;
    storage.saveHike(plan);
    setSavedMsg(true);
    onSaved();
  }

  async function sharePlan() {
    if (!plan) return;
    const text =
      `MountainGuide AI — ${plan.peakName} (${plan.elevation} m)\n` +
      `Risk: ${plan.risk.toUpperCase()}\n${plan.riskSummary}\n` +
      `Sunset: ${plan.sunset} | Turnaround: ${plan.turnaround} | Water: ${plan.waterLiters} L`;
    if (await shareOrCopy('MountainGuide AI', text)) setCopiedMsg(true);
    else void copyText(text);
  }

  return (
    <div className="space-y-4 pb-4">
      {/* form */}
      <Card className="p-4">
        <SectionTitle icon={<Mountain size={16} />}>{t.title}</SectionTitle>
        <p className="mt-1 text-xs text-slate-400">{t.subtitle}</p>

        <div className="mt-3 space-y-3">
          <TextField label={t.peak} value={form.peakName} onChange={(v) => set('peakName', v)} placeholder={t.peakPh} hint={t.peakHint} />
          <div className="grid grid-cols-2 gap-3">
            <SelectField<ExperienceLevel>
              label={t.experience}
              value={form.experience}
              onChange={(v) => set('experience', v)}
              options={[
                { value: 'beginner', label: t.levels.beginner },
                { value: 'intermediate', label: t.levels.intermediate },
                { value: 'alpine', label: t.levels.alpine },
              ]}
            />
            <TextField label={t.season} value={form.date} onChange={(v) => set('date', v)} type="date" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <TextField label={t.packWeight} value={form.packWeight} onChange={(v) => set('packWeight', v)} inputMode="decimal" />
            <TextField label={t.bodyWeight} value={form.bodyWeight} onChange={(v) => set('bodyWeight', v)} inputMode="decimal" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Toggle checked={form.withDog} onChange={(v) => set('withDog', v)} label="Dog" icon={<Dog size={16} />} />
            <Toggle checked={form.withKids} onChange={(v) => set('withKids', v)} label="Kids" icon={<Users size={16} />} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <TextField label={t.routeDistance} value={routeKm} onChange={setRouteKm} inputMode="decimal" />
            <TextField label={t.elevGain} value={routeGain} onChange={setRouteGain} inputMode="numeric" />
          </div>
          <p className="text-[11px] text-slate-500"><Signpost size={11} className="mr-1 inline" />{t.routeHint}</p>
          <TextArea label={t.note} value={form.note} onChange={(v) => set('note', v)} placeholder={t.notePh} />
          <div className="flex gap-2">
            <button
              onClick={analyze}
              disabled={loading}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 font-semibold text-white transition-colors hover:bg-emerald-500 active:bg-emerald-700 disabled:opacity-50"
            >
              {loading ? <Spinner /> : <Sparkles size={18} />}
              {loading ? t.analyzing : t.analyze}
            </button>
          </div>
          <details className="rounded-xl border border-slate-700/60 bg-slate-800/40 px-3 py-2">
            <summary className="cursor-pointer text-xs font-medium text-slate-400">{t.geminiKey}</summary>
            <input
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              onBlur={() => storage.setGeminiKey(keyInput.trim())}
              placeholder="AIza..."
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 font-mono text-xs text-slate-100 outline-none focus:border-emerald-500"
            />
            <p className="mt-1 text-[11px] text-slate-500">{t.geminiKeyHint}</p>
          </details>
        </div>
      </Card>

      {error && <Alert kind="error">{error}</Alert>}

      {/* results */}
      {plan && (
        <>
          <Card className={`border-l-4 p-4 ${plan.risk === 'danger' ? 'border-l-red-500' : plan.risk === 'caution' ? 'border-l-amber-500' : 'border-l-emerald-500'}`}>
            <div className="flex items-start justify-between gap-2">
              <SectionTitle icon={<ShieldAlert size={16} />}>{t.risk}</SectionTitle>
              <RiskBadge level={plan.risk} label={plan.risk === 'safe' ? 'Safe' : plan.risk === 'caution' ? 'Caution' : 'Danger'} />
            </div>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-200">{plan.riskSummary}</p>
          </Card>

          <Card className="p-4">
            <SectionTitle icon={<MapPin size={16} />}>{t.geo}</SectionTitle>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <StatTile icon={<Mountain size={18} />} value={`${plan.elevation} m`} label={t.elevation} />
              <StatTile icon={<Sunset size={18} />} value={plan.sunset.split('T')[1] ?? plan.sunset} label={t.sunset} accent="text-amber-300" />
              <StatTile icon={<Sunrise size={18} />} value={plan.sunrise.split('T')[1] ?? plan.sunrise} label={t.sunrise} accent="text-sky-300" />
            </div>
            <p className="mt-2 text-center text-xs text-slate-400">
              {plan.lat.toFixed(4)}°, {plan.lon.toFixed(4)}°{plan.country ? ' — ' + plan.country : ''}
            </p>
          </Card>

          <Card className="p-4">
            <SectionTitle icon={<Clock size={16} />}>{t.turnaround}</SectionTitle>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <StatTile icon={<Clock size={18} />} value={plan.turnaround} label={t.turnaroundHint} accent="text-amber-300" />
              <StatTile icon={<Droplets size={18} />} value={`${plan.waterLiters} L`} label={t.waterHint} accent="text-sky-300" />
            </div>
          </Card>

          {routeEstimate && (
            <Card className="p-4">
              <SectionTitle icon={<Timer size={16} />}>{t.numbersTitle}</SectionTitle>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <StatTile
                  icon={<Timer size={18} />}
                  value={`${formatDuration(routeEstimate.movingMin)} · ${formatDuration(routeEstimate.totalMin)}`}
                  label={`${t.moving} · ${t.withBreaks}`}
                  accent="text-sky-300"
                />
                <StatTile
                  icon={<Clock size={18} />}
                  value={subtractFromClock(plan.sunset.split('T')[1] ?? plan.sunset, routeEstimate.totalMin)}
                  label={t.turnaround}
                  accent="text-amber-300"
                />
                <StatTile
                  icon={<Flame size={18} />}
                  value={`${routeEstimate.kcal} kcal`}
                  label={t.calories}
                  accent="text-orange-300"
                />
                <StatTile
                  icon={<Cookie size={18} />}
                  value={`${routeEstimate.bars} ×`}
                  label={t.snacks}
                  accent="text-orange-300"
                />
              </div>
              <p className="mt-2 text-[11px] text-slate-500">{t.naismithNote}</p>
            </Card>
          )}

          <Card className="p-4">
            <SectionTitle icon={<Backpack size={16} />}>{t.packCheck}</SectionTitle>
            <div className="mt-3">
              <div className="flex justify-between text-xs text-slate-300">
                <span>{plan.packWeightKg} kg</span>
                <span>{plan.packRatio}% {t.packRatio}</span>
                <span>{plan.bodyWeightKg} kg</span>
              </div>
              <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-slate-700">
                <div
                  className={`h-full rounded-full transition-all ${plan.packSafe ? 'bg-emerald-500' : 'bg-red-500'}`}
                  style={{ width: Math.min(100, plan.packRatio) + '%' }}
                />
              </div>
              <div className="mt-1 flex justify-between text-[10px] text-slate-500">
                <span>0%</span><span className="text-emerald-400">15%</span><span className="text-amber-400">20%</span><span>30%</span>
              </div>
              <div className={`mt-2 flex items-center gap-2 rounded-lg px-3 py-2 text-sm ${plan.packSafe ? 'bg-emerald-950/50 text-emerald-200' : 'bg-red-950/50 text-red-200'}`}>
                {plan.packSafe ? <Package size={16} /> : <AlertTriangle size={16} />}
                {plan.packSafe ? t.packOk : t.packHeavy}
              </div>
            </div>
          </Card>

          <Card className="p-4">
            <SectionTitle icon={<CloudRain size={16} />}>{t.weather}</SectionTitle>
            <p className="mt-1 text-xs text-slate-500">{t.selectHour}</p>
            <div className="mt-3 flex gap-1.5 overflow-x-auto pb-2">
              {plan.hourly.map((h, i) => (
                <button
                  key={h.time}
                  onClick={() => setSelectedHour(selectedHour === i ? null : i)}
                  className={`flex w-16 shrink-0 flex-col items-center rounded-lg border px-1 py-2 text-center transition-colors ${
                    selectedHour === i ? 'border-emerald-500 bg-emerald-950/50' : 'border-slate-700 bg-slate-800/60'
                  }`}
                >
                  <span className="text-[10px] text-slate-400">{h.time.split('T')[1]?.slice(0, 5)}</span>
                  <Thermometer size={13} className="mt-1 text-amber-300" />
                  <span className="text-xs font-bold">{h.temp}°</span>
                  <Wind size={12} className="mt-1 text-slate-400" />
                  <span className="text-[10px] text-slate-400">{h.wind}</span>
                  <CloudRain size={12} className="mt-1 text-sky-400" />
                  <span className="text-[10px] text-slate-400">{h.precip}%</span>
                </button>
              ))}
            </div>
            {selectedHour !== null && plan.hourly[selectedHour] && (
              <HourDetail h={plan.hourly[selectedHour]} t={t} />
            )}
          </Card>

          <Card className="p-4">
            <SectionTitle icon={<ListChecks size={16} />}>{t.gear}</SectionTitle>
            <p className="mt-1 text-xs text-slate-500">{t.gearHint}</p>
            <div className="mt-3 space-y-1.5">
              {plan.gear.map((g, i) => (
                <button
                  key={i}
                  onClick={() =>
                    setPlan({ ...plan, gear: plan.gear.map((x, j) => (j === i ? { ...x, packed: !x.packed } : x)) })
                  }
                  className={`flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left text-sm transition-colors ${
                    g.packed ? 'border-emerald-700 bg-emerald-950/40 text-slate-400' : 'border-slate-700 bg-slate-800/60 text-slate-200'
                  }`}
                >
                  <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${g.packed ? 'border-emerald-500 bg-emerald-500 text-slate-950' : 'border-slate-500'}`}>
                    {g.packed && '✓'}
                  </span>
                  <span className={`flex-1 ${g.packed ? 'line-through' : ''}`}>{g.item}</span>
                  <span className="shrink-0 text-xs text-slate-500">{g.weightG} g</span>
                </button>
              ))}
            </div>
            <p className="mt-2 text-right text-xs text-slate-400">
              {t.totalGearWeight}: {(plan.gear.reduce((s, g) => s + (g.weightG || 0), 0) / 1000).toFixed(1)} kg
            </p>
          </Card>

          <Card className="p-4">
            <SectionTitle icon={<Route size={16} />}>{t.tips}</SectionTitle>
            <ul className="mt-3 space-y-2">
              {plan.tips.map((tip, i) => (
                <li key={i} className="flex gap-2 text-sm text-slate-200">
                  <Lightbulb size={15} className="mt-0.5 shrink-0 text-amber-400" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </Card>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={saveOffline}
              className="flex items-center justify-center gap-2 rounded-xl border border-emerald-600 bg-emerald-950/50 px-4 py-3 font-semibold text-emerald-200 transition-colors hover:bg-emerald-900/60"
            >
              <Save size={18} />
              {t.saveOffline}
            </button>
            <button
              onClick={sharePlan}
              className="flex items-center justify-center gap-2 rounded-xl border border-slate-600 bg-slate-800 px-4 py-3 font-semibold text-slate-200 transition-colors hover:bg-slate-700"
            >
              <Route size={18} />
              {getDict(lang).offline.share}
            </button>
          </div>
          {savedMsg && <Alert kind="success">{tc.saved} — {getDict(lang).offline.title}</Alert>}
          {copiedMsg && <Alert kind="info">{getDict(lang).mapTab.sosCopied}</Alert>}
        </>
      )}
    </div>
  );
}

function HourDetail({ h, t }: { h: HourlyPoint; t: ReturnType<typeof getDict>['planner'] }) {
  return (
    <div className="mt-2 grid grid-cols-4 gap-2 rounded-xl border border-emerald-800/40 bg-emerald-950/30 p-3 text-center">
      <div>
        <Thermometer size={14} className="mx-auto text-amber-300" />
        <p className="text-sm font-bold">{h.temp}°C</p>
        <p className="text-[10px] text-slate-400">{t.temp}</p>
      </div>
      <div>
        <Wind size={14} className="mx-auto text-slate-300" />
        <p className="text-sm font-bold">{h.wind} km/h</p>
        <p className="text-[10px] text-slate-400">{t.wind}</p>
      </div>
      <div>
        <CloudRain size={14} className="mx-auto text-sky-400" />
        <p className="text-sm font-bold">{h.precip}%</p>
        <p className="text-[10px] text-slate-400">{t.precip}</p>
      </div>
      <div>
        <Zap size={14} className={`mx-auto ${h.storms > 50 ? 'text-red-400' : 'text-slate-400'}`} />
        <p className="text-sm font-bold">{h.storms}%</p>
        <p className="text-[10px] text-slate-400">{t.storm}</p>
      </div>
    </div>
  );
}

/* ---- prompt building ---- */
function buildPrompt(
  form: HikeForm,
  geo: { name: string; lat: number; lon: number; elevation: number; country?: string },
  hourly: HourlyPoint[],
  sun: { sunrise: string; sunset: string },
  water: number,
  pack: { ratio: number; safe: boolean },
  lang: Lang,
  date: string
): string {
  const hours = hourly
    .map((h) => `${h.time.split('T')[1]?.slice(0, 5)} ${h.temp}°C wind ${h.wind}km/h rain ${h.precip}% storm ${h.storms}%`)
    .join('\n');
  return `You are an expert mountain guide. Analyze this planned hike and reply ONLY in this exact format:

RISK: <safe|caution|danger>
SUMMARY: <2-4 sentence risk summary for this specific hike>
GEAR: <one line per item, exactly: item name | weight in grams (number only). 8-14 items tailored to THIS hike: weather, elevation, level, dog/kids>
TIPS: <one line per tip, 5-7 short route safety tips specific to this mountain. If the peak lies inside a national park or protected area, include its key local rules (permits, dog leash rules, camping bans, seasonal closures) and Leave No Trace rules as one or two of the tips.>

Hike details:
- Peak: ${geo.name}${geo.country ? ', ' + geo.country : ''} — elevation ${Math.round(geo.elevation)} m, coords ${geo.lat.toFixed(3)}, ${geo.lon.toFixed(3)}
- Date: ${date}
- Experience: ${form.experience}
- Pack: ${form.packWeight} kg (${Math.round(pack.ratio * 100)}% of ${form.bodyWeight} kg body weight${pack.safe ? ', within safe range' : ', OVER the recommended 15-20% limit'})
- Hiking with a dog: ${form.withDog ? 'YES — include dog water and paw care' : 'no'}
- Family with kids: ${form.withKids ? 'YES — keep gear and tips family-friendly' : 'no'}
- Calculated water need: ${water} L
- User note: ${form.note || '(none)'}

Live hourly forecast (local time, temperature, wind, precipitation probability, thunderstorm risk from CAPE):
${hours}

Sunrise: ${sun.sunrise}
Sunset: ${sun.sunset}

${languageDirective(lang, form.peakName + ' ' + form.note)}`;
}

function parseAiSections(text: string): { summary: string; gear: { item: string; weightG: number }[]; tips: string[] } {
  const summaryMatch = text.match(/SUMMARY:\s*([\s\S]*?)(?=\nGEAR:|\nTIPS:|$)/i);
  const gearMatch = text.match(/GEAR:\s*([\s\S]*?)(?=\nTIPS:|$)/i);
  const tipsMatch = text.match(/TIPS:\s*([\s\S]*?)$/i);

  const summary = summaryMatch?.[1]?.trim() ?? text.trim();

  const gear: { item: string; weightG: number }[] = [];
  if (gearMatch) {
    for (const line of gearMatch[1].split('\n')) {
      const m = line.match(/^\s*[-•*]?\s*(.+?)\s*[|]\s*(\d[\d.,]*)\s*g?\s*(kg)?\s*$/i);
      if (m) {
        let w = parseFloat(m[2].replace(',', ''));
        if (m[3]?.toLowerCase() === 'kg') w *= 1000;
        gear.push({ item: m[1].trim(), weightG: Math.round(w) });
      }
    }
  }

  const tips: string[] = [];
  if (tipsMatch) {
    for (const line of tipsMatch[1].split('\n')) {
      const clean = line.replace(/^\s*[-•*\d.]+\s*/, '').trim();
      if (clean.length > 3) tips.push(clean);
    }
  }
  return { summary, gear, tips };
}
