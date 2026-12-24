/** Browser-local demo service facade. Owns storage, identity partitions and booking validation. No HTTP calls or server authorization. Catalogue records are supplied by demo/catalogue.js. */
/* Shabab — static catalogue + local persistence (no backend) */
(function () {
  // This immediately called function keeps helpers private; only window.Shabab is shared.
  // const keeps a binding fixed; let is used when a loop counter or value must change.
  const IMG = "assets/images/";
  const categories = window.ShababCatalogue.categories;
  const facilities = window.ShababCatalogue.facilities;
  const locations = window.ShababCatalogue.locations;

  /* ---------- Dates ---------- */
  function pad(number) {
    return String(number).padStart(2, "0");
  }

  /** Returns YYYY-MM-DD in the browser's local calendar, without a UTC date shift. */
  function toISO(date) {
    return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate());
  }

  /** Converts a date string to a local Date. JavaScript counts months from zero. */
  function fromISO(iso) {
    const parts = iso.split("-");
    const year = Number(parts[0]);
    const month = Number(parts[1]) - 1;
    const day = Number(parts[2]);
    return new Date(year, month, day);
  }

  /** Returns a new date; the caller's original Date is not changed. */
  function addDays(date, days) {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
  }

  function today() {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    return date;
  }

  function fmtDate(iso) {
    return fromISO(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  }

  /** Converts decimal hours (18.5) to readable time (6:30 PM). */
  function fmtHour(hour) {
    const whole = Math.floor(hour);
    const min = Math.round((hour - whole) * 60);
    const suffix = whole >= 12 ? "PM" : "AM";
    return `${((whole + 11) % 12) + 1}:${pad(min)} ${suffix}`;
  }

  function fmtDuration(duration) {
    if (duration === 1) return "1 hour";
    return duration + " hours";
  }

  /* ---------- Storage (fails soft) ---------- */
  // TODO(BACKEND-INTEGRATION): replace durable profile/booking storage with server-owned persistence.
  // localStorage partitions are convenience only; the backend must enforce account permissions.
  const store = {
    get(key, fallback) {
      // JSON turns stored text back into data. Private browsing or damaged text can fail.
      try {
        const value = localStorage.getItem("shabab." + key);
        if (value) return JSON.parse(value);
        return fallback;
      } catch {
        return fallback;
      }
    },
    set(key, value) {
      try { localStorage.setItem("shabab." + key, JSON.stringify(value)); return true; } catch { return false; }
    },
    remove(key) {
      try { localStorage.removeItem("shabab." + key); } catch { /* storage unavailable */ }
    },
  };

  // Local demo identities are convenience partitions, never a security boundary.
  function session() {
    const saved = store.get("session", null);
    if (saved && typeof saved.email === "string" && saved.email) return saved;
    return null;
  }

  /** Separates demo data by the original login email, even after contact-email edits. */
  function userKey(kind) {
    const current = session();
    let identity = "guest";
    if (current) identity = current.email.toLowerCase();
    return kind + ":" + encodeURIComponent(identity);
  }
  /** Reads the current demo profile, defaulting to the login email prefix.
   * @returns {Object} Browser-local display profile; not a verified authenticated principal. */
  function getUser() {
    const email = session()?.email || "";
    return { name: email ? email.split("@")[0] : "Guest", email, phone: "", avatar: IMG + "avatar-user.jpg", ...store.get(userKey("user"), {}) };
  }
  /** Merges display-profile changes into the current identity partition.
   * TODO(BACKEND-INTEGRATION): validate and authorize profile updates on the server.
   * @param {Object} patch Editable profile fields.
   * @returns {boolean} Storage write success. */
  // Object spread copies fields; later fields override earlier ones without changing the old object.
  function saveUser(patch) { return store.set(userKey("user"), { ...getUser(), ...patch }); }
  /** Creates a normalized demo email session and migrates explicitly matching legacy records.
   * TODO(BACKEND-INTEGRATION): replace with the backend team's authentication; never store real passwords or auth tokens here.
   * @param {string} email Demonstration identity.
   * @returns {boolean} Whether the session could be stored. */
  function signIn(email) {
    const identity = email.trim().toLowerCase();
    if (!store.set("session", { email: identity, at: Date.now() })) return false;
    // Migrate only records whose legacy email explicitly matches this identity.
    const legacy = store.get("user", null);
    if (legacy?.email?.toLowerCase() === identity && !store.get(userKey("user"), null)) {
      store.set(userKey("user"), legacy);
      const bookings = store.get("bookings", null);
      if (Array.isArray(bookings)) store.set(userKey("bookings"), bookings);
      const settings = store.get("settings", null);
      if (settings) store.set(userKey("settings"), settings);
    }
    return true;
  }
  /** Accepts only allowlisted pages in this application, preserving their query and hash.
   * @param {string} value Untrusted return destination.
   * @returns {string} Safe local destination, or index.html. */
  function safeNext(value) {
    try {
      const base = new URL(".", location.href);
      const url = new URL(value || "index.html", base);
      const allowed = ["index.html", "items.html", "item.html", "bookings.html", "account.html", "info.html"];
      // URL parses relative links safely. Each check rejects one unwanted destination.
      if (url.origin !== base.origin) return "index.html";
      if (url.username || url.password) return "index.html";
      if (!url.pathname.startsWith(base.pathname)) return "index.html";
      const page = url.pathname.slice(base.pathname.length);
      if (!allowed.includes(page)) return "index.html";
      return url.pathname + url.search + url.hash;
    } catch { return "index.html"; }
  }
  function loginURL(next = location.pathname + location.search + location.hash) {
    return "login.html?next=" + encodeURIComponent(safeNext(next));
  }

  /** Checks format, real calendar date and the inclusive today-to-60-days booking window. */
  function validDate(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
    if (toISO(fromISO(iso)) !== iso) return false;
    if (iso < toISO(today())) return false;
    if (iso > toISO(addDays(today(), 60))) return false;
    return true;
  }

  /** Storage can be edited outside this app; skip records with unusable display fields. */
  function isValidBooking(booking) {
    if (!booking || typeof booking.id !== "string" || typeof booking.date !== "string") return false;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(booking.date)) return false;
    if (!Number.isFinite(booking.start) || !Number.isFinite(booking.duration)) return false;
    return ["confirmed", "pending", "completed", "cancelled"].includes(booking.status);
  }

  /** Reads the signed-in demo partition, excludes malformed records and derives past statuses.
   * TODO(BACKEND-INTEGRATION): query bookings by the authenticated principal, never a client-supplied owner.
   * @returns {Array<Object>} Current identity's demo records; guests receive an empty array. */
  function getBookings() {
    if (!session()) return [];
    let list = store.get(userKey("bookings"), null);
    if (!Array.isArray(list)) { list = []; store.set(userKey("bookings"), list); }
    // Past confirmed/pending bookings become completed
    const now = toISO(today());
    const bookings = [];
    for (let i = 0; i < list.length; i++) {
      let booking = list[i];
      if (!isValidBooking(booking)) continue;
      if (booking.date < now && (booking.status === "confirmed" || booking.status === "pending")) {
        booking = { ...booking, status: "completed" };
      }
      bookings.push(booking);
    }
    return bookings;
  }
  /** Persists a booking collection only when a demo session exists.
   * @param {Array<Object>} list Updated records.
   * @returns {boolean} Write success; browser storage is not an authorization boundary. */
  function saveBookings(list) { return !!session() && store.set(userKey("bookings"), list); }
  /** Rechecks session and availability before writing a demo reservation.
   * TODO(BACKEND-INTEGRATION): server must calculate price, validate availability and commit atomically.
   * @param {Object} b Facility id, date, start and duration.
   * @returns {Object|null} Saved reservation, or null on validation/storage failure. */
  function addBooking(b) {
    if (!session() || !canBook(b.facilityId, b.date, b.start, b.duration)) return null;
    const list = getBookings();
    const booking = { id: "b-" + Date.now().toString(36), status: "confirmed", createdAt: Date.now(), ...b };
    list.push(booking);
    return saveBookings(list) ? booking : null;
  }
  /** Marks a matching record cancelled in the current demo partition.
   * TODO(BACKEND-INTEGRATION): authorize ownership and enforce cancellation policy server-side.
   * @param {string} id Booking identifier.
   * @returns {boolean} Storage write result; does not prove a matching booking existed. */
  function cancelBooking(id) {
    const bookings = getBookings();
    for (let i = 0; i < bookings.length; i++) {
      if (bookings[i].id === id) {
        bookings[i] = { ...bookings[i], status: "cancelled" };
      }
    }
    return saveBookings(bookings);
  }

  /* Deterministic "already taken" slots so availability looks realistic and stable */
  /** Combines deterministic simulated occupancy with the current identity's local bookings.
   * TODO(BACKEND-INTEGRATION): retrieve authoritative venue availability, including other users.
   * @param {string} facilityId Catalogue identifier.
   * @param {string} iso Local calendar date (YYYY-MM-DD).
   * @returns {Set<number>} Occupied whole-hour buckets. */
  function takenSlots(facilityId, iso) {
    const f = findFacility(facilityId);
    if (!f) return new Set();
    let seed = 0;
    // Keep this deterministic simulation unchanged: >>> 0 keeps an unsigned 32-bit seed.
    // Set stores each occupied hour once and supports quick membership checks with has().
    for (const ch of facilityId + iso) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    const taken = new Set();
    for (let h = f.hours[0]; h < f.hours[1]; h++) {
      seed = (seed * 1103515245 + 12345) >>> 0;
      if (seed % 100 < 28) taken.add(h);
    }
    const bookings = getBookings();
    for (let i = 0; i < bookings.length; i++) {
      const booking = bookings[i];
      if (booking.facilityId !== facilityId || booking.date !== iso || booking.status === "cancelled") continue;
      for (let hour = Math.floor(booking.start); hour < booking.start + booking.duration; hour++) {
        taken.add(hour);
      }
    }
    return taken;
  }

  /** Checks date window, allowed duration, opening hours, elapsed starts and occupied buckets.
   * TODO(BACKEND-INTEGRATION): repeat every check on the server with an explicit venue timezone.
   * @returns {boolean} Whether the browser-local simulation currently permits this selection. */
  function canBook(id, iso, start, duration) {
    const f = findFacility(id);
    if (!f || !validDate(iso)) return false;
    if (!Number.isInteger(start)) return false;
    if (![1, 1.5, 2].includes(duration)) return false;
    if (start < f.hours[0] || start + duration > f.hours[1]) return false;
    if (iso === toISO(today()) && start < new Date().getHours() + 1) return false;
    const taken = takenSlots(id, iso);
    for (let hour = start; hour < start + duration; hour++) {
      if (taken.has(Math.floor(hour))) return false;
    }
    return true;
  }

  /** Returns the matching catalogue record, or undefined when the id is unknown. */
  function findFacility(id) {
    for (let i = 0; i < facilities.length; i++) {
      if (facilities[i].id === id) return facilities[i];
    }
  }

  function findCategory(id) {
    for (let i = 0; i < categories.length; i++) {
      if (categories[i].id === id) return categories[i];
    }
  }

  /** Ends only the browser-local demo session; retained profiles/bookings are not deleted. */
  function signOut() { store.remove("session"); }
  /** Reads identity-partitioned notification preferences; no email/SMS is sent. */
  function getSettings() { return store.get(userKey("settings"), {reminders: true, sms: true, offers: false}); }
  /** @returns {boolean} Whether browser storage accepted the preference update. */
  function saveSettings(settings) { return store.set(userKey("settings"), settings); }

  // TODO(BACKEND-INTEGRATION): this synchronous facade is the replacement boundary.
  // A future asynchronous adapter needs explicit loading, failure and conflict UI.
  // ASP.NET Core MVC/C# actions will use Identity for ownership and EF Core/SQL Server
  // for persistence and atomic booking conflicts. None of that runs in this frontend.
  window.Shabab = {
    getFacilities: () => facilities,
    getCategories: () => categories,
    getLocations: () => locations,
    getSettings, saveSettings, signOut,
    categories, facilities, locations,
    findFacility, findCategory,
    date: { toISO, fromISO, addDays, today, fmtDate, fmtHour, fmtDuration },
    store, getUser, saveUser, session, signIn, userKey, safeNext, loginURL, validDate, canBook,
    getBookings, saveBookings, addBooking, cancelBooking, takenSlots,
  };
})();
