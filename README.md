# Weather360

## About App
Weather360 is a rich, responsive weather dashboard. Search any city (or allow location access for an instant local forecast) to see current conditions, an hourly outlook, and a multi-day forecast, with temperature/wind units you can toggle at any time.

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
   cd weather-app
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

This opens the app in your default browser at http://127.0.0.1:5500. On first load it will ask for location access to show your local weather by default — you can also just search for any city.

## Deploying (Vercel)

`config.js` is gitignored, so Vercel never receives it from git. Instead, the build generates it from an environment variable:

1. In the Vercel project's Settings → Environment Variables, add `OPENWEATHERMAP_API_KEY` with your OpenWeatherMap key.
2. Vercel picks up `vercel.json`, which runs `npm run build` (this runs `scripts/generate-config.js`, writing `config.js` from that environment variable) before serving the static files.
3. Redeploy — no further setup needed.

If the deployed app shows "No API key configured," the environment variable is either missing or wasn't set before the last deploy — add/fix it and redeploy.
