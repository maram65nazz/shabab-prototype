/** Identity-scoped demo booking history. Owns period/date filters, accessible tabs and the two-step cancellation interaction. */
(function () {
  const S = window.Shabab, UI = window.UI, D = S.date, esc = UI.esc;
  const listEl = document.getElementById("booking-list");
  const dateEl = document.getElementById("filter-date");
  const clearDate = document.getElementById("clear-date");
  const tabs = [...document.querySelectorAll(".tab")];
  let tab = "upcoming";
  if (!S.session()) {
    document.querySelector(".bookings-layout").innerHTML = UI.template("guest-bookings-template", {loginURL: esc(S.loginURL())});
    document.querySelector(".tabs").hidden = true; return;
  }

  const todayISO = D.toISO(D.today());
  function isUpcoming(booking) {
    return booking.date >= todayISO && booking.status !== "completed" && booking.status !== "cancelled";
  }

  /** Totals all current-account records, independently of the selected list filters. */
  function updateStatistics(bookings) {
    let upcomingCount = 0;
    let upcomingHours = 0;
    let completedCount = 0;
    for (let i = 0; i < bookings.length; i++) {
      const booking = bookings[i];
      if (isUpcoming(booking)) {
        upcomingCount++;
        upcomingHours += booking.duration;
      }
      if (booking.status === "completed") completedCount++;
    }
    document.getElementById("stat-upcoming").textContent = upcomingCount;
    document.getElementById("stat-hours").textContent = upcomingHours;
    document.getElementById("stat-past").textContent = completedCount;
  }

  function compareBookings(a, b) {
    let order = a.date.localeCompare(b.date);
    if (order === 0) order = a.start - b.start;
    if (tab === "past") return -order;
    return order;
  }

  /** Renders a reservation with facility details, status and permitted demo actions.
   * @param {Object} b Booking record from the current identity partition.
   * @param {boolean} featured Whether the record receives the existing emphasis. */
  function card(b, featured) {
    const f = S.findFacility(b.facilityId);
    if (!f) return "";
    if (!["confirmed", "pending", "completed", "cancelled"].includes(b.status)) return "";
    const needsAttention = b.status === "pending";
    return UI.template("booking-card-template", {
      featured: featured ? "booking-item--featured" : "", image: esc(f.images[0]),
      name: esc(f.name), type: esc(f.type), location: esc(f.location),
      date: esc(D.fmtDate(b.date)), start: esc(D.fmtHour(b.start)), end: esc(D.fmtHour(b.start + b.duration)),
      duration: esc(D.fmtDuration(b.duration)), total: f.price * b.duration,
      facilityId: esc(encodeURIComponent(f.id)),
      notice: featured && needsAttention ? UI.template("booking-notice-template") : "",
      attention: needsAttention ? UI.template("booking-attention-template") : "",
      status: UI.template(`status-${b.status}-template`),
      cancel: isUpcoming(b) ? UI.template("booking-cancel-template", {id: esc(b.id)}) : ""
    });
  }

  /** Filters and sorts the current identity's bookings; updates statistics, tabs and empty states. */
  function render() {
    const all = S.getBookings();
    const list = [];
    for (let i = 0; i < all.length; i++) {
      const booking = all[i];
      if (tab === "upcoming" && !isUpcoming(booking)) continue;
      if (tab === "past" && isUpcoming(booking)) continue;
      if (dateEl.value && booking.date !== dateEl.value) continue;
      list.push(booking);
    }
    list.sort(compareBookings);
    // The featured slot (top card, "!" marker in the blueprint) goes to the next booking that needs attention
    if (tab !== "past") {
      for (let i = 0; i < list.length; i++) {
        if (list[i].status === "pending") {
          if (i > 0) {
            const pending = list.splice(i, 1)[0];
            list.unshift(pending);
          }
          break;
        }
      }
    }

    clearDate.hidden = !dateEl.value;
    for (let i = 0; i < tabs.length; i++) {
      const selected = tabs[i].dataset.tab === tab;
      tabs[i].setAttribute("aria-selected", String(selected));
      tabs[i].tabIndex = selected ? 0 : -1;
    }
    updateStatistics(all);

    if (!list.length) {
      let title;
      let description;
      if (dateEl.value) {
        title = `Nothing booked on ${D.fmtDate(dateEl.value)}`;
        description = "Pick another date, or show bookings for all dates.";
      } else if (tab === "past") {
        title = "No past bookings yet";
        description = "Bookings you have played or attended will appear here.";
      } else {
        title = "No upcoming bookings";
        description = "Find a pitch, court or room and reserve your next slot in a few taps.";
      }
      listEl.innerHTML = UI.template("empty-bookings-template", {title: esc(title), description: esc(description)});
    } else {
      let markup = "";
      for (let i = 0; i < list.length; i++) markup += card(list[i], i === 0 && tab !== "past");
      listEl.innerHTML = markup;
    }
   
  }

  function selectTab(event) {
    tab = event.currentTarget.dataset.tab;
    render();
  }
  function handleTabKey(e) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const i = tabs.indexOf(e.currentTarget);
    const direction = document.documentElement.dir === "rtl" ? -1 : 1;
    const n = tabs[(i + (e.key === "ArrowRight" ? 1 : -1) * direction + tabs.length) % tabs.length];
    n.focus(); n.click();
  }
  for (let i = 0; i < tabs.length; i++) {
    tabs[i].addEventListener("click", selectTab);
    tabs[i].addEventListener("keydown", handleTabKey);
  }
  function filterDate() {
    if (dateEl.value) tab = "all";
    render();
  }
  function showAllDates() {
    dateEl.value = "";
    render();
  }
  dateEl.addEventListener("change", filterDate);
  clearDate.addEventListener("click", showAllDates);

  /** Handles Cancel, Keep booking and Confirm cancel on dynamically rendered cards.
   * Delegation keeps one listener on the list while its child buttons are replaced. */
  function handleCancellation(e) {
    const keep = e.target.closest("[data-keep]");
    if (keep) {
      const cancel = keep.parentElement.querySelector("[data-cancel]");
      delete cancel.dataset.confirming; cancel.textContent = "Cancel";
      keep.remove(); cancel.focus(); return;
    }
    const btn = e.target.closest("[data-cancel]");
    if (!btn) return;
    if (btn.dataset.confirming) {
      if (!S.cancelBooking(btn.dataset.cancel)) { UI.toast("Cancellation could not be saved."); return; }
      UI.toast("Booking cancelled.");
      render();
      tabs.find(t => t.dataset.tab === tab).focus();
    } else {
      // Two-step cancel without a blocking browser dialog
      btn.dataset.confirming = "1";
      btn.textContent = "Confirm cancel";
      UI.toast("Cancel this demo reservation? This releases its time in this browser. Click Confirm cancel to proceed.");
      btn.insertAdjacentHTML("afterend", UI.template("booking-keep-template"));
    }
  }
  listEl.addEventListener("click", handleCancellation);

  render();
})();
