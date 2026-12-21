// The forecast for a place, from Open-Meteo: free, with no key. Only the place,
// rounded to about a kilometer, leaves the Mac.
import type { Place } from '../../location';
import type { Sky } from '../../voice';

export interface Hour {
  /** The place's own local time, YYYY-MM-DDTHH. */
  at: string;
  celsius: number;
  /** Chance of rain, 0 to 100. */
  chance: number;
  /** WMO weather code. */
  code: number;
}
export interface Forecast {
  now: { at: string; celsius: number; code: number; day: boolean };
  hours: Hour[];
}

/** A town by its name, the Brazilian one when there are several. Only the name leaves the Mac. */
export async function placeNamed(name: string): Promise<{ place: Place; name: string } | undefined> {
  const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
  url.search = new URLSearchParams({ name, count: '10', language: 'pt', format: 'json' }).toString();
  const response = await fetch(url, { signal: AbortSignal.timeout(8_000) });
  if (!response.ok) throw new Error(`Open-Meteo respondeu ${response.status}.`);
  const { results = [] } = await response.json() as { results?: { name: string; latitude: number; longitude: number; country_code?: string; population?: number }[] };
  const size = (result: { population?: number }) => result.population ?? 0;
  const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  // "Vitória" is that one before the bigger "Vitória da Conquista".
  const exact = (result: { name: string }) => Number(plain(result.name) === plain(name));
  const [found] = results.sort((a, b) => exact(b) - exact(a) || Number(b.country_code === 'BR') - Number(a.country_code === 'BR') || size(b) - size(a));
  return found && { place: { latitude: found.latitude, longitude: found.longitude }, name: found.name };
}

const freshMs = 15 * 60_000;
let last: { key: string; at: number; forecast: Forecast } | undefined;

export async function forecastFor(place: Place): Promise<Forecast> {
  const key = `${place.latitude},${place.longitude}`;
  if (last?.key === key && Date.now() - last.at < freshMs) return last.forecast;
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.search = new URLSearchParams({
    latitude: String(place.latitude), longitude: String(place.longitude), timezone: 'auto', forecast_days: '8',
    current: 'temperature_2m,weather_code,is_day', hourly: 'temperature_2m,precipitation_probability,weather_code',
  }).toString();
  const response = await fetch(url, { signal: AbortSignal.timeout(8_000) });
  if (!response.ok) throw new Error(`Open-Meteo respondeu ${response.status}.`);
  const data = await response.json() as {
    current: { time: string; temperature_2m: number; weather_code: number; is_day: number };
    hourly: { time: string[]; temperature_2m: (number | null)[]; precipitation_probability: (number | null)[]; weather_code: (number | null)[] };
  };
  const forecast: Forecast = {
    now: { at: data.current.time.slice(0, 13), celsius: data.current.temperature_2m, code: data.current.weather_code, day: data.current.is_day === 1 },
    hours: data.hourly.time.flatMap((time, index) => {
      const celsius = data.hourly.temperature_2m[index];
      const code = data.hourly.weather_code[index];
      return typeof celsius === 'number' && typeof code === 'number'
        ? [{ at: time.slice(0, 13), celsius, code, chance: data.hourly.precipitation_probability[index] ?? 0 }] : [];
    }),
  };
  last = { key, at: Date.now(), forecast };
  return forecast;
}

export const wet = (code: number) => (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95;

/** What a WMO code looks like, and how it is said. */
export function skyOf(code: number, day = true): { sky: Sky; name: string } {
  if (code <= 1) return { sky: day ? 'sun' : 'moon', name: 'céu limpo' };
  if (code === 2) return { sky: 'cloud', name: 'algumas nuvens' };
  if (code === 3) return { sky: 'cloud', name: 'céu nublado' };
  if (code <= 48) return { sky: 'fog', name: 'neblina' };
  if (code <= 57) return { sky: 'rain', name: 'garoa' };
  if (code <= 67) return { sky: 'rain', name: 'chuva' };
  if (code <= 77 || code === 85 || code === 86) return { sky: 'snow', name: 'neve' };
  if (code <= 82) return { sky: 'rain', name: 'pancadas de chuva' };
  return { sky: 'storm', name: 'tempestade' };
}
