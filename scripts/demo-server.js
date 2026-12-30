// Local preview with made-up weather, so the app can be run without an API key.
//   npm run demo   ->  http://127.0.0.1:5501
// Nothing here is used by the deployed app.
const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = Number(process.env.PORT) || 5501;
const ROOT = path.join(__dirname, "..");
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".woff2": "font/woff2",
};

// temp: average, swing: day/night range, wind in m/s, sky: repeating 3-hour conditions.
const PLACES = {
  london: { name: "London", country: "GB", lat: 51.51, lon: -0.13, tz: 0, temp: 9, swing: 4, wind: 7, deg: 240, sky: ["Clouds", "Rain", "Rain", "Clouds", "Few", "Clear", "Clouds", "Drizzle", "Rain"] },
  dubai: { name: "Dubai", country: "AE", lat: 25.2, lon: 55.27, tz: 14400, temp: 33, swing: 7, wind: 3, deg: 310, sky: ["Clear"] },
  oslo: { name: "Oslo", country: "NO", lat: 59.91, lon: 10.75, tz: 3600, temp: -5, swing: 4, wind: 3, deg: 20, sky: ["Snow", "Snow", "Clouds", "Snow", "Clear", "Few"] },
  mumbai: { name: "Mumbai", country: "IN", lat: 19.08, lon: 72.88, tz: 19800, temp: 28, swing: 3, wind: 9, deg: 225, sky: ["Thunderstorm", "Rain", "Thunderstorm", "Clouds"] },
  wellington: { name: "Wellington", country: "NZ", lat: -41.29, lon: 174.78, tz: 46800, temp: 14, swing: 4, wind: 17, deg: 340, sky: ["Clouds", "Few", "Clear", "Clouds"] },
  "san francisco": { name: "San Francisco", country: "US", lat: 37.77, lon: -122.42, tz: -28800, temp: 13, swing: 4, wind: 2, deg: 280, sky: ["Mist", "Mist", "Clouds", "Clear"] },
  tromso: { name: "Tromsø", country: "NO", lat: 69.65, lon: 18.96, tz: 3600, temp: -9, swing: 1, wind: 0.4, deg: 90, polar: true, sky: ["Clear", "Snow", "Clouds"] },
  llanfair: { name: "Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch", country: "GB", lat: 53.22, lon: -4.2, tz: 0, temp: 8, swing: 3, wind: 11, deg: 200, sky: ["Drizzle", "Clouds"] },
};

const SKIES = {
  Clear: { icon: "01", description: "clear sky", clouds: 2, pop: 0 },
  Few: { icon: "02", main: "Clouds", description: "few clouds", clouds: 22, pop: 0.05 },
  Clouds: { icon: "04", description: "overcast clouds", clouds: 92, pop: 0.2 },
  Drizzle: { icon: "09", description: "light intensity drizzle", clouds: 85, pop: 0.45, rain: 0.6 },
  Rain: { icon: "10", description: "moderate rain", clouds: 96, pop: 0.85, rain: 4.5 },
  Thunderstorm: { icon: "11", description: "thunderstorm with heavy rain", clouds: 100, pop: 1, rain: 14 },
  Snow: { icon: "13", description: "light snow", clouds: 95, pop: 0.75, snow: 2 },
  Mist: { icon: "50", description: "mist", clouds: 70, pop: 0.05 },
};

function entryAt(place, dt, index) {
  const sky = SKIES[place.sky[index % place.sky.length]];
  const key = place.sky[index % place.sky.length];
  const hour = (((dt + place.tz) / 3600) % 24 + 24) % 24;
  const temp = place.temp + (place.swing / 1) * Math.cos(((hour - 15) / 24) * 2 * Math.PI) + Math.sin(index / 5) * 2;
  const wind = Math.max(0.2, place.wind * (1 + 0.45 * Math.sin(index / 2.3)));
  const isDay = !place.polar && hour >= 7 && hour < 18;
  return {
    dt,
    main: {
      temp, feels_like: temp - wind * 0.35, temp_min: temp - 0.4, temp_max: temp + 0.4,
      pressure: Math.round(1012 + 9 * Math.sin(index / 6)), humidity: Math.round(68 + 20 * Math.sin(index / 3)),
    },
    weather: [{ main: sky.main || key, description: sky.description, icon: sky.icon + (isDay ? "d" : "n") }],
    clouds: { all: sky.clouds },
    wind: { speed: wind, deg: (place.deg + index * 7) % 360, gust: wind * 1.5 },
    ...(sky.rain ? { rain: { "3h": sky.rain } } : {}),
    ...(sky.snow ? { snow: { "3h": sky.snow } } : {}),
    pop: sky.pop,
  };
}

function weather(place) {
  const now = Math.floor(Date.now() / 1000);
  const midnight = Math.floor((now + place.tz) / 86400) * 86400 - place.tz;
  const { pop, ...current } = entryAt(place, now, 0);
  return {
    ...current, cod: 200, name: place.name, timezone: place.tz, coord: { lat: place.lat, lon: place.lon },
    sys: { country: place.country, sunrise: place.polar ? 0 : midnight + 7 * 3600 + 720, sunset: place.polar ? 0 : midnight + 18 * 3600 - 900 },
  };
}

function forecast(place) {
  const first = Math.ceil(Date.now() / 1000 / 10800) * 10800;
  const list = Array.from({ length: 40 }, (_, i) => entryAt(place, first + i * 10800, i));
  return { cod: "200", list, city: { name: place.name, country: place.country, timezone: place.tz } };
}

function findPlace(params) {
  if (params.has("q")) {
    const q = params.get("q").toLowerCase().split(",")[0].trim().replace("ø", "o");
    return PLACES[q];
  }
  const lat = Number(params.get("lat"));
  const lon = Number(params.get("lon"));
  return Object.values(PLACES).sort((a, b) => Math.hypot(a.lat - lat, a.lon - lon) - Math.hypot(b.lat - lat, b.lon - lon))[0];
}

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    const json = (status, body) => {
      res.writeHead(status, { "Content-Type": TYPES[".json"], "Cache-Control": "no-store" });
      res.end(JSON.stringify(body));
    };

    if (url.pathname === "/config.js") {
      res.writeHead(200, { "Content-Type": TYPES[".js"], "Cache-Control": "no-store" });
      res.end('window.WEATHER_APP_CONFIG = { apiKey: "demo", apiBase: "/demo-api", sampleData: true };\n');
      return;
    }

    if (url.pathname.startsWith("/demo-api/")) {
      // Search for one of these words to see that state.
      const q = (url.searchParams.get("q") || "").toLowerCase();
      if (q === "badkey") return json(401, { cod: 401, message: "Invalid API key." });
      if (q === "busy") return json(429, { cod: 429, message: "Limit reached." });
      if (q === "broken") return res.writeHead(502).end("Bad gateway");
      if (q === "offline") return req.socket.destroy();
      if (q === "slow") {
        await new Promise((r) => setTimeout(r, 5000));
        url.searchParams.set("q", "dubai");
      } else {
        await new Promise((r) => setTimeout(r, 350));
      }
      const place = findPlace(url.searchParams);
      if (!place) return json(404, { cod: "404", message: "city not found" });
      return json(200, url.pathname.endsWith("/forecast") ? forecast(place) : weather(place));
    }

    const file = path.join(ROOT, decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname));
    if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("Not found");
      return;
    }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-cache" });
    fs.createReadStream(file).pipe(res);
  })
  .listen(PORT, "127.0.0.1", () => console.log(`Sample-weather preview: http://127.0.0.1:${PORT}`));
