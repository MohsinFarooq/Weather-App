import { getUnitPreference } from "./storage.js";

export const ErrorType = {
  NOT_FOUND: "not-found",
  NETWORK: "network",
  SERVICE: "service",
  RATE_LIMIT: "rate-limit",
  GEO_DENIED: "geo-denied",
  GEO_UNAVAILABLE: "geo-unavailable",
  API_KEY_MISSING: "api-key-missing",
  API_KEY_REJECTED: "api-key-rejected",
};

export const state = {
  unit: getUnitPreference(),
  weather: null, // normalized forecast on screen
  sampler: null, // reads that forecast at any moment
  time: 0, // the moment on the timeline being shown, in seconds
};
