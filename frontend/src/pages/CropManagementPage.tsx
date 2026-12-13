import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Sprout, Trash2 } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { Badge, EmptyState, ErrorBanner, LoadingState, PageHeader } from '../components/ui/Common';

export function CropManagementPage() {
  const qc = useQueryClient();
  const { data: farms = [] } = useQuery({ queryKey: ['farms'], queryFn: () => apiRequest<any[]>('/api/farms') });
  const { data: crops = [], isLoading } = useQuery({ queryKey: ['crops'], queryFn: () => apiRequest<any[]>('/api/crops') });
  const [form, setForm] = useState({
    farm_id: '',
    crop_name: 'Tomato',
    variety: '',
    cultivation_stage: 'vegetative',
    area_acres: '2',
    activities_notes: '',
  });
  const [error, setError] = useState('');

  const createCrop = useMutation({
    mutationFn: (payload: any) => apiRequest('/api/crops', { method: 'POST', body: JSON.stringify(payload) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['crops'] });
      setForm({ ...form, variety: '', activities_notes: '' });
    },
    onError: (err: any) => setError(err.message),
  });

  const updateStage = useMutation({
    mutationFn: ({ id, cultivation_stage }: { id: number; cultivation_stage: string }) =>
      apiRequest(`/api/crops/${id}`, { method: 'PUT', body: JSON.stringify({ cultivation_stage }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['crops'] }),
  });

  const deleteCrop = useMutation({
    mutationFn: (id: number) => apiRequest(`/api/crops/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['crops'] }),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const fid = Number(form.farm_id || farms[0]?.id);
    if (!fid) {
      setError('Please register a farm before adding crops.');
      return;
    }
    setError('');
    createCrop.mutate({
      farm_id: fid,
      crop_name: form.crop_name,
      variety: form.variety,
      cultivation_stage: form.cultivation_stage,
      area_acres: parseFloat(form.area_acres) || 1,
      activities_notes: form.activities_notes,
    });
  };

  if (isLoading) return <LoadingState message="Loading crop records..." />;

  return (
    <div>
      <PageHeader title="Crop & Cultivation Management" subtitle="Track planted varieties, growth stages, and field activity logs across farms." />
      <ErrorBanner message={error} />

      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={handleSubmit} className="agri-card h-fit space-y-4 p-5 lg:col-span-4">
          <h3 className="font-display text-base font-bold text-forest-950">Record New Crop</h3>
          <div>
            <label className="mb-1 block text-xs font-semibold text-forest-800">Farm</label>
            <select value={form.farm_id || farms[0]?.id || ''} onChange={(e) => setForm({ ...form, farm_id: e.target.value })} className="agri-input">
              {farms.map((f) => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest-800">Crop Name</label>
              <input required value={form.crop_name} onChange={(e) => setForm({ ...form, crop_name: e.target.value })} className="agri-input" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest-800">Variety</label>
              <input value={form.variety} onChange={(e) => setForm({ ...form, variety: e.target.value })} placeholder="e.g., Ponni" className="agri-input" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest-800">Growth Stage</label>
              <select value={form.cultivation_stage} onChange={(e) => setForm({ ...form, cultivation_stage: e.target.value })} className="agri-input">
                <option value="seedling">Seedling</option>
                <option value="vegetative">Vegetative</option>
                <option value="tillering">Tillering</option>
                <option value="flowering">Flowering</option>
                <option value="fruiting">Fruiting</option>
                <option value="harvest_ready">Harvest Ready</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest-800">Area (Acres)</label>
              <input type="number" step="0.1" value={form.area_acres} onChange={(e) => setForm({ ...form, area_acres: e.target.value })} className="agri-input" />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-forest-800">Cultivation Activities / Notes</label>
            <textarea rows={3} value={form.activities_notes} onChange={(e) => setForm({ ...form, activities_notes: e.target.value })} className="agri-input" placeholder="Fertigation, weeding, pruning..." />
          </div>
          <button type="submit" disabled={createCrop.isPending} className="agri-btn-primary w-full">
            <Plus className="h-4 w-4" /> Add Crop
          </button>
        </form>

        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-8">
          {crops.length === 0 ? (
            <div className="sm:col-span-2">
              <EmptyState title="No crops recorded" description="Add your active crops to link them to disease scans and AI advisor context." />
            </div>
          ) : (
            crops.map((c) => (
              <div key={c.id} className="agri-card p-5">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="rounded-xl bg-forest-50 p-2 text-forest-700"><Sprout className="h-5 w-5" /></div>
                    <div>
                      <h3 className="font-display text-base font-bold text-forest-950">{c.crop_name}</h3>
                      <p className="text-xs text-forest-600">{c.variety || 'Standard variety'} • {c.area_acres} ac</p>
                    </div>
                  </div>
                  <button onClick={() => deleteCrop.mutate(c.id)} className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-4 flex items-center justify-between gap-2">
                  <Badge variant={c.health_status === 'healthy' ? 'success' : 'warning'}>{c.health_status}</Badge>
                  <select
                    value={c.cultivation_stage}
                    onChange={(e) => updateStage.mutate({ id: c.id, cultivation_stage: e.target.value })}
                    className="rounded-lg border border-forest-200 bg-earth-50 px-2.5 py-1 text-xs font-semibold text-forest-900"
                  >
                    <option value="seedling">Seedling</option>
                    <option value="vegetative">Vegetative</option>
                    <option value="tillering">Tillering</option>
                    <option value="flowering">Flowering</option>
                    <option value="fruiting">Fruiting</option>
                    <option value="harvest_ready">Harvest Ready</option>
                  </select>
                </div>
                {c.activities_notes && <p className="mt-3 text-xs text-forest-700">{c.activities_notes}</p>}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
