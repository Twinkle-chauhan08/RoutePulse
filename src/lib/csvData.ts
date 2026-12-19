import type { EventType, SeasonType, TransportType, WeatherCondition } from './types';

export const DEFAULT_CSV_URL = '/assets/aistudio/public_transport_delays_30ddd3ee.csv';

export const TRANSPORT_TYPES: TransportType[] = ['Bus', 'Metro', 'Train', 'Tram'];
export const WEATHER_CONDITIONS: WeatherCondition[] = ['Clear', 'Cloudy', 'Fog', 'Rain', 'Snow', 'Storm'];
export const EVENT_TYPES: EventType[] = ['None', 'Concert', 'Festival', 'Parade', 'Protest', 'Sports'];
export const SEASONS: SeasonType[] = ['Winter', 'Spring', 'Summer', 'Autumn'];
export const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const REQUIRED_CSV_COLUMNS = [
  'trip_id',
  'date',
  'time',
  'transport_type',
  'route_id',
  'origin_station',
  'destination_station',
  'scheduled_departure',
  'scheduled_arrival',
  'actual_departure_delay_min',
  'actual_arrival_delay_min',
  'weather_condition',
  'temperature_C',
  'humidity_percent',
  'wind_speed_kmh',
  'precipitation_mm',
  'event_type',
  'event_attendance_est',
  'traffic_congestion_index',
  'holiday',
  'peak_hour',
  'weekday',
  'season',
  'delayed',
] as const;

export interface TripRecord {
  trip_id: string;
  date: string;
  time: string;
  hour: number;
  transport_type: TransportType;
  route_id: string;
  origin_station: string;
  destination_station: string;
  scheduled_departure: string;
  scheduled_arrival: string;
  actual_departure_delay_min: number;
  actual_arrival_delay_min: number;
  weather_condition: WeatherCondition;
  temperature_C: number;
  humidity_percent: number;
  wind_speed_kmh: number;
  precipitation_mm: number;
  event_type: EventType;
  event_attendance_est: number;
  traffic_congestion_index: number;
  holiday: number;
  peak_hour: number;
  weekday: number;
  season: SeasonType;
  delayed: number;
}

export interface RouteSummary {
  route_id: string;
  trips: number;
  primaryMode: TransportType;
  avgArrivalDelay: number;
  avgDepartureDelay: number;
  delayedRate: number;
  onTimeRate: number;
  avgTraffic: number;
  avgPrecip: number;
  peakTrips: number;
  eventTrips: number;
  worstDelay: number;
  riskTier: 'Low' | 'Moderate' | 'High';
}

export interface ModeSummary {
  transport_type: TransportType;
  trips: number;
  avgDelay: number;
  delayedRate: number;
  onTimeRate: number;
  avgDepartureDelay: number;
}

export interface CategoryDelaySummary {
  label: string;
  trips: number;
  avgDelay: number;
  delayedRate: number;
  maxDelay: number;
}

export interface HourlyModePoint {
  hour: string;
  hourNum: number;
  Bus: number | null;
  Metro: number | null;
  Train: number | null;
  Tram: number | null;
  overall: number;
  trips: number;
}

export interface FeatureCorrelation {
  feature: string;
  label: string;
  rArrivalDelay: number;
  rDelayed: number;
  absR: number;
}

export interface DatasetOverview {
  totalTrips: number;
  dateMin: string;
  dateMax: string;
  uniqueRoutes: number;
  uniqueStations: number;
  avgArrivalDelay: number;
  medianArrivalDelay: number;
  stdArrivalDelay: number;
  minArrivalDelay: number;
  maxArrivalDelay: number;
  avgDepartureDelay: number;
  delayedCount: number;
  onTimeCount: number;
  delayedRate: number;
  onTimeRate: number;
  delayThresholdMin: number;
  highRiskRoutesCount: number;
  avgTraffic: number;
  avgPrecip: number;
  eventTripRate: number;
  peakAvgDelay: number;
  offPeakAvgDelay: number;
  holidayAvgDelay: number;
  nonHolidayAvgDelay: number;
  routes: string[];
  stations: string[];
  routeSummaries: RouteSummary[];
  modeSummaries: ModeSummary[];
  weatherSummaries: CategoryDelaySummary[];
  eventSummaries: CategoryDelaySummary[];
  seasonSummaries: CategoryDelaySummary[];
  hourlyByMode: HourlyModePoint[];
  correlations: FeatureCorrelation[];
}

