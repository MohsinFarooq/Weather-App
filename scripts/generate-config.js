const fs = require("fs");
const path = require("path");

const apiKey = process.env.OPENWEATHERMAP_API_KEY || "";

if (!apiKey) {
  console.warn(
    "Warning: OPENWEATHERMAP_API_KEY is not set. Deployed app will show the missing API key message until it is configured."
  );
}

const outputPath = path.join(__dirname, "..", "config.js");
const content = `window.WEATHER_APP_CONFIG = {\n  apiKey: ${JSON.stringify(apiKey)},\n};\n`;

fs.writeFileSync(outputPath, content);
console.log(`Generated ${outputPath}`);
