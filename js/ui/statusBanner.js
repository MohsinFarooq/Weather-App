import { Status, ErrorType } from "../state.js";

const MESSAGES = {
  [ErrorType.NOT_FOUND]: "Lost in the clouds — that location couldn't be found. Try another search.",
  [ErrorType.NETWORK]: "Couldn't reach the weather service. Check your connection and try again.",
  [ErrorType.GEO_DENIED]: "Location access denied — search for a city instead.",
  [ErrorType.GEO_UNAVAILABLE]: "Couldn't determine your location — search for a city instead.",
  [ErrorType.API_KEY_MISSING]: "No API key configured. Copy config.example.js to config.js and add your OpenWeatherMap key.",
};

let bannerEl;
let weatherViewEl;

export function initStatusBanner() {
  bannerEl = document.getElementById("status-banner");
  weatherViewEl = document.getElementById("weather-view");
}

export function renderStatus(status, errorType) {
  weatherViewEl.hidden = status !== Status.READY;

  if (status === Status.READY) {
    bannerEl.hidden = true;
    return;
  }

  bannerEl.hidden = false;

  if (status === Status.LOADING) {
    bannerEl.dataset.state = "loading";
    bannerEl.innerHTML = `
      <div class="spinner" aria-hidden="true"></div>
      <p>Fetching weather…</p>
    `;
    return;
  }

  if (status === Status.ERROR) {
    bannerEl.dataset.state = "error";
    bannerEl.innerHTML = `
      <i class="fa-solid fa-cloud-bolt status-banner__icon" aria-hidden="true"></i>
      <p>${MESSAGES[errorType] || "Something went wrong."}</p>
    `;
    return;
  }

  bannerEl.dataset.state = "prompt";
  const message =
    errorType === ErrorType.GEO_DENIED || errorType === ErrorType.GEO_UNAVAILABLE
      ? MESSAGES[errorType]
      : "Search a city or allow location access to see the weather.";
  bannerEl.innerHTML = `
    <i class="fa-solid fa-cloud-sun status-banner__icon" aria-hidden="true"></i>
    <p>${message}</p>
  `;
}
