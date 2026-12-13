import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Bot,
  Boxes,
  CloudSun,
  Globe,
  Leaf,
  Microscope,
  ShieldCheck,
  ShoppingBag,
  Sprout,
  TrendingUp,
  Truck,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useAuth, roleDashboardPath } from '../context/AuthContext';

export function LandingPage() {
  const { t, lang, setLang } = useI18n();
  const { user } = useAuth();

  const modules = [
    { icon: <Microscope className="h-5 w-5" />, title: 'AI Crop Disease Detection', desc: 'Upload leaf imagery for rapid pathology screening, symptom breakdown, and expert review escalation.' },
    { icon: <Leaf className="h-5 w-5" />, title: 'Smart Soil Intelligence', desc: 'Track NPK, pH, moisture, and CSV lab imports against crop-specific target ranges.' },
    { icon: <CloudSun className="h-5 w-5" />, title: 'Weather Intelligence', desc: '7-day agro-forecasts with automated rainfall, heat stress, and fungal-watch advisories.' },
    { icon: <Bot className="h-5 w-5" />, title: 'AI Agricultural Advisor', desc: 'Context-aware multilingual assistant linking your soil, weather, and crop records.' },
    { icon: <TrendingUp className="h-5 w-5" />, title: 'Market Price Intelligence', desc: 'Compare regional mandi spreads, modal price swings, and export market reports.' },
    { icon: <BarChart3 className="h-5 w-5" />, title: 'AI Demand Forecasting', desc: 'Holt exponential smoothing with 7-day seasonality and prediction uncertainty intervals.' },
    { icon: <Boxes className="h-5 w-5" />, title: 'Smart Inventory Control', desc: 'Batch tracking, low-stock alerts, and transactional order reservations.' },
    { icon: <ShoppingBag className="h-5 w-5" />, title: 'Direct Agro Marketplace', desc: 'Connect growers directly with verified retail buyers without fragmented middlemen.' },
    { icon: <Truck className="h-5 w-5" />, title: 'Supply-Chain Tracking', desc: 'Milestone timelines, dispatch carriers, and visual regional corridor mapping.' },
    { icon: <ShieldCheck className="h-5 w-5" />, title: 'Admin Command & Alerts', desc: 'Real-time WebSocket notifications, audit logs, and live integration health monitors.' },
  ];

  const steps = [
    { num: '01', title: 'Register Farm & Plots', desc: 'Onboard as Farmer, Expert, Buyer, or Admin with localized English/Tamil workspace settings.' },
    { num: '02', title: 'Diagnose Crops & Soil', desc: 'Upload leaf photos, log NPK & pH readings, and receive weather-aware AI cultivation guidance.' },
    { num: '03', title: 'Forecast & Price Strategically', desc: 'Compare market prices and run statistical demand forecasts before harvesting.' },
    { num: '04', title: 'List, Fulfil & Track Delivery', desc: 'Publish inventory to the marketplace, accept buyer orders transactionally, and track logistics.' },
  ];

  return (
    <div className="min-h-screen bg-earth-50 text-forest-950">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-forest-100 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-forest-700 text-white shadow-sm">
              <Sprout className="h-5 w-5" />
            </div>
            <div>
              <span className="font-display text-lg font-extrabold tracking-tight text-forest-950">AgriSphere</span>
              <span className="hidden text-xs text-forest-600 sm:block">{t('tagline')}</span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setLang(lang === 'en' ? 'ta' : 'en')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-forest-200 px-3 py-2 text-xs font-semibold text-forest-800 hover:bg-forest-50"
            >
              <Globe className="h-3.5 w-3.5" />
              {lang === 'en' ? 'தமிழ்' : 'English'}
            </button>
            <Link to="/marketplace" className="hidden text-sm font-semibold text-forest-800 hover:text-forest-600 sm:inline-block">
              Marketplace
            </Link>
            {user ? (
              <Link to={roleDashboardPath(user.role)} className="agri-btn-primary">
                Open Dashboard <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link to="/login" className="agri-btn-secondary">
                  Sign In
                </Link>
                <Link to="/register" className="agri-btn-primary">
                  {t('landing.getStarted')}
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-forest-950 via-forest-900 to-forest-800 py-20 text-white sm:py-28">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-forest-600 bg-forest-900/70 px-3.5 py-1 text-xs font-semibold text-forest-200">
              <Sprout className="h-3.5 w-3.5 text-emerald-400" />
              {t('landing.badge')}
            </span>
            <h1 className="mt-5 font-display text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              {t('landing.heroTitle')}
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-forest-100 sm:text-lg">
              {t('landing.heroSubtitle')}
            </p>
            <div className="mt-8 flex flex-wrap gap-3.5">
              <Link to="/register" className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3.5 text-sm font-bold text-forest-950 shadow-lg transition hover:bg-emerald-400">
                {t('landing.getStarted')} <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/login" className="inline-flex items-center gap-2 rounded-xl border border-forest-500 bg-forest-900/60 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-forest-800">
                Try Demo Accounts
              </Link>
              <Link to="/marketplace" className="inline-flex items-center gap-2 rounded-xl border border-forest-600 px-5 py-3.5 text-sm font-semibold text-forest-100 transition hover:bg-forest-800">
                {t('landing.exploreMarket')}
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-3xl border border-forest-700 bg-forest-900/70 p-6 shadow-2xl backdrop-blur">
              <div className="flex items-center justify-between border-b border-forest-700 pb-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-forest-300">Ecosystem Snapshot</p>
                  <p className="mt-0.5 font-display text-lg font-bold text-white">Connected Agro Intelligence</p>
                </div>
                <span className="rounded-full bg-amber-500/20 px-2.5 py-1 text-[11px] font-semibold text-amber-200">
                  Demo Metrics
                </span>
              </div>
              <div className="mt-5 grid grid-cols-2 gap-3.5">
                {[
                  { label: 'Core Modules', val: '10', sub: 'End-to-End Integrated' },
                  { label: 'User Roles', val: '4', sub: 'Farmer • Expert • Buyer • Admin' },
                  { label: 'Multilingual', val: 'EN / தமிழ்', sub: 'Extensible i18n' },
                  { label: 'Order Lifecycle', val: '7 Stages', sub: 'Transactional Inventory' },
                ].map((s) => (
                  <div key={s.label} className="rounded-2xl border border-forest-800 bg-forest-950/70 p-4">
                    <p className="text-xs text-forest-300">{s.label}</p>
                    <p className="mt-1 font-display text-2xl font-bold text-emerald-300">{s.val}</p>
                    <p className="mt-0.5 text-[11px] text-forest-400">{s.sub}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Problem & Overview */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-forest-700">Project Vision</p>
            <h2 className="mt-2 font-display text-3xl font-bold text-forest-950">{t('landing.overviewTitle')}</h2>
            <p className="mt-4 text-sm leading-relaxed text-forest-700 sm:text-base">
              Farmers often juggle disconnected tools for crop pathology, soil reports, weather alerts, market prices, and buyers. AgriSphere unifies farm intelligence and commerce so every soil reading, leaf scan, and forecast directly informs cultivation and profitable market dispatch.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              { title: 'Early Disease Screening', text: 'Screen crop leaves with transparent confidence & expert escalation.' },
              { title: 'Data-Driven Soil & Water', text: 'Compare NPK & pH against crop targets with live weather advisories.' },
              { title: 'Statistical Demand Planning', text: 'Forecast short-term demand with explicit uncertainty bands.' },
              { title: 'Zero-Leakage Inventory', text: 'Transactional order reservations keep warehouse stock accurate.' },
            ].map((item) => (
              <div key={item.title} className="agri-card p-5">
                <h3 className="font-display text-base font-bold text-forest-950">{item.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-forest-600">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 10 Modules */}
      <section className="bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-forest-700">Platform Architecture</p>
            <h2 className="mt-2 font-display text-3xl font-bold text-forest-950">{t('landing.capabilitiesTitle')}</h2>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
            {modules.map((m) => (
              <div key={m.title} className="rounded-2xl border border-forest-100 bg-earth-50/70 p-5 transition hover:border-forest-300 hover:bg-white hover:shadow-md">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-forest-700 text-white">
                  {m.icon}
                </div>
                <h3 className="mt-4 font-display text-sm font-bold text-forest-950">{m.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-forest-600">{m.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <h2 className="text-center font-display text-3xl font-bold text-forest-950">{t('landing.howTitle')}</h2>
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s) => (
            <div key={s.num} className="agri-card p-6">
              <span className="font-display text-3xl font-extrabold text-forest-300">{s.num}</span>
              <h3 className="mt-3 font-display text-base font-bold text-forest-950">{s.title}</h3>
              <p className="mt-2 text-xs leading-relaxed text-forest-600">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Technology & Impact */}
      <section className="bg-forest-950 py-16 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-10 lg:grid-cols-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">Technology Highlights</p>
              <h2 className="mt-2 font-display text-3xl font-bold">Production-Grade Full-Stack Stack</h2>
              <p className="mt-3 text-sm text-forest-200">
                Built with React, TypeScript, Tailwind CSS, Recharts, FastAPI, Pydantic v2, PostgreSQL, WebSockets, and replaceable AI Vision/LLM & Statistical Forecasting microservices.
              </p>
              <div className="mt-6 flex flex-wrap gap-2">
                {['React + Vite', 'TypeScript', 'FastAPI', 'PostgreSQL', 'Alembic', 'WebSockets', 'Gemini Vision', 'Open-Meteo', 'Holt Forecasting'].map((tech) => (
                  <span key={tech} className="rounded-lg border border-forest-700 bg-forest-900 px-3 py-1.5 text-xs font-medium text-forest-100">
                    {tech}
                  </span>
                ))}
              </div>
            </div>

            <div className="rounded-3xl border border-forest-800 bg-forest-900/70 p-6">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-300">{t('landing.impactTitle')}</p>
              <div className="mt-4 grid grid-cols-2 gap-4">
                {[
                  { k: 'Faster Triage (Demo Target)', v: '< 60s', d: 'Leaf upload to structured care checklist' },
                  { k: 'Soil Range Coverage', v: '6 Metrics', d: 'pH, N, P, K, Moisture & Temp' },
                  { k: 'Supply-Chain Visibility', v: '100%', d: 'Event timeline from request to delivery' },
                  { k: 'Data Transparency', v: 'Strict', d: 'Demo vs. live sources always labelled' },
                ].map((m) => (
                  <div key={m.k} className="rounded-2xl bg-forest-950/80 p-4">
                    <p className="text-xs text-forest-300">{m.k}</p>
                    <p className="mt-1 font-display text-2xl font-bold text-white">{m.v}</p>
                    <p className="mt-1 text-[11px] text-forest-400">{m.d}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-12 flex flex-col items-center justify-between gap-4 rounded-3xl border border-forest-700 bg-forest-900 p-8 sm:flex-row">
            <div>
              <h3 className="font-display text-2xl font-bold">Ready to explore AgriSphere?</h3>
              <p className="mt-1 text-sm text-forest-200">Sign in instantly with our seeded Farmer, Expert, Buyer, or Admin demo accounts.</p>
            </div>
            <Link to="/login" className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-bold text-forest-950 hover:bg-emerald-400">
              Launch Live Platform <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-forest-100 bg-white py-8 text-center text-xs text-forest-600">
        <p className="font-semibold text-forest-900">AgriSphere — Empowering Agriculture Through Intelligence</p>
        <p className="mt-1">Global Hackathon Edition • Built with FastAPI, PostgreSQL & React</p>
      </footer>
    </div>
  );
}
