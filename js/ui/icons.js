const CLOUD = "M7 18.5a4 4 0 0 1-.4-8 5.5 5.5 0 0 1 10.6 1.1 3.5 3.5 0 0 1-.2 6.9Z";
const HIGH_CLOUD = "M7 15a4 4 0 0 1-.4-8 5.5 5.5 0 0 1 10.6 1.1A3.5 3.5 0 0 1 17 15Z";
const SMALL_CLOUD = "M8.6 19.5a3.3 3.3 0 0 1-.2-6.6 4.6 4.6 0 0 1 8.8 1 2.9 2.9 0 0 1-.2 5.6Z";
const MOON = "M19.5 14.2A8 8 0 0 1 9.8 4.5a8 8 0 1 0 9.7 9.7Z";

const PATHS = {
  sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4",
  moon: MOON,
  "sun-cloud": `${SMALL_CLOUD}M5.2 12.4A4 4 0 1 1 11.6 7.8M8 1.8v1.4M2 7.8h1.4M3.8 3.6l1 1M12.2 3.6l-1 1`,
  "moon-cloud": `${SMALL_CLOUD}M5.4 13A5.2 5.2 0 0 1 8.6 3.6a5 5 0 0 0 3.8 4.6`,
  cloud: CLOUD,
  drizzle: `${HIGH_CLOUD}M9 18.5v1.2M12.5 18.5v1.2M16 18.5v1.2`,
  rain: `${HIGH_CLOUD}M9 18l-1 3M12.7 18l-1 3M16.4 18l-1 3`,
  storm: `${HIGH_CLOUD}M12.8 13l-2.6 4h3.6l-2.4 4.2`,
  snow: `${HIGH_CLOUD}M8.5 18.6v.01M12 20.8v.01M12 17.8v.01M15.5 18.6v.01`,
  mist: "M4 8h11M18.5 8H20M4 12h3M10.5 12H20M4 16h9M16.5 16H20",
  search: "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM15.3 15.3 20 20",
  locate: "M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10ZM12 2.5V7M12 17v4.5M2.5 12H7M17 12h4.5",
  clock: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM12 8v4.2l2.8 1.8",
  drop: "M12 3.5c3.6 4.3 5.6 7.3 5.6 10a5.6 5.6 0 0 1-11.2 0c0-2.7 2-5.7 5.6-10Z",
  alert: "M12 6.5v6.5M12 17.2v.01",
  close: "M7 7l10 10M17 7 7 17",
  arrow: "M12 20V4.5M6.5 10 12 4.5l5.5 5.5",
};

const BY_CODE = {
  "01d": "sun", "01n": "moon", "02d": "sun-cloud", "02n": "moon-cloud",
  "03": "cloud", "04": "cloud", "09": "drizzle", 10: "rain", 11: "storm", 13: "snow", 50: "mist",
};

const SVG = "http://www.w3.org/2000/svg";

export function icon(name, className = "icon") {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", className);
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(SVG, "path");
  path.setAttribute("d", PATHS[name]);
  svg.append(path);
  return svg;
}

export function weatherIconName(iconCode) {
  return BY_CODE[iconCode] || BY_CODE[iconCode.slice(0, 2)] || "cloud";
}
