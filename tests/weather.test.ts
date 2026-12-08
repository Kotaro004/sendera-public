// Sendera — previsión del día (v0.8.0): etiquetas del estado del
// tiempo, URL de Open-Meteo y ventana de 16 días. Sin BD ni red:
// fetchDayForecast se prueba en integración con la API real (el
// E2E acepta «no disponible» si la API no responde).
import { describe, expect, it } from 'vitest';
import {
  WEATHER_API_MAX_DAYS,
  forecastUrl,
  isForecastAvailable,
  weatherLabel,
} from '../web/src/weather';

describe('previsión — etiquetas del estado del tiempo (códigos WMO)', () => {
  it('cubre los códigos habituales', () => {
    expect(weatherLabel(0)).toBe('Despejado');
    expect(weatherLabel(1)).toBe('Casi despejado');
    expect(weatherLabel(2)).toBe('Parcialmente nublado');
    expect(weatherLabel(3)).toBe('Nublado');
    expect(weatherLabel(45)).toBe('Niebla');
    expect(weatherLabel(51)).toBe('Llovizna');
    expect(weatherLabel(61)).toBe('Lluvia');
    expect(weatherLabel(71)).toBe('Nieve');
    expect(weatherLabel(80)).toBe('Lluvia intensa');
    expect(weatherLabel(95)).toBe('Tormenta');
    expect(weatherLabel(99)).toBe('Granizo');
  });

  it('un código desconocido no rompe la página', () => {
    expect(weatherLabel(-1)).toBe('Previsión no disponible');
    expect(weatherLabel(999)).toBe('Previsión no disponible');
  });
});

describe('previsión — URL y ventana de Open-Meteo', () => {
  it('la URL pide el día exacto en las coordenadas de la ruta', () => {
    const url = forecastUrl(41.2548, 1.90265, '2026-12-19');
    expect(url).toContain('api.open-meteo.com/v1/forecast');
    expect(url).toContain('latitude=41.2548');
    expect(url).toContain('longitude=1.90265');
    expect(url).toContain('start_date=2026-12-19');
    expect(url).toContain('end_date=2026-12-19');
    expect(url).toContain('temperature_2m_max');
    expect(url).toContain('precipitation_probability_max');
    expect(url).toContain('weathercode');
    expect(url).toContain('timezone=Europe%2FMadrid');
  });

  it('hoy y dentro de 16 días hay previsión; más lejos, no', () => {
    const now = new Date('2026-12-08T10:00:00');
    expect(WEATHER_API_MAX_DAYS).toBe(16);
    expect(isForecastAvailable('2026-12-08', now)).toBe(true);
    expect(isForecastAvailable('2026-12-24', now)).toBe(true);
    expect(isForecastAvailable('2026-12-25', now)).toBe(false);
    expect(isForecastAvailable('2026-12-07', now)).toBe(false);
  });
});
