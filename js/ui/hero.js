import { formatTemperature } from "../units.js";
import { getHeroImage } from "../weatherIcons.js";

export function renderHero(weatherData, unit) {
  const el = document.getElementById("hero");
  const { current, location, daily } = weatherData;
  const today = daily[0];

  el.innerHTML = `
    <img class="hero__icon" src="${getHeroImage(current.conditionMain, current.iconCode)}" alt="${current.description}" />
    <div class="hero__body">
      <p class="hero__location"><i class="fa-solid fa-location-dot" aria-hidden="true"></i> ${location.name}${location.country ? ", " + location.country : ""}</p>
      <p class="hero__temp">${formatTemperature(current.tempC, unit)}</p>
      <p class="hero__description">${current.description}</p>
      <p class="hero__feelslike">Feels like ${formatTemperature(current.feelsLikeC, unit)}</p>
      ${
        today
          ? `<p class="hero__minmax"><span class="hero__max">H: ${formatTemperature(today.maxTempC, unit)}</span><span class="hero__min">L: ${formatTemperature(today.minTempC, unit)}</span></p>`
          : ""
      }
    </div>
  `;
}
