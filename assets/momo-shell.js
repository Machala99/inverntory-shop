/* ==========================================================================
   momo-shell.js — shared app shell for every Momo page:
   sidebar, top bar, bottom navigation, theme, language, toasts, stock-in.
   Pages call MomoShell.mount({ page, titleKey, onSearch, onDataChange }).
   ========================================================================== */
(function (window, document) {
  'use strict';

  var I18n = window.MomoI18n;
  var Data = window.MomoData;
  var t = I18n.t;

  var THEME_KEY = 'momo.theme';

  /* Pages that already exist. Add a route here when a gate ships. */
  var ROUTES = {
    dashboard: 'momo-dashboard.html',
    sell: 'momo-sell.html',
    products: 'momo-products.html',
    history: 'momo-history.html',
    settings: 'momo-settings.html'
  };

  var LABEL_KEYS = {
    dashboard: 'nav.dashboard',
    sell: 'nav.sell',
    products: 'nav.products',
    history: 'nav.history',
    settings: 'nav.settings'
  };

  /* ------------------------------------------------------------ svg icons */
  var ICONS = {
    dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    box: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>',
    swap: '<polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
    alert: '<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    clipboard: '<path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/>',
    chart: '<line x1="12" y1="20" x2="12" y2="10"/><line x1="18" y1="20" x2="18" y2="4"/><line x1="6" y1="20" x2="6" y2="16"/>',
    wallet: '<rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/>',
    packageX: '<path d="M16.5 9.4 7.55 4.24"/><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.29 7 12 12 20.71 7"/><line x1="12" y1="22" x2="12" y2="12"/><line x1="17" y1="13" x2="22" y2="18"/><line x1="22" y1="13" x2="17" y2="18"/>',
    settings: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
    sparkles: '<path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9z"/><path d="M19 15l.9 2.1 2.1.9-2.1.9L19 21l-.9-2.1-2.1-.9 2.1-.9z"/>',
    search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
    menu: '<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>',
    close: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    info: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    arrowRight: '<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>',
    arrowDown: '<line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/>',
    arrowUp: '<line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/>',
    filter: '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>',
    chevronDown: '<polyline points="6 9 12 15 18 9"/>',
    tag: '<path d="M20.59 13.41 12 22l-9-9V3h10l7.59 7.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/>',
    cart: '<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>'
  };

  function icon(name) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
      (ICONS[name] || '') + '</svg>';
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function initials(text) {
    var parts = String(text || '')
      .replace(/[^A-Za-z0-9 ]/g, ' ')
      .trim()
      .split(/\s+/)
      .slice(0, 2);
    var out = parts.map(function (part) {
      return part.charAt(0).toUpperCase();
    }).join('');
    return out || '?';
  }

  var config = {};
  var state = null;
  var lastFocused = null;

  /* --------------------------------------------------------------- theme */
  function preferredTheme() {
    var stored = null;
    try {
      stored = window.localStorage.getItem(THEME_KEY);
    } catch (error) {
      stored = null;
    }
    if (stored === 'light' || stored === 'dark') return stored;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function updateThemeButton() {
    var button = document.querySelector('[data-theme-toggle]');
    if (!button) return;
    var goingDark = document.documentElement.getAttribute('data-theme') !== 'dark';
    button.innerHTML = icon(goingDark ? 'moon' : 'sun');
    button.setAttribute('aria-label', t(goingDark ? 'theme.toDark' : 'theme.toLight'));
    button.setAttribute('title', t(goingDark ? 'theme.toDark' : 'theme.toLight'));
  }

  function applyTheme(theme) {
    var value = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', value);
    updateThemeButton();
    return value;
  }

  function toggleTheme() {
    var next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    try {
      window.localStorage.setItem(THEME_KEY, next);
    } catch (error) {
      /* ignore */
    }
    applyTheme(next);
    toast(t(next === 'dark' ? 'toast.themeDark' : 'toast.themeLight'), 'info');
  }

  /* -------------------------------------------------------------- toasts */
  function toast(message, tone) {
    var host = document.getElementById('momo-toasts');
    if (!host) return;
    var node = document.createElement('div');
    node.className = 'momo-toast' + (tone === 'info' ? ' is-info' : tone === 'error' ? ' is-error' : '');
    node.setAttribute('role', 'status');
    node.innerHTML = icon(tone === 'error' ? 'alert' : tone === 'info' ? 'info' : 'check') +
      '<span>' + escapeHtml(message) + '</span>';
    host.appendChild(node);
    window.setTimeout(function () {
      node.classList.add('is-leaving');
      window.setTimeout(function () {
        if (node.parentNode) node.parentNode.removeChild(node);
      }, 220);
    }, 3400);
  }

  /* ------------------------------------------------------------ shell html */
  var NAV_ICONS = {
    dashboard: 'dashboard',
    sell: 'cart',
    products: 'box',
    history: 'clock',
    settings: 'settings'
  };

  var searchValue = '';

  function navItem(page, badgeHtml) {
    var active = page === config.page ? ' aria-current="page"' : '';
    var label = LABEL_KEYS[page];
    var inner = icon(NAV_ICONS[page]) +
      '<span data-i18n="' + label + '">' + escapeHtml(t(label)) + '</span>' +
      (badgeHtml || '');
    if (ROUTES[page]) {
      return '<a class="momo-nav-item" href="' + ROUTES[page] + '" data-page="' + page + '"' + active + '>' +
        inner + '</a>';
    }
    return '<button type="button" class="momo-nav-item" data-page="' + page + '"' + active + '>' +
      inner + '</button>';
  }

  function sidebarHtml(stats) {
    return (
      '<aside class="momo-sidebar" id="momo-sidebar" aria-label="' + escapeHtml(t('a11y.mainNav')) + '">' +
        '<div class="momo-brand">' +
          '<span class="momo-brand-logo" aria-hidden="true">' + icon('box') + '</span>' +
          '<div>' +
            '<strong class="momo-brand-name">' + escapeHtml(state.settings.store) + '</strong>' +
            '<span class="momo-brand-role" data-i18n="app.tagline">' + escapeHtml(t('app.tagline')) + '</span>' +
          '</div>' +
          '<button type="button" class="momo-drawer-close" data-menu-close aria-label="' +
            escapeHtml(t('topbar.closeMenu')) + '">' + icon('close') + '</button>' +
        '</div>' +

        '<p class="momo-nav-label" data-i18n="nav.overview">' + escapeHtml(t('nav.overview')) + '</p>' +
        '<nav class="momo-nav">' +
          navItem('dashboard') +
          navItem('sell') +
          navItem('products', '<span class="momo-nav-badge" data-badge="products">' +
            I18n.formatNumber(stats.productCount) + '</span>') +
        '</nav>' +

        '<p class="momo-nav-label" data-i18n="nav.operations">' + escapeHtml(t('nav.operations')) + '</p>' +
        '<nav class="momo-nav">' +
          navItem('history') +
          navItem('settings') +
        '</nav>' +

        '<div class="momo-side-foot">' +
          '<div class="momo-tip">' +
            '<b>' + icon('sparkles') + '<span data-i18n="side.offlineTitle">' +
              escapeHtml(t('side.offlineTitle')) + '</span></b>' +
            '<span data-i18n="side.offlineBody">' + escapeHtml(t('side.offlineBody')) + '</span>' +
          '</div>' +
          '<div class="momo-user">' +
            '<span class="momo-avatar">' + escapeHtml(initials(state.settings.ownerName)) + '</span>' +
            '<div>' +
              '<strong>' + escapeHtml(state.settings.ownerName) + '</strong>' +
              '<small>' + escapeHtml(t('role.owner')) + '</small>' +
            '</div>' +
            '<button type="button" class="momo-gear" data-page="settings" aria-label="' +
              escapeHtml(t('nav.settings')) + '">' + icon('settings') + '</button>' +
          '</div>' +
        '</div>' +
      '</aside>'
    );
  }

  function topbarHtml() {
    var title = t(config.titleKey || LABEL_KEYS[config.page]);
    var search = config.search === false ? '' :
      '<label class="momo-search">' + icon('search') +
        '<input type="search" data-search value="' + escapeHtml(searchValue) + '" placeholder="' +
          escapeHtml(t('topbar.search')) + '" autocomplete="off" />' +
        '<span class="momo-kbd" aria-hidden="true">/</span>' +
      '</label>';

    return (
      '<header class="momo-topbar' + (config.search === false ? ' momo-topbar--nosearch' : '') + '">' +
        '<button type="button" class="momo-hamburger" data-menu-open aria-expanded="false" aria-label="' +
          escapeHtml(t('topbar.menu')) + '">' + icon('menu') + '</button>' +
        '<div class="momo-title-block">' +
          '<h1>' + escapeHtml(title) + '</h1>' +
          '<nav class="momo-crumbs" aria-label="Breadcrumb">' +
            '<span data-i18n="page.crumbHome">' + escapeHtml(t('page.crumbHome')) + '</span>' +
            '<span aria-hidden="true">/</span>' +
            '<span aria-current="page">' + escapeHtml(title) + '</span>' +
          '</nav>' +
        '</div>' +
        search +
        '<div class="momo-top-actions">' +
          '<div class="momo-lang" role="group" aria-label="' + escapeHtml(t('topbar.lang')) + '">' +
            '<button type="button" data-lang-btn="en" aria-pressed="' + (I18n.lang === 'en') + '">EN</button>' +
            '<button type="button" data-lang-btn="fr" aria-pressed="' + (I18n.lang === 'fr') + '">FR</button>' +
          '</div>' +
          '<button type="button" class="momo-icon-btn" data-theme-toggle aria-label="' +
            escapeHtml(t('theme.toDark')) + '">' + icon('moon') + '</button>' +
          '<button type="button" class="momo-icon-btn" data-bell aria-label="' +
            escapeHtml(t('topbar.bell')) + '"><span class="momo-dot" aria-hidden="true"></span>' +
            icon('bell') + '</button>' +
          '<div class="momo-top-btns">' +
            '<button type="button" class="momo-btn momo-btn--primary" data-add-product>' + icon('plus') +
              '<span data-i18n="topbar.addProduct">' + escapeHtml(t('topbar.addProduct')) + '</span></button>' +
          '</div>' +
          '<div class="momo-top-user">' +
            '<span class="momo-avatar">' + escapeHtml(initials(state.settings.ownerName)) + '</span>' +
            '<div>' +
              '<strong>' + escapeHtml(state.settings.ownerName) + '</strong>' +
              '<small>' + escapeHtml(t('role.owner')) + '</small>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</header>'
    );
  }

  function bottomNavHtml() {
    var items = [
      { page: 'dashboard', label: 'nav.dashboard', icon: 'dashboard' },
      { page: 'sell', label: 'nav.sell', icon: 'cart' },
      { page: 'products', label: 'nav.products', icon: 'box' },
      { page: 'history', label: 'nav.history', icon: 'clock' }
    ];

    var html = items.map(function (item) {
      var active = item.page === config.page ? ' aria-current="page"' : '';
      var inner = icon(item.icon) + '<span data-i18n="' + item.label + '">' +
        escapeHtml(t(item.label)) + '</span>';
      if (ROUTES[item.page]) {
        return '<li><a href="' + ROUTES[item.page] + '" data-page="' + item.page + '"' + active + '>' +
          inner + '</a></li>';
      }
      return '<li><button type="button" data-page="' + item.page + '"' + active + '>' + inner + '</button></li>';
    }).join('');

    return (
      '<nav class="momo-bottomnav" aria-label="' + escapeHtml(t('a11y.mobileNav')) + '">' +
        '<ul>' + html +
          '<li><button type="button" data-menu-open>' + icon('menu') +
            '<span data-i18n="nav.more">' + escapeHtml(t('nav.more')) + '</span></button></li>' +
        '</ul>' +
      '</nav>'
    );
  }

  function render() {
    state = Data.state();
    var stats = Data.computeStats(state);

    var sidebarHost = document.getElementById('momo-sidebar-host');
    var topbarHost = document.getElementById('momo-topbar-host');
    var bottomHost = document.getElementById('momo-bottomnav-host');

    if (sidebarHost) sidebarHost.innerHTML = sidebarHtml(stats);
    if (topbarHost) topbarHost.innerHTML = topbarHtml();
    if (bottomHost) bottomHost.innerHTML = bottomNavHtml();

    I18n.apply(document);
    updateThemeButton();

    var title = t(config.titleKey || LABEL_KEYS[config.page]);
    document.title = title + ' · ' + t('app.name');
  }

  /* Replace <span data-icon="plus"></span> placeholders in page markup. */
  function hydrateIcons() {
    Array.prototype.slice.call(document.querySelectorAll('[data-icon]')).forEach(function (el) {
      var name = el.getAttribute('data-icon');
      var holder = document.createElement('span');
      holder.innerHTML = icon(name);
      var svg = holder.firstChild;
      if (svg && el.parentNode) el.parentNode.replaceChild(svg, el);
    });
  }

  function setDrawer(open) {
    var sidebar = document.getElementById('momo-sidebar');
    var overlay = document.getElementById('momo-overlay');
    var opener = document.querySelector('[data-menu-open]');
    if (sidebar) sidebar.classList.toggle('is-open', Boolean(open));
    if (overlay) overlay.classList.toggle('is-open', Boolean(open));
    if (opener) opener.setAttribute('aria-expanded', String(Boolean(open)));
    document.body.style.overflow = open ? 'hidden' : '';
  }

  /* Keep the top-bar field in sync when a page clears the query itself. */
  function setSearchValue(value) {
    searchValue = value || '';
    var field = document.querySelector('[data-search]');
    if (field) field.value = searchValue;
  }

  /* --------------------------------------------------------------- modal */
  function closeModal() {
    var existing = document.getElementById('momo-modal');
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
    document.body.style.overflow = '';
    if (lastFocused && typeof lastFocused.focus === 'function') {
      lastFocused.focus();
      lastFocused = null;
    }
  }

  function fieldError(id, message) {
    var node = document.getElementById(id);
    if (node) node.textContent = message || '';
  }

  function openStockIn(productId, suggestedQty) {
    closeModal();
    lastFocused = document.activeElement;

    state = Data.state();
    var products = state.products.slice().sort(function (a, b) {
      return a.name.localeCompare(b.name);
    });
    if (!products.length) {
      toast(t('products.empty.title'), 'error');
      return;
    }

    var selected = productId || products[0].id;
    var options = products.map(function (product) {
      return '<option value="' + escapeHtml(product.id) + '"' +
        (product.id === selected ? ' selected' : '') + '>' +
        escapeHtml(Data.label(product) + ' — ' + product.sku + ' (' + product.qty + ')') +
        '</option>';
    }).join('');

    var backdrop = document.createElement('div');
    backdrop.className = 'momo-backdrop';
    backdrop.id = 'momo-modal';
    backdrop.innerHTML =
      '<div class="momo-modal" role="dialog" aria-modal="true" aria-labelledby="momo-modal-title">' +
        '<div class="momo-modal-head">' +
          '<div>' +
            '<h3 id="momo-modal-title">' + escapeHtml(t('modal.stockIn.title')) + '</h3>' +
            '<p>' + escapeHtml(t('modal.stockIn.subtitle')) + '</p>' +
          '</div>' +
          '<button type="button" class="momo-modal-close" data-modal-close aria-label="' +
            escapeHtml(t('modal.close')) + '">' + icon('close') + '</button>' +
        '</div>' +
        '<form id="momo-stockin-form" novalidate>' +
          '<div class="momo-modal-body">' +
            '<div class="momo-field">' +
              '<label class="momo-label" for="momo-stockin-product">' +
                escapeHtml(t('form.product')) + '</label>' +
              '<select class="momo-select" id="momo-stockin-product" name="product">' + options + '</select>' +
              '<span class="momo-field-error" id="momo-product-error"></span>' +
            '</div>' +
            '<div class="momo-field-row">' +
              '<div class="momo-field">' +
                '<label class="momo-label" for="momo-stockin-qty">' +
                  escapeHtml(t('form.qty')) + '</label>' +
                '<input class="momo-input" id="momo-stockin-qty" name="qty" type="number" min="1" step="1" ' +
                  'inputmode="numeric" value="' + Number(suggestedQty || 1) + '" />' +
                '<span class="momo-field-error" id="momo-qty-error"></span>' +
              '</div>' +
              '<div class="momo-field">' +
                '<label class="momo-label" for="momo-stockin-ref">' +
                  escapeHtml(t('form.reference')) + '<span>' + escapeHtml(t('form.optional')) + '</span>' +
                '</label>' +
                '<input class="momo-input" id="momo-stockin-ref" name="ref" type="text" ' +
                  'placeholder="PO-0034" autocomplete="off" />' +
              '</div>' +
            '</div>' +
            '<div class="momo-field">' +
              '<label class="momo-label" for="momo-stockin-note">' +
                escapeHtml(t('form.note')) + '<span>' + escapeHtml(t('form.optional')) + '</span>' +
              '</label>' +
              '<input class="momo-input" id="momo-stockin-note" name="note" type="text" autocomplete="off" />' +
            '</div>' +
          '</div>' +
          '<div class="momo-modal-foot">' +
            '<button type="button" class="momo-btn momo-btn--ghost" data-modal-close>' +
              escapeHtml(t('form.cancel')) + '</button>' +
            '<button type="submit" class="momo-btn momo-btn--primary">' +
              icon('plus') + escapeHtml(t('form.submitStockIn')) + '</button>' +
          '</div>' +
        '</form>' +
      '</div>';

    document.body.appendChild(backdrop);
    document.body.style.overflow = 'hidden';

    var qtyInput = document.getElementById('momo-stockin-qty');
    if (qtyInput) {
      qtyInput.focus();
      qtyInput.select();
    }

    backdrop.addEventListener('click', function (event) {
      if (event.target === backdrop || event.target.closest('[data-modal-close]')) closeModal();
    });

    document.getElementById('momo-stockin-form').addEventListener('submit', function (event) {
      event.preventDefault();
      submitStockIn();
    });
  }

  function submitStockIn() {
    fieldError('momo-qty-error', '');
    fieldError('momo-product-error', '');

    var productField = document.getElementById('momo-stockin-product');
    var qtyInput = document.getElementById('momo-stockin-qty');
    var refField = document.getElementById('momo-stockin-ref');
    var noteField = document.getElementById('momo-stockin-note');
    var amount = Number(qtyInput ? qtyInput.value : '');

    if (!productField || !productField.value) {
      fieldError('momo-product-error', t('error.product'));
      return;
    }
    if (!Number.isInteger(amount) || amount <= 0) {
      fieldError('momo-qty-error', t('error.qty'));
      if (qtyInput) qtyInput.focus();
      return;
    }

    var product = state.products.filter(function (item) {
      return item.id === productField.value;
    })[0];
    if (!product) {
      fieldError('momo-product-error', t('error.product'));
      return;
    }

    try {
      var restocked = Data.restock(state, product.id, amount, refField ? refField.value : '', null);
      closeModal();
      render();
      if (config.onDataChange) config.onDataChange();
      toast(t('toast.stockIn', {
        qty: I18n.formatNumber(amount),
        product: Data.label(restocked),
        balance: I18n.formatNumber(restocked.qty)
      }));
    } catch (error) {
      fieldError('momo-qty-error', t('error.qty'));
    }
  }

  /* ------------------------------------------------------------- bindings */
  var bound = false;

  function onDocumentClick(event) {
    var langBtn = event.target.closest('[data-lang-btn]');
    if (langBtn) {
      var next = langBtn.getAttribute('data-lang-btn');
      if (next !== I18n.lang) {
        I18n.setLang(next);
        closeModal();
        render();
        if (config.onDataChange) config.onDataChange();
        toast(t('toast.lang' + (next === 'fr' ? 'Fr' : 'En')), 'info');
      }
      return;
    }

    if (event.target.closest('[data-theme-toggle]')) {
      toggleTheme();
      return;
    }

    var restock = event.target.closest('[data-restock]');
    if (restock) {
      var id = restock.getAttribute('data-restock');
      var product = state.products.filter(function (item) {
        return item.id === id;
      })[0];
      if (product) openStockIn(product.id, Data.suggestRestock(product));
      return;
    }

    var pageEl = event.target.closest('[data-page]');
    if (pageEl) {
      var page = pageEl.getAttribute('data-page');
      if (!ROUTES[page]) {
        if (event) event.preventDefault();
        toast(t('toast.soon', { page: t(LABEL_KEYS[page] || page) }), 'info');
        return;
      }
      if (pageEl.tagName !== 'A') {
        event.preventDefault();
        window.location.href = ROUTES[page];
      }
      return;
    }

    if (event.target.closest('[data-add-product]')) {
      window.location.href = 'momo-product-add.html';
      return;
    }

    if (event.target.closest('[data-bell]')) {
      toast(t('toast.allCaughtUp'), 'info');
      return;
    }

    if (event.target.closest('[data-stock-in]')) {
      openStockIn();
      return;
    }

    if (event.target.closest('[data-menu-open]')) {
      setDrawer(true);
      return;
    }

    if (event.target.closest('[data-menu-close]') || event.target.id === 'momo-overlay') {
      setDrawer(false);
    }
  }

  function onDocumentInput(event) {
    var field = event.target.closest('[data-search]');
    if (!field) return;
    searchValue = field.value;
    if (config.onSearch) config.onSearch(searchValue);
  }

  function onDocumentKeydown(event) {
    var tag = (event.target && event.target.tagName) || '';
    var typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

    if (event.key === '/' && !typing) {
      var field = document.querySelector('[data-search]');
      if (field) {
        event.preventDefault();
        field.focus();
      }
    }

    if (event.key === 'Escape') {
      if (event.target.matches && event.target.matches('[data-search]') && event.target.value) {
        event.target.value = '';
        searchValue = '';
        if (config.onSearch) config.onSearch('');
        return;
      }
      if (document.getElementById('momo-modal')) {
        closeModal();
        return;
      }
      setDrawer(false);
    }
  }

  function bind() {
    if (bound) return;
    bound = true;
    document.addEventListener('click', onDocumentClick);
    document.addEventListener('input', onDocumentInput);
    document.addEventListener('keydown', onDocumentKeydown);
  }

  /* ---------------------------------------------------------------- mount */
  function mount(options) {
    config = options || {};
    config.page = config.page || 'dashboard';
    I18n.init();
    state = Data.state();
    applyTheme(preferredTheme());
    render();
    hydrateIcons();
    bind();
    setDrawer(false);
  }

  window.MomoShell = {
    mount: mount,
    render: render,
    icon: icon,
    escapeHtml: escapeHtml,
    initials: initials,
    toast: toast,
    openStockIn: openStockIn,
    closeModal: closeModal,
    setSearchValue: setSearchValue,
    getState: function () {
      return Data.state();
    },
    routes: ROUTES
  };
})(window, document);
