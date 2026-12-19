export type TransportType = 'Bus' | 'Metro' | 'Train' | 'Tram';
export type WeatherCondition = 'Clear' | 'Cloudy' | 'Fog' | 'Rain' | 'Snow' | 'Storm';
export type EventType = 'None' | 'Concert' | 'Festival' | 'Parade' | 'Protest' | 'Sports';
export type SeasonType = 'Winter' | 'Spring' | 'Summer' | 'Autumn';
export type RiskLevel = 'Low' | 'Moderate' | 'High';

export interface SavedPrediction {
  id: string;
  label: string;
  transportType: TransportType;
  routeId: string;
  originStation: string;
  destinationStation: string;
  weatherCondition: WeatherCondition;
  eventType: EventType;
  trafficCongestion: number;
  precipitationMm: number;
  eventAttendance: number;
  peakHour: boolean;
  holiday: boolean;
  weekday: number;
  season: SeasonType;
  modelName: string;
  predictedDelayMin: number;
  delayProbability: number;
  riskLevel: RiskLevel;
  includeDepartureDelay: boolean;
  departureDelayMin: number;
  createdAtMs: number;
}
