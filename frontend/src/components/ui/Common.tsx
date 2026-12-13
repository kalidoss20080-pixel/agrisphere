import React from 'react';
import { AlertTriangle, CheckCircle2, Info, Loader2, Sparkles } from 'lucide-react';

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-forest-950">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-forest-700">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'forest',
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: React.ReactNode;
  tone?: 'forest' | 'earth' | 'amber' | 'sky';
}) {
  const toneClasses: Record<string, string> = {
    forest: 'bg-forest-50 text-forest-700',
    earth: 'bg-earth-100 text-earth-700',
    amber: 'bg-amber-50 text-amber-700',
    sky: 'bg-sky-50 text-sky-700',
  };
  return (
    <div className="agri-card p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-forest-600">{label}</p>
          <p className="mt-2 font-display text-2xl font-bold text-forest-950">{value}</p>
          {hint && <p className="mt-1 text-xs text-forest-600">{hint}</p>}
        </div>
        {icon && <div className={`rounded-xl p-2.5 ${toneClasses[tone]}`}>{icon}</div>}
      </div>
    </div>
  );
}

export function Badge({
  children,
  variant = 'neutral',
}: {
  children: React.ReactNode;
  variant?: 'success' | 'warning' | 'danger' | 'info' | 'demo' | 'neutral';
}) {
  const styles: Record<string, string> = {
    success: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    warning: 'bg-amber-50 text-amber-800 border-amber-200',
    danger: 'bg-rose-50 text-rose-800 border-rose-200',
    info: 'bg-sky-50 text-sky-800 border-sky-200',
    demo: 'bg-earth-100 text-earth-800 border-earth-300',
    neutral: 'bg-forest-50 text-forest-800 border-forest-200',
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles[variant]}`}>
      {children}
    </span>
  );
}

export function DataSourceBanner({
  isDemo,
  source,
  timestamp,
  extra,
}: {
  isDemo: boolean;
  source: string;
  timestamp?: string;
  extra?: string;
}) {
  return (
    <div
      className={`mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs ${
        isDemo
          ? 'border-amber-200 bg-amber-50/80 text-amber-900'
          : 'border-emerald-200 bg-emerald-50/80 text-emerald-900'
      }`}
    >
      <div className="flex items-center gap-2">
        {isDemo ? <Sparkles className="h-4 w-4 text-amber-700" /> : <CheckCircle2 className="h-4 w-4 text-emerald-700" />}
        <span className="font-semibold">{isDemo ? 'Demonstration Mode' : 'Live Integration'}:</span>
        <span>{source}</span>
        {extra && <span className="opacity-80">• {extra}</span>}
      </div>
      {timestamp && <span className="opacity-75">Updated: {new Date(timestamp).toLocaleString()}</span>}
    </div>
  );
}

export function LoadingState({ message = 'Loading...' }: { message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-forest-100 bg-white p-12 text-center">
      <Loader2 className="h-8 w-8 animate-spin text-forest-700" />
      <p className="mt-3 text-sm font-medium text-forest-700">{message}</p>
    </div>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  if (!message) return null;
  return (
    <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
      <AlertTriangle className="h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-forest-200 bg-white/70 p-10 text-center">
      <Info className="h-8 w-8 text-forest-400" />
      <h3 className="mt-3 font-display text-base font-semibold text-forest-900">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-forest-600">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
