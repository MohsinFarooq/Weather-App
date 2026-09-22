function localDateKeyAndHour(dtSeconds, tzOffsetSec) {
  const shifted = new Date((dtSeconds + tzOffsetSec) * 1000);
  const key = `${shifted.getUTCFullYear()}-${shifted.getUTCMonth()}-${shifted.getUTCDate()}`;
  return { key, hour: shifted.getUTCHours() };
}

export function buildHourlySlice(list, limit = 16) {
  return list.slice(0, limit).map((entry) => ({
    dt: entry.dt,
    tempC: entry.main.temp,
    pop: Math.round((entry.pop || 0) * 100),
    conditionMain: entry.weather[0].main,
    iconCode: entry.weather[0].icon,
  }));
}

export function buildDailySummaries(list, tzOffsetSec) {
  const groups = new Map();

  for (const entry of list) {
    const { key, hour } = localDateKeyAndHour(entry.dt, tzOffsetSec);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ entry, hour });
  }

  const days = [];
  for (const [key, bucketed] of groups) {
    const entries = bucketed.map((b) => b.entry);
    const minTempC = Math.min(...entries.map((e) => e.main.temp_min));
    const maxTempC = Math.max(...entries.map((e) => e.main.temp_max));
    const pop = Math.round(Math.max(...entries.map((e) => e.pop || 0)) * 100);

    let representative = bucketed[0];
    let bestDiff = Infinity;
    for (const b of bucketed) {
      const diff = Math.abs(b.hour - 12);
      if (diff < bestDiff) {
        bestDiff = diff;
        representative = b;
      }
    }

    days.push({
      date: key,
      dt: bucketed[0].entry.dt,
      minTempC,
      maxTempC,
      pop,
      conditionMain: representative.entry.weather[0].main,
      iconCode: representative.entry.weather[0].icon,
    });
  }

  return days;
}

export function normalizeWeatherData(current, forecast) {
  const tzOffsetSec = current.timezone ?? forecast.city.timezone ?? 0;

  const location = {
    name: current.name || forecast.city.name,
    country: current.sys?.country || forecast.city.country,
    lat: current.coord.lat,
    lon: current.coord.lon,
    tzOffsetSec,
  };

  const currentData = {
    tempC: current.main.temp,
    feelsLikeC: current.main.feels_like,
    humidity: current.main.humidity,
    pressure: current.main.pressure,
    windSpeedMs: current.wind.speed,
    windDeg: current.wind.deg,
    description: current.weather[0].description,
    conditionMain: current.weather[0].main,
    iconCode: current.weather[0].icon,
    sunrise: current.sys.sunrise,
    sunset: current.sys.sunset,
    dt: current.dt,
  };

  return {
    location,
    current: currentData,
    hourly: buildHourlySlice(forecast.list),
    daily: buildDailySummaries(forecast.list, tzOffsetSec),
  };
}
