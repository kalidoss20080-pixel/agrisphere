import React, { useState } from 'react';
import { Bell, Check, CheckCheck, Save, Settings, User } from 'lucide-react';
import { useNotifications } from '../context/NotificationContext';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import { Badge, EmptyState, PageHeader } from '../components/ui/Common';

export function NotificationsPage() {
  const { notifications, markAsRead, markAllRead } = useNotifications();
  const [filter, setFilter] = useState('all');

  const filtered = filter === 'all' ? notifications : notifications.filter((n) => n.category === filter);

  return (
    <div>
      <PageHeader
        title="Notifications & Real-Time Alerts"
        subtitle="Live WebSocket alerts for orders, inventory thresholds, expert reviews, and advisories."
        actions={
          <button onClick={markAllRead} className="agri-btn-secondary">
            <CheckCheck className="h-4 w-4" /> Mark All Read
          </button>
        }
      />

      <div className="mb-4 flex flex-wrap gap-2">
        {['all', 'order', 'inventory', 'analysis', 'expert'].map((cat) => (
          <button
            key={cat}
            onClick={() => setFilter(cat)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
              filter === cat ? 'bg-forest-700 text-white' : 'border border-forest-200 bg-white text-forest-800'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="No notifications" description="Real-time alerts from marketplace orders, stock checks, and expert reviews appear here." />
      ) : (
        <div className="space-y-3">
          {filtered.map((n) => (
            <div key={n.id} className={`agri-card flex items-start justify-between gap-4 p-4 ${!n.is_read ? 'border-l-4 border-l-forest-700 bg-forest-50/40' : ''}`}>
              <div className="flex items-start gap-3">
                <div className="mt-0.5 rounded-xl bg-forest-100 p-2 text-forest-800"><Bell className="h-4 w-4" /></div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-bold text-forest-950">{n.title}</h4>
                    <Badge variant="neutral">{n.category}</Badge>
                    {!n.is_read && <Badge variant="warning">Unread</Badge>}
                  </div>
                  <p className="mt-1 text-xs text-forest-700">{n.message}</p>
                  <p className="mt-1 text-[10px] text-forest-500">{new Date(n.created_at).toLocaleString()}</p>
                </div>
              </div>
              {!n.is_read && (
                <button onClick={() => markAsRead(n.id)} className="agri-btn-secondary py-1.5 text-xs">
                  <Check className="h-3.5 w-3.5" /> Read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const [form, setForm] = useState({
    full_name: user?.full_name || '',
    phone: user?.phone || '',
    location: user?.location || '',
    region: user?.region || '',
    bio: user?.bio || '',
  });
  const [saved, setSaved] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(false);
    await updateProfile(form);
    setSaved(true);
  };

  return (
    <div>
      <PageHeader title="User Profile" subtitle="Manage your public agricultural profile and contact details." />
      <form onSubmit={handleSave} className="agri-card max-w-2xl space-y-4 p-6">
        <div className="flex items-center gap-3 border-b border-forest-100 pb-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-forest-700 text-white"><User className="h-6 w-6" /></div>
          <div>
            <p className="font-display text-lg font-bold text-forest-950">{user?.full_name}</p>
            <p className="text-xs text-forest-600">{user?.email} • Role: <strong className="uppercase">{user?.role}</strong></p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-forest-800">Full Name</label>
            <input required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="agri-input" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-forest-800">Phone</label>
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="agri-input" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-forest-800">Location</label>
            <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="agri-input" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-forest-800">Region</label>
            <input value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })} className="agri-input" />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-forest-800">Bio / Farm Focus</label>
          <textarea rows={3} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} className="agri-input" />
        </div>
        <div className="flex items-center gap-3">
          <button type="submit" className="agri-btn-primary"><Save className="h-4 w-4" /> Save Profile</button>
          {saved && <span className="text-xs font-semibold text-emerald-700">Profile updated!</span>}
        </div>
      </form>
    </div>
  );
}

export function SettingsPage() {
  const { user, updateProfile } = useAuth();
  const { setLang } = useI18n();
  const [form, setForm] = useState({
    language: user?.language || 'en',
    country: user?.country || 'India',
    currency: user?.currency || 'INR',
    measurement_unit: user?.measurement_unit || 'metric',
    timezone_name: user?.timezone_name || 'Asia/Kolkata',
  });
  const [saved, setSaved] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(false);
    await updateProfile(form);
    setLang(form.language === 'ta' ? 'ta' : 'en');
    setSaved(true);
  };

  return (
    <div>
      <PageHeader title="Global & Regional Settings" subtitle="Configure multilingual preferences, currency, measurement units, and timezone." />
      <form onSubmit={handleSave} className="agri-card max-w-2xl space-y-4 p-6">
        <div className="flex items-center gap-2 text-forest-800"><Settings className="h-5 w-5" /><span className="font-display text-base font-bold">Localization Preferences</span></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-forest-800">Interface Language</label>
            <select value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })} className="agri-input">
              <option value="en">English</option>
              <option value="ta">தமிழ் (Tamil)</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-forest-800">Country</label>
            <input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} className="agri-input" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-forest-800">Currency</label>
            <select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} className="agri-input">
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-forest-800">Measurement Units</label>
            <select value={form.measurement_unit} onChange={(e) => setForm({ ...form, measurement_unit: e.target.value })} className="agri-input">
              <option value="metric">Metric (kg, °C, acres/ha)</option>
              <option value="imperial">Imperial (lb, °F)</option>
            </select>
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-forest-800">Timezone</label>
          <input value={form.timezone_name} onChange={(e) => setForm({ ...form, timezone_name: e.target.value })} className="agri-input" />
        </div>
        <div className="flex items-center gap-3">
          <button type="submit" className="agri-btn-primary"><Save className="h-4 w-4" /> Save Settings</button>
          {saved && <span className="text-xs font-semibold text-emerald-700">Localization saved!</span>}
        </div>
      </form>
    </div>
  );
}
