const DEFAULT_BASE_URL = "https://api.openweathermap.org/data/2.5";
const PLACEHOLDER_KEY = "YOUR_OPENWEATHERMAP_API_KEY";
const TIMEOUT_MS = 12000;

export class ApiKeyMissingError extends Error {}
export class ApiKeyRejectedError extends Error {}
export class CityNotFoundError extends Error {}
export class RateLimitError extends Error {}
export class ServiceError extends Error {}

function getConfig() {
  return window.WEATHER_APP_CONFIG || {};
}

function getApiKey() {
  const { apiKey } = getConfig();
  return apiKey && apiKey !== PLACEHOLDER_KEY ? apiKey : null;
}

async function fetchJson(path, params, signal) {
  const base = getConfig().apiBase || DEFAULT_BASE_URL;
  const response = await fetch(`${base}/${path}?${params}`, { signal });

  let json;
  try {
    json = await response.json();
  } catch {
    throw new ServiceError(`Unreadable response (${response.status})`);
  }

  const code = Number(json.cod ?? response.status);
  if (code === 200) return json;
  // 400 is what the API returns for a query it can't read as a place, such as "?".
  if (code === 404 || code === 400) throw new CityNotFoundError();
  if (code === 401) throw new ApiKeyRejectedError();
  if (code === 429) throw new RateLimitError();
  throw new ServiceError(json.message || `Status ${code}`);
}

/** `query` is either { q } or { lat, lon }. Aborting `signal` rejects with an AbortError. */
export async function fetchWeather(query, signal) {
  const appid = getApiKey();
  if (!appid) throw new ApiKeyMissingError();

  const params = new URLSearchParams({ ...query, units: "metric", appid });
  const request = new AbortController();
  const cancel = () => request.abort(signal.reason);
  signal.addEventListener("abort", cancel, { once: true });
  const timer = setTimeout(() => request.abort(new DOMException("Timed out", "TimeoutError")), TIMEOUT_MS);

  try {
    const [current, forecast] = await Promise.all([
      fetchJson("weather", params, request.signal),
      fetchJson("forecast", params, request.signal),
    ]);
    return { current, forecast };
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", cancel);
  }
}
