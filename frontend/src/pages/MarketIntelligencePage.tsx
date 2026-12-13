import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowDownRight, ArrowUpRight, Download } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { downloadCsv, formatCurrency } from '../lib/export';
import { Badge, DataSourceBanner, LoadingState, PageHeader, StatCard } from '../components/ui/Common';

export function MarketIntelligencePage() {
  const [crop, setCrop] = useState('');
  const [region, setRegion] = useState('');

  const { data: pricesData, isLoading } = useQuery({
    queryKey: ['market-prices', crop, region],
    queryFn: () => {
      const params = new URLSearchParams();
      if (crop) params.set('crop', crop);
      if (region) params.set('region', region);
      return apiRequest<any>(`/api/market/prices?${params.toString()}`);
    },
  });

  const { data: trendsData } = useQuery({
    queryKey: ['market-trends', crop],
    queryFn: () => apiRequest<any>(`/api/market/trends${crop ? `?crop=${encodeURIComponent(crop)}` : ''}`),
  });

  if (isLoading) return <LoadingState message="Loading agricultural market intelligence..." />;

  const items = pricesData?.items || [];
  const summary = pricesData?.summary || {};

  return (
    <div>
      <PageHeader
        title="Market Price Intelligence"
        subtitle="Compare regional mandi spreads, historical price movement, and min/max/modal rates."
        actions={
          <button
            onClick={() => downloadCsv('agrisphere-market-prices.csv', items)}
            disabled={!items.length}
            className="agri-btn-secondary"
          >
            <Download className="h-4 w-4" /> Export Market CSV
          </button>
        }
      />

      <DataSourceBanner
        isDemo={Boolean(pricesData?.is_demo)}
        source={pricesData?.source || 'Demonstration Market Dataset'}
        timestamp={summary.latest_date}
      />

      {/* Filters */}
      <div className="agri-card mb-6 flex flex-wrap items-center gap-3 p-4">
        <select value={crop} onChange={(e) => setCrop(e.target.value)} className="agri-input w-44 py-2 text-xs">
          <option value="">All Crops</option>
          <option value="Tomato">Tomato</option>
          <option value="Rice">Rice</option>
          <option value="Groundnut">Groundnut</option>
          <option value="Maize">Maize</option>
        </select>
        <input
          value={region}
          onChange={(e) => setRegion(e.target.value)}
          placeholder="Filter region (e.g., Tamil Nadu, Karnataka)"
          className="agri-input w-64 py-2 text-xs"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Minimum Modal Price" value={formatCurrency(summary.min_modal || 0)} hint="Per kg across filtered markets" />
        <StatCard label="Average Modal Price" value={formatCurrency(summary.avg_modal || 0)} hint={`${summary.count || 0} price records`} tone="earth" />
        <StatCard label="Maximum Modal Price" value={formatCurrency(summary.max_modal || 0)} hint="Highest regional quote" tone="amber" />
      </div>

      {/* Charts */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="agri-card p-5">
          <h3 className="mb-3 font-display text-base font-bold text-forest-950">Historical Modal Price Trend (₹/kg)</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendsData?.time_series || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#dcece2" />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line type="monotone" dataKey="avg_price" name="Avg Price" stroke="#1d5238" strokeWidth={2.5} />
                <Line type="monotone" dataKey="max" name="Max" stroke="#d97706" strokeDasharray="4 4" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="agri-card p-5">
          <h3 className="mb-3 font-display text-base font-bold text-forest-950">Market & Regional Comparison (₹/kg)</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trendsData?.market_comparison || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#dcece2" />
                <XAxis dataKey="market" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="latest_price" name="Latest Modal" fill="#256746" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Crop Trends Summary */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {(trendsData?.crop_comparison || []).map((c: any) => (
          <div key={c.crop} className="agri-card p-4">
            <div className="flex items-center justify-between">
              <span className="font-display text-sm font-bold text-forest-950">{c.crop}</span>
              <Badge variant={c.trend_direction === 'up' ? 'success' : c.trend_direction === 'down' ? 'danger' : 'neutral'}>
                {c.trend_direction === 'up' && <ArrowUpRight className="h-3 w-3" />}
                {c.trend_direction === 'down' && <ArrowDownRight className="h-3 w-3" />}
                {c.change_pct > 0 ? '+' : ''}{c.change_pct}%
              </Badge>
            </div>
            <p className="mt-2 font-display text-xl font-bold text-forest-900">{formatCurrency(c.latest_price)}/kg</p>
            <p className="text-[11px] text-forest-600">Period Avg: {formatCurrency(c.avg_price)}/kg</p>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="mt-6 agri-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-forest-50 text-forest-800">
              <tr>
                <th className="px-4 py-3 font-bold">Date</th>
                <th className="px-4 py-3 font-bold">Crop</th>
                <th className="px-4 py-3 font-bold">Market</th>
                <th className="px-4 py-3 font-bold">Region</th>
                <th className="px-4 py-3 font-bold">Min–Max</th>
                <th className="px-4 py-3 font-bold">Modal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-forest-100">
              {items.slice(0, 20).map((row: any) => (
                <tr key={row.id} className="hover:bg-earth-50">
                  <td className="px-4 py-2.5">{row.price_date}</td>
                  <td className="px-4 py-2.5 font-semibold">{row.crop_name}</td>
                  <td className="px-4 py-2.5">{row.market_name}</td>
                  <td className="px-4 py-2.5">{row.region}</td>
                  <td className="px-4 py-2.5">{formatCurrency(row.min_price)} – {formatCurrency(row.max_price)}</td>
                  <td className="px-4 py-2.5 font-bold text-forest-900">{formatCurrency(row.modal_price)}/{row.unit}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
