import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { PackageCheck, ShoppingBag, TrendingUp, Truck } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { formatCurrency } from '../lib/export';
import { Badge, LoadingState, PageHeader, StatCard } from '../components/ui/Common';

export function BuyerDashboard() {
  const { user } = useAuth();
  const { data: orders = [], isLoading } = useQuery({ queryKey: ['orders'], queryFn: () => apiRequest<any[]>('/api/orders') });
  const { data: products = [] } = useQuery({ queryKey: ['products'], queryFn: () => apiRequest<any[]>('/api/products') });

  if (isLoading) return <LoadingState message="Loading buyer procurement hub..." />;

  const totalSpend = orders.filter((o) => o.status !== 'Cancelled').reduce((sum, o) => sum + (o.total_amount || 0), 0);
  const inTransit = orders.filter((o) => o.status === 'Dispatched').length;

  return (
    <div>
      <PageHeader
        title={`Buyer Hub — ${user?.full_name || 'Buyer'}`}
        subtitle="Browse direct farm produce, manage purchase requests, and monitor cold-chain deliveries."
        actions={
          <Link to="/marketplace" className="agri-btn-primary">
            <ShoppingBag className="h-4 w-4" /> Browse Marketplace
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Available Listings" value={products.length} icon={<ShoppingBag className="h-5 w-5" />} />
        <StatCard label="My Orders" value={orders.length} icon={<PackageCheck className="h-5 w-5" />} tone="earth" />
        <StatCard label="In Transit" value={inTransit} icon={<Truck className="h-5 w-5" />} tone="amber" />
        <StatCard label="Procurement Value" value={formatCurrency(totalSpend, user?.currency)} icon={<TrendingUp className="h-5 w-5" />} tone="sky" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="agri-card p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-forest-950">Recent Purchase Orders</h3>
            <Link to="/orders" className="text-xs font-semibold text-forest-700 hover:underline">View All →</Link>
          </div>
          <div className="mt-4 space-y-3">
            {orders.slice(0, 5).map((o) => (
              <div key={o.id} className="flex items-center justify-between rounded-xl border border-forest-100 p-3 text-xs">
                <div>
                  <p className="font-bold text-forest-950">{o.order_code} • {o.crop_name}</p>
                  <p className="text-forest-600">{o.quantity_kg} kg • From {o.farmer_name}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold">{formatCurrency(o.total_amount, o.currency)}</p>
                  <Badge variant={o.status === 'Delivered' ? 'success' : 'info'}>{o.status}</Badge>
                </div>
              </div>
            ))}
            {orders.length === 0 && <p className="text-xs text-forest-600">No orders placed yet.</p>}
          </div>
        </div>

        <div className="agri-card p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-forest-950">Featured Fresh Produce Lots</h3>
            <Link to="/marketplace" className="text-xs font-semibold text-forest-700 hover:underline">Explore All →</Link>
          </div>
          <div className="mt-4 space-y-3">
            {products.slice(0, 4).map((p) => (
              <Link key={p.id} to={`/marketplace/${p.id}`} className="flex items-center justify-between rounded-xl border border-forest-100 p-3 text-xs hover:bg-earth-50">
                <div>
                  <p className="font-bold text-forest-950">{p.title}</p>
                  <p className="text-forest-600">{p.location} • {p.available_quantity_kg} kg available</p>
                </div>
                <span className="font-bold text-forest-800">{formatCurrency(p.price_per_kg, p.currency)}/kg</span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
