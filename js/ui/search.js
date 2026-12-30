import { byId, el } from "./dom.js";
import { icon } from "./icons.js";
import { countryName } from "../units.js";

export function initSearch({ onSearch, onUseLocation, onSelectRecent }) {
  const form = byId("search-form");
  const input = byId("location-input");
  const menu = byId("search-menu");
  let recents = [];

  const items = () => [...menu.querySelectorAll("button")];
  const open = () => {
    menu.hidden = false;
  };
  const close = () => {
    menu.hidden = true;
  };

  function choose(action) {
    close();
    input.blur();
    action();
  }

  function render() {
    menu.replaceChildren(
      el("button", { type: "button", onclick: () => choose(onUseLocation) }, icon("locate"), el("span", {}, "Use my location")),
      ...recents.map((place) =>
        el(
          "button",
          { type: "button", onclick: () => choose(() => onSelectRecent(place)) },
          icon("clock"),
          el("span", {}, place.name),
          el("small", {}, countryName(place.country))
        )
      )
    );
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const city = input.value.trim();
    if (!city) {
      form.classList.remove("is-empty");
      void form.offsetWidth; // restart the nudge if it is already playing
      form.classList.add("is-empty");
      input.focus();
      return;
    }
    choose(() => onSearch(city));
  });

  input.addEventListener("focus", () => {
    input.select();
    open();
  });
  input.addEventListener("click", open);
  form.addEventListener("focusout", (event) => {
    if (!form.contains(event.relatedTarget)) close();
  });
  form.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      input.focus();
      close();
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    open();
    const stops = [input, ...items()];
    const step = event.key === "ArrowDown" ? 1 : -1;
    stops[(stops.indexOf(document.activeElement) + step + stops.length) % stops.length].focus();
    open();
  });
  // Safari doesn't focus buttons on click, which would close the menu before the click lands.
  menu.addEventListener("pointerdown", (event) => event.preventDefault());

  document.addEventListener("keydown", (event) => {
    if (event.key !== "/" || event.metaKey || event.ctrlKey || event.target.closest("input, textarea")) return;
    event.preventDefault();
    input.focus();
  });

  render();
  return {
    focus: () => input.focus(),
    setValue(value) {
      input.value = value;
    },
    setRecents(places) {
      recents = places;
      render();
    },
  };
}
