import { formatTemperature, formatHourLabel } from "../units.js";
import { getCompactIconUrl } from "../weatherIcons.js";

export function renderHourlyStrip(weatherData, unit) {
  const el = document.getElementById("hourly-strip");
  const { hourly, location } = weatherData;

  el.innerHTML = hourly
    .map(
      (hour) => `
      <div class="hour-card">
        <p class="hour-card__time">${formatHourLabel(hour.dt, location.tzOffsetSec)}</p>
        <img class="hour-card__icon" src="${getCompactIconUrl(hour.iconCode)}" alt="${hour.conditionMain}" />
        <p class="hour-card__temp">${formatTemperature(hour.tempC, unit)}</p>
        <p class="hour-card__pop"><i class="fa-solid fa-droplet" aria-hidden="true"></i> ${hour.pop}%</p>
      </div>
    `
    )
    .join("");
}