function normalizeEnum<T extends string>(val: string, allowed: readonly T[], fallback: T): T {
  const match = allowed.find((a) => a.toLowerCase() === val.trim().toLowerCase());
  return match ?? fallback;
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseTransitCsv(csvText: string): { rows: TripRecord[]; error?: string } {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    return { rows: [], error: 'CSV file must contain a header row and at least one trip row.' };
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.trim());
  const indexMap = new Map<string, number>();
  headers.forEach((h, idx) => indexMap.set(h, idx));

  const missing = REQUIRED_CSV_COLUMNS.filter((col) => !indexMap.has(col));
  if (missing.length > 0) {
    return {
      rows: [],
      error: `Missing required CSV columns: ${missing.slice(0, 6).join(', ')}${missing.length > 6 ? '...' : ''}`,
    };
  }

  const rows: TripRecord[] = [];
  for (let i = 1; i < lines.length; i += 1) {
    const cells = parseCsvLine(lines[i]);
    if (cells.length < headers.length) continue;

    const get = (col: string) => cells[indexMap.get(col) ?? 0] ?? '';
    const num = (col: string, fallback = 0) => {
      const n = Number(get(col));
      return Number.isFinite(n) ? n : fallback;
    };

    const timeStr = get('time');
    const hourNum = Number(timeStr.split(':')[0]);
    const hour = Number.isFinite(hourNum) ? Math.min(23, Math.max(0, hourNum)) : 12;

    rows.push({
      trip_id: get('trip_id') || `T${String(i - 1).padStart(5, '0')}`,
      date: get('date'),
      time: timeStr,
      hour,
      transport_type: normalizeEnum(get('transport_type'), TRANSPORT_TYPES, 'Bus'),
      route_id: get('route_id') || 'Route_1',
      origin_station: get('origin_station') || 'Station_1',
      destination_station: get('destination_station') || 'Station_2',
      scheduled_departure: get('scheduled_departure'),
      scheduled_arrival: get('scheduled_arrival'),
      actual_departure_delay_min: num('actual_departure_delay_min'),
      actual_arrival_delay_min: num('actual_arrival_delay_min'),
      weather_condition: normalizeEnum(get('weather_condition'), WEATHER_CONDITIONS, 'Clear'),
      temperature_C: num('temperature_C'),
      humidity_percent: num('humidity_percent'),
      wind_speed_kmh: num('wind_speed_kmh'),
      precipitation_mm: num('precipitation_mm'),
      event_type: normalizeEnum(get('event_type'), EVENT_TYPES, 'None'),
      event_attendance_est: num('event_attendance_est'),
      traffic_congestion_index: num('traffic_congestion_index'),
      holiday: num('holiday') > 0 ? 1 : 0,
      peak_hour: num('peak_hour') > 0 ? 1 : 0,
      weekday: Math.min(6, Math.max(0, Math.round(num('weekday')))),
      season: normalizeEnum(get('season'), SEASONS, 'Winter'),
      delayed: num('delayed') > 0 ? 1 : 0,
    });
  }

  if (rows.length < 20) {
    return { rows: [], error: 'Dataset needs at least 20 valid trip rows to train ML models.' };
  }

  return { rows };
}

export function mean(values: number[]): number {
  if (values.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < values.length; i += 1) sum += values[i];
  return sum / values.length;
}

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

export function stdDev(values: number[]): number {
  if (values.length === 0) return 0;
  const m = mean(values);
  let sumSq = 0;
  for (let i = 0; i < values.length; i += 1) {
    const d = values[i] - m;
    sumSq += d * d;
  }
  return Math.sqrt(sumSq / values.length);
}

export function pearson(x: number[], y: number[]): number {
  const n = Math.min(x.length, y.length);
  if (n < 2) return 0;
  const mx = mean(x);
  const my = mean(y);
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i += 1) {
    const vx = x[i] - mx;
    const vy = y[i] - my;
    num += vx * vy;
    dx += vx * vx;
    dy += vy * vy;
  }
  const denom = Math.sqrt(dx * dy);
  return denom === 0 ? 0 : num / denom;
}

