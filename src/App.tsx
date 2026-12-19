import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calculator,
  Cpu,
  Database,
  History,
  LayoutDashboard,
  LineChart,
  Navigation,
  Sparkles,
} from 'lucide-react';
import type { SavedPrediction } from './lib/types';
import {
  computeDatasetOverview,
  DEFAULT_CSV_URL,
  parseTransitCsv,
  type RouteSummary,
  type TripRecord,
} from './lib/csvData';
import { trainMLPipeline, type ModelKey, type PredictionInput } from './lib/mlEngine';
import { DashboardView } from './components/DashboardView';
import { PredictorView } from './components/PredictorView';
import { AnalyticsView } from './components/AnalyticsView';
import { ExplorerView } from './components/ExplorerView';
import { ModelInsightsView } from './components/ModelInsightsView';
import { HistoryView } from './components/HistoryView';
import { AdvisorDrawer } from './components/AdvisorDrawer';

type TabKey = 'dashboard' | 'predictor' | 'analytics' | 'explorer' | 'insights' | 'history';

const STORAGE_KEY = 'transitiq_prediction_history_v1';

const NAV_ITEMS: { key: TabKey; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: 'dashboard', label: 'Dashboard', shortLabel: 'Dashboard', icon: LayoutDashboard },
  { key: 'predictor', label: 'Delay Predictor', shortLabel: 'Predictor', icon: Calculator },
  { key: 'analytics', label: 'Weather & Event Analytics', shortLabel: 'Analytics', icon: LineChart },
  { key: 'explorer', label: 'Data Explorer', shortLabel: 'Explorer', icon: Database },
  { key: 'insights', label: 'Model Insights', shortLabel: 'ML Insights', icon: Cpu },
  { key: 'history', label: 'Prediction History', shortLabel: 'History', icon: History },
];

