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
  EVENT_TYPES,
  mean,
  pearson,
  SEASONS,
  TRANSPORT_TYPES,
  WEATHER_CONDITIONS,
  type TripRecord,
} from '../lib/csvData';

interface AnalyticsViewProps {
  rows: TripRecord[];
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ rows }) => {
  const [modeFilter, setModeFilter] = useState('ALL');
  const [seasonFilter, setSeasonFilter] = useState('ALL');
  const [weatherFilter, setWeatherFilter] = useState('ALL');

  const filtered = useMemo(
    () =>
      rows.filter((r) => {
        if (modeFilter !== 'ALL' && r.transport_type !== modeFilter) return false;
        if (seasonFilter !== 'ALL' && r.season !== seasonFilter) return false;
        if (weatherFilter !== 'ALL' && r.weather_condition !== weatherFilter) return false;
        return true;
      }),
    [rows, modeFilter, seasonFilter, weatherFilter],
  );

  const weatherChart = useMemo(
    () =>
      WEATHER_CONDITIONS.map((w) => {
        const sub = filtered.filter((r) => r.weather_condition === w);
        return {
          name: w,
          avgDelay: sub.length ? Number(mean(sub.map((r) => r.actual_arrival_delay_min)).toFixed(2)) : 0,
          trips: sub.length,
        };
      }).filter((d) => d.trips > 0),
    [filtered],
  );

  const eventChart = useMemo(
    () =>
      EVENT_TYPES.map((ev) => {
        const sub = filtered.filter((r) => r.event_type === ev);
        return {
          name: ev,
          avgDelay: sub.length ? Number(mean(sub.map((r) => r.actual_arrival_delay_min)).toFixed(2)) : 0,
          trips: sub.length,
        };
      }).filter((d) => d.trips > 0),
    [filtered],
  );

  const precipBuckets = useMemo(() => {
    const defs = [
      { label: '0–4 mm', lo: 0, hi: 4 },
      { label: '4–8 mm', lo: 4, hi: 8 },
      { label: '8–12 mm', lo: 8, hi: 12 },
      { label: '12–16 mm', lo: 12, hi: 16 },
      { label: '16–20 mm', lo: 16, hi: 25 },
    ];
    return defs.map((b) => {
      const sub = filtered.filter((r) => r.precipitation_mm >= b.lo && r.precipitation_mm < b.hi);
      return {
        range: b.label,
        avgDelay: sub.length ? Number(mean(sub.map((r) => r.actual_arrival_delay_min)).toFixed(2)) : 0,
        trips: sub.length,
      };
    });
  }, [filtered]);

  const heatmapMatrix = useMemo(() => {
    const values: number[] = [];
    const matrix = WEATHER_CONDITIONS.map((w) => {
      const cells = EVENT_TYPES.map((ev) => {
        const sub = filtered.filter((r) => r.weather_condition === w && r.event_type === ev);
        const avg = sub.length ? mean(sub.map((r) => r.actual_arrival_delay_min)) : null;
        if (avg !== null) values.push(avg);
        return { weather: w, event: ev, avg, trips: sub.length };
      });
      return { weather: w, cells };
    });
    const minVal = values.length ? Math.min(...values) : 10;
    const maxVal = values.length ? Math.max(...values) : 16;
    return { matrix, minVal, maxVal };
  }, [filtered]);

  const correlations = useMemo(() => {
    const y = filtered.map((r) => r.actual_arrival_delay_min);
    const defs: { label: string; picker: (r: TripRecord) => number }[] = [
      { label: 'Traffic Index', picker: (r) => r.traffic_congestion_index },
      { label: 'Precipitation', picker: (r) => r.precipitation_mm },
      { label: 'Departure Delay', picker: (r) => r.actual_departure_delay_min },
      { label: 'Event Attendance', picker: (r) => r.event_attendance_est },
      { label: 'Temperature (°C)', picker: (r) => r.temperature_C },
      { label: 'Humidity (%)', picker: (r) => r.humidity_percent },
      { label: 'Wind Speed', picker: (r) => r.wind_speed_kmh },
      { label: 'Peak Hour', picker: (r) => r.peak_hour },
      { label: 'Holiday', picker: (r) => r.holiday },
      { label: 'Hour of Day', picker: (r) => r.hour },
    ];
    return defs
      .map((d) => ({
        label: d.label,
        r: Number(pearson(filtered.map(d.picker), y).toFixed(4)),
      }))
      .sort((a, b) => Math.abs(b.r) - Math.abs(a.r));
  }, [filtered]);

  const avgFilteredDelay = filtered.length ? mean(filtered.map((r) => r.actual_arrival_delay_min)) : 0;

  const cellBg = (val: number | null) => {
    if (val === null) return 'bg-slate-50 text-slate-400';
    const span = Math.max(1, heatmapMatrix.maxVal - heatmapMatrix.minVal);
    const norm = (val - heatmapMatrix.minVal) / span;
    if (norm >= 0.72) return 'bg-red-100 text-red-900';
    if (norm >= 0.45) return 'bg-amber-50 text-amber-900';
    return 'bg-emerald-50 text-emerald-900';
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">Weather &amp; Event Analytics</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {filtered.length.toLocaleString()} matching trips · Cohort average delay:{' '}
            <span className="font-mono font-bold text-sky-700">{avgFilteredDelay.toFixed(2)} min</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-700"
          >
            <option value="ALL">All Modes</option>
            {TRANSPORT_TYPES.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <select
            value={seasonFilter}
            onChange={(e) => setSeasonFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-700"
          >
            <option value="ALL">All Seasons</option>
            {SEASONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            value={weatherFilter}
            onChange={(e) => setWeatherFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-700"
          >
            <option value="ALL">All Weather</option>
            {WEATHER_CONDITIONS.map((w) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Weather Impact</h2>
            <p className="text-xs text-slate-500">Avg arrival delay (min) by condition</p>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weatherChart} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'JetBrains Mono' }} axisLine={false} tickLine={false} unit="m" />
                <Tooltip formatter={(v) => [`${Number(v).toFixed(2)} min`, 'Avg Delay']} />
                <ReferenceLine y={avgFilteredDelay} stroke="#64748B" strokeDasharray="3 3" />
                <Bar dataKey="avgDelay" fill="#0284c7" radius={[6, 6, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Event Type Impact</h2>
            <p className="text-xs text-slate-500">Standard day (None) vs city events</p>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={eventChart} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'JetBrains Mono' }} axisLine={false} tickLine={false} unit="m" />
                <Tooltip formatter={(v) => [`${Number(v).toFixed(2)} min`, 'Avg Delay']} />
                <ReferenceLine y={avgFilteredDelay} stroke="#64748B" strokeDasharray="3 3" />
                <Bar dataKey="avgDelay" fill="#8b5cf6" radius={[6, 6, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Precipitation Ranges</h2>
            <p className="text-xs text-slate-500">Avg arrival delay across rainfall buckets</p>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={precipBuckets} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="range" tick={{ fontSize: 10, fill: '#475569' }} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'JetBrains Mono' }} axisLine={false} tickLine={false} unit="m" />
                <Tooltip formatter={(v) => [`${Number(v).toFixed(2)} min`, 'Avg Delay']} />
                <ReferenceLine y={avgFilteredDelay} stroke="#64748B" strokeDasharray="3 3" />
                <Bar dataKey="avgDelay" fill="#f97316" radius={[6, 6, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Weather × Event Risk Matrix</h2>
            <p className="text-xs text-slate-500">Mean arrival delay (min) per pair with trip count n</p>
          </div>
          <div className="overflow-x-auto data-scroll">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr>
                  <th className="py-2 pr-3 text-left font-bold text-slate-500">Weather \ Event</th>
                  {EVENT_TYPES.map((ev) => (
                    <th key={ev} className="py-2 px-1.5 text-center font-bold text-slate-600">
                      {ev}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {heatmapMatrix.matrix.map((row) => (
                  <tr key={row.weather}>
                    <td className="py-1.5 pr-3 font-semibold text-slate-800">{row.weather}</td>
                    {row.cells.map((cell) => (
                      <td key={`${cell.weather}-${cell.event}`} className="p-0.5">
                        <div className={`rounded-lg px-2 py-2 text-center font-mono tabular-nums ${cellBg(cell.avg)}`}>
                          <div className="font-bold">{cell.avg !== null ? cell.avg.toFixed(1) : '—'}</div>
                          <div className="text-[10px] opacity-70">n={cell.trips}</div>
                        </div>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Feature Correlation Check</h2>
            <p className="text-xs text-slate-500">Pearson r with arrival delay (−1 to +1)</p>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={correlations} layout="vertical" margin={{ top: 4, right: 16, left: 10, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis type="number" domain={[-0.2, 0.2]} tick={{ fontSize: 10, fill: '#64748B', fontFamily: 'JetBrains Mono' }} />
                <YAxis type="category" dataKey="label" width={118} tick={{ fontSize: 11, fill: '#334155' }} axisLine={false} tickLine={false} />
                <ReferenceLine x={0} stroke="#64748B" />
                <Tooltip formatter={(v) => [Number(v).toFixed(4), 'Pearson r']} />
                <Bar dataKey="r" maxBarSize={18} radius={[0, 4, 4, 0]}>
                  {correlations.map((c) => (
                    <Cell key={c.label} fill={c.r >= 0 ? '#0284c7' : '#f97316'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
