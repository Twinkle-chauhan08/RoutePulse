import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  AlertTriangle,
  Award,
  Bus,
  Clock,
  LineChart as LineChartIcon,
  PlayCircle,
  Search,
  ShieldCheck,
} from 'lucide-react';
import type { DatasetOverview, RouteSummary } from '../lib/csvData';
import type { TrainedMLPipeline } from '../lib/mlEngine';

interface DashboardViewProps {
  overview: DatasetOverview;
  pipeline: TrainedMLPipeline;
  onSelectRouteForPredictor: (route: RouteSummary) => void;
  onNavigate: (tab: 'predictor' | 'analytics' | 'explorer' | 'insights') => void;
}

const MODE_COLORS: Record<string, string> = {
  Bus: '#0284c7',
  Metro: '#10b981',
  Train: '#f97316',
  Tram: '#8b5cf6',
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  overview,
  pipeline,
  onSelectRouteForPredictor,
  onNavigate,
}) => {
  const [routeSearch, setRouteSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState<'ALL' | 'High' | 'Moderate' | 'Low'>('ALL');

  const bestReg = useMemo(
    () =>
      pipeline.regressionMetrics.find((m) => m.modelKey === pipeline.bestRegressorKey) ??
      pipeline.regressionMetrics[1],
    [pipeline],
  );

  // Real feature-group attribution share computed from live permutation importance
  const driverShare = useMemo(() => {
    const groups = {
      weather: ['weather_condition', 'precipitation', 'temperature', 'humidity', 'wind'],
      events: ['event_type', 'event_attendance'],
      traffic: ['traffic', 'peak_hour', 'hour', 'weekday', 'holiday', 'season', 'departure_delay', 'transport_type'],
    };
    const sumAbs = (keys: string[]) =>
      pipeline.featureImportance
        .filter((f) => keys.includes(f.group))
        .reduce((acc, f) => acc + Math.max(0.0001, f.importance), 0);
    const w = sumAbs(groups.weather);
    const e = sumAbs(groups.events);
    const t = sumAbs(groups.traffic);
    const total = w + e + t || 1;
    const wPct = Math.round((w / total) * 100);
    const ePct = Math.round((e / total) * 100);
    const tPct = Math.max(0, 100 - wPct - ePct);
    return [
      { name: 'Weather & Rain', value: wPct, color: '#0284c7', bg: 'bg-sky-50', text: 'text-sky-700' },
      { name: 'City Events', value: ePct, color: '#8b5cf6', bg: 'bg-violet-50', text: 'text-violet-700' },
      { name: 'Traffic & Timing', value: tPct, color: '#f97316', bg: 'bg-orange-50', text: 'text-orange-700' },
    ];
  }, [pipeline.featureImportance]);

  const filteredRoutes = useMemo(() => {
    const q = routeSearch.trim().toLowerCase();
    return overview.routeSummaries.filter((r) => {
      if (riskFilter !== 'ALL' && r.riskTier !== riskFilter) return false;
      if (!q) return true;
      return r.route_id.toLowerCase().includes(q) || r.primaryMode.toLowerCase().includes(q);
    });
  }, [overview.routeSummaries, routeSearch, riskFilter]);

  const reliableRoutes = useMemo(
    () => [...overview.routeSummaries].sort((a, b) => a.avgArrivalDelay - b.avgArrivalDelay).slice(0, 6),
    [overview.routeSummaries],
  );

  const weatherImpact = useMemo(() => {
    const rain = overview.weatherSummaries.find((w) => w.label === 'Rain')?.avgDelay ?? overview.avgArrivalDelay;
    const clear = overview.weatherSummaries.find((w) => w.label === 'Clear')?.avgDelay ?? overview.avgArrivalDelay;
    const diff = rain - clear;
    return `${diff >= 0 ? '+' : ''}${diff.toFixed(1)} min Rain vs Clear`;
  }, [overview]);

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-sky-600 via-blue-600 to-indigo-700 p-6 sm:p-8 text-white shadow-lg shadow-sky-600/15">
        <div className="relative z-10 max-w-3xl space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-sky-100">
            <span className="px-2.5 py-1 bg-white/15 rounded-md uppercase tracking-wider">
              Smart Transport Analytics
            </span>
            <span className="px-2.5 py-1 bg-emerald-500/25 rounded-md">
              {overview.totalTrips.toLocaleString()} Trips · {overview.dateMin} to {overview.dateMax}
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">Every Minute Matters.</h1>
          <p className="text-sky-100 text-sm sm:text-base leading-relaxed max-w-2xl">
            Analyzing real public transport delays from your CSV dataset across weather, traffic congestion, peak
            hours, and city events — powered by in-browser machine learning models.
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('predictor')}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-white text-sky-700 hover:bg-sky-50 font-bold text-sm rounded-xl transition shadow-sm cursor-pointer"
            >
              <PlayCircle className="w-4 h-4 text-sky-600" />
              Launch Delay Predictor
            </button>
            <button
              type="button"
              onClick={() => onNavigate('insights')}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white/15 hover:bg-white/25 text-white font-semibold text-sm rounded-xl border border-white/25 transition cursor-pointer"
            >
              <LineChartIcon className="w-4 h-4" />
              Explore ML Model Insights
            </button>
          </div>
        </div>
        <Clock className="w-72 h-72 text-white/10 absolute -right-10 -bottom-14 pointer-events-none" />
      </div>

      {/* 4 Tinted KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Trips Monitored</p>
            <h3 className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 mt-1">
              {overview.totalTrips.toLocaleString()}
            </h3>
            <p className="text-xs font-medium text-slate-500 mt-1">
              {overview.uniqueRoutes} routes · {overview.uniqueStations} stations
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
            <Bus className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Avg Arrival Delay</p>
            <h3 className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 mt-1">
              {overview.avgArrivalDelay.toFixed(1)} <span className="text-sm font-semibold text-slate-500">min</span>
            </h3>
            <p className="text-xs font-medium text-orange-600 mt-1 font-mono tabular-nums">{weatherImpact}</p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-orange-50 text-orange-500 flex items-center justify-center shrink-0">
            <Clock className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">On-Time Rate</p>
            <h3 className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 mt-1">
              {(overview.onTimeRate * 100).toFixed(1)}%
            </h3>
            <p className="text-xs font-medium text-emerald-600 mt-1 font-mono tabular-nums">
              {overview.onTimeCount.toLocaleString()} trips ≤ {overview.delayThresholdMin} min
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">High-Risk Routes</p>
            <h3 className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 mt-1">
              {overview.highRiskRoutesCount} <span className="text-sm font-semibold text-slate-500">routes</span>
            </h3>
            <p className="text-xs font-medium text-violet-600 mt-1">
              Best ML RMSE: <span className="font-mono">{bestReg.rmse.toFixed(2)}m</span>
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Charts Row: Hourly Trend + Delay Drivers Doughnut */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">Hourly Delay Trend by Mode</h2>
              <p className="text-xs text-slate-500">Average arrival delay (min) across operating hours from your CSV</p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-slate-600">
              {Object.entries(MODE_COLORS).map(([mode, color]) => (
                <span key={mode} className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: color }} />
                  {mode}
                </span>
              ))}
            </div>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={overview.hourlyByMode} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="hour"
                  tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'JetBrains Mono' }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'JetBrains Mono' }}
                  axisLine={false}
                  tickLine={false}
                  unit="m"
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E2E8F0',
                    borderRadius: '10px',
                    fontSize: '12px',
                    fontFamily: 'JetBrains Mono',
                  }}
                />
                <Line type="monotone" dataKey="Bus" stroke={MODE_COLORS.Bus} strokeWidth={2.5} dot={false} connectNulls />
                <Line type="monotone" dataKey="Metro" stroke={MODE_COLORS.Metro} strokeWidth={2.5} dot={false} connectNulls />
                <Line type="monotone" dataKey="Train" stroke={MODE_COLORS.Train} strokeWidth={2.5} dot={false} connectNulls />
                <Line type="monotone" dataKey="Tram" stroke={MODE_COLORS.Tram} strokeWidth={2.5} dot={false} connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Delay Drivers Doughnut */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">ML Feature Group Share</h2>
            <p className="text-xs text-slate-500">Relative weight across Random Forest importance groups</p>
            <div className="h-52 mt-2">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={driverShare}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={56}
                    outerRadius={82}
                    paddingAngle={3}
                  >
                    {driverShare.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v) => [`${v}%`, 'Share']} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 grid grid-cols-3 gap-2 text-center">
            {driverShare.map((item) => (
              <div key={item.name} className={`p-2.5 rounded-xl ${item.bg}`}>
                <p className="text-[10px] font-bold uppercase text-slate-500 leading-tight">{item.name.split(' ')[0]}</p>
                <p className={`text-sm font-extrabold font-mono tabular-nums mt-0.5 ${item.text}`}>
                  {item.value}%
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Monitored Route Corridors Table + Most Reliable Routes Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Monitored Route Corridors</h2>
              <p className="text-xs text-slate-500">
                All {overview.routeSummaries.length} routes aggregated from the 2,000-trip dataset
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={routeSearch}
                  onChange={(e) => setRouteSearch(e.target.value)}
                  placeholder="Search route..."
                  className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 w-40"
                />
              </div>
              <select
                value={riskFilter}
                onChange={(e) => setRiskFilter(e.target.value as typeof riskFilter)}
                className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value="ALL">All Risks</option>
                <option value="High">High</option>
                <option value="Moderate">Moderate</option>
                <option value="Low">Low</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto data-scroll max-h-[420px]">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-200">
                <tr className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="px-4 py-3">Route</th>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-4 py-3 text-right">Trips</th>
                  <th className="px-4 py-3 text-right">Avg Delay</th>
                  <th className="px-4 py-3 text-right">Delayed %</th>
                  <th className="px-4 py-3">Risk</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredRoutes.map((r) => (
                  <tr key={r.route_id} className="hover:bg-sky-50/40 transition-colors">
                    <td className="px-4 py-2.5 font-mono font-bold text-slate-900">{r.route_id}</td>
                    <td className="px-4 py-2.5 text-slate-700 font-medium">{r.primaryMode}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-600">{r.trips}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums font-bold text-slate-900">
                      {r.avgArrivalDelay.toFixed(1)} min
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-600">
                      {(r.delayedRate * 100).toFixed(0)}%
                    </td>
                    <td className="px-4 py-2.5 font-semibold">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-md text-[11px] ${
                          r.riskTier === 'High'
                            ? 'bg-red-50 text-red-700'
                            : r.riskTier === 'Moderate'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {r.riskTier}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => onSelectRouteForPredictor(r)}
                        className="text-sky-600 hover:text-sky-800 font-semibold cursor-pointer whitespace-nowrap"
                      >
                        Simulate →
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredRoutes.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500">
                      No matching routes found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Most Reliable Routes Sidebar */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Award className="w-5 h-5 text-emerald-600" />
              Most Reliable Routes
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">Lowest average arrival delay in the CSV</p>
          </div>

          <div className="space-y-2.5">
            {reliableRoutes.map((r, i) => (
              <button
                key={r.route_id}
                type="button"
                onClick={() => onSelectRouteForPredictor(r)}
                className="w-full p-3 rounded-xl bg-slate-50 hover:bg-emerald-50/70 border border-slate-100 hover:border-emerald-200 flex items-center justify-between transition text-left cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <span className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-xs font-extrabold font-mono text-emerald-700">
                    #{i + 1}
                  </span>
                  <div>
                    <p className="text-xs font-bold font-mono text-slate-900">{r.route_id}</p>
                    <p className="text-[11px] text-slate-500">
                      {r.primaryMode} · {r.trips} trips
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs font-extrabold font-mono tabular-nums text-emerald-700">
                    {r.avgArrivalDelay.toFixed(1)} min
                  </p>
                  <p className="text-[10px] text-slate-500 font-mono tabular-nums">
                    {(r.onTimeRate * 100).toFixed(0)}% on-time
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
