import { useEffect, useState } from 'react';
import {
  Mountain, Camera, Map as MapIcon, Archive, TriangleAlert, Wifi, WifiOff, BatteryLow, Sparkles,
} from 'lucide-react';
import { PlannerTab } from '@/components/PlannerTab';
import { CameraTab } from '@/components/CameraTab';
import { MapTab } from '@/components/MapTab';
import { OfflineTab } from '@/components/OfflineTab';
import { UpgradeModal } from '@/components/UpgradeModal';
import { getDict, langNames } from '@/i18n';
import { storage } from '@/lib/storage';
import { getRemainingFreeUses, openUpgradeModal } from '@/lib/gemini';
import type { HikePlan, Lang, ScanResult, SummitEntry } from '@/types';

type Tab = 'planner' | 'camera' | 'map' | 'offline';

export default function App() {
  const [lang, setLangState] = useState<Lang>(() => storage.getLang() ?? guessLang());
  const [tab, setTab] = useState<Tab>('planner');
  const [hikes, setHikes] = useState<HikePlan[]>([]);
  const [scans, setScans] = useState<ScanResult[]>([]);
  const [summits, setSummits] = useState<SummitEntry[]>([]);
  const [online, setOnline] = useState(navigator.onLine);
  const [battery, setBattery] = useState(() => storage.getBattery());
  const [credits, setCredits] = useState<number>(() => getRemainingFreeUses());
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  const t = getDict(lang);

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

    const params = new URLSearchParams(window.location.search);
    if (params.get('purchased') === '1') {
      setUpgradeOpen(true);
      window.history.replaceState({}, '', window.location.pathname);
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

  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: 'planner', label: t.tabs.planner, icon: <Mountain size={20} /> },
    { id: 'camera', label: t.tabs.camera, icon: <Camera size={20} /> },
    { id: 'map', label: t.tabs.map, icon: <MapIcon size={20} /> },
    { id: 'offline', label: t.tabs.offline, icon: <Archive size={20} /> },
  ];

  return (
    <div className="mx-auto min-h-screen max-w-md">
      <header className="sticky top-0 z-40 border-b border-slate-800 bg-slate-950/90 backdrop-blur">
        <div className="flex items-center gap-1.5 px-4 py-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <Mountain size={20} />
          </div>
          <h1 className="flex-1 truncate font-display text-base font-bold tracking-wide text-slate-100">
            {t.appName}
          </h1>
          <button
            onClick={() => openUpgradeModal()}
            className="flex items-center gap-1 rounded-full border border-emerald-500/50 bg-emerald-500/15 px-2.5 py-1 text-[10px] font-bold text-emerald-300 transition-colors hover:bg-emerald-500/25"
          >
            <Sparkles size={11} />
            {credits} AI
          </button>
          <button
            onClick={() => { const next = !battery; setBattery(next); storage.setBattery(next); }}
            title={t.battery}
            aria-label={t.battery}
            className={`flex items-center gap-1 rounded-full border px-2 py-1 text-[10px] font-semibold transition-colors ${
              battery ? 'border-amber-400 bg-amber-400/15 text-amber-300' : 'border-slate-700 text-slate-400'
            }`}
          >
            <BatteryLow size={12} />
            OLED
          </button>
          <span className={`flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${online ? 'border-emerald-700 text-emerald-400' : 'border-amber-700 text-amber-400'}`}>
            {online ? <Wifi size={11} /> : <WifiOff size={11} />}
            {online ? t.common.online : t.common.offline}
          </span>
        </div>
        <div className="flex items-center gap-1 border-t border-slate-800/60 px-3 pb-2 pt-1.5">
          <span className="mr-1 text-[10px] uppercase tracking-wide text-slate-500">Lang</span>
          {(Object.keys(langNames) as Lang[]).map((l) => (
            <button
              key={l}
              onClick={() => setLang(l)}
              className={`rounded-md px-2 py-1 text-xs font-bold transition-colors ${
                lang === l ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {langNames[l]}
            </button>
          ))}
        </div>
      </header>

      <div className="mx-4 mt-3 flex items-start gap-2 rounded-xl border border-amber-800/50 bg-amber-950/30 px-3 py-2.5">
        <TriangleAlert size={16} className="mt-0.5 shrink-0 text-amber-400" />
        <p className="text-[11px] leading-relaxed text-amber-200">{t.disclaimer}</p>
      </div>

      <main className="px-4 pb-28 pt-3">
        {tab === 'planner' && <PlannerTab lang={lang} onSaved={refreshData} />}
        {tab === 'camera' && <CameraTab lang={lang} onSaved={refreshData} />}
        {tab === 'map' && <MapTab lang={lang} />}
        {tab === 'offline' && (
          <OfflineTab lang={lang} hikes={hikes} scans={scans} summits={summits} onChange={refreshData} />
        )}
      </main>

      <UpgradeModal
        open={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        credits={credits}
        lang={lang}
      />

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-800 bg-slate-950/95 backdrop-blur">
        <div className="mx-auto grid max-w-md grid-cols-4">
          {tabs.map((tb) => (
            <button
              key={tb.id}
              onClick={() => setTab(tb.id)}
              className={`flex flex-col items-center gap-0.5 py-2.5 text-[10px] font-semibold transition-colors ${
                tab === tb.id ? 'text-emerald-400' : 'text-slate-500'
              }`}
            >
              <span
                className={`rounded-lg px-3 py-1 ${tab === tb.id ? 'bg-emerald-950/60' : ''}`}
              >
                {tb.icon}
              </span>
              <span className="max-w-[80px] truncate">{tb.label}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}

function guessLang(): Lang {
  const nav = navigator.language.slice(0, 2);
  if (nav === 'bs' || nav === 'hr' || nav === 'sr') return 'bs';
  if (nav === 'de') return 'de';
  if (nav === 'fr') return 'fr';
  if (nav === 'es') return 'es';
  return 'en';
}