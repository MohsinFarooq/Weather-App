import { getUnitPreference } from "./storage.js";

export const LocationSource = { GEOLOCATION: "geolocation", SEARCH: "search", RECENT: "recent" };
export const Status = { IDLE: "idle", LOADING: "loading", READY: "ready", ERROR: "error" };
export const ErrorType = {
  NOT_FOUND: "not-found",
  NETWORK: "network",
  GEO_DENIED: "geo-denied",
  GEO_UNAVAILABLE: "geo-unavailable",
  API_KEY_MISSING: "api-key-missing",
};

const state = {
  unit: getUnitPreference(),
  weatherData: null,
  locationSource: null,
  status: Status.IDLE,
  errorType: null,
};

export function getState() {
  return state;
}

export function setUnit(unit) {
  state.unit = unit;
}

export function setStatus(status, errorType = null) {
  state.status = status;
  state.errorType = errorType;
}

export function setWeatherData(data, source) {
  state.weatherData = data;
  state.locationSource = source;
  state.status = Status.READY;
  state.errorType = null;
}
