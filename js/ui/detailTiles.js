import { formatWindSpeed, formatTimeLabel } from "../units.js";

export function renderDetailTiles(weatherData, unit) {
  const el = document.getElementById("detail-tiles");
  const { current, location, daily } = weatherData;
  const chanceOfRain = daily[0] ? daily[0].pop : 0;

  const tiles = [
    { icon: "fa-water", value: `${current.humidity}%`, label: "Humidity" },
    { icon: "fa-wind", value: formatWindSpeed(current.windSpeedMs, unit), label: "Wind" },
    { icon: "fa-gauge-high", value: `${current.pressure} hPa`, label: "Pressure" },
    { icon: "fa-cloud-rain", value: `${chanceOfRain}%`, label: "Chance of Rain" },
    { icon: "fa-sun", value: formatTimeLabel(current.sunrise, location.tzOffsetSec), label: "Sunrise" },
    { icon: "fa-moon", value: formatTimeLabel(current.sunset, location.tzOffsetSec), label: "Sunset" },
  ];

  el.innerHTML = tiles
    .map(
      (tile) => `
      <div class="tile">
        <i class="fa-solid ${tile.icon} tile__icon" aria-hidden="true"></i>
        <div class="tile__body">
          <span class="tile__value">${tile.value}</span>
          <p class="tile__label">${tile.label}</p>
        </div>
      </div>
    `
    )
    .join("");
}
