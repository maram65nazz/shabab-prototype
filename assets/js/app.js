/** Shared UI behavior and dynamic cards. The header, footer and templates already live in each HTML page. */
/* Shabab — shared layout, components and behaviours */
(function () {
  const S = window.Shabab;

  /** Returns text safe to place inside an HTML template, including quoted attributes. */
  function esc(value) {
    const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
    // The regular expression selects only characters that have a special HTML meaning.
    return String(value ?? "").replace(/[&<>"']/g, function escapeCharacter(character) {
      return entities[character];
    });
  }

  // These two small helpers select one element or an array of elements within a root.
  function $(selector, root = document) { return root.querySelector(selector); }
  function $$(selector, root = document) { return Array.from(root.querySelectorAll(selector)); }
  function canHover() { return window.matchMedia("(hover: hover) and (pointer: fine)").matches; }

  /** Fills identity-dependent fields and binds the header already present in the page. */
  function initHeader() {
    const host = $("#site-header");
    if (!host) return;
    const user = S.getUser(), signedIn = !!S.session();
    const profile = $(".profile", host), login = $(".login-link", host);
    profile.hidden = !signedIn;
    login.hidden = signedIn;
    login.href = S.loginURL();
    if (signedIn) {
      $$(".profile img", host).forEach(image => { image.src = user.avatar; });
      $(".profile__head img", host).alt = "Profile photo of " + user.name;
      $(".profile__name", host).textContent = user.name;
      $(".profile__email", host).textContent = user.email;
      $(".profile__email", host).title = user.email;
      initProfileMenu(profile);
    }
    initMobileNav(host);
    const city = host.querySelector(".city-picker");
    const cityLink = city.querySelector("[data-city]");
    const filters = new URLSearchParams(location.search);
    const cityFilters = new URLSearchParams();
    for (const key of ["category", "q", "date", "sort", "price"]) if (filters.has(key)) cityFilters.set(key, filters.get(key));
    cityLink.href = "items.html" + (cityFilters.size ? "?" + cityFilters : "");
    document.addEventListener("pointerdown", e => { if (!city.contains(e.target)) city.open = false; });
    city.addEventListener("keydown", e => { if (e.key === "Escape") { city.open = false; city.querySelector("summary").focus(); } });
    city.addEventListener("focusout", e => { if (!city.contains(e.relatedTarget)) city.open = false; });
    // CSS owns sticky positioning. This preserves the original 32px shade threshold,
    // which position: sticky alone does not expose, without measuring or styling layout.
    function updateSticky() {
      host.classList.toggle("is-scrolled", window.scrollY > 32);
    }
    window.addEventListener("scroll", updateSticky, {passive:true});
    updateSticky();
  }

  /** Binds pointer and keyboard state to the static account menu. Preserves hover intent, Escape and focus restoration.
   * @param {HTMLElement} root Profile wrapper. */
  function initProfileMenu(root) {
    // These nested functions remember this menu's state (a closure). Separate menus
    // must not share their timer or open state. Short event callbacks are retained here.
    const trigger = $(".profile__trigger", root);
    const menu = $(".profile__menu", root);
    const items = () => $$('[role="menuitem"]', menu);
    let closeTimer = null;
    let openedByHover = false;

    const isOpen = () => root.classList.contains("is-open");
    function open(byHover = false) {
      clearTimeout(closeTimer);
      openedByHover = byHover;
      root.classList.add("is-open");
      trigger.setAttribute("aria-expanded", "true");
    }
    function close(focusTrigger = false) {
      clearTimeout(closeTimer);
      root.classList.remove("is-open");
      trigger.setAttribute("aria-expanded", "false");
      if (focusTrigger) trigger.focus();
    }

    // Desktop: hover over the trigger/menu area. The menu's ::before bridge covers the gap.
    root.addEventListener("mouseenter", () => { if (canHover()) open(true); });
    root.addEventListener("mouseleave", () => {
      if (!canHover() || !openedByHover) return;
      closeTimer = setTimeout(() => close(), 160);
    });

    // Touch + keyboard: click/tap toggles. A click after hover-open pins the menu open.
    trigger.addEventListener("click", (e) => {
      if (isOpen() && openedByHover && canHover() && e.detail > 0) { openedByHover = false; return; }
      if (isOpen()) close(); else {
        open(false);
        if (e.detail === 0) items()[0].focus(); // keyboard activation
      }
    });

    trigger.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { e.preventDefault(); open(false); items()[0].focus(); }
      if (e.key === "ArrowUp") { e.preventDefault(); open(false); items().at(-1).focus(); }
    });

    menu.addEventListener("keydown", (e) => {
      const list = items();
      const i = list.indexOf(document.activeElement);
      if (e.key === "ArrowDown") { e.preventDefault(); list[(i + 1) % list.length].focus(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); list[(i - 1 + list.length) % list.length].focus(); }
      else if (e.key === "Home") { e.preventDefault(); list[0].focus(); }
      else if (e.key === "End") { e.preventDefault(); list.at(-1).focus(); }
      else if (e.key === "Escape") { e.preventDefault(); close(true); }
      else if (e.key === "Tab") close();
    });

    document.addEventListener("pointerdown", (e) => { if (isOpen() && !root.contains(e.target)) close(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && isOpen()) close(true); });

    $('[data-action="logout"]', menu).addEventListener("click", logout);
  }

  /** Binds the mobile disclosure and restores focus on Escape. CSS owns layout and transitions.
   * @param {HTMLElement} host Shared header. */
  function initMobileNav(host) {
    const btn = $(".menu-toggle", host);
    const nav = $("#mobile-nav", host);
    function setOpen(open) {
      nav.classList.toggle("is-open", open);
      btn.setAttribute("aria-expanded", String(open));
      btn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    }
    function toggleMenu() { setOpen(!nav.classList.contains("is-open")); }
    function closeOutsideMenu(event) {
      if (nav.classList.contains("is-open") && !host.contains(event.target)) setOpen(false);
    }
    function closeWithEscape(event) {
      if (event.key === "Escape" && nav.classList.contains("is-open")) {
        setOpen(false);
        btn.focus();
      }
    }
    btn.addEventListener("click", toggleMenu);
    document.addEventListener("pointerdown", closeOutsideMenu);
    document.addEventListener("keydown", closeWithEscape);
  }

  /** Ends the demo session through the service facade and navigates home; language remains persisted. */
  function logout() {
    S.signOut();
    window.location.href = "index.html";
  }

  /**
   * Expands a local HTML template with already-escaped text or trusted generated markup.
   * Never evaluates JavaScript. Callers must escape external strings with UI.esc.
   * @param {string} id HTML template element id.
   * @param {Object<string,string|number>} safeHTML Trusted substitution values.
   * @returns {string} Markup ready for a dynamic content container.
   */
  function template(id, safeHTML = {}) {
    return document.getElementById(id).innerHTML.replace(/\{\{(\w+)\}\}/g, (_, key) => {
      if (!Object.hasOwn(safeHTML, key)) throw new Error("Missing template value: " + key);
      return String(safeHTML[key]);
    });
  }

  /* ---------- Card templates ---------- */
  function stars(rating) {
    return template("rating-template", {value: esc(rating), formatted: rating.toFixed(1)});
  }

  /** The catalogue determines which records and prices appear; HTML owns their structure. */
  function facilityCard(f) {
    return template("facility-card-template", {
      id: esc(encodeURIComponent(f.id)), name: esc(f.name), category: esc(S.findCategory(f.category).name),
      image: esc(f.images[0]), imageType: esc(f.type.toLowerCase()), type: esc(f.type),
      rating: stars(f.rating), location: esc(f.location), price: esc(f.price)
    });
  }
  function categoryCard(c) {
    const facilities = S.getFacilities();
    let count = 0;
    for (let i = 0; i < facilities.length; i++) {
      if (facilities[i].category === c.id) count++;
    }
    return template("category-card-template", {
      id: esc(encodeURIComponent(c.id)), image: esc(c.image), name: esc(c.name), count,
      unit: count === 1 ? "venue" : "venues", hint: esc(c.hint)
    });
  }

  /* ---------- Card slider (arrows, dots, mouse drag, native touch swipe) ---------- */
  /** Binds manual arrows, keyboard, native touch scrolling and optional mouse drag.
   * @param {HTMLElement} root Slider wrapper containing a data-track element.
   * @returns {Object} go/update controls. CSS supplies geometry and scroll snapping. */
  function initSlider(root, { draggable = false } = {}) {
    // Measurements are required for arrows/dots at every CSS breakpoint. They do not
    // set card sizes. RTL browsers use negative scrollLeft, so keep the direction math.
    const track = $("[data-track]", root);
    const prev = $("[data-prev]", root);
    const next = $("[data-next]", root);
    const dotsHost = $("[data-dots]", root);
    const cards = () => [...track.children];

    const step = () => {
      const [a, b] = cards();
      return b ? Math.abs(b.offsetLeft - a.offsetLeft) : track.clientWidth;
    };
    const perView = () => parseFloat(getComputedStyle(track).getPropertyValue("--per-view")) || 1;
    const positions = () => Math.max(1, cards().length - Math.floor(perView() + 0.001) + 1);
    const maxScroll = () => track.scrollWidth - track.clientWidth;
    const direction = () => document.documentElement.dir === "rtl" ? -1 : 1;
    const scrollPosition = () => Math.abs(track.scrollLeft);
    const index = () => {
      if (scrollPosition() >= maxScroll() - 2) return positions() - 1;
      return Math.min(positions() - 1, Math.round(scrollPosition() / step()));
    };
    const go = (i) => {
      const target = Math.max(0, Math.min(positions() - 1, i));
      track.scrollTo({ left: direction() * Math.min(target * step(), maxScroll()) });
    };

    function buildDots() {
      if (!dotsHost) return;
      const n = positions();
      if (dotsHost.childElementCount === n) return;
      let markup = "";
      for (let i = 0; i < n; i++) {
        markup += template("slider-dot-template", {position: i + 1, count: n});
      }
      dotsHost.innerHTML = markup;
      const dots = $$(".dot", dotsHost);
      for (let i = 0; i < dots.length; i++) {
        // let gives each handler its own i. Replacing it with var would break the dots.
        dots[i].addEventListener("click", function selectPosition() { go(i); });
      }
      dotsHost.hidden = n <= 1;
    }

    function update() {
      const i = index();
      if (dotsHost) $$(".dot", dotsHost).forEach((d, j) => d.setAttribute("aria-current", String(i === j)));
      if (prev) prev.disabled = scrollPosition() <= 2;
      if (next) next.disabled = scrollPosition() >= maxScroll() - 2;
    }

    let raf = 0;
    // requestAnimationFrame groups rapid scroll updates into the next browser paint.
    track.addEventListener("scroll", () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(update); }, { passive: true });
    if (prev) prev.addEventListener("click", function previousPosition() { go(index() - 1); });
    if (next) next.addEventListener("click", function nextPosition() { go(index() + 1); });
    window.addEventListener("resize", () => { buildDots(); update(); });
    window.addEventListener("languagechange", () => requestAnimationFrame(update));

    if (draggable) {
      track.setAttribute("data-draggable", "");
      let startX = 0, startScroll = 0, dragging = false, moved = false, pointerId = null;

      track.addEventListener("pointerdown", (e) => {
        if (e.pointerType !== "mouse" || e.button !== 0) return; // touch uses native scrolling
        startX = e.clientX; startScroll = track.scrollLeft; dragging = true; moved = false; pointerId = e.pointerId;
      });
      track.addEventListener("pointermove", (e) => {
        if (!dragging) return;
        const dx = e.clientX - startX;
        if (!moved && Math.abs(dx) > 5) {
          moved = true;
          track.classList.add("is-dragging");
          track.setPointerCapture(pointerId);
        }
        if (moved) track.scrollLeft = startScroll - dx;
      });
      const end = () => {
        if (!dragging) return;
        dragging = false;
        if (!moved) return;
        track.classList.remove("is-dragging");
        // Snap to the closest card in the direction of travel
        const raw = scrollPosition() / step();
        go(scrollPosition() > Math.abs(startScroll) ? Math.ceil(raw - 0.2) : Math.floor(raw + 0.2));
        // A drag must never count as a click on the card underneath
        track.addEventListener("click", (ev) => { ev.preventDefault(); ev.stopPropagation(); }, { capture: true, once: true });
        setTimeout(() => { moved = false; }, 0);
      };
      track.addEventListener("pointerup", end);
      track.addEventListener("pointercancel", end);
      track.addEventListener("lostpointercapture", end);
      track.addEventListener("dragstart", (e) => e.preventDefault());
    }

    // Keyboard: arrow keys while focus is inside the track
    track.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") { e.preventDefault(); go(index() + direction()); }
      if (e.key === "ArrowLeft") { e.preventDefault(); go(index() - direction()); }
    });

    buildDots();
    update();
    return { go, update };
  }

  /* ---------- Toast ---------- */
  /** Appends an escaped transient message to a polite live region and removes it after five seconds.
   * @param {string} message Source-language UI message.
   * @param {Object} [link] Trusted local destination and label. */
  function toast(message, link) {
    const region = $(".toast-region");
    region.insertAdjacentHTML("beforeend", template("toast-template", {
      message: esc(message),
      link: link ? template("toast-link-template", {href: esc(link.href), label: esc(link.label)}) : ""
    }));
    const el = region.lastElementChild;
    setTimeout(() => el.remove(), 5000);
  }

  // Preserve the exact current local page when the guest follows Login.
  function updateLoginLink(event) {
    const link = event.target.closest(".login-link");
    if (link) link.href = S.loginURL();
  }
  document.addEventListener("click", updateLoginLink);
  initHeader();

  window.UI = { template, esc, $, $$, facilityCard, categoryCard, stars, initSlider, toast, logout };
})();
