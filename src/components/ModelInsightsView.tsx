import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  BarChart,
  Bar,
} from 'recharts';
import { CheckCircle2, Cpu, Layers, Lightbulb, Target } from 'lucide-react';
import type { ModelKey, TrainedMLPipeline } from '../lib/mlEngine';

interface ModelInsightsViewProps {
  pipeline: TrainedMLPipeline;
  includeDepartureDelay: boolean;
  onToggleIncludeDepartureDelay: (val: boolean) => void;
}

export const ModelInsightsView: React.FC<ModelInsightsViewProps> = ({
  pipeline,
  includeDepartureDelay,
  onToggleIncludeDepartureDelay,
}) => {
  const [scatterModel, setScatterModel] = useState<ModelKey>(pipeline.bestRegressorKey);
  const [selectedClfIdx, setSelectedClfIdx] = useState<number>(2);

  const scatterPoints = useMemo(
    () => pipeline.scatterByModel[scatterModel] ?? pipeline.scatterByModel[pipeline.bestRegressorKey],
    [pipeline, scatterModel],
  );
  const selectedClf = pipeline.classificationMetrics[selectedClfIdx] ?? pipeline.classificationMetrics[0];
  const topImportance = useMemo(() => pipeline.featureImportance.slice(0, 10), [pipeline.featureImportance]);
  const bestReg = useMemo(
    () =>
      pipeline.regressionMetrics.find((m) => m.modelKey === pipeline.bestRegressorKey) ??
      pipeline.regressionMetrics[1],
    [pipeline],
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <Cpu className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">ML Model Insights</h1>
            <p className="text-xs text-slate-500">
              Two real ML tasks trained on the 2,000-row dataset (80% train / 20% test split)
            </p>
          </div>
        </div>
        <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 cursor-pointer">
          <input
            type="checkbox"
            checked={includeDepartureDelay}
            onChange={(e) => onToggleIncludeDepartureDelay(e.target.checked)}
            className="rounded border-slate-300 text-sky-600"
          />
          Include departure delay feature
        </label>
      </div>

      {/* Simple 3-Step Pipeline Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-sky-700">Step 1 · Data Prep</p>
            <p className="text-sm font-bold text-slate-900 mt-0.5">
              {pipeline.trainSize.toLocaleString()} Train / {pipeline.testSize.toLocaleString()} Test
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {pipeline.featureCount} standardized &amp; one-hot encoded features from the dataset.
            </p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
            <Target className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-violet-700">Step 2 · Two ML Problems</p>
            <p className="text-sm font-bold text-slate-900 mt-0.5">Regression + Classification</p>
            <p className="text-xs text-slate-500 mt-1">
              Predict exact arrival delay (minutes) and classify whether delayed (&gt; {pipeline.delayThresholdMin} min).
            </p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">Step 3 · Real Test Score</p>
            <p className="text-sm font-bold text-slate-900 mt-0.5 font-mono tabular-nums">
              RMSE {bestReg.rmse.toFixed(2)}m · MAE {bestReg.mae.toFixed(2)}m
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Evaluated strictly on unseen held-out trips using {bestReg.name.split(' (')[0]}.
            </p>
          </div>
        </div>
      </div>

      {/* Friendly Data-Science Finding Card */}
      <div className="bg-sky-50/70 border border-sky-200/80 rounded-2xl p-5 flex items-start gap-3.5">
        <div className="w-9 h-9 rounded-xl bg-white border border-sky-200 text-sky-600 flex items-center justify-center shrink-0">
          <Lightbulb className="w-5 h-5" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-sm font-bold text-sky-950">Dataset Signal Summary</h2>
          <p className="text-xs text-sky-900/90 leading-relaxed">
            In <span className="font-mono font-semibold">public_transport_delays.csv</span>, arrival delay is nearly
            uniformly distributed across weather, traffic, and event values, so regularized models (Random Forest,
            Gradient Boosted Trees, Ridge) stay close to the historical mean (
            <span className="font-mono font-semibold">{pipeline.baselineMeanDelay.toFixed(1)} min</span>, test R² ≈{' '}
            <span className="font-mono font-semibold">{bestReg.r2.toFixed(3)}</span>) rather than overfitting noise.
          </p>
          <p className="text-xs text-sky-800/80">
            <strong>Future feature ideas:</strong> Time-lagged route delays, GPS headway gaps, or incident and signal
            flags would provide stronger predictive signal.
          </p>
        </div>
      </div>

      {/* Model Comparison Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">Regression Models (Arrival Delay min)</h2>
            <p className="text-xs text-slate-500">Lower RMSE &amp; MAE are better · Compared against Mean Baseline</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[11px] font-bold">
                  <th className="py-3 px-4 text-left">Model</th>
                  <th className="py-3 px-3 text-right">MAE</th>
                  <th className="py-3 px-3 text-right">RMSE</th>
                  <th className="py-3 px-4 text-right">R²</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pipeline.regressionMetrics.map((m) => (
                  <tr
                    key={m.modelKey}
                    className={m.modelKey === pipeline.bestRegressorKey ? 'bg-sky-50/60' : ''}
                  >
                    <td className="py-3 px-4 font-semibold text-slate-900">
                      {m.name}
                      {m.modelKey === pipeline.bestRegressorKey && (
                        <span className="ml-2 px-2 py-0.5 bg-sky-100 text-sky-700 rounded text-[10px] font-bold">
                          Best
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">{m.mae.toFixed(2)}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-slate-900">
                      {m.rmse.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">{m.r2.toFixed(3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">
              Classification Models (Delayed &gt; {pipeline.delayThresholdMin}m)
            </h2>
            <p className="text-xs text-slate-500">Click any row to inspect its confusion matrix below</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[11px] font-bold">
                  <th className="py-3 px-4 text-left">Classifier</th>
                  <th className="py-3 px-3 text-right">Accuracy</th>
                  <th className="py-3 px-3 text-right">F1</th>
                  <th className="py-3 px-4 text-right">ROC-AUC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pipeline.classificationMetrics.map((m, i) => (
                  <tr
                    key={m.name}
                    onClick={() => setSelectedClfIdx(i)}
                    className={`cursor-pointer hover:bg-slate-50 ${selectedClfIdx === i ? 'bg-indigo-50/60' : ''}`}
                  >
                    <td className="py-3 px-4 font-semibold text-slate-900">{m.name}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                      {(m.accuracy * 100).toFixed(1)}%
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">{m.f1.toFixed(3)}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-900">
                      {m.rocAuc.toFixed(3)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Actual vs Predicted + Feature Importance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">Actual vs Predicted (Test Set)</h2>
              <p className="text-xs text-slate-500">
                Red dashed = ideal fit (y = x) · Gray dotted = CSV mean ({pipeline.baselineMeanDelay.toFixed(1)}m)
              </p>
            </div>
            <select
              value={scatterModel}
              onChange={(e) => setScatterModel(e.target.value as ModelKey)}
              className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-700"
            >
              <option value="random_forest">Random Forest</option>
              <option value="gbr">Gradient Boost</option>
              <option value="ridge">Ridge Linear</option>
            </select>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 10, right: 16, left: -12, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  type="number"
                  dataKey="actual"
                  name="Actual"
                  domain={[-5, 32]}
                  unit="m"
                  tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'JetBrains Mono' }}
                />
                <YAxis
                  type="number"
                  dataKey="predicted"
                  name="Predicted"
                  domain={[-5, 32]}
                  unit="m"
                  tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'JetBrains Mono' }}
                />
                <Tooltip formatter={(v, name) => [`${Number(v).toFixed(2)} min`, String(name)]} />
                <ReferenceLine
                  y={pipeline.baselineMeanDelay}
                  stroke="#64748b"
                  strokeDasharray="3 3"
                  strokeWidth={1.5}
                />
                <Scatter
                  name="Ideal (y = x)"
                  data={[
                    { actual: -3, predicted: -3 },
                    { actual: 29, predicted: 29 },
                  ]}
                  fill="transparent"
                  line={{ stroke: '#ef4444', strokeWidth: 2, strokeDasharray: '5 5' }}
                  legendType="line"
                />
                <Scatter name="Test Trips" data={scatterPoints} fill="#0284c7" fillOpacity={0.55} />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
          <p className="text-[11px] text-slate-500 leading-relaxed bg-slate-50 rounded-lg px-3 py-2 border border-slate-100">
            Predictions cluster near the historical mean (
            <span className="font-mono font-semibold text-slate-700">
              {pipeline.baselineMeanDelay.toFixed(1)} min
            </span>
            ) because individual features in this dataset have low linear correlation with arrival delay (
            <span className="font-mono">|r| &lt; 0.05</span>).
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Top Feature Importance (Permutation)</h2>
            <p className="text-xs text-slate-500">Change in test RMSE when each feature group is shuffled</p>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topImportance} layout="vertical" margin={{ top: 4, right: 18, left: 20, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 10, fill: '#64748B', fontFamily: 'JetBrains Mono' }} unit="m" />
                <YAxis type="category" dataKey="label" width={130} tick={{ fontSize: 11, fill: '#334155' }} axisLine={false} tickLine={false} />
                <ReferenceLine x={0} stroke="#64748B" />
                <Tooltip formatter={(v) => [`${Number(v) >= 0 ? '+' : ''}${Number(v).toFixed(4)} min`, 'ΔRMSE']} />
                <Bar dataKey="rawDeltaRmse" fill="#10b981" maxBarSize={18} radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Residual Distribution + Confusion Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Residual Error Distribution</h2>
            <p className="text-xs text-slate-500">Actual minus predicted arrival delay on held-out test trips</p>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pipeline.residualBins} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="range" tick={{ fontSize: 10, fill: '#475569', fontFamily: 'JetBrains Mono' }} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'JetBrains Mono' }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#6366f1" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Confusion Matrix · {selectedClf.name}</h2>
            <p className="text-xs text-slate-500">
              Precision <span className="font-mono font-bold">{(selectedClf.precision * 100).toFixed(1)}%</span> ·
              Recall <span className="font-mono font-bold">{(selectedClf.recall * 100).toFixed(1)}%</span>
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2 text-xs text-center items-center">
            <div />
            <div className="font-bold text-slate-500">Pred On-time</div>
            <div className="font-bold text-slate-500">Pred Delayed</div>

            <div className="text-right pr-2 font-bold text-slate-600">Actual On-time</div>
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl py-5">
              <div className="text-2xl font-extrabold font-mono text-emerald-800">{selectedClf.tn}</div>
              <div className="text-[10px] font-semibold text-emerald-600 mt-0.5">True Neg</div>
            </div>
            <div className="bg-orange-50 border border-orange-200 rounded-xl py-5">
              <div className="text-2xl font-extrabold font-mono text-orange-800">{selectedClf.fp}</div>
              <div className="text-[10px] font-semibold text-orange-600 mt-0.5">False Pos</div>
            </div>

            <div className="text-right pr-2 font-bold text-slate-600">Actual Delayed</div>
            <div className="bg-orange-50 border border-orange-200 rounded-xl py-5">
              <div className="text-2xl font-extrabold font-mono text-orange-800">{selectedClf.fn}</div>
              <div className="text-[10px] font-semibold text-orange-600 mt-0.5">False Neg</div>
            </div>
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl py-5">
              <div className="text-2xl font-extrabold font-mono text-emerald-800">{selectedClf.tp}</div>
              <div className="text-[10px] font-semibold text-emerald-600 mt-0.5">True Pos</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
