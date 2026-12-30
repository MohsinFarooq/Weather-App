# Weatherly360

## About App
Weatherly360 shows the current weather and a five-day forecast for any city. Search for a place, or allow location access for your local forecast.

- **Drag the timeline** (or the sun) to move through the next five days. The readings, sky and wind all follow.
- **The sky is drawn live from the forecast** (WebGL, no libraries): cloud cover, wind, rain, snow, fog, lightning, and the sun or moon where it really is. Your cursor parts clouds, shelters rain and gathers drops on the glass; click a storm for lightning.
- **°C / °F** switches temperature and wind speed together.
- **Works offline**: the app opens without a connection and shows the last forecast saved for your five most recent places.

## Preview Without an API Key

```bash
npm run demo
```

This serves the app at http://127.0.0.1:5501 with made-up weather. Try London, Dubai, Oslo, Mumbai, Wellington, San Francisco or Tromso, or search for `slow`, `offline`, `busy`, `badkey` or `broken` to see those states. It needs no `npm install`.

## Configuration

This app calls the [OpenWeatherMap](https://openweathermap.org/) API and needs a free API key.

1. Get a free key at https://home.openweathermap.org/api_keys.
2. Copy `config.example.js` to `config.js`:
   ```bash
   cp config.example.js config.js
   ```
3. Open `config.js` and paste your key in place of `YOUR_OPENWEATHERMAP_API_KEY`.

`config.js` is gitignored — your key stays local and is never committed.

## How to Run Locally
1. **Clone the repository:**
   ```bash
   git clone https://github.com/MohsinFarooq/Weather-App.git
   cd Weather-App
   ```
2. **Install the dependencies:**
   ```bash
   npm install
   ```
3. **Configure your API key** (see above).
4. **Start the local development server:**
   ```bash
   npm start
   ```

This opens the app in your default browser at http://127.0.0.1:5500. On your first visit it asks for location access to show your local weather. After that it opens on your last place unless location is already allowed.

## Deploying (Vercel)

`config.js` is gitignored, so Vercel never receives it from git. Instead, the build generates it from an environment variable:

1. In the Vercel project's Settings → Environment Variables, add `OPENWEATHERMAP_API_KEY` with your OpenWeatherMap key.
2. Vercel picks up `vercel.json`, which runs `npm run build` (this runs `scripts/generate-config.js`, writing `config.js` from that environment variable) before serving the static files.
3. Redeploy — no further setup needed.

If the deployed app shows "No API key yet," the environment variable is either missing or wasn't set before the last deploy — add/fix it and redeploy.
