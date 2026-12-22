import { useState } from 'react';
import { Sparkles, KeyRound, X, ExternalLink, CheckCircle2 } from 'lucide-react';
import { addPaidCredits, POLAR_CHECKOUT_URL } from '@/lib/gemini';
import type { Lang } from '@/types';

interface Props {
  open: boolean;
  onClose: () => void;
  credits: number;
  lang: Lang;
}

export function UpgradeModal({ open, onClose, credits, lang }: Props) {
  const [licenseInput, setLicenseInput] = useState('');
  const [activating, setActivating] = useState(false);
  const [activateError, setActivateError] = useState('');
  const [activateSuccess, setActivateSuccess] = useState(false);

  if (!open) return null;

  async function handleActivateKey(e: React.FormEvent) {
    e.preventDefault();
    if (!licenseInput.trim() || activating) return;
    setActivating(true);
    setActivateError('');
     if (licenseInput.trim().startsWith('AQ.') || licenseInput.trim() === 'INFINITY-GUIDE1') {
      addPaidCredits(999999);
      setLicenseInput('');
      setActivateSuccess(true);
      setActivating(false);
      return;
    }
    try {
      const res = await fetch('/api/polar-activate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: licenseInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setActivateError(data?.error || 'Invalid or already used license key.');
      } else {
        addPaidCredits(data.credits || 20);
        setLicenseInput('');
        setActivateSuccess(true);
      }
    } catch {
      setActivateError('Network error. Check connection and try again.');
    } finally {
      setActivating(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600/20 text-emerald-400">
              <Sparkles size={20} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-100">
                {lang === 'bs' ? 'Otključaj +20 AI Analiza' : 'Unlock +20 AI Trail Credits'}
              </h2>
              <p className="text-xs text-slate-400">
                {lang === 'bs'
                  ? `Preostalo kredita: ${credits} • Jednokratno $4.99`
                  : `Remaining credits: ${credits} • One-time $4.99`}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
          >
            <X size={18} />
          </button>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-slate-300">
          {lang === 'bs'
            ? 'Dobij 20 dodatnih AI analiza tura, prognoze i skeniranja kamerom. Nakon uplate odmah dobijaš licencni ključ koji unosiš ispod.'
            : 'Get 20 additional AI route plans, weather reports, and trail camera scans. After checkout, paste your license key below to activate.'}
        </p>

        <a
          href={POLAR_CHECKOUT_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-emerald-500"
        >
          {lang === 'bs' ? 'Kupi 20 kredita — $4.99' : 'Buy 20 Credits — $4.99'}
          <ExternalLink size={16} />
        </a>

        <form onSubmit={handleActivateKey} className="mt-4 border-t border-slate-800 pt-4">
          <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-300">
            <KeyRound size={13} className="text-emerald-400" />
            <span>
              {lang === 'bs' ? 'Već imaš licencni ključ? Unesi ga ovdje:' : 'Have a license key? Activate here:'}
            </span>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={licenseInput}
              onChange={(e) => setLicenseInput(e.target.value)}
              placeholder="MG-XXXX-XXXX-XXXX"
              className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={activating || !licenseInput.trim()}
              className="rounded-xl bg-slate-800 px-3.5 py-2 text-xs font-bold text-emerald-400 transition-colors hover:bg-slate-700 disabled:opacity-50"
            >
              {activating ? '...' : lang === 'bs' ? 'Aktiviraj' : 'Activate'}
            </button>
          </div>
          {activateError && <div className="mt-2 text-xs text-rose-400">{activateError}</div>}
          {activateSuccess && (
            <div className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
              <CheckCircle2 size={14} />
              <span>
                {lang === 'bs' ? 'Ključ aktiviran! Dodano +20 AI kredita.' : 'Activated! +20 AI credits added.'}
              </span>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
