import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Microscope, Send, UploadCloud } from 'lucide-react';
import { apiRequest, resolveMediaUrl } from '../lib/api';
import { downloadTextReport } from '../lib/export';
import { Badge, DataSourceBanner, EmptyState, ErrorBanner, LoadingState, PageHeader } from '../components/ui/Common';

export function DiseaseDetectionPage() {
  const qc = useQueryClient();
  const { data: farms = [] } = useQuery({ queryKey: ['farms'], queryFn: () => apiRequest<any[]>('/api/farms') });
  const { data: analyses = [], isLoading } = useQuery({ queryKey: ['crop-analysis'], queryFn: () => apiRequest<any[]>('/api/crop-analysis') });

  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string>('');
  const [cropType, setCropType] = useState('Tomato');
  const [farmId, setFarmId] = useState('');
  const [notes, setNotes] = useState('');
  const [requestExpert, setRequestExpert] = useState(true);
  const [selected, setSelected] = useState<any | null>(null);
  const [error, setError] = useState('');

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError('');
    const f = e.target.files?.[0];
    if (!f) return;
    if (!['image/jpeg', 'image/jpg', 'image/png'].includes(f.type)) {
      setError('Unsupported format. Please select a JPG, JPEG, or PNG leaf image.');
      return;
    }
    if (f.size > 8 * 1024 * 1024) {
      setError('Image exceeds 8 MB size limit.');
      return;
    }
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  const analyzeMutation = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error('Please upload a leaf image first.');
      const fd = new FormData();
      fd.append('image', file);
      fd.append('crop_type', cropType);
      if (farmId) fd.append('farm_id', farmId);
      fd.append('notes', notes);
      fd.append('request_expert_review', String(requestExpert));
      return apiRequest<any>('/api/crop-analysis', { method: 'POST', body: fd });
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['crop-analysis'] });
      setSelected(res);
      setFile(null);
      setPreview('');
      setNotes('');
    },
    onError: (err: any) => setError(err.message),
  });

  const escalateMutation = useMutation({
    mutationFn: (id: number) => apiRequest(`/api/crop-analysis/${id}/request-expert`, { method: 'POST' }),
    onSuccess: (updated) => {
      qc.invalidateQueries({ queryKey: ['crop-analysis'] });
      setSelected(updated);
    },
  });

  const activeCase = selected || analyses[0] || null;

  const downloadReport = (item: any) => {
    const txt = [
      'AGRISPHERE CROP DISEASE ANALYSIS REPORT',
      `Case ID: #${item.id}`,
      `Date: ${item.created_at}`,
      `Crop Type: ${item.crop_type}`,
      `Predicted Condition: ${item.predicted_condition}`,
      `Confidence: ${item.confidence !== null ? `${Math.round(item.confidence * 100)}%` : 'Not available / Demonstration'}`,
      `Mode / Source: ${item.source_label}`,
      '',
      'Observed Visual Indicators:',
      ...(item.visual_indicators || []).map((v: string) => `- ${v}`),
      '',
      'Recommended Next Steps:',
      ...(item.recommendations || []).map((r: string) => `- ${r}`),
      '',
      `Expert Review Status: ${item.expert_status}`,
    ].join('\n');
    downloadTextReport(`agrisphere-crop-analysis-${item.id}.txt`, txt);
  };

  if (isLoading) return <LoadingState message="Loading crop disease analyses..." />;

  return (
    <div>
      <PageHeader
        title="AI Crop Disease Detection"
        subtitle="Upload JPG/JPEG/PNG leaf photos for automated pathology screening, symptom breakdown, and expert review."
      />
      <DataSourceBanner
        isDemo={!activeCase || activeCase.analysis_mode !== 'live_ai'}
        source={activeCase?.source_label || 'Configure AI_API_KEY in backend for live Gemini Vision analysis'}
      />
      <ErrorBanner message={error} />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Upload Form */}
        <div className="agri-card h-fit space-y-4 p-5 lg:col-span-5">
          <h3 className="font-display text-base font-bold text-forest-950">Upload Crop Leaf Image</h3>

          <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-forest-200 bg-earth-50 p-6 text-center transition hover:border-forest-500">
            {preview ? (
              <img src={preview} alt="Leaf preview" className="max-h-48 rounded-xl object-contain" />
            ) : (
              <>
                <UploadCloud className="h-9 w-9 text-forest-600" />
                <p className="mt-2 text-sm font-semibold text-forest-900">Click to select JPG / PNG leaf photo</p>
                <p className="mt-1 text-xs text-forest-500">Max 8 MB • Clear daylight close-up recommended</p>
              </>
            )}
            <input type="file" accept=".jpg,.jpeg,.png,image/jpeg,image/png" onChange={handleFileChange} className="hidden" />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest-800">Crop Type</label>
              <input value={cropType} onChange={(e) => setCropType(e.target.value)} placeholder="e.g., Tomato, Rice" className="agri-input" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-forest-800">Farm (Optional)</label>
              <select value={farmId} onChange={(e) => setFarmId(e.target.value)} className="agri-input">
                <option value="">All / Unassigned</option>
                {farms.map((f) => (
                  <option key={f.id} value={f.id}>{f.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-forest-800">Field Observations</label>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="agri-input" placeholder="When spots appeared, affected leaves..." />
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-forest-800">
            <input type="checkbox" checked={requestExpert} onChange={(e) => setRequestExpert(e.target.checked)} className="rounded border-forest-300" />
            Automatically queue for Agricultural Expert review
          </label>

          <button
            type="button"
            disabled={!file || analyzeMutation.isPending}
            onClick={() => analyzeMutation.mutate()}
            className="agri-btn-primary w-full"
          >
            <Microscope className="h-4 w-4" />
            {analyzeMutation.isPending ? 'Analysing Leaf Image...' : 'Run Crop Analysis'}
          </button>
        </div>

        {/* Active Result */}
        <div className="space-y-6 lg:col-span-7">
          {!activeCase ? (
            <EmptyState title="No crop analysis selected" description="Upload a crop leaf image on the left to view predicted condition, visual indicators, and expert status." />
          ) : (
            <div className="agri-card p-6">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-forest-100 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge variant={activeCase.analysis_mode === 'live_ai' ? 'success' : 'demo'}>
                      {activeCase.analysis_mode === 'live_ai' ? 'Live AI Vision' : 'Demonstration Mode'}
                    </Badge>
                    <Badge variant={activeCase.expert_status === 'reviewed' || activeCase.expert_status === 'resolved' ? 'success' : 'warning'}>
                      Expert: {activeCase.expert_status}
                    </Badge>
                  </div>
                  <h2 className="mt-2 font-display text-xl font-bold text-forest-950">{activeCase.predicted_condition}</h2>
                  <p className="text-xs text-forest-600">
                    Crop: {activeCase.crop_type} •{' '}
                    {activeCase.confidence !== null ? `Confidence: ${Math.round(activeCase.confidence * 100)}%` : activeCase.confidence_note}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => downloadReport(activeCase)} className="agri-btn-secondary py-2 text-xs">
                    <Download className="h-3.5 w-3.5" /> Report
                  </button>
                  {activeCase.expert_status === 'not_requested' && (
                    <button onClick={() => escalateMutation.mutate(activeCase.id)} className="agri-btn-primary py-2 text-xs">
                      <Send className="h-3.5 w-3.5" /> Request Expert
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-4 grid gap-5 sm:grid-cols-12">
                <div className="sm:col-span-4">
                  <img
                    src={resolveMediaUrl(activeCase.image_url)}
                    alt={activeCase.crop_type}
                    className="h-44 w-full rounded-2xl border border-forest-100 object-cover"
                  />
                </div>
                <div className="space-y-3 sm:col-span-8">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-forest-700">Observed Visual Indicators</p>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-forest-800">
                      {(activeCase.visual_indicators || []).map((ind: string, i: number) => (
                        <li key={i}>{ind}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-forest-700">Recommended Next Steps</p>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-forest-800">
                      {(activeCase.recommendations || []).map((rec: string, i: number) => (
                        <li key={i}>{rec}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              {activeCase.reviews?.length > 0 && (
                <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-900">Agricultural Expert Review</p>
                  {activeCase.reviews.map((rev: any) => (
                    <div key={rev.id} className="mt-2 text-xs text-emerald-950">
                      <p className="font-bold">{rev.expert_diagnosis}</p>
                      <p className="mt-1">{rev.recommendations}</p>
                      {rev.response_to_farmer && <p className="mt-1 italic">Note: {rev.response_to_farmer}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* History */}
          <div className="agri-card p-5">
            <h3 className="font-display text-base font-bold text-forest-950">Analysis History ({analyses.length})</h3>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              {analyses.map((a) => (
                <button
                  key={a.id}
                  onClick={() => setSelected(a)}
                  className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition ${
                    activeCase?.id === a.id ? 'border-forest-600 bg-forest-50' : 'border-forest-100 hover:bg-earth-50'
                  }`}
                >
                  <img src={resolveMediaUrl(a.image_url)} alt="" className="h-12 w-12 rounded-lg object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-forest-950">{a.crop_type}: {a.predicted_condition}</p>
                    <p className="text-[11px] text-forest-600">{new Date(a.created_at).toLocaleDateString()} • {a.expert_status}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
