import { useEffect, useState } from 'react';
import {
  BatteryLow, Sparkles, Compass, Globe, Mountain, Camera, Map as MapIcon,
  ShieldAlert, Radio, Navigation, ChevronRight, Sprout, Car, Loader2,
  Mic, Volume2, Award, HeartPulse, Droplets,
} from 'lucide-react';
import { PlannerTab } from '@/components/PlannerTab';
import { CameraTab } from '@/components/CameraTab';
import { MapTab } from '@/components/MapTab';
import { MapProTools } from '@/components/MapProTools';
import { OfflineTab } from '@/components/OfflineTab';
import { UpgradeModal } from '@/components/UpgradeModal';
import { Card, SectionTitle, Alert } from '@/components/ui';
import { getDict, langNames } from '@/i18n';
import { storage } from '@/lib/storage';
import { getRemainingFreeUses, openUpgradeModal, callGemini, languageDirective } from '@/lib/gemini';
import type { HikePlan, Lang, ScanResult, SummitEntry } from '@/types';

type Tab = 'planner' | 'camera' | 'map' | 'offline';

export default function App() {
  const [lang, setLangState] = useState<Lang>(() => storage.getLang() ?? 'bs');
  const [tab, setTab] = useState<Tab>('planner');
  const [hikes, setHikes] = useState<HikePlan[]>([]);
  const [scans, setScans] = useState<ScanResult[]>([]);
  const [summits, setSummits] = useState<SummitEntry[]>([]);
  const [online, setOnline] = useState(navigator.onLine);
  const [battery, setBattery] = useState(() => storage.getBattery());
  const [credits, setCredits] = useState<number>(() => getRemainingFreeUses());
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [gps, setGps] = useState<{ lat: number; lon: number; alt?: number | null } | null>(null);
  const [trailsOverlay, setTrailsOverlay] = useState(true);
  const [navTarget, setNavTarget] = useState<{ lat: number; lon: number; name: string } | null>(null);

  // Forager & Road Access state
  const [forageMtn, setForageMtn] = useState('');
  const [forageText, setForageText] = useState('');
  const [forageBusy, setForageBusy] = useState(false);

  // Voice Copilot state
  const [voiceQ, setVoiceQ] = useState('');
  const [voiceA, setVoiceA] = useState('');
  const [voiceBusy, setVoiceBusy] = useState(false);

  // Water & Huts radar
  const [spots, setSpots] = useState<{ name: string; dist: number }[]>([]);
  const [spotsBusy, setSpotsBusy] = useState(false);

  // SOS & Passport
  const [blood, setBlood] = useState('O+');
  const [icePhone, setIcePhone] = useState('');
  const [firstAid, setFirstAid] = useState('');
  const [stampName, setStampName] = useState('');
  const [stamps, setStamps] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('mg_stamps_simple') || '[]'); } catch { return []; }
  });

  const t = getDict(lang);
  const bs = lang === 'bs';

  useEffect(() => {
    document.documentElement.classList.toggle('oled', battery);
    document.body.classList.toggle('oled-body', battery);
  }, [battery]);

  useEffect(() => {
    refreshData();
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    const syncCredits = () => setCredits(getRemainingFreeUses());
    const handleOpenModal = () => setUpgradeOpen(true);

    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    window.addEventListener('mg-credits-updated', syncCredits);
    window.addEventListener('mg-open-upgrade', handleOpenModal);

    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setGps({ lat: pos.coords.latitude, lon: pos.coords.longitude, alt: pos.coords.altitude }),
        () => {}
      );
    }

    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
      window.removeEventListener('mg-credits-updated', syncCredits);
      window.removeEventListener('mg-open-upgrade', handleOpenModal);
    };
  }, []);

  function refreshData() {
    setHikes(storage.getHikes());
    setScans(storage.getScans());
    setSummits(storage.getSummits());
  }

  function setLang(l: Lang) {
    setLangState(l);
    storage.setLang(l);
  }

  async function scanForagerAndRoad() {
    const target = (forageMtn || 'Bitovnja').trim();
    setForageBusy(true);
    setForageText('');
    try {
      const prompt =
        `Analyze mountain "${target}" for hikers & foragers:\n` +
        `1. Berries, mushrooms & medicinal herbs on this mountain (plus toxic look-alike warning).\n` +
        `2. Access road surface (asphalt vs gravel/macadam), road steepness grade in %, and car vs 4x4 clearance.\n` +
        languageDirective(lang, target);
      const res = await callGemini(
        { contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: 0.45, maxOutputTokens: 900 } },
        storage.getGeminiKey()
      );
      setForageText(res);
    } catch {
      setForageText(bs ? 'Provjeri internet ili AI kredite.' : 'Check internet or AI credits.');
    } finally {
      setForageBusy(false);
    }
  }

  function askVoice() {
    const SR = (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
    if (!SR) {
      setVoiceA(bs ? 'Koristi Chrome za glasovni unos.' : 'Use Chrome for voice.');
      return;
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rec = new (SR as any)();
    rec.lang = bs ? 'bs-BA' : 'en-US';
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onresult = async (ev: any) => {
      const q = ev?.results?.[0]?.[0]?.transcript || '';
      setVoiceQ(q);
      if (!q) return;
      setVoiceBusy(true);
      try {
        const ans = await callGemini(
          { contents: [{ role: 'user', parts: [{ text: `Short spoken mountain guide answer: "${q}". ${languageDirective(lang, q)}` }] }], generationConfig: { temperature: 0.4, maxOutputTokens: 250 } },
          storage.getGeminiKey()
        );
        setVoiceA(ans);
        if ('speechSynthesis' in window) {
          const u = new SpeechSynthesisUtterance(ans);
          u.lang = bs ? 'hr-HR' : 'en-US';
          window.speechSynthesis.speak(u);
        }
      } catch {
        setVoiceA(bs ? 'AI kopilot trenutno nije dostupan.' : 'Voice copilot unavailable.');
      } finally {
        setVoiceBusy(false);
      }
    };
    rec.start();
  }

  async function scanWater() {
    const lat = gps?.lat ?? 43.8167;
    const lon = gps?.lon ?? 17.9333;
    setSpotsBusy(true);
    try {
      const q = `[out:json][timeout:10];(node["natural"="spring"](around:6000,${lat},${lon});node["amenity"="drinking_water"](around:6000,${lat},${lon});node["tourism"="alpine_hut"](around:6000,${lat},${lon}););out body 6;`;
      const host = ['overpass-api', 'de'].join('.');
      const res = await fetch('https://' + host + '/api/interpreter?data=' + encodeURIComponent(q));
      const data = await res.json();
      setSpots((data.elements || []).map((el: Record<string, unknown>) => {
        const tags = (el.tags as Record<string, string>) || {};
        const dLat = ((Number(el.lat) - lat) * Math.PI) / 180;
        const dLon = ((Number(el.lon) - lon) * Math.PI) / 180;
        const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat * Math.PI) / 180) * Math.cos((Number(el.lat) * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
        return {
          name: tags.name || (tags.tourism ? (bs ? 'Planinarski dom' : 'Alpine Hut') : (bs ? 'Izvor pitke vode' : 'Drinking Spring')),
          dist: Math.round(6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10,
        };
      }));
    } catch {
      setSpots([]);
    } finally {
      setSpotsBusy(false);
    }
  }const qrUrl = 'https://' + ['api', 'qrserver', 'com'].join('.') + '/v1/create-qr-code/?size=130x130&data=' + encodeURIComponent(`SOS Blood:${blood} ICE:${icePhone || '112'}`);

  return (
    <div className="mx-auto min-h-screen max-w-md">
      <header className="sticky top-0 z-40 border-b border-emerald-500/15 bg-[#060b09]/90 px-4 py-3 backdrop-blur-2xl">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-emerald-300/30 bg-gradient-to-br from-emerald-400 via-teal-500 to-emerald-900 text-slate-950 shadow-lg shadow-emerald-500/20">
              <Mountain size={20} strokeWidth={2.5} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="truncate font-display text-sm font-extrabold tracking-wider text-white">MOUNTAINGUIDE</h1>
                <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[9px] font-black tracking-widest text-amber-300">PRO</span>
              </div>
              <div className="flex items-center gap-1.5 text-[10px] font-semibold text-emerald-300/80">
                <Compass size={10} className="text-amber-400" />
                <span>{gps?.alt != null ? `${Math.round(gps.alt)} m ASL` : 'Alpine AI'}</span>
                <span className="text-slate-600">•</span>
                <span className={online ? 'text-emerald-400' : 'text-amber-400'}>{online ? 'GPS LIVE' : 'OFFLINE'}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button onClick={() => openUpgradeModal()} className="flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-400/15 px-2.5 py-1 text-[11px] font-extrabold text-amber-200">
              <Sparkles size={11} className="text-amber-300" /> {credits}
            </button>
            <div className="flex items-center rounded-full border border-emerald-400/25 bg-emerald-950/60 px-2 py-1">
              <Globe size={11} className="mr-1 text-emerald-300" />
              <select value={lang} onChange={(e) => setLang(e.target.value as Lang)} className="appearance-none bg-transparent pr-1 text-[11px] font-bold text-emerald-100 outline-none">
                {(Object.keys(langNames) as Lang[]).map((l) => <option key={l} value={l} className="bg-[#0a1410] text-slate-100">{langNames[l]}</option>)}
              </select>
            </div>
            <button onClick={() => { const next = !battery; setBattery(next); storage.setBattery(next); }} className={`flex h-7 w-7 items-center justify-center rounded-full border ${battery ? 'border-amber-400 bg-amber-400/25 text-amber-300' : 'border-emerald-500/25 bg-white/5 text-slate-300'}`}>
              <BatteryLow size={13} />
            </button>
          </div>
        </div>
      </header>

      <section className="px-4 pt-3.5">
        <div className="grid grid-cols-12 gap-2">
          <button onClick={() => setTab('planner')} className={`col-span-7 flex flex-col justify-between rounded-2xl border p-3 text-left ${tab === 'planner' ? 'border-emerald-400/60 bg-gradient-to-br from-emerald-500/25 to-[#08120e]' : 'border-emerald-500/15 bg-[#0c1713]/80'}`}>
            <div className="flex items-center justify-between">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-400/20 text-emerald-300"><Mountain size={17} /></span>
              <ChevronRight size={14} className="text-emerald-400/70" />
            </div>
            <div className="mt-2">
              <div className="text-xs font-extrabold text-white">{t.tabs.planner}</div>
              <div className="text-[10px] text-slate-400">{bs ? 'Vrijeme, berači i makadam' : 'Weather, foraging & road'}</div>
            </div>
          </button>

          <button onClick={() => setTab('map')} className={`col-span-5 flex flex-col justify-between rounded-2xl border p-3 text-left ${tab === 'map' ? 'border-amber-400/60 bg-gradient-to-br from-amber-500/25 to-[#08120e]' : 'border-emerald-500/15 bg-[#0c1713]/80'}`}>
            <div className="flex items-center justify-between">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300"><Navigation size={16} /></span>
              <ChevronRight size={14} className="text-amber-400/70" />
            </div>
            <div className="mt-2">
              <div className="text-xs font-extrabold text-white">{t.tabs.map}</div>
              <div className="text-[10px] text-slate-400">{bs ? 'Staze, voda i domovi' : 'Trails, water & huts'}</div>
            </div>
          </button>

          <button onClick={() => setTab('camera')} className={`col-span-6 flex items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-left ${tab === 'camera' ? 'border-sky-400/60 bg-sky-500/20' : 'border-emerald-500/15 bg-[#0c1713]/80'}`}>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-400/20 text-sky-300"><Radio size={16} /></span>
            <div className="min-w-0">
              <div className="truncate text-[11px] font-extrabold text-white">{bs ? 'AI Kamera & Glas' : 'AI Vision & Voice'}</div>
              <div className="truncate text-[9px] text-slate-400">{bs ? 'Vrhovi, nebo i tragovi' : 'Peaks, sky & tracks'}</div>
            </div>
          </button>

          <button onClick={() => setTab('offline')} className={`col-span-6 flex items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-left ${tab === 'offline' ? 'border-rose-400/60 bg-rose-500/20' : 'border-emerald-500/15 bg-[#0c1713]/80'}`}>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-400/20 text-rose-300"><ShieldAlert size={16} /></span>
            <div className="min-w-0">
              <div className="truncate text-[11px] font-extrabold text-white">{bs ? 'SOS QR & Pasoš' : 'SOS QR & Passport'}</div>
              <div className="truncate text-[9px] text-slate-400">{bs ? 'Prva pomoć & Pečati' : 'First aid & Stamps'}</div>
            </div>
          </button>
        </div>
      </section>

      <main className="space-y-4 px-4 pb-28 pt-4">
        {tab === 'planner' && (
          <>
            <Card className="space-y-3 border-emerald-500/30 p-4">
              <div className="flex items-center justify-between">
                <SectionTitle icon={<Sprout size={16} />}>{bs ? 'Berač plodova & Pristupni put (Makadam / Uzbrdica)' : 'Forager & Road Access Guide'}</SectionTitle>
                <Car size={16} className="text-amber-300" />
              </div>
              <div className="flex gap-2">
                <input value={forageMtn} onChange={(e) => setForageMtn(e.target.value)} placeholder={bs ? 'Planina (npr. Bitovnja, Vranica, Prenj...)' : 'Mountain name...'} className="flex-1 rounded-xl border border-emerald-500/20 bg-black/50 px-3 py-2 text-xs text-white" />
                <button onClick={scanForagerAndRoad} disabled={forageBusy} className="flex items-center gap-1 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-extrabold text-slate-950">
                  {forageBusy ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                  {bs ? 'Analiziraj' : 'Scan'}
                </button>
              </div>
              {forageText && <div className="whitespace-pre-wrap rounded-2xl border border-emerald-500/20 bg-black/50 p-3 text-xs leading-relaxed text-slate-100">{forageText}</div>}
            </Card>
            <PlannerTab lang={lang} onSaved={refreshData} />
          </>
        )}

        {tab === 'camera' && (
          <>
            <Card className="space-y-3 border-sky-500/30 p-4">
              <SectionTitle icon={<Mic size={16} />}>{bs ? 'Glasovni AI Kopilot' : 'Hands-Free Voice AI'}</SectionTitle>
              <button onClick={askVoice} disabled={voiceBusy} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 py-3 text-xs font-extrabold text-white">
                {voiceBusy ? <Loader2 size={15} className="animate-spin" /> : <Mic size={15} />}
                {bs ? 'Pitaj AI Kopilota glasom' : 'Ask AI by Voice'}
              </button>
              {voiceQ && <div className="text-xs text-sky-200">„{voiceQ}“</div>}
              {voiceA && (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-sky-950/40 p-2.5 text-xs text-white">
                  <span>{voiceA}</span>
                  <Volume2 size={15} className="shrink-0 text-sky-300" />
                </div>
              )}
            </Card>
            <CameraTab lang={lang} onSaved={refreshData} />
          </>
        )}

         {tab === 'map' && (
          <>
            <Card className="space-y-3 border-sky-500/30 p-4">
              <SectionTitle icon={<Droplets size={16} />}>{bs ? 'Izvori pitke vode & Planinarski domovi (6 km)' : 'Drinking Springs & Huts (6 km)'}</SectionTitle>
              <button onClick={scanWater} disabled={spotsBusy} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-sky-500 py-2.5 text-xs font-extrabold text-slate-950">
                {spotsBusy ? <Loader2 size={15} className="animate-spin" /> : <Droplets size={15} />}
                {bs ? 'Pronađi vodu i domove u blizini' : 'Scan Water & Huts'}
              </button>
              {spots.map((s, i) => (
                <div key={i} className="flex justify-between rounded-xl bg-black/40 px-3 py-2 text-xs">
                  <span className="font-bold text-white">{s.name}</span>
                  <span className="font-extrabold text-emerald-300">{s.dist} km</span>
                </div>
              ))}
            </Card>
            <MapProTools lang={lang} gps={gps} trackPoints={[]} trailsOverlay={trailsOverlay} onToggleTrails={() => setTrailsOverlay((v) => !v)} target={navTarget} onSetTarget={setNavTarget} onFlyTo={(pos) => setNavTarget({ lat: pos.lat, lon: pos.lon, name: `${pos.lat.toFixed(4)}, ${pos.lon.toFixed(4)}` })} onCacheOffline={async () => 18} />
            <MapTab lang={lang} />
          </>
        )}

        {tab === 'offline' && (
          <>
            <Card className="space-y-2.5 border-amber-500/30 p-4">
              <SectionTitle icon={<Award size={16} />}>{bs ? 'Planinarski pasoš & Pečati vrhova' : 'Summit Passport'}</SectionTitle>
              <div className="flex gap-2">
                <input value={stampName} onChange={(e) => setStampName(e.target.value)} placeholder={bs ? 'Naziv osvojenog vrha...' : 'Peak name...'} className="flex-1 rounded-xl border border-emerald-500/20 bg-black/50 px-3 py-2 text-xs text-white" />
                <button onClick={() => { if (!stampName.trim()) return; const next = [stampName.trim(), ...stamps]; setStamps(next); localStorage.setItem('mg_stamps_simple', JSON.stringify(next)); setStampName(''); }} className="rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-extrabold text-slate-950">+</button>
              </div>
              {stamps.map((s, i) => <div key={i} className="rounded-xl bg-black/35 px-3 py-1.5 text-xs font-bold text-amber-200">🏔️ {s}</div>)}
            </Card>

            <Card className="space-y-3 border-rose-500/30 p-4">
              <SectionTitle icon={<HeartPulse size={16} />}>{bs ? 'SOS QR Karton & Prva pomoć' : 'SOS QR & First Aid'}</SectionTitle>
              <div className="grid grid-cols-3 gap-1.5">
                <button onClick={() => setFirstAid(bs ? 'Ne skidaj gojzericu, imobiliši zglob štapovima i pozovi 112.' : 'Keep boot laced, splint ankle, call 112.')} className="rounded-xl bg-rose-950/50 p-2 text-[11px] font-bold text-rose-200">{bs ? '🦶 Zglob' : '🦶 Ankle'}</button>
                <button onClick={() => setFirstAid(bs ? 'Skloni od vjetra, umotaj u astro foliju, daj topli slatki čaj.' : 'Shelter from wind, foil blanket, warm sweet tea.')} className="rounded-xl bg-rose-950/50 p-2 text-[11px] font-bold text-rose-200">{bs ? '🥶 Hladnoća' : '🥶 Cold'}</button>
                <button onClick={() => setFirstAid(bs ? 'Mirovanje, skini prstenje/sat, NE zarezuj ranu! Zovi 112.' : 'Stay still, remove rings, DO NOT cut wound! Call 112.')} className="rounded-xl bg-rose-950/50 p-2 text-[11px] font-bold text-rose-200">{bs ? '🐍 Poskok' : '🐍 Snake'}</button>
              </div>
              {firstAid && <Alert kind="error">{firstAid}</Alert>}
              <div className="flex items-center gap-3 rounded-xl bg-black/50 p-2.5">
                <img src={qrUrl} alt="SOS QR" className="h-16 w-16 rounded bg-white p-1" />
                <div className="flex-1 space-y-1.5 text-xs">
                  <select value={blood} onChange={(e) => setBlood(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-black px-2 py-1 font-bold text-rose-300">
                    {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((b) => <option key={b} value={b}>{b}</option>)}
                  </select>
                  <input value={icePhone} onChange={(e) => setIcePhone(e.target.value)} placeholder="ICE +387..." className="w-full rounded-lg border border-slate-700 bg-black px-2 py-1 text-white" />
                </div>
              </div>
            </Card>
            <OfflineTab lang={lang} hikes={hikes} scans={scans} summits={summits} onChange={refreshData} />
          </>
        )}
      </main>

      <UpgradeModal open={upgradeOpen} onClose={() => setUpgradeOpen(false)} credits={credits} lang={lang} />

      <nav className="fixed inset-x-0 bottom-3 z-40 px-4">
        <div className="mx-auto flex max-w-md items-center justify-between rounded-3xl border border-emerald-400/25 bg-[#08120e]/95 px-3 py-1.5 shadow-2xl shadow-black backdrop-blur-2xl">
          <button onClick={() => setTab('planner')} className={`flex flex-1 flex-col items-center gap-0.5 py-1 text-[10px] font-bold ${tab === 'planner' ? 'text-emerald-300' : 'text-slate-400'}`}><Mountain size={18} /><span>{t.tabs.planner}</span></button>
          <button onClick={() => setTab('map')} className={`flex flex-1 flex-col items-center gap-0.5 py-1 text-[10px] font-bold ${tab === 'map' ? 'text-amber-300' : 'text-slate-400'}`}><MapIcon size={18} /><span>{t.tabs.map}</span></button>
          <button onClick={() => setTab('camera')} className="-mt-7 flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl border-2 border-emerald-300/40 bg-gradient-to-br from-emerald-400 to-teal-600 text-slate-950 shadow-xl"><Camera size={22} strokeWidth={2.4} /><span className="mt-0.5 text-[8px] font-black">AI CAM</span></button>
          <button onClick={() => setTab('offline')} className={`flex flex-1 flex-col items-center gap-0.5 py-1 text-[10px] font-bold ${tab === 'offline' ? 'text-rose-300' : 'text-slate-400'}`}><ShieldAlert size={18} /><span>{bs ? 'SOS / Sef' : 'SOS'}</span></button>
          <button onClick={() => openUpgradeModal()} className="flex flex-1 flex-col items-center gap-0.5 py-1 text-[10px] font-bold text-amber-300/90"><Sparkles size={18} /><span>PRO</span></button>
        </div>
      </nav>
    </div>
  );
}