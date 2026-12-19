import React from 'react';
import { ArrowUpRight, Download, History, Trash2 } from 'lucide-react';
import type { SavedPrediction } from '../lib/types';
import { downloadCsv } from '../lib/csvData';

interface HistoryViewProps {
  predictions: SavedPrediction[];
  onDelete: (id: string) => void;
  onClearAll: () => void;
  onLoadIntoPredictor: (item: SavedPrediction) => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  predictions,
  onDelete,
  onClearAll,
  onLoadIntoPredictor,
}) => {
  const handleExport = () => {
    downloadCsv(
      'routepulse_prediction_history.csv',
      [
        'created_at',
        'label',
        'model',
        'route_id',
        'transport_type',
        'origin',
        'destination',
        'weather',
        'event_type',
        'traffic',
        'precip_mm',
        'predicted_delay_min',
        'delay_prob_pct',
        'risk_level',
      ],
      predictions.map((p) => [
        new Date(p.createdAtMs).toISOString(),
        p.label,
        p.modelName,
        p.routeId,
        p.transportType,
        p.originStation,
        p.destinationStation,
        p.weatherCondition,
        p.eventType,
        p.trafficCongestion,
        p.precipitationMm,
        p.predictedDelayMin,
        (p.delayProbability * 100).toFixed(1),
        p.riskLevel,
      ]),
    );
  };

  return (
    <div className="space-y-5">
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
            <History className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">Prediction History</h1>
            <p className="text-xs text-slate-500">
              {predictions.length} saved scenarios stored locally in your browser — no sign-in needed
            </p>
          </div>
        </div>
        {predictions.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClearAll}
              className="px-3.5 py-2 text-xs font-bold text-slate-600 bg-slate-50 hover:bg-red-50 hover:text-red-700 border border-slate-200 rounded-xl transition cursor-pointer"
            >
              Clear All
            </button>
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 rounded-xl transition cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Export CSV
            </button>
          </div>
        )}
      </div>

      {predictions.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-10 text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <History className="w-6 h-6" />
          </div>
          <h2 className="text-base font-bold text-slate-900">No saved predictions yet</h2>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Open the Delay Predictor, test a weather or traffic scenario, and click Save to History to compare runs here.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="overflow-x-auto data-scroll">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[11px] font-bold">
                  <th className="py-3 px-4 text-left">Scenario</th>
                  <th className="py-3 px-3 text-left">Route / Mode</th>
                  <th className="py-3 px-3 text-left">Conditions</th>
                  <th className="py-3 px-3 text-left">Model</th>
                  <th className="py-3 px-3 text-right">Predicted</th>
                  <th className="py-3 px-3 text-right">Prob</th>
                  <th className="py-3 px-3 text-left">Risk</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {predictions.map((p) => (
                  <tr key={p.id} className="hover:bg-sky-50/40">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{p.label}</div>
                      <div className="text-[11px] font-mono text-slate-400">
                        {new Date(p.createdAtMs).toLocaleString()}
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="font-mono font-bold text-slate-900">{p.routeId}</span>
                      <span className="text-slate-400"> · {p.transportType}</span>
                    </td>
                    <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                      {p.weatherCondition}
                      {p.eventType !== 'None' ? ` · ${p.eventType}` : ''}
                      <span className="text-slate-400 font-mono"> · T:{p.trafficCongestion}</span>
                    </td>
                    <td className="py-3 px-3 text-slate-600">{p.modelName.split(' (')[0]}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-slate-900">
                      {p.predictedDelayMin.toFixed(1)}m
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                      {(p.delayProbability * 100).toFixed(0)}%
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-md font-semibold text-[11px] ${
                          p.riskLevel === 'High'
                            ? 'bg-red-50 text-red-700'
                            : p.riskLevel === 'Moderate'
                              ? 'bg-orange-50 text-orange-700'
                              : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {p.riskLevel}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => onLoadIntoPredictor(p)}
                          className="inline-flex items-center gap-1 text-sky-600 font-bold hover:text-sky-800 cursor-pointer"
                        >
                          Reload
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(p.id)}
                          title="Delete prediction"
                          className="text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
