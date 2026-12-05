/* ==========================================================================
   momo-i18n.js — language state, translation lookup, locale formatting
   Depends on: momo-en.js, momo-fr.js
   ========================================================================== */
(function (window, document) {
  'use strict';

  var STORAGE_KEY = 'momo.lang';
  var TIME_ZONE = 'Africa/Douala'; // WAT, UTC+1 — matches the V1 shop spec
  var DICTS = { en: window.MOMO_EN || {}, fr: window.MOMO_FR || {} };
  var LOCALES = { en: 'en-GB', fr: 'fr-FR' };
  var current = 'en';

  function detect() {
    var stored = null;
    try {
      stored = window.localStorage.getItem(STORAGE_KEY);
    } catch (error) {
      stored = null;
    }
    if (stored === 'en' || stored === 'fr') return stored;
    var nav = (window.navigator.language || 'en').toLowerCase();
    return nav.indexOf('fr') === 0 ? 'fr' : 'en';
  }

  function interpolate(template, vars) {
    if (!vars) return template;
    return template.replace(/\{(\w+)\}/g, function (match, key) {
      return Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match;
    });
  }

  function t(key, vars) {
    var dict = DICTS[current] || {};
    var value = dict[key];
    if (value === undefined) value = DICTS.en[key];
    if (value === undefined) return key;
    return interpolate(value, vars);
  }

  /* Plural helper: tPlural('stats.units', 1) → stats.unitsOne */
  function tPlural(baseKey, count, vars) {
    var merged = vars || {};
    if (merged.n === undefined) merged.n = count;
    return t(count === 1 ? baseKey + 'One' : baseKey, merged);
  }

  var moneyCache = {};
  var dateCache = {};

  function nf(options) {
    var key = JSON.stringify(options);
    if (!moneyCache[key]) {
      moneyCache[key] = new window.Intl.NumberFormat(LOCALES[current] || 'en-GB', options);
    }
    return moneyCache[key];
  }

  function formatMoney(value) {
    var amount = Number.isFinite(value) ? Math.round(value) : 0;
    return nf({ maximumFractionDigits: 0 }).format(amount) + ' FCFA';
  }

  function formatMoneyCompact(value) {
    var amount = Number.isFinite(value) ? Math.round(value) : 0;
    if (Math.abs(amount) < 1000) return formatMoney(amount);
    return (
      new window.Intl.NumberFormat(LOCALES[current] || 'en-GB', {
        notation: 'compact',
        maximumFractionDigits: 1
      }).format(amount) + ' FCFA'
    );
  }

  function dateFormatter(options) {
    var key = JSON.stringify(options);
    if (!dateCache[key]) {
      dateCache[key] = new window.Intl.DateTimeFormat(LOCALES[current] || 'en-GB', options);
    }
    return dateCache[key];
  }

  function formatDate(iso) {
    var date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '—';
    return dateFormatter({ timeZone: TIME_ZONE, day: '2-digit', month: 'short', year: 'numeric' }).format(date);
  }

  function formatTime(iso) {
    var date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    return dateFormatter({ timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit', hour12: false }).format(date);
  }

  function formatDateTime(iso) {
    return formatDate(iso) + ' · ' + formatTime(iso);
  }

  function formatNumber(value) {
    return nf({ maximumFractionDigits: 0 }).format(Number.isFinite(value) ? value : 0);
  }

  function apply(root) {
    var scope = root || document;

    scope.querySelectorAll('[data-i18n]').forEach(function (el) {
      el.textContent = t(el.getAttribute('data-i18n'));
    });

    scope.querySelectorAll('[data-i18n-placeholder]').forEach(function (el) {
      el.setAttribute('placeholder', t(el.getAttribute('data-i18n-placeholder')));
    });

    scope.querySelectorAll('[data-i18n-aria]').forEach(function (el) {
      el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria')));
    });

    scope.querySelectorAll('[data-i18n-title]').forEach(function (el) {
      el.setAttribute('title', t(el.getAttribute('data-i18n-title')));
    });
  }

  function setLang(lang, options) {
    current = lang === 'fr' ? 'fr' : 'en';
    moneyCache = {};
    dateCache = {};
    try {
      window.localStorage.setItem(STORAGE_KEY, current);
    } catch (error) {
      /* storage may be blocked; the page still works for this session */
    }
    document.documentElement.setAttribute('lang', current);
    document.querySelectorAll('[data-lang-btn]').forEach(function (button) {
      button.setAttribute('aria-pressed', String(button.getAttribute('data-lang-btn') === current));
    });
    apply(document);
    document.dispatchEvent(new window.CustomEvent('momo:lang', { detail: { lang: current } }));
    if (!options || !options.silent) {
      /* callers announce the change; see momo-app.js */
    }
    return current;
  }

  function init() {
    current = detect();
    document.documentElement.setAttribute('lang', current);
    return current;
  }

  window.MomoI18n = {
    init: init,
    apply: apply,
    setLang: setLang,
    t: t,
    tPlural: tPlural,
    formatMoney: formatMoney,
    formatMoneyCompact: formatMoneyCompact,
    formatNumber: formatNumber,
    formatDate: formatDate,
    formatTime: formatTime,
    formatDateTime: formatDateTime,
    get lang() {
      return current;
    },
    locale: function () {
      return LOCALES[current];
    },
    timeZone: TIME_ZONE
  };
})(window, document);
