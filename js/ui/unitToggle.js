export function initUnitToggle(currentUnit, onChange) {
  const buttons = document.querySelectorAll("#unit-toggle .unit-toggle__btn");

  function setActive(unit) {
    buttons.forEach((btn) => btn.classList.toggle("is-active", btn.dataset.unit === unit));
  }

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const unit = btn.dataset.unit;
      setActive(unit);
      onChange(unit);
    });
  });

  setActive(currentUnit);
}
