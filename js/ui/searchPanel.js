export function initSearchPanel({ onSearch, onUseLocation }) {
  const form = document.getElementById("search-form");
  const input = document.getElementById("location-input");
  const searchContainer = document.querySelector(".search-panel__form");
  const geoButton = document.getElementById("geo-button");

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const city = input.value.trim();

    if (city === "") {
      searchContainer.classList.remove("shake");
      // Force reflow so the animation can restart if triggered again immediately.
      void searchContainer.offsetWidth;
      searchContainer.classList.add("shake");
      setTimeout(() => searchContainer.classList.remove("shake"), 600);
      return;
    }

    onSearch(city);
  });

  geoButton.addEventListener("click", () => onUseLocation());

  return {
    setInputValue(value) {
      input.value = value;
    },
  };
}
