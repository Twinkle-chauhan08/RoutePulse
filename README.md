# RoutePulse — Smart Public Transport Delay Intelligence

An interactive public transport delay analytics and machine learning forecasting web application built on a 2,000-trip transit dataset. **RoutePulse** combines exploratory analytics, in-browser regression and classification models, scenario simulation, and a grounded AI Risk Advisor.

**Live Demo:** [RoutePulse Web App](https://ais-pre-npclk4bkznmurxgiuzpjfx-732983004422.asia-northeast1.run.app)

---

## Key Features

- **Dashboard:** High-level KPIs (trips monitored, average arrival delay, on-time rate, high-risk routes), hourly delay trends by transport mode, feature-group attribution chart, searchable corridor reliability table, and top reliable routes ranking.
- **Delay Predictor:** Simulate arrival delay minutes and delay probability by configuring transport mode, route, origin/destination stations, weather condition, rainfall, temperature, wind, humidity, city events, attendance, traffic congestion, schedule timing, and optional departure delay. Displays the 5 most similar historical trips and automatically logs predictions to history.
- **Weather & Event Analytics:** Interactive mode, season, and weather filters driving weather/event/precipitation impact charts, a Weather × Event risk matrix, and live Pearson correlation bars.
- **Data Explorer:** Search, filter, paginate, and export the 2,000-trip dataset to CSV (`public_transport_delays_filtered.csv`).
- **Model Insights:** Reproducible 80/20 train/test evaluation comparing multiple regression and classification models with an Actual vs. Predicted scatter plot, permutation feature importance chart, residual error distribution, and interactive confusion matrix.
- **Prediction History:** Client-side history persisted in `localStorage` (no account required) with reload-to-predictor, delete, clear-all, and CSV export (`routepulse_prediction_history.csv`).
- **AI Risk Advisor:** Slide-over assistant backed by a server-side Express + Gemini API route (`/api/advisor`) grounded directly in dataset summary statistics and ML test metrics.

---

## Machine Learning Pipeline

All models are trained directly on the 2,000-trip dataset inside `src/lib/mlEngine.ts` using standardized numeric features and one-hot encoded categoricals (with an optional toggle to include or exclude `actual_departure_delay_min`).

- **Split:** 80% train / 20% held-out test
- **Regression Models (Arrival Delay in minutes):**
  - Mean Baseline
  - Ridge Regression (L2)
  - Random Forest (28 trees)
  - Gradient Boosted Trees
- **Classification Models (Delayed > 5 min):**
  - Majority-Class Baseline
  - Logistic Regression (L2)
  - Random Forest Classifier
- **Diagnostics:** MAE, RMSE, R², Accuracy, Precision, Recall, F1, ROC-AUC, confusion matrix, residual distribution, and permutation feature importance.

> **Dataset Signal Note:** In this dataset, individual features exhibit weak linear correlation with arrival delay (`|r| < 0.05`). Regularized models reflect this honestly by predicting near the historical mean rather than overfitting noise.

---

## Dataset Overview

- **File:** `public/assets/aistudio/public_transport_delays_30ddd3ee.csv`
- **Size:** 2,000 trips (`2023-01-01` to `2023-01-22`), 24 columns
- **Coverage:** 20 routes, 50 stations, 4 transport modes (`Bus`, `Metro`, `Train`, `Tram`)
- **Feature Groups:**
  - *Trip & Route:* `trip_id`, `date`, `time`, `transport_type`, `route_id`, `origin_station`, `destination_station`, `scheduled_departure`, `scheduled_arrival`
  - *Weather:* `weather_condition`, `temperature_C`, `humidity_percent`, `wind_speed_kmh`, `precipitation_mm`
  - *Traffic & Events:* `traffic_congestion_index`, `event_type`, `event_attendance_est`
  - *Calendar & Targets:* `holiday`, `peak_hour`, `weekday`, `season`, `actual_departure_delay_min`, `actual_arrival_delay_min`, `delayed`

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **Data Visualization:** Recharts
- **Backend:** Node.js, Express
- **AI Integration:** `@google/genai` (server-side proxy route)
- **Persistence:** Browser `localStorage` for saved prediction scenarios

---

## Project Structure

```text
├── public/
│   ├── assets/aistudio/
│   │   └── public_transport_delays_30ddd3ee.csv   # 2,000-trip transit dataset
│   └── favicon.ico
├── src/
│   ├── components/
│   │   ├── AdvisorDrawer.tsx                      # AI Risk Advisor slide-over panel
│   │   ├── AnalyticsView.tsx                      # Weather & event analytics view
│   │   ├── DashboardView.tsx                      # Executive KPI & corridor overview
│   │   ├── ErrorBoundary.tsx                      # React error boundary
│   │   ├── ExplorerView.tsx                       # Filterable CSV dataset explorer
│   │   ├── HistoryView.tsx                        # Saved prediction history & export
│   │   ├── ModelInsightsView.tsx                  # ML metrics & diagnostic charts
│   │   └── PredictorView.tsx                      # Interactive delay predictor form
│   ├── lib/
│   │   ├── csvData.ts                             # CSV parser, aggregations & export helpers
│   │   ├── mlEngine.ts                            # In-browser ML training & inference engine
│   │   └── types.ts                               # Shared TypeScript interfaces & unions
│   ├── App.tsx                                    # App layout, navigation & state wiring
│   ├── index.css                                  # Tailwind v4 & base styles
│   └── main.tsx                                   # Application entry point
├── server.ts                                      # Express server, stats loader & /api/advisor
├── index.html                                     # HTML entry point & SEO meta tags
├── package.json                                   # Scripts & dependencies
├── tsconfig.json                                  # TypeScript configuration
└── vite.config.ts                                 # Vite configuration
```

---

## API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Returns server status and whether `GEMINI_API_KEY` is configured |
| `POST` | `/api/advisor` | Answers questions grounded in exact dataset statistics and ML test results |

---

## Run Locally

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env
# Add GEMINI_API_KEY in .env to enable the AI Risk Advisor locally

# 3. Start the development server
npm run dev
```

Open `http://localhost:3000`.

### Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Runs the Express + Vite development server on port 3000 |
| `npm run build` | Builds the production client bundle into `dist/` |
| `npm run lint` | Runs TypeScript type checking (`tsc --noEmit`) |
| `npm run start` | Starts the production server |

---

## Future Improvements

- Incorporate time-lagged route delays and real-time GPS headway gaps to strengthen predictive signal
- Add incident, roadwork, and signal-failure features for operational disruption forecasting
- Support custom CSV uploads with automated schema validation and live retraining
