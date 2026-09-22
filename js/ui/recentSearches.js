export function renderRecentSearches(searches, onSelect) {
  const el = document.getElementById("recent-searches");

  if (!searches.length) {
    el.innerHTML = "";
    el.hidden = true;
    return;
  }

  el.hidden = false;
  el.innerHTML = searches
    .map(
      (location, index) =>
        `<button type="button" class="recent-chip" data-index="${index}">${location.name}</button>`
    )
    .join("");

  el.querySelectorAll(".recent-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      onSelect(searches[Number(chip.dataset.index)]);
    });
  });
}
