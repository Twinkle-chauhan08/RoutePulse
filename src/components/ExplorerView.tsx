import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Database, Download, Search } from 'lucide-react';
import {
  downloadCsv,
  EVENT_TYPES,
  REQUIRED_CSV_COLUMNS,
  TRANSPORT_TYPES,
  WEATHER_CONDITIONS,
  type TripRecord,
} from '../lib/csvData';

interface ExplorerViewProps {
  rows: TripRecord[];
}

const PAGE_SIZE = 25;

export const ExplorerView: React.FC<ExplorerViewProps> = ({ rows }) => {
  const [search, setSearch] = useState('');
  const [modeFilter, setModeFilter] = useState('ALL');
  const [weatherFilter, setWeatherFilter] = useState('ALL');
  const [eventFilter, setEventFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'DELAYED' | 'ONTIME'>('ALL');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (modeFilter !== 'ALL' && r.transport_type !== modeFilter) return false;
      if (weatherFilter !== 'ALL' && r.weather_condition !== weatherFilter) return false;
      if (eventFilter !== 'ALL' && r.event_type !== eventFilter) return false;
      if (statusFilter === 'DELAYED' && r.delayed !== 1) return false;
      if (statusFilter === 'ONTIME' && r.delayed !== 0) return false;
      if (!q) return true;
      return (
        r.trip_id.toLowerCase().includes(q) ||
        r.route_id.toLowerCase().includes(q) ||
        r.origin_station.toLowerCase().includes(q) ||
        r.destination_station.toLowerCase().includes(q) ||
        r.date.toLowerCase().includes(q)
      );
    });
  }, [rows, search, modeFilter, weatherFilter, eventFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = useMemo(
    () => filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
    [filtered, currentPage],
  );

  const handleExport = () => {
    downloadCsv(
      'public_transport_delays_filtered.csv',
      [...REQUIRED_CSV_COLUMNS],
      filtered.map((r) => [
        r.trip_id,
        r.date,
        r.time,
        r.transport_type,
        r.route_id,
        r.origin_station,
        r.destination_station,
        r.scheduled_departure,
        r.scheduled_arrival,
        r.actual_departure_delay_min,
        r.actual_arrival_delay_min,
        r.weather_condition,
        r.temperature_C,
        r.humidity_percent,
        r.wind_speed_kmh,
        r.precipitation_mm,
        r.event_type,
        r.event_attendance_est,
        r.traffic_congestion_index,
        r.holiday,
        r.peak_hour,
        r.weekday,
        r.season,
        r.delayed,
      ]),
    );
  };

  return (
    <div className="space-y-5">
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">Data Explorer</h1>
            <p className="text-xs text-slate-500">
              Showing <span className="font-mono font-bold text-slate-800">{filtered.length.toLocaleString()}</span> of{' '}
              <span className="font-mono font-bold text-slate-800">{rows.length.toLocaleString()}</span> trips from{' '}
              <span className="font-mono text-sky-700">public_transport_delays.csv</span>
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 rounded-xl transition cursor-pointer shrink-0"
        >
          <Download className="w-4 h-4" />
          Export Filtered CSV
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex flex-wrap items-center gap-2 text-xs">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search trip ID, route, station, or date..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>
        <select
          value={modeFilter}
          onChange={(e) => {
            setModeFilter(e.target.value);
            setPage(1);
          }}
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
          value={weatherFilter}
          onChange={(e) => {
            setWeatherFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-700"
        >
          <option value="ALL">All Weather</option>
          {WEATHER_CONDITIONS.map((w) => (
            <option key={w} value={w}>
              {w}
            </option>
          ))}
        </select>
        <select
          value={eventFilter}
          onChange={(e) => {
            setEventFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-700"
        >
          <option value="ALL">All Events</option>
          {EVENT_TYPES.map((ev) => (
            <option key={ev} value={ev}>
              {ev}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as typeof statusFilter);
            setPage(1);
          }}
          className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-700"
        >
          <option value="ALL">All Status</option>
          <option value="DELAYED">Delayed (=1)</option>
          <option value="ONTIME">On-Time (=0)</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="overflow-x-auto data-scroll">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[11px] font-bold">
                <th className="py-3 px-3 text-left">Trip ID</th>
                <th className="py-3 px-3 text-left">Date / Time</th>
                <th className="py-3 px-3 text-left">Mode / Route</th>
                <th className="py-3 px-3 text-left">O–D Pair</th>
                <th className="py-3 px-3 text-left">Weather</th>
                <th className="py-3 px-3 text-right">Precip</th>
                <th className="py-3 px-3 text-left">Event</th>
                <th className="py-3 px-3 text-right">Traffic</th>
                <th className="py-3 px-3 text-right">Dep</th>
                <th className="py-3 px-3 text-right">Arr Delay</th>
                <th className="py-3 px-3 text-left">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pageRows.map((r) => (
                <tr key={r.trip_id} className="hover:bg-sky-50/40 transition-colors">
                  <td className="py-2.5 px-3 font-mono font-bold text-slate-900">{r.trip_id}</td>
                  <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                    {r.date} {r.time.slice(0, 5)}
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <span className="font-medium text-slate-700">{r.transport_type}</span>
                    <span className="text-slate-300 mx-1">·</span>
                    <span className="font-mono text-slate-900">{r.route_id}</span>
                  </td>
                  <td className="py-2.5 px-3 font-mono text-slate-600 whitespace-nowrap">
                    {r.origin_station} → {r.destination_station}
                  </td>
                  <td className="py-2.5 px-3 text-slate-700">{r.weather_condition}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                    {r.precipitation_mm.toFixed(1)}
                  </td>
                  <td className="py-2.5 px-3 text-slate-700">{r.event_type}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                    {r.traffic_congestion_index}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                    {r.actual_departure_delay_min}m
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-slate-900">
                    {r.actual_arrival_delay_min}m
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-md font-semibold text-[11px] ${
                        r.delayed === 1 ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {r.delayed === 1 ? 'Delayed' : 'On-time'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
          <span className="font-mono tabular-nums">
            Page {currentPage} of {totalPages}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 disabled:opacity-40 cursor-pointer font-semibold"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Prev
            </button>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 disabled:opacity-40 cursor-pointer font-semibold"
            >
              Next
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
