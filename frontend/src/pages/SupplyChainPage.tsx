import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Clock, Truck } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { SupplyChainMap } from '../components/SupplyChainMap';
import { Badge, DataSourceBanner, LoadingState, PageHeader, StatCard } from '../components/ui/Common';

export function SupplyChainPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['supply-chain'],
    queryFn: () => apiRequest<any>('/api/supply-chain/tracking'),
  });

  if (isLoading) return <LoadingState message="Loading supply-chain telemetry..." />;

  const shipments = data?.shipments || [];
  const analytics = data?.analytics || {};

  return (
    <div>
      <PageHeader
        title="Supply Chain & Logistics Tracking"
        subtitle="Timeline-based order traceability, corridor mapping, and delivery milestone alerts."
      />
      <DataSourceBanner isDemo={true} source={data?.tracking_note || 'Simulated carrier milestones clearly marked'} />

      <div className="grid gap-4 sm:grid-cols-4">
        <StatCard label="Total Tracked Orders" value={analytics.total_orders ?? 0} icon={<Truck className="h-5 w-5" />} />
        <StatCard label="In Transit" value={analytics.in_transit ?? 0} tone="amber" />
        <StatCard label="Delivered" value={analytics.delivered ?? 0} icon={<CheckCircle2 className="h-5 w-5" />} />
        <StatCard label="Delayed Alerts" value={analytics.delayed ?? 0} icon={<Clock className="h-5 w-5" />} tone="earth" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <SupplyChainMap shipments={shipments} />
        </div>

        <div className="space-y-4 lg:col-span-6">
          {shipments.map((s: any) => (
            <div key={s.id} className="agri-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-display text-base font-bold text-forest-950">
                    {s.order_code} — {s.crop_name} ({s.quantity_kg} kg)
                  </p>
                  <p className="text-xs text-forest-600">
                    {s.origin_location} → {s.destination_location}
                  </p>
                </div>
                <Badge variant={s.status === 'Delivered' ? 'success' : s.is_delayed ? 'danger' : 'info'}>
                  {s.status}
                </Badge>
              </div>

              <div className="mt-4 space-y-2.5 border-l-2 border-forest-200 pl-4">
                {(s.events || []).map((ev: any) => (
                  <div key={ev.id} className="relative text-xs">
                    <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-forest-700" />
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-forest-950">{ev.status}</span>
                      <span className="text-forest-500">• {ev.location}</span>
                      {ev.is_simulated && <Badge variant="demo">Simulated Event</Badge>}
                    </div>
                    <p className="text-forest-700">{ev.description}</p>
                    <p className="text-[10px] text-forest-400">{new Date(ev.created_at).toLocaleString()}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
