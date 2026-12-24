/** Catalogue discovery controller. Restores URL filters and renders matching demo facilities without changing data or pricing. */
(function () {
  const S = window.Shabab, UI = window.UI, D = S.date;
  function $(id) { return document.getElementById(id); }

  const els = {
    category: $("f-category"), price: $("f-price"), location: $("f-location"),
    date: $("f-date"), sort: $("f-sort"), q: $("q"),
    results: $("results"), count: $("count"), chips: $("active-chips"),
  };

  function fillFilterOptions() {
    const categories = S.getCategories();
    let categoryOptions = "";
    for (let i = 0; i < categories.length; i++) {
      categoryOptions += UI.template("select-option-template", {value: UI.esc(categories[i].id), label: UI.esc(categories[i].name)});
    }
    els.category.insertAdjacentHTML("beforeend", categoryOptions);
    const locations = S.getLocations();
    let locationOptions = "";
    for (let i = 0; i < locations.length; i++) {
      locationOptions += UI.template("select-option-template", {value: UI.esc(locations[i]), label: UI.esc(locations[i])});
    }
    els.location.insertAdjacentHTML("beforeend", locationOptions);
  }
  fillFilterOptions();
  els.date.min = D.toISO(D.today());
  els.date.max = D.toISO(D.addDays(D.today(), 60));

  // Restore state from the URL so filtered views are linkable (e.g. from Categories)
  const params = new URLSearchParams(location.search);
  els.category.value = params.get("category") || "";
  els.price.value = params.get("price") || "";
  els.location.value = params.get("location") || "";
  els.date.value = params.get("date") || "";
  els.sort.value = params.get("sort") || "rating";
  els.q.value = params.get("q") || "";

  /** Tests one-hour simulated availability within a facility's opening hours.
   * TODO(BACKEND-INTEGRATION): replace catalogue-wide per-slot scans with server-side availability filtering. */
  function hasFreeHour(f, iso) {
    for (let hour = f.hours[0]; hour < f.hours[1]; hour++) {
      if (S.canBook(f.id, iso, hour, 1)) return true;
    }
    return false;
  }

  /** Returns searchable English and Arabic text without changing catalogue values. */
  function searchText(facility) {
    const values = [facility.name, facility.type, facility.location, S.findCategory(facility.category).name];
    for (let i = 0; i < facility.tags.length; i++) values.push(facility.tags[i]);
    const words = [];
    for (let i = 0; i < values.length; i++) {
      const value = values[i];
      let translated = value;
      if (window.I18n && window.I18n.dictionaries.ar[value]) translated = window.I18n.dictionaries.ar[value];
      words.push(value, translated);
    }
    return words.join(" ").toLowerCase();
  }

  /** A negative comparison puts a before b. Default ordering is highest rating first. */
  function compareFacilities(a, b) {
    if (els.sort.value === "price-asc") return a.price - b.price;
    if (els.sort.value === "price-desc") return b.price - a.price;
    if (els.sort.value === "name") return a.name.localeCompare(b.name);
    return b.rating - a.rating;
  }

  /** Applies bilingual search, filters and sorting; updates results, counts and shareable URL state.
   * TODO(BACKEND-INTEGRATION): send validated filter criteria to a catalogue query service and handle paging/errors. */
  function render() {
    const cat = S.findCategory(els.category.value);
    const q = els.q.value.trim().toLowerCase();
    let min = 0;
    let max = Infinity;
    if (els.price.value) {
      const range = els.price.value.split("-");
      min = Number(range[0]);
      max = Number(range[1]);
    }

    const facilities = S.getFacilities();
    const list = [];
    for (let i = 0; i < facilities.length; i++) {
      const facility = facilities[i];
      // Each failed condition skips this facility; the original data stays unchanged.
      if (cat && facility.category !== cat.id) continue;
      if (els.location.value && facility.location !== els.location.value) continue;
      if (!(facility.price >= min && facility.price <= max)) continue;
      if (els.date.value && !hasFreeHour(facility, els.date.value)) continue;
      if (q && !searchText(facility).includes(q)) continue;
      list.push(facility);
    }
    list.sort(compareFacilities);

    $("items-title").textContent = cat ? cat.name : "All facilities";
    $("crumb").textContent = cat ? cat.name : "All facilities";
    document.title = `${cat ? cat.name : "All facilities"} — shabab`;
    els.count.textContent = `${list.length} ${list.length === 1 ? "venue" : "venues"} found`;
    els.chips.innerHTML = cat
      ? UI.template("category-filter-template", {name: UI.esc(cat.name)})
      : "";

    let markup = "";
    for (let i = 0; i < list.length; i++) {
      const facility = list[i];
      let card = UI.facilityCard(facility);
      if (els.date.value) {
        const link = "item.html?id=" + facility.id;
        const datedLink = link + "&amp;date=" + encodeURIComponent(els.date.value);
        card = card.replaceAll(link, datedLink);
      }
      markup += card;
    }
    if (list.length === 0) markup = UI.template("empty-results-template");
    els.results.innerHTML = markup;

    // Keep the URL in sync without adding history entries
    const p = new URLSearchParams();
    if (cat) p.set("category", cat.id);
    if (els.price.value) p.set("price", els.price.value);
    if (els.location.value) p.set("location", els.location.value);
    if (els.date.value) p.set("date", els.date.value);
    if (els.sort.value !== "rating") p.set("sort", els.sort.value);
    if (q) p.set("q", els.q.value.trim());
    history.replaceState(null, "", (p.toString() ? `?${p}` : location.pathname) + location.hash);
  }

  /** Clears discovery filters and restores the original rating sort before rendering. */
  function reset() {
    els.category.value = els.price.value = els.location.value = els.date.value = els.q.value = "";
    els.sort.value = "rating";
    render();
  }

  const filters = [els.category, els.price, els.location, els.date, els.sort];
  for (let i = 0; i < filters.length; i++) filters[i].addEventListener("change", render);
  els.q.addEventListener("input", render);
  $("reset-filters").addEventListener("click", reset);
  // Delegation also catches buttons recreated when the results are rendered again.
  function handleFilterAction(e) {
    if (e.target.closest("[data-reset]")) reset();
    if (e.target.closest('[data-clear="category"]')) { els.category.value = ""; render(); }
  }
  document.addEventListener("click", handleFilterAction);

  const toggle = $("filters-toggle");
  function toggleFilters() {
    const open = $("filters").classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", String(open));
    if (open) { els.category.focus(); $("filters").scrollIntoView({block:"start"}); }
  }
  toggle.addEventListener("click", toggleFilters);

  function closeFilters() {
    $("filters").classList.remove("is-open"); toggle.setAttribute("aria-expanded", "false"); toggle.focus();
  }
  function handleFilterKey(event) { if (event.key === "Escape") closeFilters(); }
  $("close-filters").addEventListener("click", closeFilters);
  $("filters").addEventListener("keydown", handleFilterKey);
  render();
})();
