import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Activity, Download, ShieldCheck, Users } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { downloadCsv } from '../lib/export';
import { Badge, DataSourceBanner, LoadingState, PageHeader, StatCard } from '../components/ui/Common';

export function AdminDashboard() {
  const qc = useQueryClient();
  const [regionFilter, setRegionFilter] = useState('');
  const [cropFilter, setCropFilter] = useState('');

  const { data: analytics, isLoading } = useQuery({
    queryKey: ['admin-analytics', regionFilter, cropFilter],
    queryFn: () => {
      const p = new URLSearchParams();
      if (regionFilter) p.set('region', regionFilter);
      if (cropFilter) p.set('crop', cropFilter);
      return apiRequest<any>(`/api/admin/analytics?${p.toString()}`);
    },
  });
  const { data: users = [] } = useQuery({ queryKey: ['admin-users'], queryFn: () => apiRequest<any[]>('/api/admin/users') });
  const { data: logs = [] } = useQuery({ queryKey: ['admin-activity'], queryFn: () => apiRequest<any[]>('/api/admin/activity') });

  const updateUser = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: any }) =>
      apiRequest(`/api/admin/users/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-users'] });
      qc.invalidateQueries({ queryKey: ['admin-analytics'] });
      qc.invalidateQueries({ queryKey: ['admin-activity'] });
    },
  });

  if (isLoading) return <LoadingState message="Loading Admin Command Centre..." />;

  const kpis = analytics?.kpis || {};

  return (
    <div>
      <PageHeader
        title="Administrator Command Centre"
        subtitle="Ecosystem KPIs, user & role governance, integration health, and audit trails."
        actions={
          <button onClick={() => downloadCsv('agrisphere-admin-users.csv', users)} className="agri-btn-secondary">
            <Download className="h-4 w-4" /> Export Users CSV
          </button>
        }
      />

      <DataSourceBanner isDemo={true} source={analytics?.data_note || 'Seeded demonstration accounts clearly tagged'} />

      <div className="agri-card mb-6 flex flex-wrap gap-3 p-4">
        <input value={regionFilter} onChange={(e) => setRegionFilter(e.target.value)} placeholder="Filter analytics by region..." className="agri-input w-56 py-2 text-xs" />
        <input value={cropFilter} onChange={(e) => setCropFilter(e.target.value)} placeholder="Filter analytics by crop..." className="agri-input w-56 py-2 text-xs" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Total Users" value={kpis.total_users ?? 0} hint={`${kpis.demo_users ?? 0} demo accounts`} icon={<Users className="h-5 w-5" />} />
        <StatCard label="Active Farms" value={kpis.active_farms ?? 0} hint={`${kpis.total_farmers ?? 0} farmers`} />
        <StatCard label="Disease Scans" value={kpis.crop_analysis_requests ?? 0} hint={`${kpis.pending_expert_reviews ?? 0} pending review`} tone="amber" />
        <StatCard label="Listings & Orders" value={`${kpis.marketplace_listings ?? 0} / ${kpis.total_orders ?? 0}`} tone="earth" />
        <StatCard label="Ecosystem Stock" value={`${kpis.total_inventory_kg ?? 0} kg`} icon={<Activity className="h-5 w-5" />} tone="sky" />
      </div>

      {/* Integration Status & Charts */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="agri-card p-5 lg:col-span-6">
          <h3 className="mb-3 flex items-center gap-2 font-display text-base font-bold text-forest-950">
            <ShieldCheck className="h-4 w-4 text-forest-700" /> External Integration & Environment Health
          </h3>
          <div className="space-y-2.5">
            {(analytics?.integrations || []).map((intg: any) => (
              <div key={intg.key} className="rounded-xl border border-forest-100 bg-earth-50 p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-forest-950">{intg.name}</span>
                  <Badge variant={intg.configured ? 'success' : 'warning'}>{intg.mode}</Badge>
                </div>
                <p className="mt-1 text-forest-700">{intg.details}</p>
                {!intg.configured && <p className="mt-1 text-[11px] text-amber-800">Setup: {intg.docs_hint}</p>}
              </div>
            ))}
          </div>
        </div>

        <div className="agri-card p-5 lg:col-span-6">
          <h3 className="mb-3 font-display text-base font-bold text-forest-950">Order Lifecycle & Crop Distribution</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.order_status_breakdown || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#dcece2" />
                <XAxis dataKey="status" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" name="Orders" fill="#256746" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* User & Role Management */}
      <div className="mt-6 agri-card overflow-hidden p-5">
        <h3 className="mb-3 font-display text-base font-bold text-forest-950">User & Role Governance</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-forest-50 text-forest-800">
              <tr>
                <th className="px-3 py-2.5">Name</th>
                <th className="px-3 py-2.5">Email</th>
                <th className="px-3 py-2.5">Role</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-forest-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-3 py-2 font-semibold">{u.full_name} {u.is_demo && <Badge variant="demo">Demo</Badge>}</td>
                  <td className="px-3 py-2">{u.email}</td>
                  <td className="px-3 py-2">
                    <select
                      value={u.role}
                      onChange={(e) => updateUser.mutate({ id: u.id, payload: { role: e.target.value } })}
                      className="rounded-lg border border-forest-200 bg-white px-2 py-1 text-xs"
                    >
                      <option value="farmer">farmer</option>
                      <option value="expert">expert</option>
                      <option value="buyer">buyer</option>
                      <option value="admin">admin</option>
                    </select>
                  </td>
                  <td className="px-3 py-2">
                    <Badge variant={u.is_active ? 'success' : 'danger'}>{u.is_active ? 'Active' : 'Suspended'}</Badge>
                  </td>
                  <td className="px-3 py-2">
                    <button
                      onClick={() => updateUser.mutate({ id: u.id, payload: { is_active: !u.is_active } })}
                      className="text-xs font-semibold text-forest-700 underline"
                    >
                      {u.is_active ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Activity Audit Logs */}
      <div className="mt-6 agri-card p-5">
        <h3 className="mb-3 font-display text-base font-bold text-forest-950">Platform Activity & Audit Logs</h3>
        <div className="max-h-60 space-y-2 overflow-y-auto text-xs">
          {logs.map((l: any) => (
            <div key={l.id} className="flex items-center justify-between rounded-lg bg-earth-50 px-3 py-2">
              <span>
                <strong className="text-forest-900">{l.action}</strong> • {l.entity_type} #{l.entity_id}
              </span>
              <span className="text-forest-500">{new Date(l.created_at).toLocaleString()}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
