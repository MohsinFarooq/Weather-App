const BASE_URL = "https://api.openweathermap.org/data/2.5";

export class ApiKeyMissingError extends Error {
  constructor() {
    super("Missing OpenWeatherMap API key");
    this.name = "ApiKeyMissingError";
  }
}

export class CityNotFoundError extends Error {
  constructor() {
    super("Location not found");
    this.name = "CityNotFoundError";
  }
}

function getApiKey() {
  return window.WEATHER_APP_CONFIG && window.WEATHER_APP_CONFIG.apiKey;
}

async function fetchJson(url) {
  const response = await fetch(url);
  const json = await response.json();

  if (json.cod !== undefined && Number(json.cod) === 404) {
    throw new CityNotFoundError();
  }
  if (json.cod !== undefined && Number(json.cod) !== 200) {
    throw new Error(json.message || "Weather request failed");
  }

  return json;
}

async function fetchCurrentAndForecast(queryString) {
  const apiKey = getApiKey();
  if (!apiKey) throw new ApiKeyMissingError();

  const [current, forecast] = await Promise.all([
    fetchJson(`${BASE_URL}/weather?${queryString}&units=metric&appid=${apiKey}`),
    fetchJson(`${BASE_URL}/forecast?${queryString}&units=metric&appid=${apiKey}`),
  ]);

  return { current, forecast };
}

export function fetchWeatherByCity(city) {
  return fetchCurrentAndForecast(`q=${encodeURIComponent(city)}`);
}

export function fetchWeatherByCoords(lat, lon) {
  return fetchCurrentAndForecast(`lat=${lat}&lon=${lon}`);
}
