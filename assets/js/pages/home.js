/** Homepage controller: manual carousels, data-driven category links and search context. Static editorial slides live in index.html. */
(function () {
  const S = window.Shabab, UI = window.UI;

  /* ---------- Hero carousel (manual: arrows, dots, keyboard, swipe) ---------- */
  const hero = document.getElementById("hero");
  const slideHost = hero.querySelector("[data-slides]");
  const dotsHost = hero.querySelector("[data-dots]");
  const slideEls = slideHost.children;
  const dotEls = dotsHost.children;
  let current = 0;

  /** Selects one editorial slide, synchronizing visibility, focusability and indicator state.
   * @param {number} i Requested index; wraps at the ends. */
  function show(i) {
    current = (i + slideEls.length) % slideEls.length;
    for (let j = 0; j < slideEls.length; j++) {
      const el = slideEls[j];
      const active = j === current;
      el.classList.toggle("is-active", active);
      el.setAttribute("aria-hidden", String(!active));
      el.querySelector("a").tabIndex = active ? 0 : -1;
    }
    for (let j = 0; j < dotEls.length; j++) {
      dotEls[j].setAttribute("aria-current", String(j === current));
    }
  }

  function previousSlide() { show(current - 1); }
  function nextSlide() { show(current + 1); }
  function handleHeroKey(e) {
    const direction = document.documentElement.dir === "rtl" ? -1 : 1;
    if (e.key === "ArrowLeft") show(current - direction);
    if (e.key === "ArrowRight") show(current + direction);
  }
  hero.querySelector("[data-prev]").addEventListener("click", previousSlide);
  hero.querySelector("[data-next]").addEventListener("click", nextSlide);
  for (let i = 0; i < dotEls.length; i++) {
    // Each callback remembers its own block-scoped index. Keep let here, not var.
    dotEls[i].addEventListener("click", function selectSlide() { show(i); });
  }
  hero.addEventListener("keydown", handleHeroKey);

  let touchX = null;
  function beginSwipe(e) { touchX = e.touches[0].clientX; }
  function endSwipe(e) {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 40) {
      const swipeDirection = dx < 0 ? 1 : -1;
      const pageDirection = document.documentElement.dir === "rtl" ? -1 : 1;
      show(current + swipeDirection * pageDirection);
    }
    touchX = null;
  }
  // Passive means this listener does not block the browser's native touch scrolling.
  hero.addEventListener("touchstart", beginSwipe, { passive: true });
  hero.addEventListener("touchend", endSwipe);
  show(0);

  /* ---------- Categories ---------- */
  const cats = document.getElementById("categories");
  const categories = S.getCategories();
  let categoryMarkup = "";
  for (let i = 0; i < categories.length; i++) categoryMarkup += UI.categoryCard(categories[i]);
  cats.querySelector("[data-track]").innerHTML = categoryMarkup;
  UI.initSlider(cats, { draggable: true });

  /* ---------- Best rating (manual arrows) ---------- */
  const best = document.getElementById("best-rating");
  function compareTopRated(a, b) {
    if (a.rating !== b.rating) return b.rating - a.rating;
    return b.reviews - a.reviews;
  }
  // slice() copies the array so sorting never changes the shared catalogue order.
  const top = S.getFacilities().slice();
  top.sort(compareTopRated);
  let bestMarkup = "";
  for (let i = 0; i < Math.min(6, top.length); i++) bestMarkup += UI.facilityCard(top[i]);
  best.querySelector("[data-track]").innerHTML = bestMarkup;
  UI.initSlider(best);

  /** Fills the existing selects from data. HTML owns the default options and styling. */
  function fillSearchOptions() {
    let categoryOptions = "";
    for (let i = 0; i < categories.length; i++) {
      categoryOptions += UI.template("select-option-template", {value: UI.esc(categories[i].id), label: UI.esc(categories[i].name)});
    }
    document.getElementById("home-category").insertAdjacentHTML("beforeend", categoryOptions);
    const locations = S.getLocations();
    let locationOptions = "";
    for (let i = 0; i < locations.length; i++) {
      locationOptions += UI.template("select-option-template", {value: UI.esc(locations[i]), label: UI.esc(locations[i])});
    }
    document.getElementById("home-location").insertAdjacentHTML("beforeend", locationOptions);
  }
  fillSearchOptions();
  document.getElementById("home-date").min = S.date.toISO(S.date.today());
  document.getElementById("home-date").max = S.date.toISO(S.date.addDays(S.date.today(), 60));
  const categoryNav = document.getElementById("header-categories");
  const categorySelect = document.getElementById("home-category");
  function highlightCategory() {
    const links = categoryNav.querySelectorAll("a");
    for (let i = 0; i < links.length; i++) {
      const category = links[i].dataset.category || "";
      links[i].classList.toggle("is-selected", category === categorySelect.value);
    }
  }
  categorySelect.addEventListener("change", highlightCategory);
  highlightCategory();
  // Keep the current search intent when changing activity or choosing the city.
  const discovery = document.querySelector(".discovery-bar");
  /** Carries current form filters into a category or city link without losing search intent.
   * @param {HTMLAnchorElement} link Destination link.
   * @param {string} [category] Replacement category.
   * @param {boolean} [clearArea=false] True when widening the search to Amman. */
  function updateDiscoveryLink(link, category, clearArea = false) {
    const params = new URLSearchParams(new FormData(discovery));
    if (category !== undefined) params.set("category", category);
    if (clearArea) params.delete("location");
    // Copy the entries before deleting: changing the same iterator could skip a field.
    for (const [key, value] of [...params]) if (!value) params.delete(key);
    link.href = "items.html" + (params.size ? "?" + params : "");
  }
  function followCategory(event) {
    const link = event.currentTarget;
    updateDiscoveryLink(link, link.dataset.category || "");
  }
  const categoryLinks = categoryNav.querySelectorAll("a");
  for (let i = 0; i < categoryLinks.length; i++) categoryLinks[i].addEventListener("click", followCategory);
  const cityLink = document.querySelector("[data-city]");
  function followCity() { updateDiscoveryLink(cityLink, undefined, true); }
  cityLink.addEventListener("click", followCity);
})();
