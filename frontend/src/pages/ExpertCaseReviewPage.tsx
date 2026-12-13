import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { apiRequest, resolveMediaUrl } from '../lib/api';
import { Badge, ErrorBanner, LoadingState, PageHeader } from '../components/ui/Common';

export function ExpertCaseReviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: cases = [], isLoading } = useQuery({ queryKey: ['expert-cases'], queryFn: () => apiRequest<any[]>('/api/expert/cases') });
  const activeCase = cases.find((c) => String(c.id) === String(id)) || cases[0] || null;

  const [status, setStatus] = useState<'reviewed' | 'resolved' | 'needs_more_info'>('reviewed');
  const [diagnosis, setDiagnosis] = useState('');
  const [recommendations, setRecommendations] = useState('');
  const [responseToFarmer, setResponseToFarmer] = useState('');
  const [error, setError] = useState('');

  const submitReview = useMutation({
    mutationFn: () =>
      apiRequest(`/api/expert/cases/${activeCase.id}/review`, {
        method: 'POST',
        body: JSON.stringify({
          status,
          expert_diagnosis: diagnosis,
          recommendations,
          response_to_farmer: responseToFarmer,
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['expert-cases'] });
      qc.invalidateQueries({ queryKey: ['expert-trends'] });
      setDiagnosis('');
      setRecommendations('');
      setResponseToFarmer('');
    },
    onError: (err: any) => setError(err.message),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    submitReview.mutate();
  };

  if (isLoading) return <LoadingState message="Loading case review workspace..." />;

  return (
    <div>
      <PageHeader title="Expert Case Review Workspace" subtitle="Inspect farmer leaf uploads, AI output, and publish verified recommendations." />
      <ErrorBanner message={error} />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="agri-card space-y-2 p-4 lg:col-span-4">
          <p className="text-xs font-bold uppercase tracking-wider text-forest-700">All Cases ({cases.length})</p>
          {cases.map((c) => (
            <button
              key={c.id}
              onClick={() => navigate(`/expert/cases/${c.id}`)}
              className={`flex w-full items-center justify-between rounded-xl border p-2.5 text-left text-xs ${
                activeCase?.id === c.id ? 'border-forest-700 bg-forest-50' : 'border-forest-100 hover:bg-earth-50'
              }`}
            >
              <div>
                <p className="font-bold text-forest-950">#{c.id} • {c.crop_type}</p>
                <p className="truncate text-[11px] text-forest-600">{c.farmer_name}</p>
              </div>
              <Badge variant={c.expert_status === 'pending' ? 'warning' : 'success'}>{c.expert_status}</Badge>
            </button>
          ))}
        </div>

        <div className="lg:col-span-8">
          {activeCase && (
            <div className="agri-card p-6">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-forest-100 pb-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-forest-950">Case #{activeCase.id}: {activeCase.crop_type}</h2>
                  <p className="text-xs text-forest-600">Submitted by {activeCase.farmer_name} • {activeCase.source_label}</p>
                </div>
                <Badge variant={activeCase.expert_status === 'pending' ? 'warning' : 'success'}>{activeCase.expert_status}</Badge>
              </div>

              <div className="mt-4 grid gap-5 sm:grid-cols-2">
                <img src={resolveMediaUrl(activeCase.image_url)} alt="" className="h-56 w-full rounded-2xl border border-forest-100 object-cover" />
                <div className="space-y-2 text-xs">
                  <p className="font-bold text-forest-950">AI Assessment: {activeCase.predicted_condition}</p>
                  <p className="text-forest-600">{activeCase.confidence_note}</p>
                  <p className="pt-2 font-bold text-forest-800">Visual Indicators:</p>
                  <ul className="list-disc pl-4 text-forest-700">
                    {(activeCase.visual_indicators || []).map((v: string, i: number) => <li key={i}>{v}</li>)}
                  </ul>
                  {activeCase.notes && <p className="pt-2 italic text-forest-700">Farmer Notes: {activeCase.notes}</p>}
                </div>
              </div>

              <form onSubmit={handleSubmit} className="mt-6 space-y-3 border-t border-forest-100 pt-5">
                <h3 className="font-display text-base font-bold text-forest-950">Add Expert Diagnosis & Recommendations</h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-forest-800">Case Status</label>
                    <select value={status} onChange={(e) => setStatus(e.target.value as any)} className="agri-input">
                      <option value="reviewed">Reviewed</option>
                      <option value="resolved">Resolved</option>
                      <option value="needs_more_info">Needs More Info</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-forest-800">Expert Diagnosis</label>
                    <input required value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} placeholder="e.g., Early Blight (Confirm)" className="agri-input" />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-forest-800">Agronomic Recommendations</label>
                  <textarea required rows={3} value={recommendations} onChange={(e) => setRecommendations(e.target.value)} className="agri-input" placeholder="Sanitation, irrigation, approved treatment protocol..." />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-forest-800">Direct Message to Farmer</label>
                  <input value={responseToFarmer} onChange={(e) => setResponseToFarmer(e.target.value)} className="agri-input" placeholder="Follow-up steps..." />
                </div>
                <button type="submit" disabled={submitReview.isPending} className="agri-btn-primary">
                  <CheckCircle2 className="h-4 w-4" /> Publish Expert Review
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
