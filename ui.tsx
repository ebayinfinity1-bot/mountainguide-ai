import { ReactNode } from 'react';

interface CardProps {
  children: ReactNode;
  className?: string;
}

export function Card({ children, className = '' }: CardProps) {
  return (
    <div
      className={`rounded-2xl border border-slate-700/60 bg-slate-900/80 shadow-lg shadow-black/20 ${className}`}
    >
      {children}
    </div>
  );
}

export function SectionTitle({ children, icon }: { children: ReactNode; icon?: ReactNode }) {
  return (
    <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-emerald-300">
      {icon}
      {children}
    </h3>
  );
}

export function RiskBadge({ level, label }: { level: 'safe' | 'caution' | 'danger'; label: string }) {
  const styles = {
    safe: 'bg-emerald-500/15 text-emerald-300 border-emerald-600/60',
    caution: 'bg-amber-500/15 text-amber-300 border-amber-600/60',
    danger: 'bg-red-500/15 text-red-300 border-red-600/60',
  };
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-wide ${styles[level]}`}>
      <span className="h-2 w-2 rounded-full bg-current" />
      {label}
    </span>
  );
}

export function Spinner({ className = '' }: { className?: string }) {
  return (
    <svg className={`h-5 w-5 animate-spin ${className}`} viewBox="0 0 24 24" fill="none">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path
        className="opacity-90"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
  );
}

export function StatTile({
  icon,
  value,
  label,
  accent = 'text-emerald-300',
}: {
  icon: ReactNode;
  value: string;
  label: string;
  accent?: string;
}) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-slate-700/50 bg-slate-800/60 px-2 py-3 text-center">
      <span className={accent}>{icon}</span>
      <span className="mt-1 text-sm font-bold text-slate-100">{value}</span>
      <span className="text-[11px] leading-tight text-slate-400">{label}</span>
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  icon,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  icon?: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition-colors ${
        checked
          ? 'border-emerald-500 bg-emerald-500/15 text-emerald-200'
          : 'border-slate-700 bg-slate-800/60 text-slate-300'
      }`}
    >
      {icon}
      <span className="flex-1">{label}</span>
      <span
        className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${
          checked ? 'bg-emerald-500' : 'bg-slate-600'
        }`}
      >
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-transform ${
            checked ? 'translate-x-4.5 left-4' : 'left-0.5'
          }`}
        />
      </span>
    </button>
  );
}

export function Alert({ kind, children }: { kind: 'error' | 'info' | 'success'; children: ReactNode }) {
  const styles = {
    error: 'border-red-600/50 bg-red-950/40 text-red-200',
    info: 'border-sky-600/50 bg-sky-950/40 text-sky-200',
    success: 'border-emerald-600/50 bg-emerald-950/40 text-emerald-200',
  };
  return (
    <div className={`rounded-xl border px-3 py-2.5 text-sm ${styles[kind]}`}>{children}</div>
  );
}

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  type = 'text',
  hint,
  inputMode,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  hint?: string;
  inputMode?: 'text' | 'numeric' | 'decimal';
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        inputMode={inputMode}
        className="w-full rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2.5 text-slate-100 placeholder-slate-500 outline-none transition-colors focus:border-emerald-500"
      />
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

export function TextArea({
  label,
  value,
  onChange,
  placeholder,
  rows = 3,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  rows?: number;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</span>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        className="w-full resize-none rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2.5 text-slate-100 placeholder-slate-500 outline-none transition-colors focus:border-emerald-500"
      />
    </label>
  );
}

export function SelectField<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="w-full appearance-none rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2.5 text-slate-100 outline-none focus:border-emerald-500"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} className="bg-slate-900">
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
