import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Cell,
} from 'recharts';
import {
  Bus,
  Calculator,
  Calendar,
  Check,
  CloudRain,
  RotateCcw,
  Sliders,
} from 'lucide-react';
import {
  EVENT_TYPES,
  SEASONS,
  TRANSPORT_TYPES,
  WEATHER_CONDITIONS,
  WEEKDAY_LABELS,
  type DatasetOverview,
} from '../lib/csvData';
import type { ModelKey, ModelPredictionResult, PredictionInput, TrainedMLPipeline } from '../lib/mlEngine';
import type { EventType, SeasonType, TransportType, WeatherCondition } from '../lib/types';

interface PredictorViewProps {
  overview: DatasetOverview;
  pipeline: TrainedMLPipeline;
  input: PredictionInput;
  onChangeInput: (next: PredictionInput) => void;
  includeDepartureDelay: boolean;
  onToggleIncludeDepartureDelay: (val: boolean) => void;
  selectedModel: ModelKey;
  onChangeModel: (model: ModelKey) => void;
  prediction: ModelPredictionResult;
  onPredictAndSave: () => void;
}

const DEFAULT_INPUT_FACTORY = (overview: DatasetOverview): PredictionInput => ({
  transport_type: 'Bus',
  route_id: overview.routes[0] ?? 'Route_1',
  origin_station: overview.stations[0] ?? 'Station_1',
  destination_station: overview.stations[1] ?? 'Station_2',
  weather_condition: 'Rain',
  temperature_C: 15,
  humidity_percent: 72,
  wind_speed_kmh: 28,
  precipitation_mm: 8.5,
  event_type: 'None',
  event_attendance_est: 0,
  traffic_congestion_index: 68,
  hour: 8,
  weekday: 1,
  season: 'Winter',
  holiday: 0,
  peak_hour: 1,
  actual_departure_delay_min: 9,
});