export function computeDatasetOverview(rows: TripRecord[]): DatasetOverview {
  const delays = rows.map((r) => r.actual_arrival_delay_min);
  const delayedFlags = rows.map((r) => r.delayed);
  const delayedRows = rows.filter((r) => r.delayed === 1);
  const onTimeRows = rows.filter((r) => r.delayed === 0);

  const dates = rows.map((r) => r.date).filter(Boolean).sort();
  const routeSet = new Set<string>();
  const stationSet = new Set<string>();
  rows.forEach((r) => {
    routeSet.add(r.route_id);
    stationSet.add(r.origin_station);
    stationSet.add(r.destination_station);
  });

  const naturalSort = (a: string, b: string) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });

  const routes = Array.from(routeSet).sort(naturalSort);
  const stations = Array.from(stationSet).sort(naturalSort);

  // Route summaries
  const routeMap = new Map<string, TripRecord[]>();
  rows.forEach((r) => {
    const list = routeMap.get(r.route_id) ?? [];
    list.push(r);
    routeMap.set(r.route_id, list);
  });

  const routeSummaries: RouteSummary[] = Array.from(routeMap.entries())
    .map(([route_id, list]) => {
      const modeCounts = new Map<TransportType, number>();
      list.forEach((r) => modeCounts.set(r.transport_type, (modeCounts.get(r.transport_type) ?? 0) + 1));
      let primaryMode: TransportType = 'Bus';
      let bestCount = -1;
      modeCounts.forEach((c, m) => {
        if (c > bestCount) {
          bestCount = c;
          primaryMode = m;
        }
      });

      const avgArrivalDelay = mean(list.map((r) => r.actual_arrival_delay_min));
      const delayedRate = list.filter((r) => r.delayed === 1).length / list.length;
      const riskTier: 'Low' | 'Moderate' | 'High' =
        delayedRate >= 0.78 || avgArrivalDelay >= 14.2
          ? 'High'
          : delayedRate >= 0.72 || avgArrivalDelay >= 12.8
            ? 'Moderate'
            : 'Low';

      return {
        route_id,
        trips: list.length,
        primaryMode,
        avgArrivalDelay,
        avgDepartureDelay: mean(list.map((r) => r.actual_departure_delay_min)),
        delayedRate,
        onTimeRate: 1 - delayedRate,
        avgTraffic: mean(list.map((r) => r.traffic_congestion_index)),
        avgPrecip: mean(list.map((r) => r.precipitation_mm)),
        peakTrips: list.filter((r) => r.peak_hour === 1).length,
        eventTrips: list.filter((r) => r.event_type !== 'None').length,
        worstDelay: Math.max(...list.map((r) => r.actual_arrival_delay_min)),
        riskTier,
      };
    })
    .sort((a, b) => b.avgArrivalDelay - a.avgArrivalDelay);

  // Mode summaries
  const modeSummaries: ModeSummary[] = TRANSPORT_TYPES.map((transport_type) => {
    const list = rows.filter((r) => r.transport_type === transport_type);
    const delayedRate = list.length ? list.filter((r) => r.delayed === 1).length / list.length : 0;
    return {
      transport_type,
      trips: list.length,
      avgDelay: mean(list.map((r) => r.actual_arrival_delay_min)),
      delayedRate,
      onTimeRate: 1 - delayedRate,
      avgDepartureDelay: mean(list.map((r) => r.actual_departure_delay_min)),
    };
  }).filter((m) => m.trips > 0);

  const groupSummaries = (labels: string[], picker: (r: TripRecord) => string): CategoryDelaySummary[] =>
    labels
      .map((label) => {
        const list = rows.filter((r) => picker(r) === label);
        if (list.length === 0) return null;
        return {
          label,
          trips: list.length,
          avgDelay: mean(list.map((r) => r.actual_arrival_delay_min)),
          delayedRate: list.filter((r) => r.delayed === 1).length / list.length,
          maxDelay: Math.max(...list.map((r) => r.actual_arrival_delay_min)),
        };
      })
      .filter((x): x is CategoryDelaySummary => x !== null);

  // Hourly trend by mode
  const hoursPresent = Array.from(new Set(rows.map((r) => r.hour))).sort((a, b) => a - b);
  const hourlyByMode: HourlyModePoint[] = hoursPresent.map((hourNum) => {
    const atHour = rows.filter((r) => r.hour === hourNum);
    const avgFor = (m: TransportType): number | null => {
      const sub = atHour.filter((r) => r.transport_type === m);
      return sub.length > 0 ? Number(mean(sub.map((r) => r.actual_arrival_delay_min)).toFixed(2)) : null;
    };
    return {
      hour: `${String(hourNum).padStart(2, '0')}:00`,
      hourNum,
      Bus: avgFor('Bus'),
      Metro: avgFor('Metro'),
      Train: avgFor('Train'),
      Tram: avgFor('Tram'),
      overall: Number(mean(atHour.map((r) => r.actual_arrival_delay_min)).toFixed(2)),
      trips: atHour.length,
    };
  });

  // Correlations
  const numericFeatures: { key: keyof TripRecord; label: string }[] = [
    { key: 'actual_departure_delay_min', label: 'Departure Delay (min)' },
    { key: 'traffic_congestion_index', label: 'Traffic Congestion Index' },
    { key: 'precipitation_mm', label: 'Precipitation (mm)' },
    { key: 'event_attendance_est', label: 'Event Attendance Est.' },
    { key: 'temperature_C', label: 'Temperature (°C)' },
    { key: 'humidity_percent', label: 'Humidity (%)' },
    { key: 'wind_speed_kmh', label: 'Wind Speed (km/h)' },
    { key: 'holiday', label: 'Holiday Flag' },
    { key: 'peak_hour', label: 'Peak Hour Flag' },
    { key: 'weekday', label: 'Weekday (0–6)' },
    { key: 'hour', label: 'Departure Hour' },
  ];

  const correlations: FeatureCorrelation[] = numericFeatures
    .map(({ key, label }) => {
      const vals = rows.map((r) => Number(r[key]));
      const rArr = pearson(vals, delays);
      const rDel = pearson(vals, delayedFlags);
      return {
        feature: String(key),
        label,
        rArrivalDelay: rArr,
        rDelayed: rDel,
        absR: Math.abs(rArr),
      };
    })
    .sort((a, b) => b.absR - a.absR);

  const thresholdCandidate =
    delayedRows.length > 0 && onTimeRows.length > 0
      ? Math.max(...onTimeRows.map((r) => r.actual_arrival_delay_min))
      : 5;

  return {
    totalTrips: rows.length,
    dateMin: dates[0] ?? '—',
    dateMax: dates[dates.length - 1] ?? '—',
    uniqueRoutes: routes.length,
    uniqueStations: stations.length,
    avgArrivalDelay: mean(delays),
    medianArrivalDelay: median(delays),
    stdArrivalDelay: stdDev(delays),
    minArrivalDelay: Math.min(...delays),
    maxArrivalDelay: Math.max(...delays),
    avgDepartureDelay: mean(rows.map((r) => r.actual_departure_delay_min)),
    delayedCount: delayedRows.length,
    onTimeCount: onTimeRows.length,
    delayedRate: delayedRows.length / rows.length,
    onTimeRate: onTimeRows.length / rows.length,
    delayThresholdMin: thresholdCandidate,
    highRiskRoutesCount: routeSummaries.filter((r) => r.riskTier === 'High').length,
    avgTraffic: mean(rows.map((r) => r.traffic_congestion_index)),
    avgPrecip: mean(rows.map((r) => r.precipitation_mm)),
    eventTripRate: rows.filter((r) => r.event_type !== 'None').length / rows.length,
    peakAvgDelay: mean(rows.filter((r) => r.peak_hour === 1).map((r) => r.actual_arrival_delay_min)),
    offPeakAvgDelay: mean(rows.filter((r) => r.peak_hour === 0).map((r) => r.actual_arrival_delay_min)),
    holidayAvgDelay: mean(rows.filter((r) => r.holiday === 1).map((r) => r.actual_arrival_delay_min)),
    nonHolidayAvgDelay: mean(rows.filter((r) => r.holiday === 0).map((r) => r.actual_arrival_delay_min)),
    routes,
    stations,
    routeSummaries,
    modeSummaries,
    weatherSummaries: groupSummaries(WEATHER_CONDITIONS, (r) => r.weather_condition),
    eventSummaries: groupSummaries(EVENT_TYPES, (r) => r.event_type),
    seasonSummaries: groupSummaries(SEASONS, (r) => r.season),
    hourlyByMode,
    correlations,
  };
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number | boolean)[][]): void {
  const escape = (val: string | number | boolean) => {
    const str = String(val);
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
