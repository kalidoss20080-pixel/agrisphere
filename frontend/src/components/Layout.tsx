import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Bot,
  Boxes,
  CloudSun,
  Globe,
  LayoutDashboard,
  Leaf,
  LogOut,
  Menu,
  Microscope,
  PackageCheck,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sprout,
  TrendingUp,
  Truck,
  User,
  Warehouse,
  X,
} from 'lucide-react';
import { roleDashboardPath, useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { useI18n } from '../i18n/I18nContext';

interface NavItem {
  to: string;
  labelKey: string;
  icon: React.ReactNode;
  roles?: string[];
}

const NAV_ITEMS: NavItem[] = [
  { to: '/farmer', labelKey: 'nav.dashboard', icon: <LayoutDashboard className="h-4 w-4" />, roles: ['farmer'] },
  { to: '/buyer', labelKey: 'nav.dashboard', icon: <LayoutDashboard className="h-4 w-4" />, roles: ['buyer'] },
  { to: '/expert', labelKey: 'nav.dashboard', icon: <LayoutDashboard className="h-4 w-4" />, roles: ['expert'] },
  { to: '/admin', labelKey: 'nav.admin', icon: <ShieldCheck className="h-4 w-4" />, roles: ['admin'] },
  { to: '/farms', labelKey: 'nav.farms', icon: <Warehouse className="h-4 w-4" />, roles: ['farmer', 'admin'] },
  { to: '/crops', labelKey: 'nav.crops', icon: <Sprout className="h-4 w-4" />, roles: ['farmer', 'admin'] },
  { to: '/disease-detection', labelKey: 'nav.diseaseDetection', icon: <Microscope className="h-4 w-4" />, roles: ['farmer', 'expert', 'admin'] },
  { to: '/expert/cases', labelKey: 'nav.expertCases', icon: <Microscope className="h-4 w-4" />, roles: ['expert', 'admin'] },
  { to: '/soil', labelKey: 'nav.soil', icon: <Leaf className="h-4 w-4" />, roles: ['farmer', 'expert', 'admin'] },
  { to: '/weather', labelKey: 'nav.weather', icon: <CloudSun className="h-4 w-4" />, roles: ['farmer', 'expert', 'admin'] },
  { to: '/advisor', labelKey: 'nav.advisor', icon: <Bot className="h-4 w-4" />, roles: ['farmer', 'expert', 'buyer', 'admin'] },
  { to: '/market', labelKey: 'nav.market', icon: <TrendingUp className="h-4 w-4" /> },
  { to: '/forecasting', labelKey: 'nav.forecasting', icon: <BarChart3 className="h-4 w-4" />, roles: ['farmer', 'buyer', 'admin'] },
  { to: '/inventory', labelKey: 'nav.inventory', icon: <Boxes className="h-4 w-4" />, roles: ['farmer', 'admin'] },
  { to: '/marketplace', labelKey: 'nav.marketplace', icon: <ShoppingBag className="h-4 w-4" /> },
  { to: '/orders', labelKey: 'nav.orders', icon: <PackageCheck className="h-4 w-4" /> },
  { to: '/supply-chain', labelKey: 'nav.supplyChain', icon: <Truck className="h-4 w-4" /> },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const { unreadCount } = useNotifications();
  const { lang, setLang, t } = useI18n();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleNav = NAV_ITEMS.filter((item) => !item.roles || (user && item.roles.includes(user.role)));

  const sidebarContent = (
    <div className="flex h-full flex-col bg-forest-950 text-forest-50">
      <div className="flex items-center justify-between border-b border-forest-800 px-5 py-4">
        <Link to={user ? roleDashboardPath(user.role) : '/'} className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-forest-600 text-white">
            <Sprout className="h-5 w-5" />
          </div>
          <div>
            <p className="font-display text-base font-bold tracking-tight text-white">AgriSphere</p>
            <p className="text-[10px] text-forest-300">Smart Agro Ecosystem</p>
          </div>
        </Link>
        <button onClick={() => setMobileOpen(false)} className="rounded-lg p-1 text-forest-300 lg:hidden">
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {visibleNav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                isActive ? 'bg-forest-700 text-white shadow-sm' : 'text-forest-200 hover:bg-forest-900 hover:text-white'
              }`
            }
          >
            {item.icon}
            <span>{t(item.labelKey)}</span>
          </NavLink>
        ))}

        <div className="my-3 border-t border-forest-800 pt-3">
          <NavLink
            to="/notifications"
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                isActive ? 'bg-forest-700 text-white' : 'text-forest-200 hover:bg-forest-900 hover:text-white'
              }`
            }
          >
            <span className="flex items-center gap-3">
              <Bell className="h-4 w-4" />
              {t('nav.notifications')}
            </span>
            {unreadCount > 0 && (
              <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-bold text-white">
                {unreadCount}
              </span>
            )}
          </NavLink>
          <NavLink
            to="/profile"
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                isActive ? 'bg-forest-700 text-white' : 'text-forest-200 hover:bg-forest-900 hover:text-white'
              }`
            }
          >
            <User className="h-4 w-4" />
            <span>{t('nav.profile')}</span>
          </NavLink>
          <NavLink
            to="/settings"
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                isActive ? 'bg-forest-700 text-white' : 'text-forest-200 hover:bg-forest-900 hover:text-white'
              }`
            }
          >
            <Settings className="h-4 w-4" />
            <span>{t('nav.settings')}</span>
          </NavLink>
        </div>
      </nav>

      {user && (
        <div className="border-t border-forest-800 p-4">
          <div className="mb-3 rounded-xl bg-forest-900/90 p-3">
            <p className="truncate text-sm font-semibold text-white">{user.full_name}</p>
            <p className="mt-0.5 text-xs uppercase tracking-wider text-forest-300">{user.role}</p>
          </div>
          <button
            onClick={() => {
              logout();
              navigate('/login');
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-forest-700 px-3 py-2 text-xs font-semibold text-forest-200 transition hover:bg-forest-800 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            {t('nav.logout')}
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen bg-earth-50">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64">{sidebarContent}</div>
          <div className="flex-1 bg-black/40" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-forest-100 bg-white/90 px-4 py-3 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button onClick={() => setMobileOpen(true)} className="rounded-xl border border-forest-200 p-2 text-forest-800 lg:hidden">
              <Menu className="h-5 w-5" />
            </button>
            <Link to="/" className="text-xs font-semibold text-forest-700 hover:underline">
              {t('nav.home')}
            </Link>
            <span className="text-forest-300">/</span>
            <span className="text-xs font-medium text-forest-600">{user?.region || 'Global Agro Network'}</span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setLang(lang === 'en' ? 'ta' : 'en')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-forest-200 bg-earth-50 px-3 py-1.5 text-xs font-semibold text-forest-800 hover:bg-forest-50"
              title="Switch Language"
            >
              <Globe className="h-3.5 w-3.5" />
              {lang === 'en' ? 'தமிழ்' : 'English'}
            </button>
            <Link
              to="/notifications"
              className="relative rounded-xl border border-forest-200 bg-white p-2 text-forest-800 hover:bg-forest-50"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-600 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