function loadLocalHistory(): SavedPrediction[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedPrediction[]) : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');
  const [advisorOpen, setAdvisorOpen] = useState(false);

  // Transit CSV dataset
  const [rows, setRows] = useState<TripRecord[]>([]);
  const [loadingCsv, setLoadingCsv] = useState(true);
  const [csvError, setCsvError] = useState<string | null>(null);

  // ML state
  const [includeDepartureDelay, setIncludeDepartureDelay] = useState(true);
  const [selectedModel, setSelectedModel] = useState<ModelKey>('random_forest');
  const [predictorInput, setPredictorInput] = useState<PredictionInput>({
    transport_type: 'Bus',
    route_id: 'Route_1',
    origin_station: 'Station_1',
    destination_station: 'Station_2',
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

  // Local prediction history (zero accounts / zero sign-in)
  const [savedPredictions, setSavedPredictions] = useState<SavedPrediction[]>(() => loadLocalHistory());

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(savedPredictions));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedPredictions]);

  // Load the transit CSV dataset
  useEffect(() => {
    let active = true;
    setLoadingCsv(true);
    fetch(DEFAULT_CSV_URL)
      .then((res) => {
        if (!res.ok) throw new Error(`Unable to load CSV dataset (HTTP ${res.status}).`);
        return res.text();
      })
      .then((text) => {
        if (!active) return;
        const parsed = parseTransitCsv(text);
        if (parsed.error || parsed.rows.length === 0) {
          throw new Error(parsed.error || 'CSV dataset is empty.');
        }
        setRows(parsed.rows);
        const first = parsed.rows[0];
        setPredictorInput((prev) => ({
          ...prev,
          transport_type: first.transport_type,
          route_id: first.route_id,
          origin_station: first.origin_station,
          destination_station: first.destination_station,
          weather_condition: first.weather_condition,
          precipitation_mm: first.precipitation_mm,
          traffic_congestion_index: first.traffic_congestion_index,
          actual_departure_delay_min: first.actual_departure_delay_min,
        }));
        setCsvError(null);
      })
      .catch((err) => {
        if (!active) return;
        setCsvError(err instanceof Error ? err.message : 'Failed to load CSV dataset.');
      })
      .finally(() => {
        if (active) setLoadingCsv(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const overview = useMemo(() => (rows.length > 0 ? computeDatasetOverview(rows) : null), [rows]);
  const pipeline = useMemo(
    () => (rows.length > 0 ? trainMLPipeline(rows, includeDepartureDelay) : null),
    [rows, includeDepartureDelay],
  );
  const currentPrediction = useMemo(
    () => (pipeline ? pipeline.predict(predictorInput, selectedModel) : null),
    [pipeline, predictorInput, selectedModel],
  );

  const handleSelectRouteForPredictor = useCallback((route: RouteSummary) => {
    setPredictorInput((prev) => ({
      ...prev,
      route_id: route.route_id,
      transport_type: route.primaryMode,
      traffic_congestion_index: Math.round(route.avgTraffic),
      precipitation_mm: Number(route.avgPrecip.toFixed(1)),
      actual_departure_delay_min: Math.round(route.avgDepartureDelay),
    }));
    setActiveTab('predictor');
  }, []);

  const handleSavePrediction = useCallback(
    (label: string) => {
      if (!currentPrediction) return;
      const item: SavedPrediction = {
        id: `pred_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        label,
        transportType: predictorInput.transport_type,
        routeId: predictorInput.route_id,
        originStation: predictorInput.origin_station,
        destinationStation: predictorInput.destination_station,
        weatherCondition: predictorInput.weather_condition,
        eventType: predictorInput.event_type,
        trafficCongestion: predictorInput.traffic_congestion_index,
        precipitationMm: predictorInput.precipitation_mm,
        eventAttendance: predictorInput.event_attendance_est,
        peakHour: predictorInput.peak_hour === 1,
        holiday: predictorInput.holiday === 1,
        weekday: predictorInput.weekday,
        season: predictorInput.season,
        modelName: currentPrediction.modelName,
        predictedDelayMin: currentPrediction.predictedDelayMin,
        delayProbability: currentPrediction.delayProbability,
        riskLevel: currentPrediction.riskLevel,
        includeDepartureDelay,
        departureDelayMin: predictorInput.actual_departure_delay_min,
        createdAtMs: Date.now(),
      };
      setSavedPredictions((prev) => [item, ...prev].slice(0, 100));
    },
    [currentPrediction, predictorInput, includeDepartureDelay],
  );

  const handleDeletePrediction = useCallback((id: string) => {
    setSavedPredictions((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const handleClearAllPredictions = useCallback(() => {
    setSavedPredictions([]);
  }, []);

  const handleLoadPredictionIntoPredictor = useCallback((item: SavedPrediction) => {
    setIncludeDepartureDelay(item.includeDepartureDelay);
    setPredictorInput((prev) => ({
      ...prev,
      transport_type: item.transportType,
      route_id: item.routeId,
      origin_station: item.originStation,
      destination_station: item.destinationStation,
      weather_condition: item.weatherCondition,
      event_type: item.eventType,
      traffic_congestion_index: item.trafficCongestion,
      precipitation_mm: item.precipitationMm,
      event_attendance_est: item.eventAttendance,
      peak_hour: item.peakHour ? 1 : 0,
      holiday: item.holiday ? 1 : 0,
      weekday: item.weekday,
      season: item.season,
      actual_departure_delay_min: item.departureDelayMin,
    }));
    if (item.modelName.includes('Ridge')) setSelectedModel('ridge');
    else if (item.modelName.includes('Gradient')) setSelectedModel('gbr');
    else setSelectedModel('random_forest');
    setActiveTab('predictor');
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-800">
      {/* Top Navigation Header — Faithful TransitIQ Style */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Brand Logo */}
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="flex items-center gap-2.5 shrink-0 cursor-pointer text-left"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-sky-500 to-indigo-600 flex items-center justify-center text-white shadow-sm shadow-sky-500/25">
              <Navigation className="w-5 h-5" />
            </div>
            <div className="leading-tight">
              <span className="font-extrabold text-lg bg-clip-text text-transparent bg-gradient-to-r from-sky-600 via-blue-700 to-indigo-800">
                RoutePulse
              </span>
              <p className="text-[10px] text-slate-400 font-semibold hidden sm:block">
                Smart Transport Analytics
              </p>
            </div>
          </button>

          {/* Desktop 6 Core Tabs */}
          <nav className="hidden lg:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-sky-50 text-sky-700'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.shortLabel}
                </button>
              );
            })}
          </nav>

          {/* AI Risk Advisor Primary Action */}
          <button
            type="button"
            onClick={() => setAdvisorOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-gradient-to-r from-sky-600 to-indigo-700 hover:from-sky-700 hover:to-indigo-800 text-white rounded-xl text-xs font-bold shadow-sm transition whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            AI Risk Advisor
          </button>
        </div>

        {/* Mobile Nav */}
        <div className="lg:hidden border-t border-slate-100 overflow-x-auto data-scroll flex px-4 py-2 gap-1.5 bg-slate-50">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  active ? 'bg-sky-100 text-sky-800' : 'text-slate-600'
                }`}
              >
                {item.shortLabel}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {loadingCsv ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-12 text-center space-y-2">
            <p className="text-sm font-bold text-slate-900">Loading your CSV dataset &amp; training ML models...</p>
            <p className="text-xs text-slate-500">
              Parsing 2,000 real trips and fitting Random Forest, Gradient Boosted Trees, and Ridge Regression
            </p>
          </div>
        ) : csvError || !overview || !pipeline || !currentPrediction ? (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-sm text-red-800">
            {csvError || 'Dataset could not be loaded.'}
          </div>
        ) : (
          <>
            {activeTab === 'dashboard' && (
              <DashboardView
                overview={overview}
                pipeline={pipeline}
                onSelectRouteForPredictor={handleSelectRouteForPredictor}
                onNavigate={(t) => setActiveTab(t)}
              />
            )}
            {activeTab === 'predictor' && (
              <PredictorView
                overview={overview}
                pipeline={pipeline}
                input={predictorInput}
                onChangeInput={setPredictorInput}
                includeDepartureDelay={includeDepartureDelay}
                onToggleIncludeDepartureDelay={setIncludeDepartureDelay}
                selectedModel={selectedModel}
                onChangeModel={setSelectedModel}
                prediction={currentPrediction}
                onPredictAndSave={() => {
                  const autoLabel = `${predictorInput.route_id} · ${predictorInput.weather_condition}${
                    predictorInput.event_type !== 'None' ? ` + ${predictorInput.event_type}` : ''
                  }`;
                  handleSavePrediction(autoLabel);
                }}
              />
            )}
            {activeTab === 'analytics' && <AnalyticsView rows={rows} />}
            {activeTab === 'explorer' && <ExplorerView rows={rows} />}
            {activeTab === 'insights' && (
              <ModelInsightsView
                pipeline={pipeline}
                includeDepartureDelay={includeDepartureDelay}
                onToggleIncludeDepartureDelay={setIncludeDepartureDelay}
              />
            )}
            {activeTab === 'history' && (
              <HistoryView
                predictions={savedPredictions}
                onDelete={handleDeletePrediction}
                onClearAll={handleClearAllPredictions}
                onLoadIntoPredictor={handleLoadPredictionIntoPredictor}
              />
            )}
          </>
        )}
      </main>

      {overview && pipeline && currentPrediction && (
        <AdvisorDrawer
          open={advisorOpen}
          onClose={() => setAdvisorOpen(false)}
          overview={overview}
          pipeline={pipeline}
          currentInput={predictorInput}
          currentPrediction={currentPrediction}
        />
      )}
    </div>
  );
}
