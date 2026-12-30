import { isWet } from "../forecastAggregator.js";
import { countryName, formatDay, formatHour, formatTemperature, formatTime, formatWind } from "../units.js";
import { byId, setText } from "./dom.js";

const WET_NAMES = { Rain: "Rain", Drizzle: "Drizzle", Thunderstorm: "Thunderstorms", Snow: "Snow" };

export function initReading({ onJump }) {
  const node = {
    place: byId("place"),
    country: byId("country"),
    when: byId("when"),
    back: byId("back-to-now"),
    temperature: byId("temperature"),
    description: byId("description"),
    feels: byId("feels-like"),
    high: byId("high"),
    low: byId("low"),
    next: byId("next-change"),
    humidity: byId("humidity"),
    wind: byId("wind"),
    vane: byId("wind-vane"),
    pressure: byId("pressure"),
    pop: byId("pop"),
    popLabel: byId("pop-label"),
    sunrise: byId("sunrise"),
    sunset: byId("sunset"),
  };
  let jumpTo = null;

  node.back.addEventListener("click", () => onJump("now"));
  node.next.addEventListener("click", () => jumpTo && onJump(jumpTo));

  /** Things that belong to the whole forecast rather than one moment in it. */
  function renderPlace({ weather, sampler }) {
    const { location, points } = weather;
    const tz = location.tzOffsetSec;
    setText(node.place, location.name);
    setText(node.country, countryName(location.country));

    const { wetNow, change } = sampler.nextChange();
    jumpTo = change ? change.dt : null;
    node.next.disabled = !change;
    if (!change) {
      setText(node.next, wetNow ? "Staying wet for the next five days" : "No rain in the next five days");
      return;
    }
    const day = formatDay(change.dt, tz, points[0].dt, "long");
    const hour = formatHour(change.dt, tz);
    const soon = day === "Today" || day === "Tomorrow";
    const at = soon ? `${hour} ${day.toLowerCase()}` : `${day}, ${hour}`;
    if (wetNow) setText(node.next, `Dry by ${at}`);
    else setText(node.next, `${WET_NAMES[change.conditionMain]} ${soon ? "at " : ""}${at}`);
  }

  /** Everything that changes as the timeline moves. */
  function render({ weather, unit, isNow }, sample) {
    const tz = weather.location.tzOffsetSec;
    const now = weather.points[0].dt;
    const dayStart = weather.daily.findLast((d) => d.start <= sample.dt) || weather.daily[0];

    setText(
      node.when,
      isNow
        ? `Now, ${formatTime(now, tz)}`
        : `${formatDay(sample.dt, tz, now, "long")}, ${formatHour(sample.dt, tz)}`
    );
    node.back.hidden = isNow;
    setText(node.temperature, formatTemperature(sample.tempC, unit));
    setText(node.description, sample.description);
    setText(node.feels, `Feels like ${formatTemperature(sample.feelsLikeC, unit)}`);
    setText(node.high, formatTemperature(dayStart.maxTempC, unit));
    setText(node.low, formatTemperature(dayStart.minTempC, unit));

    setText(node.humidity, `${Math.round(sample.humidity)}%`);
    setText(node.wind, formatWind(sample.windSpeedMs, sample.windDeg, unit));
    node.vane.style.rotate = `${Math.round(sample.windDeg + 180)}deg`;
    node.vane.toggleAttribute("hidden", sample.windSpeedMs < 0.14);
    setText(node.pressure, `${Math.round(sample.pressure)} hPa`);
    setText(node.popLabel, isWet(sample) && sample.conditionMain === "Snow" ? "Chance of snow" : "Chance of rain");
    setText(node.pop, `${Math.round(sample.pop)}%`);

    // Polar day and night have no sunrise or sunset to give.
    setText(node.sunrise, weather.sunrise ? formatTime(weather.sunrise, tz) : "None today");
    setText(node.sunset, weather.sunset ? formatTime(weather.sunset, tz) : "None today");
  }

  return { renderPlace, render };
}
