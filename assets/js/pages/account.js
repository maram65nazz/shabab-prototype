/** Profile and preference controller. Consumes identity-scoped service functions; never accesses localStorage directly. */
(function () {
  const S = window.Shabab, UI = window.UI;
  // TODO(BACKEND-INTEGRATION): require an authorized authenticated principal on protected views/actions.
  if (!S.session()) {
    location.replace(S.loginURL());
    return;
  }
  function $(id) { return document.getElementById(id); }

  /** Populates profile controls from the service facade. Called on load, reset and successful save. */
  function fill() {
    const user = S.getUser();
    $("p-avatar").src = user.avatar;
    $("p-name-display").textContent = user.name;
    $("p-email-display").textContent = user.email;
    $("p-name").value = user.name;
    $("p-phone").value = user.phone;
    $("p-email").value = user.email;
  }

  /** Shows validation messages and focuses the first invalid input.
   * @param {string} name Trimmed display name.
   * @param {string} email Trimmed contact email; does not change the login identity.
   * @returns {boolean} Whether the profile may be saved. */
  function validateProfile(name, email) {
    const validName = name.length >= 2;
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    $("p-name-error").textContent = "";
    $("p-email-error").textContent = "";
    if (!validName) $("p-name-error").textContent = "Enter your name.";
    if (!validEmail) $("p-email-error").textContent = "Enter a valid email address.";
    $("p-name").setAttribute("aria-invalid", String(!validName));
    $("p-email").setAttribute("aria-invalid", String(!validEmail));
    if (!validName) {
      $("p-name").focus();
      return false;
    }
    if (!validEmail) {
      $("p-email").focus();
      return false;
    }
    return true;
  }

  /** Restores the saved profile instead of the browser's original HTML input defaults. */
  function resetProfile(event) {
    event.preventDefault();
    fill();
  }

  /** Validates inputs, saves the local profile and refreshes its visible labels.
   * TODO(BACKEND-INTEGRATION): validate/authorize these changes in the server profile action. */
  function saveProfile(event) {
    event.preventDefault();
    const name = $("p-name").value.trim();
    const email = $("p-email").value.trim();
    if (!validateProfile(name, email)) return;
    const profile = { name: name, email: email, phone: $("p-phone").value.trim() };
    if (!S.saveUser(profile)) {
      UI.toast("Profile could not be saved. Check browser storage.");
      return;
    }
    fill();
    // textContent displays user text literally, even if it contains HTML-like characters.
    const names = document.querySelectorAll(".profile__name");
    for (let i = 0; i < names.length; i++) names[i].textContent = name;
    const emails = document.querySelectorAll(".profile__email");
    for (let i = 0; i < emails.length; i++) {
      emails[i].textContent = email;
      emails[i].title = email;
    }
    UI.toast("Profile saved.");
  }

  const settings = S.getSettings();
  /** Stores the changed checkbox. These preferences do not send real email or SMS. */
  function savePreference(event) {
    const input = event.currentTarget;
    settings[input.dataset.setting] = input.checked;
    if (!S.saveSettings(settings)) {
      UI.toast("Settings could not be saved. Check browser storage.");
      return;
    }
    UI.toast("Settings updated.");
  }
  const settingInputs = document.querySelectorAll("[data-setting]");
  for (let i = 0; i < settingInputs.length; i++) {
    const input = settingInputs[i];
    input.checked = !!settings[input.dataset.setting];
    input.addEventListener("change", savePreference);
  }

  /** Highlights the existing section link that matches #profile or #settings. */
  function syncNav() {
    const id = (location.hash || "#profile").slice(1);
    const links = document.querySelectorAll(".side-nav [data-section]");
    for (let i = 0; i < links.length; i++) {
      links[i].setAttribute("aria-current", String(links[i].dataset.section === id));
    }
  }

  $("profile-form").addEventListener("reset", resetProfile);
  $("profile-form").addEventListener("submit", saveProfile);
  $("logout-btn").addEventListener("click", UI.logout);
  window.addEventListener("hashchange", syncNav);
  fill();
  syncNav();
})();
