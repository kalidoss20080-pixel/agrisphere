import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, ShieldCheck, ShoppingBag, Sprout, Stethoscope, UserCheck } from 'lucide-react';
import { roleDashboardPath, useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import { ErrorBanner } from '../components/ui/Common';

const DEMO_ACCOUNTS = [
  { role: 'Farmer', email: 'farmer@agrisphere.demo', label: 'Karthik (Coimbatore Farmer)' },
  { role: 'Expert', email: 'expert@agrisphere.demo', label: 'Dr. Aravind (Plant Pathologist)' },
  { role: 'Buyer', email: 'buyer@agrisphere.demo', label: 'Priya FreshMart (Retail Buyer)' },
  { role: 'Admin', email: 'admin@agrisphere.demo', label: 'Platform Administrator' },
];

export function LoginPage() {
  const { login } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const u = await login(email, password);
      navigate(u.onboarding_completed ? roleDashboardPath(u.role) : '/onboarding');
    } catch (err: any) {
      setError(err.message || 'Sign in failed');
    } finally {
      setSubmitting(false);
    }
  };

  const quickDemoLogin = async (demoEmail: string) => {
    setError('');
    setSubmitting(true);
    try {
      const u = await login(demoEmail, 'AgriDemo#2026');
      navigate(roleDashboardPath(u.role));
    } catch (err: any) {
      setError(err.message || 'Demo login failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-earth-50 via-forest-50 to-earth-100 px-4 py-10">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl border border-forest-100 bg-white shadow-xl lg:grid-cols-12">
        <div className="flex flex-col justify-between bg-forest-950 p-8 text-white lg:col-span-5">
          <div>
            <Link to="/" className="inline-flex items-center gap-2 font-display text-xl font-bold">
              <Sprout className="h-6 w-6 text-emerald-400" /> AgriSphere
            </Link>
            <h2 className="mt-6 font-display text-2xl font-bold">{t('auth.loginTitle')}</h2>
            <p className="mt-2 text-xs leading-relaxed text-forest-200">
              Access crop disease diagnostics, soil analytics, live weather advisories, demand forecasts, and farm-to-buyer commerce.
            </p>
          </div>

          <div className="mt-8">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-300">{t('auth.demoAccounts')}</p>
            <p className="mt-1 text-[11px] text-forest-300">One-click sign-in for hackathon evaluation (Password: AgriDemo#2026):</p>
            <div className="mt-3 space-y-2">
              {DEMO_ACCOUNTS.map((d) => (
                <button
                  key={d.email}
                  type="button"
                  disabled={submitting}
                  onClick={() => quickDemoLogin(d.email)}
                  className="flex w-full items-center justify-between rounded-xl border border-forest-800 bg-forest-900/90 px-3 py-2 text-left text-xs transition hover:border-emerald-500 hover:bg-forest-800"
                >
                  <div>
                    <span className="font-bold text-emerald-300">{d.role}:</span>{' '}
                    <span className="text-forest-100">{d.label}</span>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 text-forest-400" />
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="p-8 lg:col-span-7">
          <h3 className="font-display text-xl font-bold text-forest-950">{t('auth.signIn')}</h3>
          <p className="mt-1 text-sm text-forest-600">Enter your AgriSphere credentials below.</p>
          <div className="mt-4">
            <ErrorBanner message={error} />
          </div>
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-forest-800">{t('auth.email')}</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="agri-input"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-forest-800">{t('auth.password')}</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="agri-input"
              />
            </div>
            <button type="submit" disabled={submitting} className="agri-btn-primary w-full py-3">
              {submitting ? 'Signing in...' : t('auth.signIn')}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-forest-700">
            New to AgriSphere?{' '}
            <Link to="/register" className="font-semibold text-forest-800 underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    role: 'farmer',
    location: '',
    region: 'Tamil Nadu, India',
    language: 'en',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await register(form);
      navigate('/role-selection');
    } catch (err: any) {
      setError(err.message || 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-earth-50 px-4 py-10">
      <div className="w-full max-w-lg rounded-3xl border border-forest-100 bg-white p-8 shadow-lg">
        <Link to="/" className="inline-flex items-center gap-2 font-display text-lg font-bold text-forest-800">
          <Sprout className="h-5 w-5" /> AgriSphere
        </Link>
        <h1 className="mt-4 font-display text-2xl font-bold text-forest-950">{t('auth.registerTitle')}</h1>
        <p className="mt-1 text-sm text-forest-600">Join as a Farmer, Agricultural Expert, or Buyer.</p>

        <div className="mt-4">
          <ErrorBanner message={error} />
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-forest-800">{t('auth.fullName')}</label>
            <input
              required
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              placeholder="e.g., Senthil Kumar"
              className="agri-input"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-forest-800">{t('auth.email')}</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="farmer@example.com"
              className="agri-input"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-forest-800">{t('auth.password')}</label>
            <input
              type="password"
              required
              minLength={6}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="Minimum 6 characters"
              className="agri-input"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest-800">{t('auth.role')}</label>
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="agri-input">
                <option value="farmer">Farmer</option>
                <option value="buyer">Buyer / Retailer</option>
                <option value="expert">Agricultural Expert</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest-800">Location</label>
              <input
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="Coimbatore, India"
                className="agri-input"
              />
            </div>
          </div>
          <button type="submit" disabled={submitting} className="agri-btn-primary w-full py-3">
            {submitting ? 'Creating account...' : t('auth.createAccount')}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-forest-700">
          Already registered?{' '}
          <Link to="/login" className="font-semibold underline">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}

export function RoleSelectionPage() {
  const { user, updateProfile } = useAuth();
  const navigate = useNavigate();
  const [selected, setSelected] = useState<'farmer' | 'expert' | 'buyer'>(
    (user?.role as any) === 'expert' || (user?.role as any) === 'buyer' ? (user?.role as any) : 'farmer'
  );
  const [saving, setSaving] = useState(false);

  const roles = [
    {
      id: 'farmer' as const,
      title: 'Farmer / Producer',
      icon: <Sprout className="h-6 w-6" />,
      desc: 'Manage farms, scan crop diseases, analyse soil, forecast demand, manage inventory, and sell produce.',
    },
    {
      id: 'expert' as const,
      title: 'Agricultural Expert',
      icon: <Stethoscope className="h-6 w-6" />,
      desc: 'Review submitted leaf images, verify AI pathology assessments, and guide farmers.',
    },
    {
      id: 'buyer' as const,
      title: 'Buyer / Retailer',
      icon: <ShoppingBag className="h-6 w-6" />,
      desc: 'Source fresh produce directly from verified farms, submit purchase requests, and track deliveries.',
    },
  ];

  const handleConfirm = async () => {
    setSaving(true);
    try {
      await updateProfile({ role: selected });
      navigate('/onboarding');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-earth-50 px-4 py-12">
      <div className="w-full max-w-3xl rounded-3xl border border-forest-100 bg-white p-8 shadow-lg">
        <h1 className="font-display text-2xl font-bold text-forest-950">Confirm Your Ecosystem Role</h1>
        <p className="mt-1 text-sm text-forest-600">AgriSphere tailors your dashboard, tools, and permissions to your role.</p>

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {roles.map((r) => (
            <button
              key={r.id}
              onClick={() => setSelected(r.id)}
              className={`flex flex-col items-start rounded-2xl border p-5 text-left transition ${
                selected === r.id ? 'border-forest-700 bg-forest-50 ring-2 ring-forest-600/20' : 'border-forest-100 hover:border-forest-300'
              }`}
            >
              <div className="rounded-xl bg-forest-700 p-2.5 text-white">{r.icon}</div>
              <h3 className="mt-4 font-display text-base font-bold text-forest-950">{r.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-forest-600">{r.desc}</p>
            </button>
          ))}
        </div>

        <div className="mt-8 flex justify-end gap-3">
          <button onClick={handleConfirm} disabled={saving} className="agri-btn-primary">
            {saving ? 'Saving...' : 'Continue to Onboarding'} <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

export function OnboardingPage() {
  const { user, updateProfile } = useAuth();
  const { setLang } = useI18n();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    phone: user?.phone || '',
    location: user?.location || 'Coimbatore, Tamil Nadu',
    region: user?.region || 'Tamil Nadu, India',
    country: user?.country || 'India',
    language: user?.language || 'en',
    currency: user?.currency || 'INR',
    measurement_unit: user?.measurement_unit || 'metric',
    bio: user?.bio || '',
  });
  const [saving, setSaving] = useState(false);

  const finish = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await updateProfile({ ...form, onboarding_completed: true });
      setLang(form.language === 'ta' ? 'ta' : 'en');
      navigate(roleDashboardPath(updated.role));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-earth-50 px-4 py-12">
      <div className="w-full max-w-xl rounded-3xl border border-forest-100 bg-white p-8 shadow-lg">
        <div className="flex items-center gap-2 text-forest-700">
          <UserCheck className="h-5 w-5" />
          <span className="text-xs font-bold uppercase tracking-wider">Workspace Onboarding</span>
        </div>
        <h1 className="mt-2 font-display text-2xl font-bold text-forest-950">Configure Regional & Crop Preferences</h1>
        <p className="mt-1 text-sm text-forest-600">Set your location, language, currency, and units for personalized insights.</p>

        <form onSubmit={finish} className="mt-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest-800">Primary Location / District</label>
              <input required value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="agri-input" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest-800">Region / State</label>
              <input value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })} className="agri-input" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest-800">Preferred Language</label>
              <select value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })} className="agri-input">
                <option value="en">English</option>
                <option value="ta">தமிழ் (Tamil)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest-800">Currency</label>
              <select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} className="agri-input">
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-forest-800">Phone (Optional)</label>
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+91..." className="agri-input" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-forest-800">Operational Focus / Bio</label>
            <textarea rows={3} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} className="agri-input" placeholder="Crops grown, procurement focus, or specialization..." />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="submit" disabled={saving} className="agri-btn-primary">
              <CheckCircle2 className="h-4 w-4" />
              {saving ? 'Completing...' : 'Finish & Enter Dashboard'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
