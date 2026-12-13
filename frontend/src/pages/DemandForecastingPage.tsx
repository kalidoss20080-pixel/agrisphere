import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Area, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BarChart3, Download, Play } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { downloadTextReport } from '../lib/export';
import { Badge, DataSourceBanner, LoadingState, PageHeader } from '../components/ui/Common';

export function DemandForecastingPage() {
  const qc = useQueryClient();
  const { data: history = [], isLoading } = useQuery({ queryKey: ['forecast-history'], queryFn: () => apiRequest<any[]>('/api/forecast/history') });

  const [cropName, setCropName] = useState('Tomato');
  const [marketLocation, setMarketLocation] = useState('Chennai Koyambedu');
  const [horizonDays, setHorizonDays] = useState(14);
  const [activeForecast, setActiveForecast] = useState<any | null>(null);

  const generateMutation = useMutation({
    mutationFn: () =>
      apiRequest<any>('/api/forecast/generate', {
        method: 'POST',
        body: JSON.stringify({ crop_name: cropName, market_location: marketLocation, horizon_days: horizonDays }),
      }),
    onSuccess: (res) => {
      setActiveForecast(res);
      qc.invalidateQueries({ queryKey: ['forecast-history'] });
    },
  });

  const current = activeForecast || history[0] || null;

  const combinedChartData = current
    ? [
        ...(current.historical_series || []).map((h: any) => ({
          date: h.date,
          historical_kg: h.demand_kg,
        })),
        ...(current.forecast_series || []).map((f: any) => ({
          date: f.date,
          predicted_kg: f.predicted_demand_kg,
          band: [f.lower_bound_kg, f.upper_bound_kg],
        })),
      ]
    : [];

  const exportReport = () => {
    if (!current) return;
    const text = [
      'AGRISPHERE DEMAND FORECAST REPORT',
      `Crop: ${current.crop_name}`,
      `Market: ${current.market_location}`,
      `Model: ${current.model_used}`,
      `Data Sufficient: ${current.data_sufficient}`,
      `Uncertainty Note: ${current.uncertainty_note}`,
      '',
      'Recommendations:',
      ...(current.recommendations || []).map((r: string) => `- ${r}`),
      '',
      'Forecast Horizon:',
      ...(current.forecast_series || []).map((f: any) => `${f.date}: ${f.predicted_demand_kg} kg (90% CI: ${f.lower_bound_kg} - ${f.upper_bound_kg} kg)`),
    ].join('\n');
    downloadTextReport(`agrisphere-forecast-${current.crop_name}.txt`, text);
  };

  if (isLoading) return <LoadingState message="Loading demand forecasting engine..." />;

  return (
    <div>
      <PageHeader
        title="AI Demand Forecasting Engine"
        subtitle="Holt Linear Exponential Smoothing with 7-day seasonal indexing and empirical uncertainty intervals."
        actions={
          current && (
            <button onClick={exportReport} className="agri-btn-secondary">
              <Download className="h-4 w-4" /> Download Forecast Report
            </button>
          )
        }
      />

      {current && (
        <DataSourceBanner
          isDemo={Boolean(current.is_demo)}
          source={`${current.model_used} • ${current.uncertainty_note}`}
        />
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="agri-card h-fit space-y-4 p-5 lg:col-span-4">
          <h3 className="font-display text-base font-bold text-forest-950">Configure Forecast</h3>
          <div>
            <label className="mb-1 block text-xs font-semibold text-forest-800">Crop Name</label>
            <input value={cropName} onChange={(e) => setCropName(e.target.value)} placeholder="Tomato, Rice, Groundnut, Maize" className="agri-input" />
            <p className="mt-1 text-[11px] text-forest-500">Seeded baselines: Tomato, Rice, Groundnut, Maize. Unknown crops trigger the insufficient-data guard.</p>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-forest-800">Target Market</label>
            <input value={marketLocation} onChange={(e) => setMarketLocation(e.target.value)} className="agri-input" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-forest-800">Forecast Horizon (Days)</label>
            <select value={horizonDays} onChange={(e) => setHorizonDays(Number(e.target.value))} className="agri-input">
              <option value={7}>7 Days</option>
              <option value={14}>14 Days</option>
              <option value={21}>21 Days</option>
            </select>
          </div>
          <button onClick={() => generateMutation.mutate()} disabled={generateMutation.isPending} className="agri-btn-primary w-full">
            <Play className="h-4 w-4" /> {generateMutation.isPending ? 'Computing...' : 'Generate Demand Forecast'}
          </button>
        </div>

        <div className="space-y-6 lg:col-span-8">
          {current && !current.data_sufficient ? (
            <div className="agri-card border-amber-200 bg-amber-50 p-6">
              <h3 className="font-display text-lg font-bold text-amber-950">Insufficient Historical Data</h3>
              <p className="mt-2 text-sm text-amber-900">{current.uncertainty_note}</p>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-amber-900">
                {(current.recommendations || []).map((r: string, i: number) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
          ) : current ? (
            <>
              <div className="agri-card p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold text-forest-950">
                      {current.crop_name} — {current.market_location} ({current.horizon_days}-Day Outlook)
                    </h3>
                    <p className="text-xs text-forest-600">{current.model_used}</p>
                  </div>
                  <Badge variant={current.is_demo ? 'demo' : 'success'}>{current.is_demo ? 'Demo Baseline' : 'Recorded Data'}</Badge>
                </div>

                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={combinedChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#dcece2" />
                      <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Area type="monotone" dataKey="band" name="90% Prediction Band" fill="#b9d9c6" stroke="none" fillOpacity={0.45} />
                      <Line type="monotone" dataKey="historical_kg" name="Historical Demand (kg)" stroke="#1d5238" strokeWidth={2.5} dot={false} />
                      <Line type="monotone" dataKey="predicted_kg" name="Forecast Demand (kg)" stroke="#d97706" strokeWidth={2.5} strokeDasharray="5 3" />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="agri-card p-5">
                <h3 className="font-display text-base font-bold text-forest-950">Inventory & Harvest Planning Recommendations</h3>
                <ul className="mt-3 space-y-2 text-xs text-forest-800">
                  {(current.recommendations || []).map((rec: string, i: number) => (
                    <li key={i} className="flex items-start gap-2 rounded-xl bg-earth-50 p-3">
                      <BarChart3 className="mt-0.5 h-4 w-4 shrink-0 text-forest-700" />
                      <span>{rec}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
