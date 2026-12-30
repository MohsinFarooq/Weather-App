import { ErrorType } from "../state.js";
import { byId, el } from "./dom.js";
import { icon } from "./icons.js";

const ERRORS = {
  [ErrorType.NOT_FOUND]: ["No place by that name", "Check the spelling, or add the country: “Paris, FR”."],
  [ErrorType.NETWORK]: ["Can’t reach the weather service", "Check your connection, then try again."],
  [ErrorType.SERVICE]: ["The weather service had a problem", "It’s not your connection. Try again in a minute."],
  [ErrorType.RATE_LIMIT]: ["Too many requests just now", "The weather service is limiting this app. Try again in a minute."],
  [ErrorType.GEO_DENIED]: ["Location is turned off for this site", "Search for a city instead, or allow location in your browser settings."],
  [ErrorType.GEO_UNAVAILABLE]: ["Couldn’t work out where you are", "Search for a city instead."],
  [ErrorType.API_KEY_MISSING]: ["No API key yet", "Copy config.example.js to config.js and paste in your OpenWeatherMap key."],
  [ErrorType.API_KEY_REJECTED]: ["OpenWeatherMap turned down the API key", "Check the key in config.js. A new key can take a couple of hours to start working."],
};

// The sample preview only knows a handful of places, so a miss there says nothing about the spelling.
if (window.WEATHER_APP_CONFIG?.sampleData) {
  ERRORS[ErrorType.NOT_FOUND] = [
    "That city isn’t in the sample preview",
    "Try London, Dubai, Oslo, Mumbai, Wellington, San Francisco or Tromso. Searching any city needs an OpenWeatherMap key.",
  ];
}

const RETRYABLE = new Set([ErrorType.NETWORK, ErrorType.SERVICE, ErrorType.RATE_LIMIT]);
const FROM_SEARCH = new Set([ErrorType.NOT_FOUND]);

/**
 * Three separate voices: the message (nothing to show yet), the notice (something worth knowing, such
 * as being offline), and the error popup, which sits over whatever is on screen without replacing it.
 */
export function initStatus({ onRetry, onSearch, onUseLocation }) {
  const app = byId("app");
  const message = byId("message");
  const notice = byId("notice");
  const popup = byId("error");
  const search = byId("search-form");
  const input = byId("location-input");
  const live = byId("live");

  const button = (label, onclick, className = "button") => el("button", { type: "button", class: className, onclick }, label);

  function showMessage(title, text, ...actions) {
    app.dataset.view = "message";
    message.replaceChildren(
      el("h2", {}, title),
      ...(text ? [el("p", {}, text)] : []),
      ...(actions.length ? [el("div", { class: "message__actions" }, ...actions)] : [])
    );
  }

  function closeError() {
    popup.hidden = true;
    popup.replaceChildren();
    search.classList.remove("has-error");
    input.removeAttribute("aria-invalid");
  }

  function dismiss() {
    const hadFocus = popup.contains(document.activeElement);
    closeError();
    if (hadFocus) input.focus();
  }

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !popup.hidden) dismiss();
  });
  input.addEventListener("input", closeError);

  function empty(text = "Search for a city, or use your location.") {
    app.removeAttribute("aria-busy");
    showMessage(
      "What’s it doing outside?",
      text,
      button("Use my location", onUseLocation),
      button("Search for a city", onSearch)
    );
  }

  return {
    empty,
    loading(label, hasWeather) {
      app.setAttribute("aria-busy", "true");
      notice.hidden = true;
      closeError();
      live.textContent = label;
      if (!hasWeather) showMessage(label);
    },
    ready(text) {
      app.removeAttribute("aria-busy");
      app.dataset.view = "weather";
      notice.hidden = true;
      closeError();
      live.textContent = text;
    },
    notice(text) {
      notice.replaceChildren(el("p", {}, text));
      notice.hidden = false;
    },
    error(type, hasWeather) {
      app.removeAttribute("aria-busy");
      if (!hasWeather) empty();
      const [title, text] = ERRORS[type];
      const close = el("button", { type: "button", class: "error__close", "aria-label": "Dismiss", onclick: dismiss });
      close.append(icon("close"));
      const badge = el("span", { class: "error__badge" });
      badge.append(icon("alert"));
      popup.replaceChildren(
        badge,
        el(
          "div",
          { class: "error__body" },
          el("h2", {}, title),
          el("p", {}, text),
          RETRYABLE.has(type) ? button("Try again", onRetry, "button error__retry") : null
        ),
        close
      );
      popup.hidden = false;
      if (FROM_SEARCH.has(type)) {
        search.classList.add("has-error");
        input.setAttribute("aria-invalid", "true");
      }
    },
  };
}
