import { useState } from 'react';
import {
  Backpack, BookMarked, BriefcaseMedical, Plus, Trash2, Share2, Camera,
  ChevronDown, ChevronUp, Award, TrendingUp, Save, X, CheckSquare, Square,
  HeartPulse, Pencil, Droplet,
} from 'lucide-react';
import { Card, SectionTitle, RiskBadge, Alert, TextField, TextArea } from '@/components/ui';
import { firstAidCards } from '@/lib/firstAid';
import { storage, type IceCard } from '@/lib/storage';
import { shareOrCopy } from '@/lib/gemini';
import { getDict } from '@/i18n';
import type { HikePlan, Lang, SummitEntry } from '@/types';

interface Props {
  lang: Lang;
  hikes: HikePlan[];
  scans: ScanResultLite[];
  summits: SummitEntry[];
  onChange: () => void;
}

type ScanResultLite = {
  id: string;
  createdAt: string;
  mode: string;
  image: string;
  identification: string;
  risk: 'safe' | 'caution' | 'danger';
  steps: string[];
};

export function OfflineTab({ lang, hikes, scans, summits, onChange }: Props) {
  const t = getDict(lang).offline;
  const tc = getDict(lang).common;
  const [openHike, setOpenHike] = useState<string | null>(null);
  const [showFirstAid, setShowFirstAid] = useState(false);
  const [showSummitForm, setShowSummitForm] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [ice, setIce] = useState<IceCard | null>(storage.getIce());
  const [editingIce, setEditingIce] = useState<IceCard | null>(null);

  const maxElev = summits.reduce((m, s) => Math.max(m, s.elevation), 0);

  return (
    <div className="space-y-4 pb-4">
      {/* Saved hikes */}
      <Card className="p-4">
        <SectionTitle icon={<Backpack size={16} />}>{t.hikes}</SectionTitle>
        {hikes.length === 0 ? (
          <p className="mt-2 text-sm text-slate-400">{t.noHikes}</p>
        ) : (
          <div className="mt-3 space-y-2">
            {hikes.map((h) => (
              <div key={h.id} className="rounded-xl border border-slate-700 bg-slate-800/60">
                <button
                  onClick={() => setOpenHike(openHike === h.id ? null : h.id)}
                  className="flex w-full items-center gap-2 px-3 py-3 text-left"
                >
                  <span className="flex-1">
                    <span className="block text-sm font-bold text-slate-100">{h.peakName}</span>
                    <span className="block text-xs text-slate-400">
                      {h.date} · {h.elevation} m · {h.risk.toUpperCase()}
                    </span>
                  </span>
                  <RiskBadge level={h.risk} label={h.risk === 'safe' ? 'Safe' : h.risk === 'caution' ? 'Caution' : 'Danger'} />
                  {openHike === h.id ? <ChevronUp size={16} className="text-slate-400" /> : <ChevronDown size={16} className="text-slate-400" />}
                </button>
                {openHike === h.id && (
                  <HikeDetail hike={h} lang={lang} onChange={onChange} />
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Summit logbook */}
      <Card className="p-4">
        <div className="flex items-center justify-between">
          <SectionTitle icon={<BookMarked size={16} />}>{t.logbook}</SectionTitle>
          <button
            onClick={() => setShowSummitForm(!showSummitForm)}
            className="flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white"
          >
            {showSummitForm ? <X size={14} /> : <Plus size={14} />}
            {showSummitForm ? tc.cancel : t.addSummit}
          </button>
        </div>

        <div className="mt-3 flex gap-2">
          <StatBadge label={t.totalSummits} value={String(summits.length)} icon={<BookMarked size={14} />} />
          <StatBadge label={t.elevationGained} value={`${maxElev} m`} icon={<TrendingUp size={14} />} />
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {badgeList(maxElev, getDict(lang).offline.badges).map((b) => (
            <span key={b.key} className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${b.earned ? 'border-emerald-600 bg-emerald-950/50 text-emerald-300' : 'border-slate-700 bg-slate-800/60 text-slate-500'}`}>
              <Award size={12} /> {b.label}
            </span>
          ))}
        </div>

        {showSummitForm && <SummitForm lang={lang} onDone={() => { setShowSummitForm(false); onChange(); }} />}

        {summits.length === 0 && !showSummitForm ? (
          <p className="mt-3 text-sm text-slate-400">{t.noSummits}</p>
        ) : (
          <div className="mt-3 space-y-2">
            {summits.map((s) => (
              <div key={s.id} className="rounded-xl border border-slate-700 bg-slate-800/60 p-3">
                <div className="flex items-start gap-3">
                  {s.photo && <img src={s.photo} alt="" className="h-14 w-14 rounded-lg object-cover" />}
                  <div className="flex-1">
                    <p className="text-sm font-bold text-slate-100">{s.peakName}</p>
                    <p className="text-xs text-slate-400">{s.date} · {s.elevation} m{s.lat ? ` · ${s.lat.toFixed(3)}, ${s.lon?.toFixed(3)}` : ''}</p>
                    {s.note && <p className="mt-1 text-xs text-slate-300">{s.note}</p>}
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <button
                      onClick={async () => {
                        const text =
                          `Summit reached: ${s.peakName} — ${s.elevation} m\n` +
                          `Date: ${s.date}` +
                          (s.lat ? `\nGPS: ${s.lat.toFixed(4)}, ${s.lon?.toFixed(4)}` : '') +
                          (s.note ? `\n"${s.note}"` : '') +
                          `\nLogged with MountainGuide AI`;
                        await shareOrCopy('Summit card', text);
                        setCopiedId(s.id);
                      }}
                      className="rounded-lg border border-emerald-700 bg-emerald-950/40 p-1.5 text-emerald-300"
                    >
                      <Share2 size={14} />
                    </button>
                    <button
                      onClick={() => { storage.deleteSummit(s.id); onChange(); }}
                      className="rounded-lg border border-red-900/60 bg-red-950/40 p-1.5 text-red-300"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
                {copiedId === s.id && <p className="mt-2 text-xs text-emerald-300">{t.shareDone}</p>}
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Saved scans */}
      {scans.length > 0 && (
        <Card className="p-4">
          <SectionTitle icon={<Camera size={16} />}>{t.scans}</SectionTitle>
          <div className="mt-3 space-y-2">
            {scans.map((s) => (
              <div key={s.id} className="flex items-start gap-3 rounded-xl border border-slate-700 bg-slate-800/60 p-3">
                <img src={s.image} alt="" className="h-14 w-14 rounded-lg object-cover" />
                <div className="flex-1">
                  <p className="line-clamp-2 text-xs text-slate-200">{s.identification}</p>
                  <div className="mt-1 flex items-center gap-2">
                    <RiskBadge level={s.risk} label={s.risk === 'safe' ? 'Safe' : s.risk === 'caution' ? 'Caution' : 'Danger'} />
                    <button
                      onClick={() => { storage.deleteScan(s.id); onChange(); }}
                      className="text-red-400"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* ICE emergency card */}
      <Card className={`p-4 ${ice && !editingIce ? 'border-red-700/60' : ''}`}>
        {ice && !editingIce ? (
          <div className="rounded-xl bg-white p-4 text-slate-950">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-red-700">
                <HeartPulse size={16} /> ICE
              </p>
              <p className="text-[10px] font-semibold text-slate-500">{t.iceScreen}</p>
            </div>
            <p className="mt-2 text-xl font-black leading-tight">{ice.name}</p>
            <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
              <div><span className="font-bold text-red-700">{t.bloodType}:</span> {ice.bloodType || '—'}</div>
              <div><span className="font-bold text-red-700">{t.contactName}:</span> {ice.contactName || '—'}</div>
              <div className="col-span-2"><span className="font-bold text-red-700">{t.allergies}:</span> {ice.allergies || '—'}</div>
              <div className="col-span-2"><span className="font-bold text-red-700">{t.meds}:</span> {ice.meds || '—'}</div>
              <div className="col-span-2 rounded-lg bg-red-700 px-3 py-2 text-base font-black text-white">
                <a href={`tel:${ice.contactPhone.replace(/[^+\d]/g, '')}`} className="flex items-center gap-2">
                  <Droplet size={15} /> {ice.contactPhone || '—'}
                </a>
              </div>
              {ice.note && <p className="col-span-2 text-xs text-slate-600">{ice.note}</p>}
            </div>
            <div className="mt-3 flex gap-2">
              <button
                onClick={() => setEditingIce(ice)}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-400 px-3 py-2 text-xs font-semibold text-slate-700"
              >
                <Pencil size={13} /> {t.editIce}
              </button>
              <button
                onClick={() => { storage.saveIce(null); setIce(null); }}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-red-300 px-3 py-2 text-xs font-semibold text-red-700"
              >
                <Trash2 size={13} /> {tc.delete}
              </button>
            </div>
          </div>
        ) : (
          <>
            <SectionTitle icon={<HeartPulse size={16} />}>
              <span className="text-red-300">{t.ice}</span>
            </SectionTitle>
            <p className="mt-1 text-xs text-slate-400">{t.iceHint}</p>
            <IceForm
              lang={lang}
              initial={editingIce}
              onCancel={() => setEditingIce(null)}
              onDone={(c) => { storage.saveIce(c); setIce(c); setEditingIce(null); }}
            />
          </>
        )}
      </Card>

      {/* First aid */}
      <Card className="p-4">
        <button onClick={() => setShowFirstAid(!showFirstAid)} className="w-full">
          <div className="flex items-center justify-between">
            <SectionTitle icon={<BriefcaseMedical size={16} />}>
              <span className="text-red-300">{t.firstAid}</span>
            </SectionTitle>
            {showFirstAid ? <ChevronUp size={18} className="text-slate-400" /> : <ChevronDown size={18} className="text-slate-400" />}
          </div>
        </button>
        {showFirstAid && (
          <div className="mt-3 space-y-2">
            {firstAidCards.map((card) => (
              <details key={card.id} className="rounded-xl border border-slate-700 bg-slate-800/60">
                <summary className="cursor-pointer px-3 py-2.5 text-sm font-semibold text-red-300">
                  {getDict(lang).firstAid[card.titleKey]}
                </summary>
                <ol className="space-y-2 px-3 pb-3">
                  {card.steps[lang].map((step, i) => (
                    <li key={i} className="flex gap-2.5 text-sm text-slate-200">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-red-900/60 text-xs font-bold text-red-200">
                        {i + 1}
                      </span>
                      <span className="pt-0.5">{step}</span>
                    </li>
                  ))}
                </ol>
              </details>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

function HikeDetail({ hike, lang, onChange }: { hike: HikePlan; lang: Lang; onChange: () => void }) {
  const t = getDict(lang).offline;
  const tp = getDict(lang).planner;
  const [items, setItems] = useState(
    hike.gear.map((g) => {
      const stored = storage.getHikes().find((h) => h.id === hike.id);
      return stored?.gear[ hike.gear.indexOf(g) ]?.packed ?? g.packed;
    })
  );
  function toggle(i: number) {
    const next = items.map((v, j) => (j === i ? !v : v));
    setItems(next);
    const all = storage.getHikes();
    const idx = all.findIndex((h) => h.id === hike.id);
    if (idx >= 0) {
      all[idx].gear = all[idx].gear.map((g, j) => ({ ...g, packed: next[j] }));
      localStorage.setItem('mg_saved_hikes', JSON.stringify(all));
      onChange();
    }
  }
  const done = items.filter(Boolean).length;
  return (
    <div className="border-t border-slate-700/60 px-3 py-3">
      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        <div className="rounded-lg bg-slate-900/60 px-2 py-1.5">
          <p className="font-bold text-amber-300">{hike.sunset.split('T')[1] ?? hike.sunset}</p>
          <p className="text-[10px] text-slate-400">{tp.sunset}</p>
        </div>
        <div className="rounded-lg bg-slate-900/60 px-2 py-1.5">
          <p className="font-bold text-sky-300">{hike.turnaround}</p>
          <p className="text-[10px] text-slate-400">{tp.turnaround}</p>
        </div>
        <div className="rounded-lg bg-slate-900/60 px-2 py-1.5">
          <p className="font-bold text-emerald-300">{hike.waterLiters} L</p>
          <p className="text-[10px] text-slate-400">{tp.water}</p>
        </div>
      </div>
      <p className="mt-3 text-xs text-slate-300">{hike.riskSummary}</p>
      <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-slate-400">
        {t.checklistFor} {hike.peakName} — {done}/{hike.gear.length} {t.stepsDone}
      </p>
      <div className="mt-1.5 space-y-1">
        {hike.gear.map((g, i) => (
          <button key={i} onClick={() => toggle(i)} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm text-slate-200 hover:bg-slate-700/40">
            {items[i] ? <CheckSquare size={15} className="text-emerald-400" /> : <Square size={15} className="text-slate-500" />}
            <span className={items[i] ? 'line-through text-slate-500' : ''}>{g.item}</span>
            <span className="ml-auto text-xs text-slate-500">{g.weightG} g</span>
          </button>
        ))}
      </div>
      <button
        onClick={() => { storage.deleteHike(hike.id); onChange(); }}
        className="mt-2 flex items-center gap-1.5 rounded-lg border border-red-900/60 bg-red-950/40 px-2.5 py-1.5 text-xs font-semibold text-red-300"
      >
        <Trash2 size={13} /> {t.deleteHike}
      </button>
    </div>
  );
}

function StatBadge({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return (
    <div className="flex flex-1 items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/60 px-3 py-2">
      <span className="text-emerald-300">{icon}</span>
      <div>
        <p className="text-sm font-bold text-slate-100">{value}</p>
        <p className="text-[10px] uppercase tracking-wide text-slate-400">{label}</p>
      </div>
    </div>
  );
}

function SummitForm({ lang, onDone }: { lang: Lang; onDone: () => void }) {
  const t = getDict(lang).offline;
  const [peakName, setPeakName] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [elevation, setElevation] = useState('');
  const [gpsText, setGpsText] = useState('');
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState<string | undefined>();
  const [error, setError] = useState('');

  async function onPhoto(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setPhoto(reader.result as string);
    reader.readAsDataURL(file);
  }

  function save() {
    if (!peakName.trim() || !elevation) {
      setError(t.peakName + ' / ' + t.summitElev);
      return;
    }
    let lat: number | undefined;
    let lon: number | undefined;
    if (gpsText.trim()) {
      const m = gpsText.match(/(-?\d+[.,]?\d*)[,\s]+(-?\d+[.,]?\d*)/);
      if (m) {
        lat = parseFloat(m[1].replace(',', '.'));
        lon = parseFloat(m[2].replace(',', '.'));
      }
    }
    storage.saveSummit({
      id: Math.random().toString(36).slice(2),
      peakName: peakName.trim(),
      date,
      elevation: Math.round(parseFloat(elevation)),
      lat,
      lon,
      photo,
      note: note.trim() || undefined,
    });
    onDone();
  }

  return (
    <div className="mt-3 space-y-2 rounded-xl border border-emerald-800/50 bg-emerald-950/20 p-3">
      <TextField label={t.peakName} value={peakName} onChange={setPeakName} />
      <div className="grid grid-cols-2 gap-2">
        <TextField label={t.summitDate} value={date} onChange={setDate} type="date" />
        <TextField label={t.summitElev} value={elevation} onChange={setElevation} inputMode="numeric" />
      </div>
      <TextField label={t.gps} value={gpsText} onChange={setGpsText} placeholder="43.8590, 18.4130" />
      <TextArea label={t.note2} value={note} onChange={setNote} rows={2} />
      <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/60 px-3 py-2.5 text-sm text-slate-300">
        <Camera size={16} /> {t.photo}
        <input type="file" accept="image/*" hidden onChange={(e) => onPhoto(e.target.files)} />
      </label>
      {photo && <img src={photo} alt="" className="h-20 w-20 rounded-lg object-cover" />}
      {error && <Alert kind="error">{error}</Alert>}
      <button
        onClick={save}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500"
      >
        <Save size={16} /> {t.saveSummit}
      </button>
    </div>
  );
}

function badgeList(maxElev: number, labels: Record<string, string>): { key: string; label: string; earned: boolean }[] {
  const thresholds = [0, 1000, 2000, 3000, 4000, 5000];
  return thresholds.map((th) => ({
    key: String(th),
    earned: maxElev >= th && (th > 0 || maxElev > 0),
    label: labels[String(th)] ?? `${th}m+`,
  }));
}

function IceForm({
  lang,
  initial,
  onDone,
  onCancel,
}: {
  lang: Lang;
  initial: IceCard | null;
  onDone: (c: IceCard) => void;
  onCancel: () => void;
}) {
  const t = getDict(lang).offline;
  const [name, setName] = useState(initial?.name ?? '');
  const [bloodType, setBloodType] = useState(initial?.bloodType ?? '');
  const [allergies, setAllergies] = useState(initial?.allergies ?? '');
  const [meds, setMeds] = useState(initial?.meds ?? '');
  const [contactName, setContactName] = useState(initial?.contactName ?? '');
  const [contactPhone, setContactPhone] = useState(initial?.contactPhone ?? '');
  const [note, setNote] = useState(initial?.note ?? '');

  return (
    <div className="mt-3 space-y-2 rounded-xl border border-red-900/40 bg-red-950/20 p-3">
      <TextField label={t.iceName} value={name} onChange={setName} />
      <div className="grid grid-cols-2 gap-2">
        <TextField label={t.bloodType} value={bloodType} onChange={setBloodType} placeholder="0+" />
        <TextField label={t.contactPhone} value={contactPhone} onChange={setContactPhone} inputMode="tel" />
      </div>
      <TextField label={t.allergies} value={allergies} onChange={setAllergies} />
      <TextField label={t.meds} value={meds} onChange={setMeds} />
      <TextField label={t.contactName} value={contactName} onChange={setContactName} />
      <TextArea label={t.iceNote} value={note} onChange={setNote} rows={2} />
      <div className="flex gap-2">
        <button
          onClick={() =>
            onDone({ name, bloodType, allergies, meds, contactName, contactPhone, note })
          }
          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-red-500"
        >
          <Save size={16} /> {t.saveIce}
        </button>
        {initial && (
          <button
            onClick={onCancel}
            className="flex items-center justify-center gap-2 rounded-xl border border-slate-600 bg-slate-800 px-3 py-2.5 text-sm font-semibold text-slate-300"
          >
            <X size={16} />
          </button>
        )}
      </div>
    </div>
  );
}
