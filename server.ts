import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const app = express();
app.use(express.json({ limit: '1mb' }));

interface AdvisorContextPayload {
  datasetName?: string;
  totalTrips?: number;
  dateRange?: string;
  avgArrivalDelay?: number;
  avgDepartureDelay?: number;
  delayedRatePct?: number;
  delayThresholdMin?: number;
  topRiskRoutes?: { routeId: string; mode: string; avgDelay: number; delayedRatePct: number }[];
  weatherSummary?: { label: string; avgDelay: number; trips: number }[];
  eventSummary?: { label: string; avgDelay: number; trips: number }[];
  mlSummary?: {
    bestModel: string;
    r2: number;
    mae: number;
    rmse: number;
    baselineRmse: number;
    includeDepartureDelay: boolean;
    topCorrelations: { label: string; r: number }[];
  };
  currentScenario?: {
    routeId: string;
    transportType: string;
    weather: string;
    eventType: string;
    traffic: number;
    precip: number;
    predictedDelayMin: number;
    delayProbPct: number;
    modelName: string;
  };
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

// Compute rich ground-truth stats directly from the CSV dataset on disk
function loadCsvGroundTruth(): Record<string, unknown> | null {
  try {
    const csvPath = path.resolve(__dirname, 'public/assets/aistudio/public_transport_delays_30ddd3ee.csv');
    if (!fs.existsSync(csvPath)) return null;
    const raw = fs.readFileSync(csvPath, 'utf8').trim().split(/\r?\n/);
    if (raw.length < 2) return null;
    const headers = raw[0].split(',');
    const idx = (name: string) => headers.indexOf(name);
    const iArr = idx('actual_arrival_delay_min');
    const iDep = idx('actual_departure_delay_min');
    const iDel = idx('delayed');
    const iDate = idx('date');
    const iMode = idx('transport_type');
    const iPeak = idx('peak_hour');
    const iHol = idx('holiday');
    const iRoute = idx('route_id');

    const rows = raw.slice(1).map((line) => line.split(','));
    const total = rows.length;
    const uniqueDates = Array.from(new Set(rows.map((r) => r[iDate]).filter(Boolean))).sort();
    const numDays = Math.max(1, uniqueDates.length);
    const delayedCount = rows.filter((r) => r[iDel] === '1').length;
    const avgArr = rows.reduce((s, r) => s + Number(r[iArr] || 0), 0) / total;
    const avgDep = rows.reduce((s, r) => s + Number(r[iDep] || 0), 0) / total;

    const byMode: Record<string, { trips: number; delayedTrips: number; avgDelayedPerDay: number; avgTripsPerDay: number; delayedRatePct: number; avgArrivalDelayMin: number }> = {};
    for (const mode of ['Bus', 'Metro', 'Train', 'Tram']) {
      const sub = rows.filter((r) => r[iMode] === mode);
      const d = sub.filter((r) => r[iDel] === '1').length;
      const a = sub.length ? sub.reduce((s, r) => s + Number(r[iArr] || 0), 0) / sub.length : 0;
      byMode[mode] = {
        trips: sub.length,
        delayedTrips: d,
        avgTripsPerDay: Number((sub.length / numDays).toFixed(2)),
        avgDelayedPerDay: Number((d / numDays).toFixed(2)),
        delayedRatePct: sub.length ? Number(((d / sub.length) * 100).toFixed(1)) : 0,
        avgArrivalDelayMin: Number(a.toFixed(2)),
      };
    }

    const peakRows = rows.filter((r) => r[iPeak] === '1');
    const offPeakRows = rows.filter((r) => r[iPeak] === '0');
    const holRows = rows.filter((r) => r[iHol] === '1');
    const nonHolRows = rows.filter((r) => r[iHol] === '0');
    const avgOf = (arr: string[][]) =>
      arr.length ? Number((arr.reduce((s, r) => s + Number(r[iArr] || 0), 0) / arr.length).toFixed(2)) : 0;

    const routeMap = new Map<string, string[][]>();
    rows.forEach((r) => {
      const key = r[iRoute];
      const list = routeMap.get(key) ?? [];
      list.push(r);
      routeMap.set(key, list);
    });
    const allRoutes = Array.from(routeMap.entries())
      .map(([routeId, list]) => {
        const d = list.filter((r) => r[iDel] === '1').length;
        return {
          routeId,
          trips: list.length,
          delayedTrips: d,
          avgDelayMin: avgOf(list),
          delayedRatePct: Number(((d / list.length) * 100).toFixed(1)),
        };
      })
      .sort((a, b) => b.avgDelayMin - a.avgDelayMin);

    return {
      totalTrips: total,
      numDays,
      dateRange: `${uniqueDates[0]} to ${uniqueDates[uniqueDates.length - 1]}`,
      delayedTripsTotal: delayedCount,
      avgDelayedTripsPerDayAllModes: Number((delayedCount / numDays).toFixed(2)),
      avgArrivalDelayMin: Number(avgArr.toFixed(2)),
      avgDepartureDelayMin: Number(avgDep.toFixed(2)),
      delayedRatePct: Number(((delayedCount / total) * 100).toFixed(1)),
      byMode,
      peakAvgDelayMin: avgOf(peakRows),
      offPeakAvgDelayMin: avgOf(offPeakRows),
      holidayAvgDelayMin: avgOf(holRows),
      nonHolidayAvgDelayMin: avgOf(nonHolRows),
      allRoutes,
    };
  } catch {
    return null;
  }
}

const serverCsvStats = loadCsvGroundTruth();

app.post('/api/advisor', async (req: Request, res: Response) => {
  try {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Please check Settings > Secrets to verify GEMINI_API_KEY.',
      });
      return;
    }

    const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
    if (!question || question.length > 1500) {
      res.status(400).json({ error: 'Please provide a question between 1 and 1,500 characters.' });
      return;
    }

    const context = (req.body?.context ?? {}) as AdvisorContextPayload;

    const systemInstruction = [
      'You are the RoutePulse Risk Advisor.',
      'Answer directly and briefly in 2 to 4 short sentences (or up to 3 concise bullet points). No long essays or filler intros.',
      'Use the exact numbers from exactDatasetStats (including byMode daily averages, delayedTrips, and allRoutes).',
      'Never say data is missing if it exists in exactDatasetStats.',
      'Only mention ML model caveats (like R² near 0) if the user explicitly asks about ML accuracy, predictions, or model quality.',
      'Never invent numbers or use markdown tables.',
    ].join(' ');

    const contextBlock = JSON.stringify({
      exactDatasetStats: serverCsvStats,
      weatherSummary: context.weatherSummary,
      eventSummary: context.eventSummary,
      mlTestResults: context.mlSummary,
      currentPredictorScenario: context.currentScenario,
    });

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: systemInstruction,
      input: `Data:\n${contextBlock}\n\nQuestion: ${question}`,
      store: false,
    });

    const reply = interaction.output_text?.trim();
    if (!reply) {
      res.status(502).json({ error: 'The advisor returned an empty response. Please try rephrasing your question.' });
      return;
    }

    res.json({ reply, model: 'gemini-helium' });
  } catch (err) {
    console.error('POST /api/advisor error:', err);
    const message = err instanceof Error ? err.message : 'Failed to generate advisor response.';
    res.status(500).json({ error: message });
  }
});

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', hasGeminiKey: Boolean(getAiClient()) });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  if (isProd) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RoutePulse server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start RoutePulse server:', err);
  process.exit(1);
});
