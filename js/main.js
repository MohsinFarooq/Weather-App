import { fetchWeatherByCity, fetchWeatherByCoords, ApiKeyMissingError, CityNotFoundError } from "./api.js";
import { normalizeWeatherData } from "./forecastAggregator.js";
import { getCurrentPosition, GeoErrorType } from "./geolocation.js";
import {
  getRecentSearches,
  addRecentSearch,
  getLastLocation,
  setLastLocation,
  setUnitPreference,
} from "./storage.js";
import { getState, setStatus, setUnit, setWeatherData, LocationSource, Status, ErrorType } from "./state.js";
import { initStatusBanner, renderStatus } from "./ui/statusBanner.js";
import { renderHero } from "./ui/hero.js";
import { renderDetailTiles } from "./ui/detailTiles.js";
import { renderHourlyStrip } from "./ui/hourlyStrip.js";
import { renderDailyForecast } from "./ui/dailyForecast.js";
import { initUnitToggle } from "./ui/unitToggle.js";
import { initSearchPanel } from "./ui/searchPanel.js";
import { renderRecentSearches } from "./ui/recentSearches.js";

let searchPanel;

function renderWeather() {
  const { weatherData, unit } = getState();
  if (!weatherData) return;
  renderHero(weatherData, unit);
  renderDetailTiles(weatherData, unit);
  renderHourlyStrip(weatherData, unit);
  renderDailyForecast(weatherData, unit);
}

function refreshRecentSearches() {
  renderRecentSearches(getRecentSearches(), (location) => {
    loadByCoords(location.lat, location.lon, LocationSource.RECENT);
  });
}

function handleFetchError(error) {
  if (error instanceof ApiKeyMissingError) {
    setStatus(Status.ERROR, ErrorType.API_KEY_MISSING);
  } else if (error instanceof CityNotFoundError) {
    setStatus(Status.ERROR, ErrorType.NOT_FOUND);
  } else {
    setStatus(Status.ERROR, ErrorType.NETWORK);
  }
  renderStatus(getState().status, getState().errorType);
}

async function loadByCity(city) {
  setStatus(Status.LOADING);
  renderStatus(Status.LOADING);

  try {
    const { current, forecast } = await fetchWeatherByCity(city);
    const weatherData = normalizeWeatherData(current, forecast);
    setWeatherData(weatherData, LocationSource.SEARCH);
    setLastLocation(weatherData.location);
    addRecentSearch(weatherData.location);
    refreshRecentSearches();
    searchPanel.setInputValue(weatherData.location.name);
    renderWeather();
    renderStatus(Status.READY);
  } catch (error) {
    handleFetchError(error);
  }
}

async function loadByCoords(lat, lon, source) {
  setStatus(Status.LOADING);
  renderStatus(Status.LOADING);

  try {
    const { current, forecast } = await fetchWeatherByCoords(lat, lon);
    const weatherData = normalizeWeatherData(current, forecast);
    setWeatherData(weatherData, source);
    setLastLocation(weatherData.location);
    addRecentSearch(weatherData.location);
    refreshRecentSearches();
    searchPanel.setInputValue(weatherData.location.name);
    renderWeather();
    renderStatus(Status.READY);
  } catch (error) {
    handleFetchError(error);
  }
}

async function useCurrentLocation() {
  setStatus(Status.LOADING);
  renderStatus(Status.LOADING);

  try {
    const { lat, lon } = await getCurrentPosition();
    await loadByCoords(lat, lon, LocationSource.GEOLOCATION);
  } catch (error) {
    const errorType =
      error.type === GeoErrorType.PERMISSION_DENIED ? ErrorType.GEO_DENIED : ErrorType.GEO_UNAVAILABLE;

    const lastLocation = getLastLocation();
    if (lastLocation) {
      await loadByCoords(lastLocation.lat, lastLocation.lon, LocationSource.RECENT);
      return;
    }

    setStatus(Status.IDLE, errorType);
    renderStatus(Status.IDLE, errorType);
  }
}

function handleUnitChange(unit) {
  setUnit(unit);
  setUnitPreference(unit);
  renderWeather();
}

function init() {
  initStatusBanner();
  renderStatus(Status.IDLE);

  searchPanel = initSearchPanel({
    onSearch: loadByCity,
    onUseLocation: useCurrentLocation,
  });

  initUnitToggle(getState().unit, handleUnitChange);
  refreshRecentSearches();
  useCurrentLocation();
}

document.addEventListener("DOMContentLoaded", init);
