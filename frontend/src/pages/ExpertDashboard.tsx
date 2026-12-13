import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CheckCircle2, Clock, Microscope } from 'lucide-react';
import { apiRequest, resolveMediaUrl } from '../lib/api';
import { Badge, LoadingState, PageHeader, StatCard } from '../components/ui/Common';

export function ExpertDashboard() {
  const { data: cases = [], isLoading } = useQuery({ queryKey: ['expert-cases'], queryFn: () => apiRequest<any[]>('/api/expert/cases') });
  const { data: trends } = useQuery({ queryKey: ['expert-trends'], queryFn: () => apiRequest<any>('/api/expert/trends') });

  if (isLoading) return <LoadingState message="Loading expert pathology queue..." />;

  return (
    <div>
      <PageHeader
        title="Agricultural Expert Dashboard"
        subtitle="Review AI-screened crop disease cases, verify leaf symptoms, and publish agronomic guidance."
        actions={
          <Link to="/expert/cases" className="agri-btn-primary">
            <Microscope className="h-4 w-4" /> Open Case Queue
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Total Submitted Cases" value={trends?.total_cases ?? cases.length} icon={<Microscope className="h-5 w-5" />} />
        <StatCard label="Pending Review" value={trends?.pending_cases ?? 0} icon={<Clock className="h-5 w-5" />} tone="amber" />
        <StatCard label="Reviewed / Resolved" value={trends?.reviewed_cases ?? 0} icon={<CheckCircle2 className="h-5 w-5" />} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="agri-card p-5 lg:col-span-5">
          <h3 className="mb-3 font-display text-base font-bold text-forest-950">Cases by Crop Type</h3>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trends?.by_crop || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#dcece2" />
                <XAxis dataKey="crop" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#1d5238" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="agri-card p-5 lg:col-span-7">
          <h3 className="mb-3 font-display text-base font-bold text-forest-950">Priority Cases</h3>
          <div className="space-y-3">
            {cases.slice(0, 5).map((c) => (
              <Link key={c.id} to={`/expert/cases/${c.id}`} className="flex items-center justify-between gap-3 rounded-xl border border-forest-100 p-3 hover:bg-earth-50">
                <div className="flex items-center gap-3">
                  <img src={resolveMediaUrl(c.image_url)} alt="" className="h-12 w-12 rounded-lg object-cover" />
                  <div>
                    <p className="text-sm font-bold text-forest-950">{c.crop_type} — {c.predicted_condition}</p>
                    <p className="text-xs text-forest-600">Farmer: {c.farmer_name}</p>
                  </div>
                </div>
                <Badge variant={c.expert_status === 'pending' ? 'warning' : 'success'}>{c.expert_status}</Badge>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
