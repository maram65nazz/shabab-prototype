/** Facility-detail controller. Hydrates the HTML template, updates gallery and simulated slots, and preserves selection through demo login. */
(function () {
  const S = window.Shabab, UI = window.UI, D = S.date, esc = UI.esc;
  const root = document.getElementById("item-root");
  const f = S.findFacility(new URLSearchParams(location.search).get("id"));

  if (!f) {
    root.innerHTML = UI.template("missing-venue-template");
    return;
  }

  const cat = S.findCategory(f.category);
  document.title = `${f.name} — shabab`;

  // Build only the repeated, data-driven parts. The page's HTML templates own all markup.
  let photos = "";
  for (let i = 0; i < f.images.length; i++) {
    photos += UI.template("gallery-thumb-template", {
      src: esc(f.images[i]), selected: i === 0, position: i + 1, count: f.images.length
    });
  }
  let amenities = "";
  for (let i = 0; i < f.amenities.length; i++) {
    amenities += UI.template("amenity-template", {name: esc(f.amenities[i])});
  }
  let tags = "";
  for (let i = 0; i < f.tags.length; i++) {
    tags += UI.template("tag-template", {name: esc(f.tags[i])});
  }

  // TODO(BACKEND-INTEGRATION): hydrate this template from a validated facility DTO.
  root.innerHTML = UI.template("facility-detail-template", {
    facilityId: esc(f.id),
    categoryId: esc(encodeURIComponent(cat.id)),
    categoryName: esc(cat.name),
    venueName: esc(f.name),
    area: esc(f.location),
    venueType: esc(f.type),
    hourlyPrice: f.price,
    photos: photos,
    heroImage: esc(f.images[0]),
    imageType: esc(f.type.toLowerCase()),
    description: esc(f.description),
    amenities: amenities,
    rating: UI.stars(f.rating),
    reviews: f.reviews,
    tags: tags
  });

  /* ---------- Gallery ---------- */
  const mainImg = document.getElementById("main-img");
  const thumbnails = root.querySelectorAll(".gallery__thumb");
  /** Changes the main photo and announces which thumbnail is selected. */
  function selectPhoto(event) {
    const btn = event.currentTarget;
    mainImg.src = btn.dataset.src;
    for (let i = 0; i < thumbnails.length; i++) {
      thumbnails[i].setAttribute("aria-current", String(thumbnails[i] === btn));
    }
  }
  for (let i = 0; i < thumbnails.length; i++) thumbnails[i].addEventListener("click", selectPhoto);

  /* ---------- Booking ---------- */
  const dateEl = document.getElementById("b-date");
  const durEl = document.getElementById("b-duration");
  const slotsEl = document.getElementById("slots");
  const hintEl = document.getElementById("slots-hint");
  const totalEl = document.getElementById("b-total");
  const submit = document.getElementById("b-submit");
  const note = document.getElementById("b-note");
  const params = new URLSearchParams(location.search);
  let start = params.has("start") ? Number(params.get("start")) : null;
  if (![1, 1.5, 2].includes(Number(params.get("duration")))) params.delete("duration");
  if (params.has("duration")) durEl.value = params.get("duration");

  dateEl.min = D.toISO(D.today());
  dateEl.max = D.toISO(D.addDays(D.today(), 60));
  dateEl.value = params.get("date") || D.toISO(D.today());

  /** Returns true only when every whole-hour bucket of this duration is free. */
  function fits(taken, startHour, duration) {
    for (let hour = startHour; hour < startHour + duration; hour++) {
      if (taken.has(Math.floor(hour)) || hour >= f.hours[1]) return false;
    }
    return true;
  }

  /** Regenerates date/duration-dependent slot buttons and clears invalid selections before synchronizing the URL. */
  function renderSlots() {
    const iso = dateEl.value;
    dateEl.setAttribute("aria-invalid", String(!S.validDate(iso)));
    if (!S.validDate(iso)) {
      slotsEl.innerHTML = "";
      hintEl.textContent = "Choose a valid date within the next 60 days.";
      start = null; sync(); return;
    }
    const taken = S.takenSlots(f.id, iso);
    const dur = Number(durEl.value);
    const nowH = iso === D.toISO(D.today()) ? new Date().getHours() + 1 : -1;
    if (start !== null && (!S.canBook(f.id, iso, start, dur))) start = null;
    let markup = "";
    for (let hour = f.hours[0]; hour < f.hours[1]; hour++) {
      const off = hour < nowH || !fits(taken, hour, dur);
      markup += UI.template("slot-template", {
        hour: hour, selected: hour === start, disabled: off ? "disabled" : "",
        label: esc(D.fmtHour(hour)), unavailable: off ? UI.template("unavailable-template") : ""
      });
    }
    slotsEl.innerHTML = markup;
    const free = slotsEl.querySelectorAll(".slot:not(:disabled)").length;
    hintEl.textContent = free ? `${free} demo start times on ${D.fmtDate(iso)}. Crossed-out times are taken.` : "No demo times available. Try another date.";
    sync();
  }

  /** Updates the JOD demo total, submit state, live summary and query parameters without navigating. */
  function sync() {
    const dur = Number(durEl.value);
    // Number keeps fractional durations such as 1.5. parseInt would incorrectly make it 1.
    const total = f.price * dur;
    let decimalPlaces = 0;
    if (total % 1 !== 0) decimalPlaces = 1;
    totalEl.textContent = total.toFixed(decimalPlaces) + " JOD";
    document.getElementById("b-start").value = start ?? "";
    submit.disabled = start === null;
    submit.textContent = S.session() ? "Confirm demo booking" : "Login to continue";
    if (start === null) {
      note.textContent = "Choose a date and a start time to continue.";
    } else {
      note.textContent = `${D.fmtDate(dateEl.value)} · ${D.fmtHour(start)} – ${D.fmtHour(start + dur)} · demo reservation`;
    }
    const current = new URL(location.href);
    if (S.validDate(dateEl.value)) current.searchParams.set("date", dateEl.value);
    current.searchParams.set("duration", durEl.value);
    if (start === null) current.searchParams.delete("start");
    else current.searchParams.set("start", start);
    history.replaceState(null, "", current.pathname + current.search + current.hash);
  }

  /** One delegated listener handles slot buttons, including newly rendered ones. */
  function selectSlot(e) {
    const btn = e.target.closest(".slot:not(:disabled)");
    if (!btn) return;
    start = Number(btn.dataset.h);
    const buttons = slotsEl.querySelectorAll(".slot");
    for (let i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute("aria-pressed", String(buttons[i] === btn));
    }
    sync();
  }
  slotsEl.addEventListener("click", selectSlot);
  dateEl.addEventListener("change", renderSlots);
  durEl.addEventListener("change", renderSlots);

  /** Revalidates the selection, preserves it through login, then saves a demo reservation.
   * TODO(BACKEND-INTEGRATION): the server must recheck availability and price atomically. */
  function submitBooking(e) {
    // Prevent the browser's normal form navigation so we can show inline/demo feedback.
    e.preventDefault();
    if (!S.canBook(f.id, dateEl.value, start, Number(durEl.value))) {
      renderSlots(); UI.toast("That time is no longer available. Check the date and select another time."); return;
    }
    if (!S.session()) {
      const next = new URL(location.href);
      next.searchParams.set("date", dateEl.value);
      next.searchParams.set("start", start);
      next.searchParams.set("duration", durEl.value);
      location.href = S.loginURL(next.pathname + next.search + next.hash); return;
    }
    const saved = S.addBooking({ facilityId: f.id, date: dateEl.value, start, duration: Number(durEl.value) });
    if (!saved) { renderSlots(); UI.toast("Booking could not be saved. Check availability and browser storage."); return; }
    UI.toast(`Demo booking saved: ${f.name} for ${D.fmtDate(dateEl.value)} at ${D.fmtHour(start)}.`, { href: "bookings.html", label: "View booking" });
    start = null;
    renderSlots();
  }
  document.getElementById("booking-form").addEventListener("submit", submitBooking);

  renderSlots();
})();
