/** In-place English/Arabic translation and direction controller. Preserves DOM nodes, input values, handlers and user-authored text. */
/* In-place bindings for the existing vanilla templates. Never replaces controls,
   HTML, event handlers, input values, catalogue records, or stored bookings. */
(function () {
  'use strict';
  const dictionaries = window.ShababTranslations;
  const ar = dictionaries.ar;
  // English is the source-key catalogue, exposed alongside Arabic for tooling.
  const keys = Object.keys(ar);
  dictionaries.en = {};
  for (let i = 0; i < keys.length; i++) {
    dictionaries.en[keys[i]] = keys[i];
  }
  const storageKey = 'shabab.language';
  let language = 'en';
  try { if (localStorage.getItem(storageKey) === 'ar') language = 'ar'; } catch { /* Default English. */ }
  function locale() {
    if (language === 'ar') return 'ar-JO-u-nu-latn';
    return 'en-GB';
  }
  function number(value) {
    return new Intl.NumberFormat(locale(), { maximumFractionDigits: 2 }).format(Number(value));
  }
  // Map keeps case-insensitive lookups separate from ordinary object properties.
  const lowerKeys = new Map();
  for (let i = 0; i < keys.length; i++) lowerKeys.set(keys[i].toLowerCase(), keys[i]);

  function escapeRE(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /** Builds matchers for messages such as "{count} venues found".
   * Regex captures changing values; escaped literal parts cannot act as regex commands. */
  function buildPatterns() {
    const result = [];
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      if (!key.includes('{')) continue;
      const names = [];
      for (const match of key.matchAll(/\{(\w+)\}/g)) names.push(match[1]);
      const parts = key.split(/\{\w+\}/);
      for (let j = 0; j < parts.length; j++) parts[j] = escapeRE(parts[j]);
      result.push({ key, names, regex: new RegExp('^' + parts.join('(.+?)') + '$') });
    }
    // Try the most specific (longest) messages before their shorter variants.
    result.sort(function longestFirst(a, b) { return b.key.length - a.key.length; });
    return result;
  }
  const patterns = buildPatterns();
  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  /** Formats an exact dictionary key with named values; unknown keys remain readable source text.
   * @returns {string} Localized UI message. */
  function t(key, values = {}, lang = language) {
    const template = Object.hasOwn(dictionaries[lang] || {}, key) ? dictionaries[lang][key] : key;
    return template.replace(/\{(\w+)\}/g, (all, name) => String(values[name] ?? all));
  }
  /** Translates known UI text/templates while preserving unknown names and caller-owned strings.
   * @returns {string} Translated or original text. */
  function translate(source, depth = 0) {
    if (language === 'en' || depth > 5 || !source.trim()) return source;
    const text = source.trim();
    const wrap = result => source.slice(0, source.indexOf(text)) + result + source.slice(source.indexOf(text) + text.length);
    const exact = Object.hasOwn(ar, text) ? ar[text] : ar[lowerKeys.get(text.toLowerCase())];
    if (exact && !text.includes('{')) return wrap(exact);
    // Only known message templates interpolate. Proper names remain literal.
    for (const {key, names, regex} of patterns) {
      const match = text.match(regex);
      if (!match) continue;
      const values = {};
      for (let i = 0; i < names.length; i++) {
        const name = names[i];
        values[name] = match[i + 1];
        // Recursion translates dates/counts inside a message, but never a person's name.
        if (name !== 'name') values[name] = translate(values[name], depth + 1);
      }
      return wrap(t(key, values));
    }
    const hour = text.match(/^(\d{1,2}):(\d{2}) (AM|PM)$/);
    if (hour) {
      const h = Number(hour[1]) % 12 + (hour[3] === 'PM' ? 12 : 0);
      return wrap(new Intl.DateTimeFormat(locale(), { hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(2026, 0, 1, h, Number(hour[2]))));
    }
    const date = text.match(/^(Sun|Mon|Tue|Wed|Thu|Fri|Sat),? (\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)$/);
    if (date) {
      const weekday = new Intl.DateTimeFormat(locale(), {weekday: 'short'}).format(new Date(2026, 0, 4 + weekdays.indexOf(date[1])));
      const month = new Intl.DateTimeFormat(locale(), {month: 'short'}).format(new Date(2026, months.indexOf(date[3]), 1));
      return wrap(`${weekday}، ${number(date[2])} ${month}`);
    }
    // Template separators preserve their structure, including embedded icons.
    for (const separator of [' · ', ' — ', ' – ', ', ']) {
      if (text.includes(separator)) return wrap(text.split(separator).map(part => translate(part, depth + 1)).join(separator === ', ' ? '، ' : separator));
    }
    return source;
  }
  // WeakMap remembers the original English for each DOM node without keeping removed
  // cards alive. This makes English -> Arabic -> English reversible without rebuilding forms.
  const textBindings = new WeakMap(), attributeBindings = new WeakMap();
  const attributes = ['placeholder', 'aria-label', 'aria-roledescription', 'alt', 'title'];
  const excluded = 'script,style,textarea,[translate="no"],[data-i18n-ignore],.profile__name,.profile__email,#p-name-display,#p-email-display';
  /** Updates one text node; user-authored profile fields and excluded content stay literal. */
  function bindText(node) {
    if (!node.parentElement || node.parentElement.closest(excluded)) return;
    const current = node.nodeValue;
    let binding = textBindings.get(node);
    if (!binding || current !== binding.output) binding = { source: current };
    binding.output = translate(binding.source);
    if (current !== binding.output) node.nodeValue = binding.output;
    textBindings.set(node, binding);
  }
  /** Translates accessible labels and hints while preserving form control values. */
  function bindElement(element) {
    if (element.closest(excluded)) return;
    // Options without explicit values must retain their English business value.
    if (element.tagName === 'OPTION' && !element.hasAttribute('value')) element.value = element.textContent;
    let bindings = attributeBindings.get(element);
    if (!bindings) { bindings = {}; attributeBindings.set(element, bindings); }
    for (const attr of attributes) {
      if (!element.hasAttribute(attr)) continue;
      const current = element.getAttribute(attr);
      let binding = bindings[attr];
      if (!binding || current !== binding.output) binding = { source: current };
      binding.output = translate(binding.source);
      if (current !== binding.output) element.setAttribute(attr, binding.output);
      bindings[attr] = binding;
    }
    if (element.matches('meta[name="description"]')) {
      const current = element.content;
      let binding = bindings.content;
      if (!binding || current !== binding.output) binding = {source: current};
      binding.output = translate(binding.source); element.content = binding.output; bindings.content = binding;
    }
  }
  /** Walks live DOM text/attributes without replacing controls or their event handlers.
   * @param {Node} root Subtree to localize. */
  function apply(root = document.documentElement) {
    if (root.nodeType === Node.TEXT_NODE) return bindText(root);
    if (root.nodeType !== Node.ELEMENT_NODE) return;
    bindElement(root);
    root.querySelectorAll('*').forEach(bindElement);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) bindText(walker.currentNode);
  }
  let observer;
  function watch() {
    if (observer) observer.observe(document.documentElement, {childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: attributes});
  }
  /** Temporarily suspends observation while applying the current dictionary to avoid feedback loops. */
  function refresh() {
    observer?.disconnect(); apply(); watch();
  }
  /** Changes direction and UI labels in place; optionally persists the preference.
   * @param {string} next en or ar.
   * @param {boolean} [persist=true] Whether to update local storage.
   * @returns {boolean} Persistence success, even though the current-page switch can still succeed. */
  function setLanguage(next, persist = true) {
    if (!['en', 'ar'].includes(next)) return false;
    language = next;
    document.documentElement.lang = next;
    document.documentElement.dir = next === 'ar' ? 'rtl' : 'ltr';
    let saved = true;
    if (persist) { try { localStorage.setItem(storageKey, next); } catch { saved = false; } }
    refresh();
    document.querySelectorAll('[data-language]').forEach(button => button.setAttribute('aria-checked', String(button.dataset.language === next)));
    const code = document.querySelector('.language__code');
    if (code) code.textContent = next.toUpperCase();
    window.dispatchEvent(new CustomEvent('languagechange', {detail: {language: next}}));
    if (!saved) window.UI?.toast(t('Language preference could not be saved. It will apply to this page only.'));
    return saved;
  }
  /** Binds the static HTML language menu with keyboard navigation and focus restoration. */
  function mountSelector() {
    const root = document.querySelector('.language');
    if (!root) return;
    root.querySelector('.language__code').textContent = language.toUpperCase();
    root.querySelectorAll('[data-language]').forEach(button => button.setAttribute('aria-checked', String(button.dataset.language === language)));
    const trigger = root.querySelector('.language__trigger'), menu = root.querySelector('[role="menu"]');
    const buttons = [...menu.querySelectorAll('button')];
    function close(focus = false) {
      menu.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
      if (focus) trigger.focus();
    }
    function open(index = buttons.findIndex(b => b.dataset.language === language)) {
      menu.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
      buttons[index].focus();
    }
    trigger.addEventListener('click', () => menu.hidden ? open() : close());
    trigger.addEventListener('keydown', event => {
      if (['ArrowDown', 'ArrowUp'].includes(event.key)) { event.preventDefault(); open(event.key === 'ArrowDown' ? 0 : buttons.length - 1); }
    });
    root.addEventListener('keydown', event => {
      if (event.key === 'Escape') { event.preventDefault(); close(true); }
      if (event.key === 'Tab') close(true);
    });
    menu.addEventListener('keydown', event => {
      const i = buttons.indexOf(document.activeElement);
      const targets = {ArrowDown: (i + 1) % buttons.length, ArrowUp: (i + buttons.length - 1) % buttons.length, Home: 0, End: buttons.length - 1};
      if (event.key in targets) { event.preventDefault(); buttons[targets[event.key]].focus(); }
    });
    buttons.forEach(button => button.addEventListener('click', () => { setLanguage(button.dataset.language); close(true); }));
    document.addEventListener('pointerdown', event => { if (!root.contains(event.target)) close(); });
    root.addEventListener('focusout', event => { if (!root.contains(event.relatedTarget)) close(); });
  }
  document.documentElement.lang = language;
  document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  window.I18n = {t, translate, number, locale, setLanguage, refresh, get language() { return language; }, dictionaries};
  document.addEventListener('DOMContentLoaded', function initializeTranslation() {
    mountSelector(); apply();
    // Dynamic cards, toasts and validation messages appear after page load. The observer
    // localizes those updates too. Disconnect while translating to avoid observing ourselves.
    observer = new MutationObserver(function translateChanges(records) {
      observer.disconnect();
      const roots = new Set();
      for (let i = 0; i < records.length; i++) {
        const record = records[i];
        if (record.type === 'childList') {
          for (let j = 0; j < record.addedNodes.length; j++) roots.add(record.addedNodes[j]);
        } else {
          roots.add(record.target);
        }
      }
      for (const root of roots) {
        if (root.isConnected) apply(root);
      }
      watch();
    });
    watch();
  });
  // The storage event synchronizes the preference when another tab changes it.
  window.addEventListener('storage', function syncStoredLanguage(event) {
    if (event.key === storageKey || event.key === null) setLanguage(event.newValue === 'ar' ? 'ar' : 'en', false);
  });
})();
