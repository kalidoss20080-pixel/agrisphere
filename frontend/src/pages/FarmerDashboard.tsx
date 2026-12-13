import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Boxes, CloudSun, Leaf, Microscope, PackageCheck, Plus, Sprout, TrendingUp, Warehouse } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { Badge, LoadingState, PageHeader, StatCard } from '../components/ui/Common';
import { formatCurrency } from '../lib/export';

export function FarmerDashboard() {
  const { user } = useAuth();
  const { data: farms = [], isLoading: loadingFarms } = useQuery({ queryKey: ['farms'], queryFn: () => apiRequest<any[]>('/api/farms') });
  const { data: crops = [] } = useQuery({ queryKey: ['crops'], queryFn: () => apiRequest<any[]>('/api/crops') });
  const { data: analyses = [] } = useQuery({ queryKey: ['crop-analysis'], queryFn: () => apiRequest<any[]>('/api/crop-analysis') });
  const { data: invAnalytics } = useQuery({ queryKey: ['inv-analytics'], queryFn: () => apiRequest<any>('/api/inventory/analytics') });
  const { data: orders = [] } = useQuery({ queryKey: ['orders'], queryFn: () => apiRequest<any[]>('/api/orders') });
  const { data: weather } = useQuery({
    queryKey: ['weather', user?.location],
    queryFn: () => apiRequest<any>(`/api/weather/current?location=${encodeURIComponent(user?.location || 'Coimbatore, India')}`),
  });

  if (loadingFarms) return <LoadingState message="Loading your farm command center..." />;

  return (
    <div>
      <PageHeader
        title={`Welcome, ${user?.full_name || 'Farmer'}`}
        subtitle="Unified farm operations, crop pathology, soil health, weather advisories, and direct buyer orders."
        actions={
          <>
            <Link to="/disease-detection" className="agri-btn-primary">
              <Microscope className="h-4 w-4" /> Scan Crop Leaf
            </Link>
            <Link to="/farms" className="agri-btn-secondary">
              <Plus className="h-4 w-4" /> Add Farm
            </Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Registered Farms" value={farms.length} hint={`${crops.length} active crop blocks`} icon={<Warehouse className="h-5 w-5" />} />
        <StatCard label="Disease Scans" value={analyses.length} hint={`${analyses.filter((a) => a.expert_status === 'pending').length} awaiting expert`} icon={<Microscope className="h-5 w-5" />} tone="amber" />
        <StatCard label="Available Inventory" value={`${invAnalytics?.total_available_kg ?? 0} kg`} hint={`${invAnalytics?.low_stock_count ?? 0} low-stock alerts`} icon={<Boxes className="h-5 w-5" />} tone="earth" />
        <StatCard label="Active Orders" value={orders.length} hint="Marketplace & logistics" icon={<PackageCheck className="h-5 w-5" />} tone="sky" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Weather Snapshot */}
        <div className="agri-card p-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-forest-950">Weather & Field Advisory</h3>
            <Link to="/weather" className="text-xs font-semibold text-forest-700 hover:underline">Full Forecast →</Link>
          </div>
          {weather ? (
            <div className="mt-4">
              <div className="flex items-center justify-between rounded-2xl bg-gradient-to-r from-forest-800 to-forest-700 p-4 text-white">
                <div>
                  <p className="text-xs text-forest-200">{weather.location}</p>
                  <p className="mt-1 font-display text-3xl font-bold">{weather.temperature_c}°C</p>
                  <p className="text-xs text-forest-100">{weather.condition}</p>
                </div>
                <CloudSun className="h-12 w-12 text-amber-300" />
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-xl bg-earth-50 p-2.5">
                  <p className="text-forest-600">Humidity</p>
                  <p className="font-bold text-forest-950">{weather.humidity_pct}%</p>
                </div>
                <div className="rounded-xl bg-earth-50 p-2.5">
                  <p className="text-forest-600">Rain Prob</p>
                  <p className="font-bold text-forest-950">{weather.rainfall_prob_pct}%</p>
                </div>
                <div className="rounded-xl bg-earth-50 p-2.5">
                  <p className="text-forest-600">Wind</p>
                  <p className="font-bold text-forest-950">{weather.wind_kmh} km/h</p>
                </div>
              </div>
              {weather.advisories?.[0] && (
                <div className="mt-3 rounded-xl border border-forest-100 bg-forest-50 p-3 text-xs text-forest-900">
                  <span className="font-bold">{weather.advisories[0].title}:</span> {weather.advisories[0].detail}
                </div>
              )}
            </div>
          ) : (
            <p className="mt-4 text-xs text-forest-600">Fetching weather conditions...</p>
          )}
        </div>

        {/* Recent Crop Analyses */}
        <div className="agri-card p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-forest-950">Recent Crop Health Scans</h3>
            <Link to="/disease-detection" className="text-xs font-semibold text-forest-700 hover:underline">Manage Scans →</Link>
          </div>
          <div className="mt-4 space-y-3">
            {analyses.slice(0, 3).map((a) => (
              <div key={a.id} className="flex items-center justify-between gap-3 rounded-xl border border-forest-100 p-3">
                <div>
                  <p className="text-sm font-semibold text-forest-950">{a.crop_type} — {a.predicted_condition}</p>
                  <p className="text-xs text-forest-600">{a.source_label}</p>
                </div>
                <Badge variant={a.expert_status === 'reviewed' || a.expert_status === 'resolved' ? 'success' : 'warning'}>
                  {a.expert_status}
                </Badge>
              </div>
            ))}
            {analyses.length === 0 && <p className="text-xs text-forest-600">No leaf scans uploaded yet.</p>}
          </div>
        </div>
      </div>

      {/* Quick Module Shortcuts & Recent Orders */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="agri-card p-5 lg:col-span-5">
          <h3 className="font-display text-base font-bold text-forest-950">Quick Intelligence Shortcuts</h3>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {[
              { to: '/soil', label: 'Soil Diagnostics', icon: <Leaf className="h-4 w-4" /> },
              { to: '/advisor', label: 'Ask AI Advisor', icon: <Sprout className="h-4 w-4" /> },
              { to: '/market', label: 'Market Prices', icon: <TrendingUp className="h-4 w-4" /> },
              { to: '/inventory', label: 'Manage Stock', icon: <Boxes className="h-4 w-4" /> },
            ].map((q) => (
              <Link key={q.to} to={q.to} className="flex items-center gap-2.5 rounded-xl border border-forest-100 bg-earth-50 p-3 text-xs font-semibold text-forest-900 hover:border-forest-300 hover:bg-white">
                <span className="text-forest-700">{q.icon}</span>
                {q.label}
              </Link>
            ))}
          </div>
        </div>

        <div className="agri-card p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-forest-950">Recent Buyer Orders</h3>
            <Link to="/orders" className="text-xs font-semibold text-forest-700 hover:underline">Manage Orders →</Link>
          </div>
          <div className="mt-4 space-y-2.5">
            {orders.slice(0, 4).map((o) => (
              <div key={o.id} className="flex items-center justify-between rounded-xl border border-forest-100 px-3.5 py-2.5 text-sm">
                <div>
                  <span className="font-bold text-forest-950">{o.order_code}</span>
                  <span className="ml-2 text-xs text-forest-600">{o.crop_name} • {o.quantity_kg} kg</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-semibold text-forest-900">{formatCurrency(o.total_amount, o.currency)}</span>
                  <Badge variant={o.status === 'Delivered' ? 'success' : o.status === 'Requested' ? 'warning' : 'info'}>
                    {o.status}
                  </Badge>
                </div>
              </div>
            ))}
            {orders.length === 0 && <p className="text-xs text-forest-600">No marketplace orders yet.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
