export const UNITS = { METRIC: "metric", IMPERIAL: "imperial" };

export function celsiusToFahrenheit(tempC) {
  return (tempC * 9) / 5 + 32;
}

export function msToKmh(speedMs) {
  return speedMs * 3.6;
}

export function msToMph(speedMs) {
  return speedMs * 2.23694;
}

export function formatTemperature(tempC, unit) {
  const value = unit === UNITS.IMPERIAL ? celsiusToFahrenheit(tempC) : tempC;
  const suffix = unit === UNITS.IMPERIAL ? "F" : "C";
  return `${Math.round(value)}°${suffix}`;
}

export function formatWindSpeed(speedMs, unit) {
  const value = unit === UNITS.IMPERIAL ? msToMph(speedMs) : msToKmh(speedMs);
  const suffix = unit === UNITS.IMPERIAL ? "mph" : "km/h";
  return `${Math.round(value)} ${suffix}`;
}

export function formatHourLabel(dtSeconds, tzOffsetSec) {
  const date = new Date((dtSeconds + tzOffsetSec) * 1000);
  const hour = date.getUTCHours();
  const suffix = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  return `${displayHour} ${suffix}`;
}

export function formatTimeLabel(dtSeconds, tzOffsetSec) {
  const date = new Date((dtSeconds + tzOffsetSec) * 1000);
  const hour = date.getUTCHours();
  const minute = date.getUTCMinutes();
  const suffix = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  return `${displayHour}:${String(minute).padStart(2, "0")} ${suffix}`;
}

export function formatDayLabel(dateKey, dtSeconds, tzOffsetSec) {
  const nowLocal = new Date((Math.floor(Date.now() / 1000) + tzOffsetSec) * 1000);
  const todayKey = `${nowLocal.getUTCFullYear()}-${nowLocal.getUTCMonth()}-${nowLocal.getUTCDate()}`;

  const tomorrowLocal = new Date(nowLocal);
  tomorrowLocal.setUTCDate(tomorrowLocal.getUTCDate() + 1);
  const tomorrowKey = `${tomorrowLocal.getUTCFullYear()}-${tomorrowLocal.getUTCMonth()}-${tomorrowLocal.getUTCDate()}`;

  if (dateKey === todayKey) return "Today";
  if (dateKey === tomorrowKey) return "Tomorrow";

  const date = new Date((dtSeconds + tzOffsetSec) * 1000);
  return date.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });
}
