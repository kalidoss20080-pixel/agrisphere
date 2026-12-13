import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Leaf, Plus, Upload } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { Badge, DataSourceBanner, ErrorBanner, LoadingState, PageHeader } from '../components/ui/Common';

export function SoilIntelligencePage() {
  const qc = useQueryClient();
  const [cropFilter, setCropFilter] = useState('Tomato');
  const { data: records = [], isLoading } = useQuery({ queryKey: ['soil-records'], queryFn: () => apiRequest<any[]>('/api/soil-records') });
  const { data: analytics } = useQuery({
    queryKey: ['soil-analytics', cropFilter],
    queryFn: () => apiRequest<any>(`/api/soil-records/analytics?crop_type=${encodeURIComponent(cropFilter)}`),
  });

  const [form, setForm] = useState({
    crop_type: 'Tomato',
    soil_type: 'Red Loamy',
    location: 'Coimbatore',
    ph: '6.3',
    nitrogen: '105',
    phosphorus: '48',
    potassium: '125',
    moisture: '55',
    temperature: '26',
  });
  const [error, setError] = useState('');

  const addRecord = useMutation({
    mutationFn: (payload: any) => apiRequest('/api/soil-records', { method: 'POST', body: JSON.stringify(payload) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['soil-records'] });
      qc.invalidateQueries({ queryKey: ['soil-analytics'] });
    },
    onError: (err: any) => setError(err.message),
  });

  const uploadCsv = useMutation({
    mutationFn: (file: File) => {
      const fd = new FormData();
      fd.append('file', file);
      return apiRequest('/api/soil-records/upload-csv', { method: 'POST', body: fd });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['soil-records'] });
      qc.invalidateQueries({ queryKey: ['soil-analytics'] });
    },
    onError: (err: any) => setError(err.message),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const num = (v: string) => (v.trim() === '' ? null : parseFloat(v));
    addRecord.mutate({
      crop_type: form.crop_type,
      soil_type: form.soil_type,
      location: form.location,
      ph: num(form.ph),
      nitrogen: num(form.nitrogen),
      phosphorus: num(form.phosphorus),
      potassium: num(form.potassium),
      moisture: num(form.moisture),
      temperature: num(form.temperature),
      data_source: 'Manual Field Entry',
    });
  };

  if (isLoading) return <LoadingState message="Loading soil intelligence..." />;

  const latest = records[0];

  return (
    <div>
      <PageHeader
        title="Smart Soil Intelligence"
        subtitle="Evaluate pH, NPK, moisture, and soil temperature against crop-specific agronomic targets."
        actions={
          <label className="agri-btn-secondary cursor-pointer">
            <Upload className="h-4 w-4" /> Import Soil CSV
            <input
              type="file"
              accept=".csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) uploadCsv.mutate(f);
              }}
            />
          </label>
        }
      />

      {latest && (
        <DataSourceBanner
          isDemo={latest.is_demo}
          source={latest.data_source}
          timestamp={latest.measured_at}
          extra={`Health Score: ${latest.health_score}/100 (${latest.health_label})`}
        />
      )}
      <ErrorBanner message={error} />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Manual Entry */}
        <form onSubmit={handleSubmit} className="agri-card h-fit space-y-3.5 p-5 lg:col-span-4">
          <h3 className="font-display text-base font-bold text-forest-950">Log Soil Measurement</h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest-800">Crop Target</label>
              <select value={form.crop_type} onChange={(e) => { setForm({ ...form, crop_type: e.target.value }); setCropFilter(e.target.value); }} className="agri-input">
                <option>Tomato</option>
                <option>Rice</option>
                <option>Maize</option>
                <option>Cotton</option>
                <option>Groundnut</option>
                <option>General</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest-800">Soil Type</label>
              <input value={form.soil_type} onChange={(e) => setForm({ ...form, soil_type: e.target.value })} className="agri-input" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest-800">Soil pH</label>
              <input type="number" step="0.1" value={form.ph} onChange={(e) => setForm({ ...form, ph: e.target.value })} className="agri-input" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest-800">Moisture (%)</label>
              <input type="number" step="0.5" value={form.moisture} onChange={(e) => setForm({ ...form, moisture: e.target.value })} className="agri-input" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest-800">Nitrogen (kg/ha)</label>
              <input type="number" step="1" value={form.nitrogen} onChange={(e) => setForm({ ...form, nitrogen: e.target.value })} className="agri-input" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest-800">Phosphorus (kg/ha)</label>
              <input type="number" step="1" value={form.phosphorus} onChange={(e) => setForm({ ...form, phosphorus: e.target.value })} className="agri-input" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest-800">Potassium (kg/ha)</label>
              <input type="number" step="1" value={form.potassium} onChange={(e) => setForm({ ...form, potassium: e.target.value })} className="agri-input" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest-800">Temp (°C)</label>
              <input type="number" step="0.5" value={form.temperature} onChange={(e) => setForm({ ...form, temperature: e.target.value })} className="agri-input" />
            </div>
          </div>
          <button type="submit" disabled={addRecord.isPending} className="agri-btn-primary w-full">
            <Plus className="h-4 w-4" /> Analyse & Save Reading
          </button>
        </form>

        {/* Parameter Cards & Charts */}
        <div className="space-y-6 lg:col-span-8">
          {latest && (
            <>
              <div className="grid gap-3 sm:grid-cols-3">
                {latest.comparisons?.map((c: any) => (
                  <div key={c.parameter} className="agri-card p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase text-forest-600">{c.parameter}</span>
                      <Badge variant={c.status === 'optimal' ? 'success' : c.status === 'missing' ? 'neutral' : 'warning'}>
                        {c.status}
                      </Badge>
                    </div>
                    <p className="mt-2 font-display text-2xl font-bold text-forest-950">
                      {c.value !== null ? `${c.value} ${c.unit}` : 'Missing'}
                    </p>
                    <p className="mt-1 text-[11px] text-forest-500">
                      Target: {c.min_optimal}–{c.max_optimal} {c.unit}
                    </p>
                  </div>
                ))}
              </div>

              <div className="agri-card p-5">
                <h3 className="font-display text-base font-bold text-forest-950">Soil Improvement Recommendations</h3>
                <ul className="mt-3 space-y-2 text-xs text-forest-800">
                  {latest.recommendations?.map((r: string, idx: number) => (
                    <li key={idx} className="flex items-start gap-2 rounded-xl bg-earth-50 p-2.5">
                      <Leaf className="mt-0.5 h-4 w-4 shrink-0 text-forest-700" />
                      <span>{r}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}

          {/* Trend Chart */}
          <div className="grid gap-6 md:grid-cols-2">
            <div className="agri-card p-5">
              <h3 className="mb-3 font-display text-sm font-bold text-forest-950">Historical Soil Health Score</h3>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={analytics?.trend || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#dcece2" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="health_score" name="Health Score" stroke="#1d5238" strokeWidth={2.5} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="agri-card p-5">
              <h3 className="mb-3 font-display text-sm font-bold text-forest-950">NPK Nutrient Trend (kg/ha)</h3>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics?.trend || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#dcece2" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="nitrogen" name="N" fill="#256746" />
                    <Bar dataKey="phosphorus" name="P" fill="#bda57a" />
                    <Bar dataKey="potassium" name="K" fill="#d97706" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
