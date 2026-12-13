import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Boxes, Plus } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { apiRequest } from '../lib/api';
import { Badge, ErrorBanner, LoadingState, PageHeader, StatCard } from '../components/ui/Common';

export function InventoryPage() {
  const qc = useQueryClient();
  const { data: items = [], isLoading } = useQuery({ queryKey: ['inventory'], queryFn: () => apiRequest<any[]>('/api/inventory') });
  const { data: analytics } = useQuery({ queryKey: ['inv-analytics'], queryFn: () => apiRequest<any>('/api/inventory/analytics') });

  const [form, setForm] = useState({
    crop_name: 'Tomato',
    category: 'Vegetables',
    quantity_kg: '400',
    low_stock_threshold_kg: '80',
    storage_location: 'Cold Room #1',
    quality_grade: 'Grade A',
  });
  const [error, setError] = useState('');

  const addMutation = useMutation({
    mutationFn: (payload: any) => apiRequest('/api/inventory', { method: 'POST', body: JSON.stringify(payload) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['inventory'] });
      qc.invalidateQueries({ queryKey: ['inv-analytics'] });
    },
    onError: (err: any) => setError(err.message),
  });

  const adjustMutation = useMutation({
    mutationFn: ({ id, quantity_kg }: { id: number; quantity_kg: number }) =>
      apiRequest(`/api/inventory/${id}`, { method: 'PUT', body: JSON.stringify({ quantity_kg, reason: 'Quick Stock Adjustment' }) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['inventory'] });
      qc.invalidateQueries({ queryKey: ['inv-analytics'] });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    addMutation.mutate({
      ...form,
      quantity_kg: parseFloat(form.quantity_kg) || 0,
      low_stock_threshold_kg: parseFloat(form.low_stock_threshold_kg) || 50,
    });
  };

  if (isLoading) return <LoadingState message="Loading warehouse inventory..." />;

  return (
    <div>
      <PageHeader title="Smart Harvest Inventory" subtitle="Track harvested stock, reserved order quantities, low-stock alerts, and warehouse movements." />
      <ErrorBanner message={error} />

      <div className="grid gap-4 sm:grid-cols-4">
        <StatCard label="Total Stock" value={`${analytics?.total_stock_kg ?? 0} kg`} icon={<Boxes className="h-5 w-5" />} />
        <StatCard label="Available to Sell" value={`${analytics?.total_available_kg ?? 0} kg`} tone="earth" />
        <StatCard label="Reserved for Orders" value={`${analytics?.total_reserved_kg ?? 0} kg`} tone="sky" />
        <StatCard label="Low-Stock Alerts" value={analytics?.low_stock_count ?? 0} icon={<AlertTriangle className="h-5 w-5" />} tone="amber" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <form onSubmit={handleSubmit} className="agri-card h-fit space-y-3.5 p-5 lg:col-span-4">
          <h3 className="font-display text-base font-bold text-forest-950">Add Harvested Produce</h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest-800">Crop Name</label>
              <input required value={form.crop_name} onChange={(e) => setForm({ ...form, crop_name: e.target.value })} className="agri-input" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest-800">Category</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="agri-input">
                <option>Vegetables</option>
                <option>Grains</option>
                <option>Oilseeds</option>
                <option>Fruits</option>
                <option>Pulses</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest-800">Quantity (kg)</label>
              <input type="number" min="0" required value={form.quantity_kg} onChange={(e) => setForm({ ...form, quantity_kg: e.target.value })} className="agri-input" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest-800">Alert Threshold (kg)</label>
              <input type="number" min="0" value={form.low_stock_threshold_kg} onChange={(e) => setForm({ ...form, low_stock_threshold_kg: e.target.value })} className="agri-input" />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-forest-800">Storage Location</label>
            <input value={form.storage_location} onChange={(e) => setForm({ ...form, storage_location: e.target.value })} className="agri-input" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-forest-800">Quality Grade</label>
            <input value={form.quality_grade} onChange={(e) => setForm({ ...form, quality_grade: e.target.value })} className="agri-input" />
          </div>
          <button type="submit" disabled={addMutation.isPending} className="agri-btn-primary w-full">
            <Plus className="h-4 w-4" /> Record Stock
          </button>
        </form>

        <div className="space-y-6 lg:col-span-8">
          <div className="agri-card p-5">
            <h3 className="mb-3 font-display text-base font-bold text-forest-950">Available Inventory by Crop (kg)</h3>
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics?.crop_breakdown || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#dcece2" />
                  <XAxis dataKey="crop" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="available_kg" name="Available (kg)" fill="#256746" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="space-y-3">
            {items.map((item) => (
              <div key={item.id} className="agri-card p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="font-display text-base font-bold text-forest-950">{item.crop_name}</h4>
                      <Badge variant={item.is_low_stock ? 'danger' : 'success'}>
                        {item.is_low_stock ? 'Low Stock' : item.quality_grade}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-forest-600">{item.storage_location} • Category: {item.category}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-forest-950">{item.available_kg} kg avail</span>
                    <button
                      onClick={() => adjustMutation.mutate({ id: item.id, quantity_kg: item.quantity_kg + 50 })}
                      className="agri-btn-secondary py-1.5 text-xs"
                    >
                      +50 kg
                    </button>
                  </div>
                </div>
                {item.movements?.length > 0 && (
                  <div className="mt-3 border-t border-forest-100 pt-2.5 text-[11px] text-forest-600">
                    Latest movement: {item.movements[0].reason} ({item.movements[0].change_kg > 0 ? '+' : ''}{item.movements[0].change_kg} kg)
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
