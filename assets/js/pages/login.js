/** Demo login controller. Validates form shape only; passwords are neither verified nor persisted. Safe local return URLs retain booking progress. */
(function () {
  const S = window.Shabab, UI = window.UI;
  const params = new URLSearchParams(location.search);
  if (params.get("partner")) {
    document.getElementById("auth-title").textContent = "Partner login";
    document.getElementById("auth-sub").textContent = "Try the demo login. Partner management is not available in this prototype.";
  }
  if (params.get("signedout")) UI.toast("You have been logged out.");

  const form = document.getElementById("login-form");
  const email = document.getElementById("email");
  const password = document.getElementById("password");
  email.value = "";

  /** Displays plain error text and marks the input for assistive technology.
   * I18n translates these source messages after the DOM update. Empty text clears the error. */
  function setError(input, message) {
    input.setAttribute("aria-invalid", String(message !== ""));
    document.getElementById(input.id + "-error").textContent = message;
  }

  function togglePassword(event) {
    const button = event.currentTarget;
    const show = password.type === "password";
    password.type = show ? "text" : "password";
    button.setAttribute("aria-pressed", String(show));
    button.setAttribute("aria-label", show ? "Hide password" : "Show password");
  }

  function clearError(event) { setError(event.currentTarget, ""); }

  /** Checks demo input shape, shows both errors and focuses the first invalid field.
   * @returns {boolean} True when the form may proceed; this does not verify credentials. */
  function validateLogin() {
    // Regex checks an email-shaped value. It does not establish ownership of that address.
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim());
    const validPassword = password.value.length >= 6;
    setError(email, "");
    setError(password, "");
    if (!validEmail) setError(email, "Enter a valid email address.");
    if (!validPassword) setError(password, "Password must be at least 6 characters.");
    if (!validEmail) {
      email.focus();
      return false;
    }
    if (!validPassword) {
      password.focus();
      return false;
    }
    return true;
  }

  /** Starts a browser-local demo session and returns to an allowlisted local page.
   * TODO(BACKEND-INTEGRATION): use ASP.NET Core Identity through a server login action;
   * this demo never verifies or persists the password. */
  function submitLogin(event) {
    event.preventDefault();
    if (!validateLogin()) return;

    const button = document.getElementById("login-btn");
    button.disabled = true;
    button.textContent = "Signing in…";
    if (!S.signIn(email.value)) {
      setError(email, "Browser storage is unavailable. Enable local storage to try demo login.");
      button.disabled = false;
      button.textContent = "Login";
      return;
    }
    password.value = "";
    location.href = S.safeNext(params.get("next"));
  }

  document.getElementById("pw-toggle").addEventListener("click", togglePassword);
  email.addEventListener("input", clearError);
  password.addEventListener("input", clearError);
  form.addEventListener("submit", submitLogin);
})();
