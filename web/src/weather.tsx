import { useEffect, useState } from 'react';
import { tr } from './i18n';

/** Previsión del día de la quedada (v0.8.0): Open-Meteo, gratis y
 * sin clave. El frontend la pide directamente (la CSP permite
 * api.open-meteo.com en connect-src). Open-Meteo da hasta 16 días;
 * si la fecha queda más lejos o la API falla, se muestra
 * «Previsión no disponible» sin romper la página. */

export interface DayForecast {
  max: number;
  min: number;
  rainProb: number | null;
  code: number;
}

export const WEATHER_API_MAX_DAYS = 16;

export function forecastUrl(latitude: number, longitude: number, date: string): string {
  return (
    'https://api.open-meteo.com/v1/forecast?latitude=' + latitude +
    '&longitude=' + longitude +
    '&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weathercode' +
    '&timezone=Europe%2FMadrid&start_date=' + date + '&end_date=' + date
  );
}

export function isForecastAvailable(dateIso: string, now = new Date()): boolean {
  const day = dateIso.slice(0, 10);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(day + 'T00:00:00');
  const diffDays = Math.round((target.getTime() - today.getTime()) / 86400000);
  return diffDays >= 0 && diffDays <= WEATHER_API_MAX_DAYS;
}

/** Etiqueta del estado del tiempo según el código WMO de Open-Meteo. */
export function weatherLabel(code: number): string {
  if (code === 0) return tr('Despejado');
  if (code === 1) return tr('Casi despejado');
  if (code === 2) return tr('Parcialmente nublado');
  if (code === 3) return tr('Nublado');
  if (code === 45 || code === 48) return tr('Niebla');
  if (code >= 51 && code <= 57) return tr('Llovizna');
  if (code >= 61 && code <= 67) return tr('Lluvia');
  if (code >= 71 && code <= 77) return tr('Nieve');
  if (code >= 80 && code <= 82) return tr('Lluvia intensa');
  if (code >= 85 && code <= 86) return tr('Nieve');
  if (code === 95) return tr('Tormenta');
  if (code === 96 || code === 99) return tr('Granizo');
  return tr('Previsión no disponible');
}

export async function fetchDayForecast(latitude: number, longitude: number, dateIso: string): Promise<DayForecast | null> {
  const day = dateIso.slice(0, 10);
  if (!isForecastAvailable(dateIso)) return null;
  const res = await fetch(forecastUrl(latitude, longitude, day));
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  const daily = data?.daily;
  if (!daily?.temperature_2m_max?.length) return null;
  return {
    max: Math.round(daily.temperature_2m_max[0]),
    min: Math.round(daily.temperature_2m_min[0]),
    rainProb: daily.precipitation_probability_max?.[0] ?? null,
    code: daily.weathercode?.[0] ?? -1,
  };
}

export function WeatherForecast({ latitude, longitude, date }: { latitude: number | null | undefined; longitude: number | null | undefined; date: string }) {
  const [forecast, setForecast] = useState<DayForecast | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    if (latitude == null || longitude == null) { setForecast(null); return; }
    setForecast(undefined);
    fetchDayForecast(latitude, longitude, date)
      .then((f) => { if (live) setForecast(f); })
      .catch(() => { if (live) setForecast(null); });
    return () => { live = false; };
  }, [latitude, longitude, date]);
  if (forecast === undefined) return <p className="muted">{tr('Cargando…')}</p>;
  if (forecast === null) return <p className="muted">{tr('Previsión no disponible')}</p>;
  return (
    <p className="weather">
      <strong>{weatherLabel(forecast.code)}</strong>
      {' · '}{tr('Máx.')} {forecast.max}° · {tr('Mín.')} {forecast.min}°
      {forecast.rainProb != null ? ` · ${tr('Prob. de lluvia')} ${forecast.rainProb}%` : ''}
    </p>
  );
}
