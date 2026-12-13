import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { MapPin, Plus, Search, ShoppingBag } from 'lucide-react';
import { apiRequest, resolveMediaUrl } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { formatCurrency } from '../lib/export';
import { Badge, EmptyState, ErrorBanner, LoadingState, PageHeader } from '../components/ui/Common';

export function MarketplacePage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [crop, setCrop] = useState('');
  const [location, setLocation] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [error, setError] = useState('');

  const { data: products = [], isLoading } = useQuery({
    queryKey: ['products', crop, location, maxPrice],
    queryFn: () => {
      const p = new URLSearchParams();
      if (crop) p.set('crop', crop);
      if (location) p.set('location', location);
      if (maxPrice) p.set('max_price', maxPrice);
      return apiRequest<any[]>(`/api/products?${p.toString()}`);
    },
  });

  const { data: inventory = [] } = useQuery({
    queryKey: ['inventory'],
    queryFn: () => apiRequest<any[]>('/api/inventory'),
    enabled: user?.role === 'farmer' || user?.role === 'admin',
  });

  const [form, setForm] = useState({
    inventory_item_id: '',
    title: '',
    crop_name: 'Tomato',
    category: 'Vegetables',
    description: '',
    available_quantity_kg: '250',
    min_order_kg: '25',
    price_per_kg: '30',
    location: user?.location || 'Coimbatore, Tamil Nadu',
    quality_grade: 'Grade A',
    image_url: '',
  });

  const createListing = useMutation({
    mutationFn: (payload: any) => apiRequest('/api/products', { method: 'POST', body: JSON.stringify(payload) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['products'] });
      setShowCreate(false);
      setForm({ ...form, title: '', description: '' });
    },
    onError: (err: any) => setError(err.message),
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    createListing.mutate({
      ...form,
      inventory_item_id: form.inventory_item_id ? Number(form.inventory_item_id) : null,
      available_quantity_kg: parseFloat(form.available_quantity_kg) || 100,
      min_order_kg: parseFloat(form.min_order_kg) || 10,
      price_per_kg: parseFloat(form.price_per_kg) || 25,
    });
  };

  if (isLoading) return <LoadingState message="Loading AgriSphere marketplace..." />;

  return (
    <div>
      <PageHeader
        title="Farmer-to-Buyer Marketplace"
        subtitle="Direct harvest procurement with transparent grading, live inventory links, and zero middleman friction."
        actions={
          (user?.role === 'farmer' || user?.role === 'admin') && (
            <button onClick={() => setShowCreate(!showCreate)} className="agri-btn-primary">
              <Plus className="h-4 w-4" /> {showCreate ? 'Close Form' : 'Publish Produce Listing'}
            </button>
          )
        }
      />
      <ErrorBanner message={error} />

      {showCreate && (
        <form onSubmit={handleCreate} className="agri-card mb-6 grid gap-4 p-5 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-forest-800">Listing Title</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Fresh Grade-A Tomatoes" className="agri-input" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-forest-800">Crop Name</label>
            <input required value={form.crop_name} onChange={(e) => setForm({ ...form, crop_name: e.target.value })} className="agri-input" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-forest-800">Link Inventory Lot</label>
            <select value={form.inventory_item_id} onChange={(e) => setForm({ ...form, inventory_item_id: e.target.value })} className="agri-input">
              <option value="">Standalone Listing</option>
              {inventory.map((inv) => (
                <option key={inv.id} value={inv.id}>{inv.crop_name} ({inv.available_kg} kg avail)</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-forest-800">Available Qty (kg)</label>
            <input type="number" required value={form.available_quantity_kg} onChange={(e) => setForm({ ...form, available_quantity_kg: e.target.value })} className="agri-input" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-forest-800">Price per kg (INR)</label>
            <input type="number" required value={form.price_per_kg} onChange={(e) => setForm({ ...form, price_per_kg: e.target.value })} className="agri-input" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-forest-800">Origin Location</label>
            <input required value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="agri-input" />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-forest-800">Description</label>
            <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Harvest quality, packaging, pickup details" className="agri-input" />
          </div>
          <div className="flex items-end">
            <button type="submit" disabled={createListing.isPending} className="agri-btn-primary w-full">
              Publish Listing
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter */}
      <div className="agri-card mb-6 grid gap-3 p-4 sm:grid-cols-3">
        <div className="relative">
          <Search className="absolute left-3 top-3 h-4 w-4 text-forest-400" />
          <input value={crop} onChange={(e) => setCrop(e.target.value)} placeholder="Search crop or title..." className="agri-input pl-9 text-xs" />
        </div>
        <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Filter by location..." className="agri-input text-xs" />
        <input type="number" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} placeholder="Max price per kg (₹)..." className="agri-input text-xs" />
      </div>

      {products.length === 0 ? (
        <EmptyState title="No matching listings" description="Adjust your filters or publish a new harvest lot." />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((p) => (
            <Link key={p.id} to={`/marketplace/${p.id}`} className="agri-card group overflow-hidden">
              <div className="relative h-44 bg-forest-100">
                {p.image_url ? (
                  <img src={resolveMediaUrl(p.image_url)} alt={p.title} className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
                ) : (
                  <div className="flex h-full items-center justify-center text-forest-500">
                    <ShoppingBag className="h-10 w-10" />
                  </div>
                )}
                <div className="absolute left-3 top-3 flex gap-1.5">
                  <Badge variant="success">{p.category}</Badge>
                  {p.is_demo && <Badge variant="demo">Demo</Badge>}
                </div>
              </div>
              <div className="p-5">
                <h3 className="font-display text-base font-bold text-forest-950 group-hover:text-forest-700">{p.title}</h3>
                <p className="mt-1 flex items-center gap-1 text-xs text-forest-600">
                  <MapPin className="h-3.5 w-3.5" /> {p.location} • {p.farmer_name}
                </p>
                <div className="mt-4 flex items-center justify-between border-t border-forest-100 pt-3">
                  <div>
                    <p className="font-display text-lg font-extrabold text-forest-900">{formatCurrency(p.price_per_kg, p.currency)}/kg</p>
                    <p className="text-[11px] text-forest-600">Min order: {p.min_order_kg} kg</p>
                  </div>
                  <Badge variant={p.available_quantity_kg > 0 ? 'info' : 'danger'}>
                    {p.available_quantity_kg} kg left
                  </Badge>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
