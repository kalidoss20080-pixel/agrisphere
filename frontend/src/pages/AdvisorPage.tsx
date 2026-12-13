import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bot, MessageSquarePlus, Send, Sparkles } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { Badge, ErrorBanner, PageHeader } from '../components/ui/Common';

const SUGGESTED_QUESTIONS = [
  'Interpret my latest soil report and suggest organic balance steps.',
  'How should I adjust irrigation given the upcoming weather forecast?',
  'What field observations should I collect before requesting an expert review?',
  'When is the best time to list my harvest based on market trends?',
];

export function AdvisorPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { data: history = [] } = useQuery({ queryKey: ['advisor-history'], queryFn: () => apiRequest<any[]>('/api/advisor/history') });

  const [activeConvId, setActiveConvId] = useState<number | null>(null);
  const [question, setQuestion] = useState('');
  const [cropContext, setCropContext] = useState('Tomato');
  const [language, setLanguage] = useState<'en' | 'ta'>(user?.language === 'ta' ? 'ta' : 'en');
  const [error, setError] = useState('');

  const activeConv = history.find((c) => c.id === activeConvId) || history[0] || null;

  const chatMutation = useMutation({
    mutationFn: (qText: string) =>
      apiRequest<any>('/api/advisor/chat', {
        method: 'POST',
        body: JSON.stringify({
          conversation_id: activeConvId,
          question: qText,
          crop_context: cropContext,
          location_context: user?.location || 'Coimbatore, India',
          language,
        }),
      }),
    onSuccess: (res) => {
      setActiveConvId(res.conversation_id);
      setQuestion('');
      qc.invalidateQueries({ queryKey: ['advisor-history'] });
    },
    onError: (err: any) => setError(err.message),
  });

  const sendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;
    setError('');
    chatMutation.mutate(question.trim());
  };

  return (
    <div>
      <PageHeader
        title="AI Agricultural Advisor"
        subtitle="Context-aware assistant linked to your crop stage, soil readings, weather conditions, and leaf analyses."
        actions={
          <div className="flex items-center gap-2">
            <select value={cropContext} onChange={(e) => setCropContext(e.target.value)} className="agri-input w-36 py-2 text-xs">
              <option>Tomato</option>
              <option>Rice</option>
              <option>Groundnut</option>
              <option>Maize</option>
              <option>Cotton</option>
            </select>
            <select value={language} onChange={(e) => setLanguage(e.target.value as 'en' | 'ta')} className="agri-input w-36 py-2 text-xs">
              <option value="en">English</option>
              <option value="ta">தமிழ் (Tamil)</option>
            </select>
            <button onClick={() => setActiveConvId(null)} className="agri-btn-secondary py-2 text-xs">
              <MessageSquarePlus className="h-3.5 w-3.5" /> New Chat
            </button>
          </div>
        }
      />

      <ErrorBanner message={error} />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Conversation History */}
        <div className="agri-card h-[560px] overflow-y-auto p-4 lg:col-span-4">
          <p className="text-xs font-bold uppercase tracking-wider text-forest-700">Conversations ({history.length})</p>
          <div className="mt-3 space-y-2">
            {history.map((c) => (
              <button
                key={c.id}
                onClick={() => setActiveConvId(c.id)}
                className={`w-full rounded-xl border p-3 text-left transition ${
                  activeConv?.id === c.id ? 'border-forest-600 bg-forest-50' : 'border-forest-100 hover:bg-earth-50'
                }`}
              >
                <p className="truncate text-xs font-bold text-forest-950">{c.title}</p>
                <p className="mt-1 text-[11px] text-forest-600">
                  {c.crop_context || 'General'} • {c.language.toUpperCase()} • {c.messages?.length || 0} msgs
                </p>
              </button>
            ))}
          </div>
        </div>

        {/* Chat Area */}
        <div className="agri-card flex h-[560px] flex-col overflow-hidden lg:col-span-8">
          <div className="flex items-center justify-between border-b border-forest-100 bg-earth-50/70 px-5 py-3">
            <div className="flex items-center gap-2">
              <Bot className="h-5 w-5 text-forest-700" />
              <span className="font-display text-sm font-bold text-forest-950">
                {activeConv ? activeConv.title : 'New Advisory Session'}
              </span>
            </div>
            <Badge variant="info">Context-Linked ({cropContext})</Badge>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-5">
            {!activeConv || activeConvId === null && history.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-forest-200 bg-earth-50 p-6 text-center">
                <Sparkles className="mx-auto h-7 w-7 text-forest-600" />
                <p className="mt-2 text-sm font-semibold text-forest-900">Ask AgriSphere Advisor anything about your farm</p>
                <p className="mt-1 text-xs text-forest-600">Includes clear uncertainty disclaimers and never prescribes unverified chemical dosages.</p>
              </div>
            ) : (
              (activeConv?.messages || []).map((m: any) => (
                <div key={m.id} className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                      m.sender === 'user'
                        ? 'bg-forest-700 text-white'
                        : 'border border-forest-100 bg-earth-50 text-forest-950'
                    }`}
                  >
                    {m.content}
                    {m.sender === 'assistant' && (
                      <p className="mt-2 text-[10px] opacity-65">Source: {m.source_mode}</p>
                    )}
                  </div>
                </div>
              ))
            )}
            {chatMutation.isPending && (
              <div className="rounded-xl bg-forest-50 px-4 py-2 text-xs font-medium text-forest-700">
                Thinking with your soil, weather & crop context...
              </div>
            )}
          </div>

          {/* Suggested questions */}
          <div className="flex flex-wrap gap-1.5 border-t border-forest-100 bg-earth-50/50 px-4 py-2">
            {SUGGESTED_QUESTIONS.map((sq) => (
              <button
                key={sq}
                type="button"
                onClick={() => chatMutation.mutate(sq)}
                className="rounded-full border border-forest-200 bg-white px-2.5 py-1 text-[11px] text-forest-800 hover:bg-forest-50"
              >
                {sq}
              </button>
            ))}
          </div>

          <form onSubmit={sendMessage} className="flex gap-2 border-t border-forest-100 p-3">
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={language === 'ta' ? 'உங்கள் வேளாண் கேள்வியை உள்ளிடவும்...' : 'Ask about soil reports, leaf symptoms, weather, or cultivation...'}
              className="agri-input flex-1"
            />
            <button type="submit" disabled={chatMutation.isPending} className="agri-btn-primary">
              <Send className="h-4 w-4" /> Send
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
