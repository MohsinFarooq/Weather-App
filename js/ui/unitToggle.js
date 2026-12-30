import { byId } from "./dom.js";

export function initUnitToggle(currentUnit, onChange) {
  const root = byId("unit-toggle");
  const buttons = [...root.querySelectorAll("button")];

  function setActive(unit) {
    root.dataset.unit = unit;
    buttons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.unit === unit)));
  }

  buttons.forEach((button) => {
    button.addEventListener("click", () => {
      setActive(button.dataset.unit);
      onChange(button.dataset.unit);
    });
  });
  setActive(currentUnit);
}
