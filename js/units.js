import { startOfLocalDay, DAY } from "./forecastAggregator.js";

export const UNITS = { METRIC: "metric", IMPERIAL: "imperial" };

const POINTS = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];

export function temperatureValue(tempC, unit) {
  // `+ 0` turns -0 into 0, so a hair below freezing doesn't read "-0°".
  return Math.round(unit === UNITS.IMPERIAL ? (tempC * 9) / 5 + 32 : tempC) + 0;
}

export function formatTemperature(tempC, unit) {
  return `${temperatureValue(tempC, unit)}°`.replace("-", "\u2212");
}

export function formatWind(speedMs, deg, unit) {
  const imperial = unit === UNITS.IMPERIAL;
  const speed = Math.round(speedMs * (imperial ? 2.23694 : 3.6));
  if (speed === 0) return "Calm";
  return `${speed} ${imperial ? "mph" : "km/h"} ${POINTS[Math.round(deg / 22.5) % 16]}`;
}

const inZone = (dt, tz, options) =>
  new Date((dt + tz) * 1000).toLocaleString("en-US", { timeZone: "UTC", ...options });

export const formatHour = (dt, tz) => inZone(Math.round(dt / 3600) * 3600, tz, { hour: "numeric" });
export const formatTime = (dt, tz) => inZone(dt, tz, { hour: "numeric", minute: "2-digit" });
export const formatWeekday = (dt, tz, style = "short") => inZone(dt, tz, { weekday: style });

/** "Today", "Tomorrow" or a weekday, relative to `reference` in the place's own time zone. */
export function formatDay(dt, tz, reference, style = "short") {
  const days = Math.round((startOfLocalDay(dt, tz) - startOfLocalDay(reference, tz)) / DAY);
  if (days === 0) return "Today";
  if (days === 1 && style === "long") return "Tomorrow";
  return formatWeekday(dt, tz, style);
}

let regions;
export function countryName(code) {
  if (!code) return "";
  try {
    regions ||= new Intl.DisplayNames(["en"], { type: "region" });
    return regions.of(code) || code;
  } catch {
    return code;
  }
}
