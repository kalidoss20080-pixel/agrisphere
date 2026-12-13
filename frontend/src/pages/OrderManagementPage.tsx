import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Check, Truck, XCircle } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { formatCurrency } from '../lib/export';
import { Badge, EmptyState, ErrorBanner, LoadingState, PageHeader } from '../components/ui/Common';

const FARMER_FLOW = ['Requested', 'Accepted', 'Processing', 'Ready for Dispatch', 'Dispatched', 'Delivered'];

export function OrderManagementPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { data: orders = [], isLoading } = useQuery({ queryKey: ['orders'], queryFn: () => apiRequest<any[]>('/api/orders') });
  const [carrierInputs, setCarrierInputs] = useState<Record<number, string>>({});
  const [error, setError] = useState('');

  const updateStatus = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: any }) =>
      apiRequest(`/api/orders/${id}/status`, { method: 'PUT', body: JSON.stringify(payload) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['orders'] });
      qc.invalidateQueries({ queryKey: ['inventory'] });
      qc.invalidateQueries({ queryKey: ['products'] });
    },
    onError: (err: any) => setError(err.message),
  });

  if (isLoading) return <LoadingState message="Loading orders..." />;

  return (
    <div>
      <PageHeader
        title="Order Management"
        subtitle="Manage the 7-stage agricultural order lifecycle with transactional inventory updates."
        actions={
          <Link to="/supply-chain" className="agri-btn-secondary">
            <Truck className="h-4 w-4" /> Supply Chain Timeline
          </Link>
        }
      />
      <ErrorBanner message={error} />

      {orders.length === 0 ? (
        <EmptyState title="No orders yet" description="Orders submitted in the Marketplace will appear here for fulfillment and tracking." />
      ) : (
        <div className="space-y-4">
          {orders.map((o) => {
            const currentIdx = FARMER_FLOW.indexOf(o.status);
            const nextStatus = currentIdx >= 0 && currentIdx < FARMER_FLOW.length - 1 ? FARMER_FLOW[currentIdx + 1] : null;
            const isFarmerOwner = user?.role === 'farmer' || user?.role === 'admin';

            return (
              <div key={o.id} className="agri-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-base font-bold text-forest-950">{o.order_code}</span>
                      <Badge variant={o.status === 'Delivered' ? 'success' : o.status === 'Cancelled' ? 'danger' : o.status === 'Requested' ? 'warning' : 'info'}>
                        {o.status}
                      </Badge>
                      {o.is_demo && <Badge variant="demo">Demo</Badge>}
                    </div>
                    <p className="mt-1 text-sm font-semibold text-forest-900">{o.product_title} ({o.quantity_kg} kg)</p>
                    <p className="mt-0.5 text-xs text-forest-600">
                      Buyer: {o.buyer_name} • Farmer: {o.farmer_name} • Dest: {o.delivery_address}
                    </p>
                    {o.buyer_notes && <p className="mt-1 text-xs italic text-forest-700">Note: {o.buyer_notes}</p>}
                  </div>

                  <div className="text-right">
                    <p className="font-display text-xl font-bold text-forest-950">{formatCurrency(o.total_amount, o.currency)}</p>
                    <p className="text-xs text-forest-600">{formatCurrency(o.unit_price, o.currency)}/kg</p>
                    {o.tracking_number && <p className="mt-1 text-[11px] font-semibold text-forest-700">Tracking: {o.tracking_number}</p>}
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-forest-100 pt-3">
                  <div className="text-xs text-forest-600">
                    Est. Delivery: {o.estimated_delivery_date || 'TBD'} {o.dispatch_carrier ? `• Carrier: ${o.dispatch_carrier}` : ''}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {isFarmerOwner && nextStatus && o.status !== 'Cancelled' && (
                      <>
                        {nextStatus === 'Dispatched' && (
                          <input
                            placeholder="Carrier name (optional)"
                            value={carrierInputs[o.id] || ''}
                            onChange={(e) => setCarrierInputs({ ...carrierInputs, [o.id]: e.target.value })}
                            className="agri-input w-44 py-1.5 text-xs"
                          />
                        )}
                        <button
                          onClick={() =>
                            updateStatus.mutate({
                              id: o.id,
                              payload: {
                                status: nextStatus,
                                dispatch_carrier: carrierInputs[o.id] || undefined,
                              },
                            })
                          }
                          className="agri-btn-primary py-1.5 text-xs"
                        >
                          <Check className="h-3.5 w-3.5" /> Move to {nextStatus}
                        </button>
                      </>
                    )}
                    {o.status === 'Requested' && (
                      <button
                        onClick={() => updateStatus.mutate({ id: o.id, payload: { status: 'Cancelled' } })}
                        className="agri-btn-secondary border-rose-200 py-1.5 text-xs text-rose-700 hover:bg-rose-50"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Cancel Order
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
