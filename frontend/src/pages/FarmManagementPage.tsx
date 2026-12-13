import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPin, Plus, Trash2, Warehouse } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { Badge, EmptyState, ErrorBanner, LoadingState, PageHeader } from '../components/ui/Common';

export function FarmManagementPage() {
  const qc = useQueryClient();
  const { data: farms = [], isLoading } = useQuery({ queryKey: ['farms'], queryFn: () => apiRequest<any[]>('/api/farms') });
  const [form, setForm] = useState({ name: '', location: '', region: 'Tamil Nadu, India', total_area_acres: '5', soil_type: 'Red Loamy', irrigation_type: 'Drip', notes: '' });
  const [plotForms, setPlotForms] = useState<Record<number, { name: string; area_acres: string }>>({});
  const [error, setError] = useState('');

  const createFarm = useMutation({
    mutationFn: (payload: any) => apiRequest('/api/farms', { method: 'POST', body: JSON.stringify(payload) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['farms'] });
      setForm({ name: '', location: '', region: 'Tamil Nadu, India', total_area_acres: '5', soil_type: 'Red Loamy', irrigation_type: 'Drip', notes: '' });
    },
    onError: (err: any) => setError(err.message),
  });

  const deleteFarm = useMutation({
    mutationFn: (id: number) => apiRequest(`/api/farms/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['farms'] }),
  });

  const addPlot = useMutation({
    mutationFn: ({ farmId, payload }: { farmId: number; payload: any }) =>
      apiRequest(`/api/farms/${farmId}/plots`, { method: 'POST', body: JSON.stringify(payload) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['farms'] }),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    createFarm.mutate({ ...form, total_area_acres: parseFloat(form.total_area_acres) || 1 });
  };

  if (isLoading) return <LoadingState message="Loading farms and plots..." />;

  return (
    <div>
      <PageHeader title="Farm & Plot Management" subtitle="Register multiple farms, define irrigation & soil baselines, and subdivide into cultivation plots." />
      <ErrorBanner message={error} />

      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={handleSubmit} className="agri-card h-fit space-y-4 p-5 lg:col-span-4">
          <h3 className="font-display text-base font-bold text-forest-950">Register New Farm</h3>
          <div>
            <label className="mb-1 block text-xs font-semibold text-forest-800">Farm Name</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g., Pollachi Drip Estate" className="agri-input" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-forest-800">Location</label>
            <input required value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Town / District" className="agri-input" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest-800">Area (Acres)</label>
              <input type="number" step="0.1" min="0.1" required value={form.total_area_acres} onChange={(e) => setForm({ ...form, total_area_acres: e.target.value })} className="agri-input" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest-800">Soil Type</label>
              <select value={form.soil_type} onChange={(e) => setForm({ ...form, soil_type: e.target.value })} className="agri-input">
                <option>Red Loamy</option>
                <option>Alluvial Clay</option>
                <option>Black Cotton</option>
                <option>Sandy Loam</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-forest-800">Irrigation Type</label>
            <select value={form.irrigation_type} onChange={(e) => setForm({ ...form, irrigation_type: e.target.value })} className="agri-input">
              <option>Drip</option>
              <option>Sprinkler</option>
              <option>Canal / Flood</option>
              <option>Rainfed</option>
            </select>
          </div>
          <button type="submit" disabled={createFarm.isPending} className="agri-btn-primary w-full">
            <Plus className="h-4 w-4" /> {createFarm.isPending ? 'Saving...' : 'Create Farm'}
          </button>
        </form>

        <div className="space-y-4 lg:col-span-8">
          {farms.length === 0 ? (
            <EmptyState title="No farms registered" description="Use the form on the left to add your first farm and subdivide plots." />
          ) : (
            farms.map((farm) => {
              const pf = plotForms[farm.id] || { name: '', area_acres: '1.0' };
              return (
                <div key={farm.id} className="agri-card p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <Warehouse className="h-5 w-5 text-forest-700" />
                        <h3 className="font-display text-lg font-bold text-forest-950">{farm.name}</h3>
                        {farm.is_demo && <Badge variant="demo">Demo</Badge>}
                      </div>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-forest-600">
                        <MapPin className="h-3.5 w-3.5" /> {farm.location} • {farm.total_area_acres} acres • {farm.soil_type} • {farm.irrigation_type}
                      </p>
                    </div>
                    <button onClick={() => deleteFarm.mutate(farm.id)} className="rounded-lg p-2 text-rose-600 hover:bg-rose-50" title="Delete Farm">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-4 border-t border-forest-100 pt-3">
                    <p className="text-xs font-bold uppercase tracking-wider text-forest-700">Agricultural Plots ({farm.plots?.length || 0})</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {farm.plots?.map((p: any) => (
                        <span key={p.id} className="rounded-xl border border-forest-200 bg-earth-50 px-3 py-1.5 text-xs font-medium text-forest-900">
                          {p.name} ({p.area_acres} ac)
                        </span>
                      ))}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <input
                        placeholder="New plot name (e.g., Plot C)"
                        value={pf.name}
                        onChange={(e) => setPlotForms({ ...plotForms, [farm.id]: { ...pf, name: e.target.value } })}
                        className="agri-input max-w-xs py-1.5 text-xs"
                      />
                      <input
                        type="number"
                        step="0.5"
                        value={pf.area_acres}
                        onChange={(e) => setPlotForms({ ...plotForms, [farm.id]: { ...pf, area_acres: e.target.value } })}
                        className="agri-input w-24 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!pf.name.trim()) return;
                          addPlot.mutate({ farmId: farm.id, payload: { name: pf.name, area_acres: parseFloat(pf.area_acres) || 1, soil_type: farm.soil_type } });
                          setPlotForms({ ...plotForms, [farm.id]: { name: '', area_acres: '1.0' } });
                        }}
                        className="agri-btn-secondary py-1.5 text-xs"
                      >
                        + Add Plot
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
