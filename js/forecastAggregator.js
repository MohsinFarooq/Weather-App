export const DAY = 86400;
const WET = new Set(["Rain", "Drizzle", "Thunderstorm", "Snow"]);

export const isWet = (point) => WET.has(point.conditionMain);

function toPoint(entry) {
  return {
    dt: entry.dt,
    tempC: entry.main.temp,
    feelsLikeC: entry.main.feels_like,
    humidity: entry.main.humidity,
    pressure: entry.main.pressure,
    windSpeedMs: entry.wind?.speed ?? 0,
    windDeg: entry.wind?.deg ?? 0,
    clouds: entry.clouds?.all ?? 0,
    // Millimetres per hour, whichever window the API reports.
    precipitation:
      entry.rain?.["1h"] ?? entry.snow?.["1h"] ?? (entry.rain?.["3h"] ?? entry.snow?.["3h"] ?? 0) / 3,
    pop: Math.round((entry.pop || 0) * 100),
    conditionMain: entry.weather[0].main,
    description: entry.weather[0].description,
    iconCode: entry.weather[0].icon,
  };
}

/** Local midnight (as a UTC timestamp) of the day that contains `dt`. */
export function startOfLocalDay(dt, tzOffsetSec) {
  return Math.floor((dt + tzOffsetSec) / DAY) * DAY - tzOffsetSec;
}

export function buildDailySummaries(points, tzOffsetSec) {
  const groups = new Map();
  for (const point of points) {
    const start = startOfLocalDay(point.dt, tzOffsetSec);
    if (!groups.has(start)) groups.set(start, []);
    groups.get(start).push(point);
  }

  return [...groups].map(([start, entries]) => {
    const noon = start + DAY / 2;
    const midday = entries.reduce((a, b) => (Math.abs(b.dt - noon) < Math.abs(a.dt - noon) ? b : a));
    return {
      start,
      middayDt: midday.dt,
      minTempC: Math.min(...entries.map((e) => e.tempC)),
      maxTempC: Math.max(...entries.map((e) => e.tempC)),
      pop: Math.max(...entries.map((e) => e.pop)),
      conditionMain: midday.conditionMain,
      description: midday.description,
      iconCode: midday.iconCode,
    };
  });
}

export function normalizeWeatherData(current, forecast) {
  const tzOffsetSec = current.timezone ?? forecast.city.timezone ?? 0;
  const upcoming = forecast.list.map(toPoint).filter((point) => point.dt > current.dt);
  // The current reading has no rain chance of its own, so it borrows the next slot's.
  const now = { ...toPoint(current), pop: upcoming[0]?.pop ?? 0 };
  const points = [now, ...upcoming];

  return {
    location: {
      name: current.name || forecast.city.name,
      country: current.sys?.country || forecast.city.country || "",
      lat: current.coord.lat,
      lon: current.coord.lon,
      tzOffsetSec,
    },
    // Above the polar circles the API sends 0 when the sun doesn't rise or set.
    sunrise: current.sys?.sunrise || null,
    sunset: current.sys?.sunset || null,
    points,
    daily: buildDailySummaries(points, tzOffsetSec),
  };
}
