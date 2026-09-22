const CUSTOM_HERO_IMAGES = {
  Clear: "./assets/sunny-day.png",
  Rain: "./assets/rainy-day.png",
  Snow: "./assets/snowy-day.png",
  Clouds: "./assets/cloudy-day.png",
  Haze: "./assets/haze-day.png",
};

export function getCompactIconUrl(iconCode) {
  return `https://openweathermap.org/img/wn/${iconCode}@2x.png`;
}

export function getHeroImage(conditionMain, iconCode) {
  return CUSTOM_HERO_IMAGES[conditionMain] || getCompactIconUrl(iconCode);
}