export const PredictorView: React.FC<PredictorViewProps> = ({
  overview,
  pipeline,
  input,
  onChangeInput,
  includeDepartureDelay,
  onToggleIncludeDepartureDelay,
  selectedModel,
  onChangeModel,
  prediction,
  onPredictAndSave,
}) => {
  const [savedNotice, setSavedNotice] = useState(false);

  const update = <K extends keyof PredictionInput>(key: K, value: PredictionInput[K]) => {
    onChangeInput({ ...input, [key]: value });
    setSavedNotice(false);
  };

  const handlePredict = () => {
    onPredictAndSave();
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 3000);
  };

  const factorChartData = useMemo(
    () => prediction.factors.map((f) => ({ name: f.label, delta: f.deltaMinutes })),
    [prediction.factors],
  );

  const riskBadgeClass =
    prediction.riskLevel === 'High'
      ? 'bg-red-100 text-red-700'
      : prediction.riskLevel === 'Moderate'
        ? 'bg-orange-100 text-orange-700'
        : 'bg-emerald-100 text-emerald-700';

  const barColor =
    prediction.riskLevel === 'High'
      ? 'bg-red-500'
      : prediction.riskLevel === 'Moderate'
        ? 'bg-orange-500'
        : 'bg-emerald-500';

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Styled Multi-Section Simulation Form */}
        <div className="lg:col-span-7 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-5">
          <div className="border-b border-slate-100 pb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <Sliders className="w-5 h-5 text-sky-600" />
                ML Delay Predictor
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Adjust parameters matching your CSV columns for instant ML prediction.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onChangeInput(DEFAULT_INPUT_FACTORY(overview))}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>

          {/* Model Selector */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 p-2 rounded-xl border border-slate-100">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['random_forest', 'Random Forest'],
                  ['gbr', 'Gradient Boost'],
                  ['ridge', 'Ridge Linear'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => onChangeModel(key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    selectedModel === key
                      ? 'bg-sky-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 px-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includeDepartureDelay}
                onChange={(e) => onToggleIncludeDepartureDelay(e.target.checked)}
                className="rounded border-slate-300 text-sky-600"
              />
              Use departure delay
            </label>
          </div>

          {/* Transport & Route */}
          <div className="space-y-3">
            <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Bus className="w-4 h-4 text-sky-600" />
              Transport &amp; Corridor
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-semibold text-slate-600">Mode</span>
                <select
                  value={input.transport_type}
                  onChange={(e) => update('transport_type', e.target.value as TransportType)}
                  className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg font-medium focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  {TRANSPORT_TYPES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600">Route</span>
                <select
                  value={input.route_id}
                  onChange={(e) => update('route_id', e.target.value)}
                  className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono font-medium focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  {overview.routes.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600">Origin</span>
                <select
                  value={input.origin_station}
                  onChange={(e) => update('origin_station', e.target.value)}
                  className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono font-medium focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  {overview.stations.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600">Destination</span>
                <select
                  value={input.destination_station}
                  onChange={(e) => update('destination_station', e.target.value)}
                  className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono font-medium focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  {overview.stations.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {/* Tinted Weather Box */}
          <div className="p-4 bg-sky-50/60 rounded-xl border border-sky-100 space-y-3">
            <h2 className="text-xs font-bold text-sky-900 uppercase tracking-wider flex items-center gap-1.5">
              <CloudRain className="w-4 h-4 text-sky-600" />
              Weather Conditions
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-semibold text-slate-600">Condition</span>
                <select
                  value={input.weather_condition}
                  onChange={(e) => update('weather_condition', e.target.value as WeatherCondition)}
                  className="w-full px-2.5 py-1.5 bg-white border border-sky-200/80 rounded-lg font-medium"
                >
                  {WEATHER_CONDITIONS.map((w) => (
                    <option key={w} value={w}>
                      {w}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600">Rainfall (mm)</span>
                <input
                  type="number"
                  min={0}
                  max={20}
                  step={0.5}
                  value={input.precipitation_mm}
                  onChange={(e) => update('precipitation_mm', Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 bg-white border border-sky-200/80 rounded-lg font-mono font-medium"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600">Temp (°C)</span>
                <input
                  type="number"
                  min={-5}
                  max={35}
                  value={input.temperature_C}
                  onChange={(e) => update('temperature_C', Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 bg-white border border-sky-200/80 rounded-lg font-mono font-medium"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600">Wind (km/h)</span>
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={input.wind_speed_kmh}
                  onChange={(e) => update('wind_speed_kmh', Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 bg-white border border-sky-200/80 rounded-lg font-mono font-medium"
                />
              </label>
            </div>
          </div>

          {/* Tinted Events & Congestion Box */}
          <div className="p-4 bg-violet-50/50 rounded-xl border border-violet-100 space-y-3">
            <h2 className="text-xs font-bold text-violet-900 uppercase tracking-wider flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-violet-600" />
              City Events &amp; Traffic Congestion
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-semibold text-slate-600">Event Type</span>
                <select
                  value={input.event_type}
                  onChange={(e) => update('event_type', e.target.value as EventType)}
                  className="w-full px-2.5 py-1.5 bg-white border border-violet-200/80 rounded-lg font-medium"
                >
                  {EVENT_TYPES.map((ev) => (
                    <option key={ev} value={ev}>
                      {ev}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600">Est. Attendance</span>
                <select
                  value={input.event_attendance_est}
                  onChange={(e) => update('event_attendance_est', Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 bg-white border border-violet-200/80 rounded-lg font-mono font-medium"
                >
                  {[0, 500, 2000, 10000, 50000].map((v) => (
                    <option key={v} value={v}>
                      {v.toLocaleString()}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-600 mb-1">
                <span>Traffic Congestion Index</span>
                <span className="font-mono text-violet-700">{input.traffic_congestion_index} / 99</span>
              </div>
              <input
                type="range"
                min={0}
                max={99}
                value={input.traffic_congestion_index}
                onChange={(e) => update('traffic_congestion_index', Number(e.target.value))}
                className="w-full accent-violet-600 cursor-pointer"
              />
            </div>
          </div>

          {/* Timing & Departure */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <label className="space-y-1">
              <span className="font-semibold text-slate-600">Hour</span>
              <select
                value={input.hour}
                onChange={(e) => update('hour', Number(e.target.value))}
                className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono font-medium"
              >
                {Array.from({ length: 19 }, (_, i) => i + 5).map((h) => (
                  <option key={h} value={h}>
                    {String(h).padStart(2, '0')}:00
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-600">Day</span>
              <select
                value={input.weekday}
                onChange={(e) => update('weekday', Number(e.target.value))}
                className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg font-medium"
              >
                {WEEKDAY_LABELS.map((d, i) => (
                  <option key={d} value={i}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-600">Season</span>
              <select
                value={input.season}
                onChange={(e) => update('season', e.target.value as SeasonType)}
                className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg font-medium"
              >
                {SEASONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-600">Dep Delay (m)</span>
              <input
                type="number"
                min={-2}
                max={20}
                disabled={!includeDepartureDelay}
                value={input.actual_departure_delay_min}
                onChange={(e) => update('actual_departure_delay_min', Number(e.target.value))}
                className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono font-medium disabled:opacity-40"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-slate-700">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={input.peak_hour === 1}
                onChange={(e) => update('peak_hour', e.target.checked ? 1 : 0)}
                className="rounded border-slate-300 text-sky-600"
              />
              Peak Hour Active
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={input.holiday === 1}
                onChange={(e) => update('holiday', e.target.checked ? 1 : 0)}
                className="rounded border-slate-300 text-sky-600"
              />
              Public Holiday
            </label>
          </div>

          <button
            type="button"
            onClick={handlePredict}
            className="w-full py-3.5 bg-gradient-to-r from-sky-600 via-blue-600 to-indigo-700 hover:from-sky-700 hover:to-indigo-800 text-white font-bold text-sm rounded-xl shadow-md shadow-sky-600/20 transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <Calculator className="w-4 h-4" />
            Predict My Delay Now
          </button>
        </div>

        {/* Right: Big Clean Result Card */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">Model Output</h2>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 bg-sky-50 px-2.5 py-1 rounded-md">
                <Calculator className="w-3.5 h-3.5" />
                {prediction.modelName.split(' (')[0]}
              </span>
            </div>

            <div className="text-center py-6 bg-slate-50 rounded-2xl border border-slate-100 space-y-2">
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Estimated Arrival Delay
              </p>
              <div className="text-5xl font-extrabold font-mono tabular-nums text-slate-900">
                {prediction.predictedDelayMin.toFixed(1)}{' '}
                <span className="text-lg font-semibold text-slate-500">min</span>
              </div>
              <div className="flex items-center justify-center gap-2 pt-1">
                <span className={`px-3 py-1 rounded-full text-xs font-bold ${riskBadgeClass}`}>
                  {prediction.riskLevel} Risk
                </span>
                <span className="text-xs text-slate-500 font-mono tabular-nums">
                  Avg CSV: {pipeline.baselineMeanDelay.toFixed(1)}m
                </span>
              </div>
            </div>

            {/* Delay Probability Bar */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-slate-600">Delay Probability (&gt; {pipeline.delayThresholdMin} min)</span>
                <span className="font-mono tabular-nums text-slate-900">
                  {(prediction.delayProbability * 100).toFixed(1)}%
                </span>
              </div>
              <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                  style={{ width: `${Math.min(100, Math.max(2, prediction.delayProbability * 100))}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-400 font-mono tabular-nums">
                Test ±1 RMSE range: {prediction.lowerBoundMin.toFixed(1)}m – {prediction.upperBoundMin.toFixed(1)}m
              </p>
            </div>

            {/* Side-by-Side Model Comparison */}
            <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100">
              {prediction.allModelPredictions.map((m) => (
                <div
                  key={m.key}
                  className={`p-2.5 rounded-xl text-center border ${
                    m.key === selectedModel ? 'bg-sky-50 border-sky-200' : 'bg-slate-50 border-slate-100'
                  }`}
                >
                  <p className="text-[10px] font-bold text-slate-500 truncate">{m.name.split(' ')[0]}</p>
                  <p className="text-sm font-extrabold font-mono tabular-nums text-slate-900 mt-0.5">
                    {m.delayMin.toFixed(1)}m
                  </p>
                </div>
              ))}
            </div>

            {/* Auto-save status */}
            <div className="pt-2 text-center">
              {savedNotice ? (
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-lg">
                  <Check className="w-4 h-4" />
                  Prediction automatically saved to History
                </p>
              ) : (
                <p className="text-[11px] text-slate-400">
                  Click <span className="font-semibold text-slate-600">Predict My Delay Now</span> to automatically log this run in Prediction History.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Row: Sensitivity + Closest Trips from CSV */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">What-If Factor Impact</h2>
            <p className="text-xs text-slate-500">Difference vs Clear weather, Traffic 50, Precip 0, and No Event</p>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={factorChartData} layout="vertical" margin={{ top: 4, right: 20, left: 20, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'JetBrains Mono' }} unit="m" />
                <YAxis type="category" dataKey="name" width={125} tick={{ fontSize: 11, fill: '#334155' }} axisLine={false} tickLine={false} />
                <ReferenceLine x={0} stroke="#64748B" />
                <Tooltip formatter={(v) => [`${Number(v) >= 0 ? '+' : ''}${Number(v).toFixed(2)} min`, 'Impact']} />
                <Bar dataKey="delta" maxBarSize={20} radius={[0, 4, 4, 0]}>
                  {factorChartData.map((item) => (
                    <Cell key={item.name} fill={item.delta >= 0 ? '#f97316' : '#10b981'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">5 Most Similar Historical Trips</h2>
            <p className="text-xs text-slate-500">Nearest records pulled directly from the historical dataset</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[11px]">
                  <th className="py-2.5 px-4 text-left">Trip</th>
                  <th className="py-2.5 px-3 text-left">Route</th>
                  <th className="py-2.5 px-3 text-left">Weather / Event</th>
                  <th className="py-2.5 px-3 text-right">Actual</th>
                  <th className="py-2.5 px-4 text-right">Match</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {prediction.similarTrips.map(({ trip, similarityScore }) => (
                  <tr key={trip.trip_id} className="hover:bg-sky-50/40">
                    <td className="py-2.5 px-4 font-mono font-semibold text-slate-900">{trip.trip_id}</td>
                    <td className="py-2.5 px-3 font-mono text-slate-700">{trip.route_id}</td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {trip.weather_condition}
                      {trip.event_type !== 'None' ? ` · ${trip.event_type}` : ''}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono tabular-nums font-bold ${
                        trip.delayed === 1 ? 'text-red-600' : 'text-emerald-600'
                      }`}
                    >
                      {trip.actual_arrival_delay_min}m
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-sky-700 font-semibold">
                      {similarityScore}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
