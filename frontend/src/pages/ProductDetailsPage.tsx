import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, MapPin, ShoppingBag } from 'lucide-react';
import { apiRequest, resolveMediaUrl } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { formatCurrency } from '../lib/export';
import { Badge, ErrorBanner, LoadingState } from '../components/ui/Common';

export function ProductDetailsPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: product, isLoading } = useQuery({
    queryKey: ['product', id],
    queryFn: () => apiRequest<any>(`/api/products/${id}`),
  });

  const [qty, setQty] = useState('50');
  const [address, setAddress] = useState(user?.location || 'Chennai Retail Cold Hub');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  const orderMutation = useMutation({
    mutationFn: () =>
      apiRequest('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          product_id: Number(id),
          quantity_kg: parseFloat(qty) || 0,
          delivery_address: address,
          buyer_notes: notes,
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['orders'] });
      qc.invalidateQueries({ queryKey: ['products'] });
      navigate('/orders');
    },
    onError: (err: any) => setError(err.message),
  });

  if (isLoading) return <LoadingState message="Loading product details..." />;
  if (!product) return null;

  const canOrder = user && (user.role === 'buyer' || user.role === 'admin');
  const estTotal = (parseFloat(qty) || 0) * product.price_per_kg;

  const handleOrder = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    orderMutation.mutate();
  };

  return (
    <div>
      <Link to="/marketplace" className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-forest-700 hover:underline">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Marketplace
      </Link>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="agri-card overflow-hidden lg:col-span-7">
          <div className="h-72 bg-forest-100">
            {product.image_url ? (
              <img src={resolveMediaUrl(product.image_url)} alt={product.title} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full items-center justify-center text-forest-500"><ShoppingBag className="h-14 w-14" /></div>
            )}
          </div>
          <div className="p-6">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="success">{product.category}</Badge>
              <Badge variant="neutral">{product.quality_grade}</Badge>
              {product.is_demo && <Badge variant="demo">Demo Listing</Badge>}
            </div>
            <h1 className="mt-3 font-display text-2xl font-bold text-forest-950">{product.title}</h1>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-forest-600">
              <MapPin className="h-4 w-4" /> {product.location} • Seller: {product.farmer_name}
            </p>
            <p className="mt-4 text-sm leading-relaxed text-forest-800">{product.description || 'Direct farm-gate produce lot managed via AgriSphere inventory.'}</p>

            <div className="mt-6 grid grid-cols-3 gap-3 rounded-2xl bg-earth-50 p-4 text-center">
              <div>
                <p className="text-xs text-forest-600">Price / kg</p>
                <p className="font-display text-lg font-bold text-forest-950">{formatCurrency(product.price_per_kg, product.currency)}</p>
              </div>
              <div>
                <p className="text-xs text-forest-600">Available</p>
                <p className="font-display text-lg font-bold text-forest-950">{product.available_quantity_kg} kg</p>
              </div>
              <div>
                <p className="text-xs text-forest-600">Min Order</p>
                <p className="font-display text-lg font-bold text-forest-950">{product.min_order_kg} kg</p>
              </div>
            </div>
          </div>
        </div>

        <div className="agri-card h-fit p-6 lg:col-span-5">
          <h2 className="font-display text-lg font-bold text-forest-950">Submit Purchase Request</h2>
          <p className="mt-1 text-xs text-forest-600">Prototype marketplace order flow — no external payment charge processed.</p>
          <div className="mt-3"><ErrorBanner message={error} /></div>

          {!user ? (
            <div className="mt-4 rounded-xl bg-earth-50 p-4 text-xs text-forest-800">
              Please <Link to="/login" className="font-bold underline">sign in as a Buyer</Link> to submit purchase requests.
            </div>
          ) : !canOrder ? (
            <div className="mt-4 rounded-xl bg-amber-50 p-4 text-xs text-amber-900">
              You are signed in as <strong>{user.role}</strong>. Switch to a Buyer account to place orders.
            </div>
          ) : (
            <form onSubmit={handleOrder} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-forest-800">Order Quantity (kg)</label>
                <input
                  type="number"
                  min={product.min_order_kg}
                  max={product.available_quantity_kg}
                  required
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                  className="agri-input"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-forest-800">Delivery Destination</label>
                <input required value={address} onChange={(e) => setAddress(e.target.value)} className="agri-input" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-forest-800">Packaging / Logistics Notes</label>
                <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="agri-input" placeholder="Crate size, preferred delivery window..." />
              </div>
              <div className="flex items-center justify-between rounded-xl bg-forest-50 px-4 py-3 text-sm">
                <span className="font-semibold text-forest-800">Estimated Total</span>
                <span className="font-display text-lg font-extrabold text-forest-950">{formatCurrency(estTotal, product.currency)}</span>
              </div>
              <button type="submit" disabled={orderMutation.isPending || product.available_quantity_kg <= 0} className="agri-btn-primary w-full py-3">
                <CheckCircle2 className="h-4 w-4" />
                {orderMutation.isPending ? 'Submitting Request...' : 'Submit Purchase Request'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
