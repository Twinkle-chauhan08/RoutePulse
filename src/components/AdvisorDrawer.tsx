import React, { useState } from 'react';
import { Send, Sparkles, X } from 'lucide-react';
import type { DatasetOverview } from '../lib/csvData';
import type { ModelPredictionResult, PredictionInput, TrainedMLPipeline } from '../lib/mlEngine';

interface AdvisorDrawerProps {
  open: boolean;
  onClose: () => void;
  overview: DatasetOverview;
  pipeline: TrainedMLPipeline;
  currentInput: PredictionInput;
  currentPrediction: ModelPredictionResult;
}

interface Message {
  role: 'user' | 'assistant' | 'error';
  text: string;
}

const STARTER_PROMPTS = [
  'Explain this CSV dataset and our ML results in very simple words.',
  'Which routes and weather conditions show the highest average delay?',
  'How can I improve model performance on this dataset?',
];

function renderInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={i} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={i} className="px-1 py-0.5 bg-slate-200/70 rounded text-[11px] font-mono text-slate-800">
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

const FormattedMessage: React.FC<{ text: string }> = ({ text }) => {
  const lines = text.split('\n');
  const blocks: React.ReactNode[] = [];
  let bullets: string[] = [];

  const flushBullets = (keyPrefix: string) => {
    if (bullets.length === 0) return;
    blocks.push(
      <ul key={keyPrefix} className="list-disc pl-4 space-y-1 my-1.5">
        {bullets.map((b, idx) => (
          <li key={idx}>{renderInline(b)}</li>
        ))}
      </ul>,
    );
    bullets = [];
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushBullets(`b-${idx}`);
      return;
    }
    const bulletMatch = line.match(/^[-*•]\s+(.*)$/);
    if (bulletMatch) {
      bullets.push(bulletMatch[1]);
    } else {
      flushBullets(`b-${idx}`);
      const cleanHeading = line.replace(/^#{1,3}\s+/, '');
      blocks.push(
        <p key={`p-${idx}`} className={line.startsWith('#') ? 'font-semibold text-slate-900 mt-2' : 'my-1'}>
          {renderInline(cleanHeading)}
        </p>,
      );
    }
  });
  flushBullets('b-end');

  return <div className="space-y-0.5">{blocks}</div>;
};

export const AdvisorDrawer: React.FC<AdvisorDrawerProps> = ({
  open,
  onClose,
  overview,
  pipeline,
  currentInput,
  currentPrediction,
}) => {
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const ask = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setQuestion('');
    setLoading(true);

    const bestReg =
      pipeline.regressionMetrics.find((m) => m.modelKey === pipeline.bestRegressorKey) ??
      pipeline.regressionMetrics[1];

    try {
      const res = await fetch('/api/advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: trimmed,
          context: {
            datasetName: 'public_transport_delays.csv',
            totalTrips: overview.totalTrips,
            dateRange: `${overview.dateMin} to ${overview.dateMax}`,
            avgArrivalDelay: Number(overview.avgArrivalDelay.toFixed(2)),
            avgDepartureDelay: Number(overview.avgDepartureDelay.toFixed(2)),
            delayedRatePct: Number((overview.delayedRate * 100).toFixed(1)),
            delayThresholdMin: overview.delayThresholdMin,
            topRiskRoutes: overview.routeSummaries.slice(0, 6).map((r) => ({
              routeId: r.route_id,
              mode: r.primaryMode,
              avgDelay: Number(r.avgArrivalDelay.toFixed(2)),
              delayedRatePct: Number((r.delayedRate * 100).toFixed(1)),
            })),
            weatherSummary: overview.weatherSummaries.map((w) => ({
              label: w.label,
              avgDelay: Number(w.avgDelay.toFixed(2)),
              trips: w.trips,
            })),
            eventSummary: overview.eventSummaries.map((e) => ({
              label: e.label,
              avgDelay: Number(e.avgDelay.toFixed(2)),
              trips: e.trips,
            })),
            mlSummary: {
              bestModel: bestReg.name,
              r2: Number(bestReg.r2.toFixed(4)),
              mae: Number(bestReg.mae.toFixed(2)),
              rmse: Number(bestReg.rmse.toFixed(2)),
              baselineRmse: Number(pipeline.regressionMetrics[0].rmse.toFixed(2)),
              includeDepartureDelay: pipeline.includeDepartureDelay,
              topCorrelations: overview.correlations.slice(0, 6).map((c) => ({
                label: c.label,
                r: Number(c.rArrivalDelay.toFixed(4)),
              })),
            },
            currentScenario: {
              routeId: currentInput.route_id,
              transportType: currentInput.transport_type,
              weather: currentInput.weather_condition,
              eventType: currentInput.event_type,
              traffic: currentInput.traffic_congestion_index,
              precip: currentInput.precipitation_mm,
              predictedDelayMin: Number(currentPrediction.predictedDelayMin.toFixed(2)),
              delayProbPct: Number((currentPrediction.delayProbability * 100).toFixed(1)),
              modelName: currentPrediction.modelName,
            },
          },
        }),
      });

      const data = (await res.json()) as { reply?: string; error?: string };
      const replyText = data.reply;
      if (!res.ok || !replyText) {
        setMessages((prev) => [
          ...prev,
          { role: 'error', text: data.error || 'Advisor request failed. Please try again.' },
        ]);
        return;
      }
      setMessages((prev) => [...prev, { role: 'assistant', text: replyText }]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach server advisor.';
      setMessages((prev) => [...prev, { role: 'error', text: msg }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-xs">
      <div className="w-full max-w-md bg-white h-full flex flex-col shadow-2xl">
        <div className="px-5 py-4 bg-gradient-to-r from-sky-600 to-indigo-700 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold">AI Risk Advisor</h2>
              <p className="text-[11px] text-sky-100">Ask about routes, delays, or predictions</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Advisor"
            className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto data-scroll p-5 space-y-3">
          {messages.length === 0 ? (
            <div className="space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                Ask anything about the 2,000-trip dataset, ML evaluation scores, or the current predictor scenario.
              </p>
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Try asking</p>
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void ask(prompt)}
                    className="w-full text-left p-3 text-xs font-medium text-slate-700 bg-sky-50/50 border border-sky-100 rounded-xl hover:border-sky-300 hover:bg-sky-50 transition cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m, idx) => (
              <div
                key={idx}
                className={
                  m.role === 'user'
                    ? 'ml-8 bg-gradient-to-r from-sky-600 to-blue-600 text-white rounded-2xl rounded-tr-sm px-4 py-2.5 text-xs leading-relaxed shadow-sm'
                    : m.role === 'error'
                      ? 'mr-4 bg-red-50 border border-red-200 text-red-800 rounded-2xl px-4 py-2.5 text-xs leading-relaxed'
                      : 'mr-4 bg-slate-50 border border-slate-200/80 text-slate-800 rounded-2xl rounded-tl-sm px-4 py-3 text-xs leading-relaxed'
                }
              >
                {m.role === 'assistant' ? <FormattedMessage text={m.text} /> : m.text}
              </div>
            ))
          )}
          {loading && (
            <div className="mr-4 bg-slate-50 border border-slate-200 text-slate-500 rounded-2xl px-4 py-2.5 text-xs">
              Thinking...
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void ask(question);
          }}
          className="p-4 border-t border-slate-100 flex items-center gap-2 bg-slate-50/60"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about routes, delays, or ML..."
            maxLength={1500}
            className="flex-1 px-3.5 py-2.5 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
          <button
            type="submit"
            disabled={loading || !question.trim()}
            className="inline-flex items-center justify-center p-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl disabled:opacity-50 cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
