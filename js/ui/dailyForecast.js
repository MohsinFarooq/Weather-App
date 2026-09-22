import { formatTemperature, formatDayLabel } from "../units.js";
import { getCompactIconUrl } from "../weatherIcons.js";

export function renderDailyForecast(weatherData, unit) {
  const el = document.getElementById("daily-forecast");
  const { daily, location } = weatherData;

  el.innerHTML = daily
    .map(
      (day) => `
      <div class="day-card">
        <p class="day-card__label">${formatDayLabel(day.date, day.dt, location.tzOffsetSec)}</p>
        <img class="day-card__icon" src="${getCompactIconUrl(day.iconCode)}" alt="${day.conditionMain}" />
        <p class="day-card__pop"><i class="fa-solid fa-droplet" aria-hidden="true"></i> ${day.pop}%</p>
        <p class="day-card__temps"><span class="day-card__max">${formatTemperature(day.maxTempC, unit)}</span><span class="day-card__min">${formatTemperature(day.minTempC, unit)}</span></p>
      </div>
    `
    )
    .join("");
}
