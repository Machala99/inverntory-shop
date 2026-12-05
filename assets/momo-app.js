/* ==========================================================================
   momo-app.js — Screen 2: Owner Dashboard
   Today's Sales, Today's Profit, Shop Status + manual override, Low Stock
   list, and direct navigation. No charts, reports or extra widgets.
   ========================================================================== */
(function (window, document) {
  'use strict';

  var I18n = window.MomoI18n;
  var Data = window.MomoData;
  var Shell = window.MomoShell;
  var t = I18n.t;
  var tPlural = I18n.tPlural;
  var icon = Shell.icon;
  var escapeHtml = Shell.escapeHtml;
  var initials = Shell.initials;

  var state = Data.state();
  var stats = Data.computeStats(state);

  function money(value) {
    return I18n.formatMoney(value);
  }

  function thumb(product) {
    return '<span class="momo-thumb">' + escapeHtml(initials(product.name)) + '</span>';
  }

  /* ------------------------------------------------------------------ stats */
  function renderStats() {
    var host = document.getElementById('momo-stats');
    if (!host) return;

    var open = Data.isShopOpen(state);
    var settings = state.settings;

    var cards = [
      {
        label: t('dash.sales'),
        value: money(stats.todaySales),
        hint: tPlural('dash.salesCount', stats.todayCount),
        meta: t('dash.salesMeta'),
        icon: 'cart',
        tone: 'green',
        dot: 'is-green'
      },
      {
        label: t('dash.profit'),
        value: money(stats.todayProfit),
        hint: t('dash.profitHint'),
        meta: t('dash.profitMeta'),
        icon: 'wallet',
        tone: 'indigo',
        dot: ''
      },
      {
        label: t('dash.status'),
        value: open ? t('shop.open') : t('shop.closed'),
        text: true,
        hint: open ? t('dash.statusOpenHint') : t('dash.statusClosedHint'),
        meta: t('dash.statusMeta', { open: settings.openingTime, close: settings.closingTime }),
        icon: open ? 'check' : 'alert',
        tone: open ? 'green' : 'red',
        dot: open ? 'is-green' : 'is-red'
      },
      {
        label: t('dash.low'),
        value: I18n.formatNumber(stats.lowStock.length),
        hint: stats.outCount ? t('dash.lowOut', { n: stats.outCount }) : t('dash.lowNone'),
        meta: t('dash.lowMeta', { n: Data.LOW_STOCK_THRESHOLD }),
        icon: 'alert',
        tone: 'amber',
        dot: 'is-amber'
      }
    ];

    host.setAttribute('aria-label', t('a11y.summary'));
    host.innerHTML = cards.map(function (card) {
      return (
        '<article class="momo-stat">' +
          '<div class="momo-stat-top">' +
            '<span class="momo-stat-icon momo-stat-icon--' + card.tone + '">' + icon(card.icon) + '</span>' +
            '<span class="momo-chip momo-chip--neutral">' + escapeHtml(card.hint) + '</span>' +
          '</div>' +
          '<span class="momo-stat-label">' + escapeHtml(card.label) + '</span>' +
          '<span class="momo-stat-value' + (card.text ? ' momo-stat-value--text' : '') + '">' +
            escapeHtml(card.value) + '</span>' +
          '<span class="momo-stat-meta ' + card.dot + '">' + escapeHtml(card.meta) + '</span>' +
        '</article>'
      );
    }).join('');
  }

  /* -------------------------------------------------------------- low stock */
  function renderLowStock() {
    var host = document.getElementById('momo-lowstock');
    if (!host) return;

    if (!stats.lowStock.length) {
      host.innerHTML =
        '<div class="momo-empty">' +
          '<span class="momo-empty-ico">' + icon('check') + '</span>' +
          '<b>' + escapeHtml(t('dash.lowEmptyTitle')) + '</b>' +
          '<p>' + escapeHtml(t('dash.lowEmptyBody')) + '</p>' +
        '</div>';
      return;
    }

    host.innerHTML = stats.lowStock.map(function (product) {
      var out = product.qty === 0;
      return (
        '<div class="momo-attn">' +
          thumb(product) +
          '<div>' +
            '<span class="momo-attn-name">' + escapeHtml(Data.label(product)) + '</span>' +
            '<span class="momo-attn-meta">' + escapeHtml(product.sku) + ' · ' +
              escapeHtml(t('unit.' + product.unit)) + '</span>' +
          '</div>' +
          '<div class="momo-attn-side">' +
            '<span class="momo-chip ' + (out ? 'momo-chip--red' : 'momo-chip--amber') + '">' +
              escapeHtml(t(out ? 'products.stockOut' : 'products.stockLow')) + '</span>' +
            '<span class="momo-attn-qty">' + escapeHtml(I18n.formatNumber(product.qty)) + '</span>' +
            '<a class="momo-btn momo-btn--quiet" href="momo-product-edit.html?id=' +
              encodeURIComponent(product.id) + '">' + escapeHtml(t('dash.lowUpdate')) + '</a>' +
          '</div>' +
        '</div>'
      );
    }).join('');
  }

  /* ------------------------------------------------------------ shop status */
  function renderShop() {
    var host = document.getElementById('momo-shop');
    if (!host) return;

    var open = Data.isShopOpen(state);
    var settings = state.settings;
    var override = settings.overrideDate === Data.todayKey() ? settings.manualOverride : 'NONE';

    host.innerHTML =
      '<div class="momo-shop">' +
        '<span class="momo-shop-state ' + (open ? 'is-open' : 'is-closed') + '">' +
          '<span class="momo-shop-dot" aria-hidden="true"></span>' +
          escapeHtml(t(open ? 'shop.open' : 'shop.closed')) +
        '</span>' +
        '<p class="momo-shop-hours">' + escapeHtml(t('shop.hours', {
          open: settings.openingTime, close: settings.closingTime
        })) + '</p>' +
        '<p class="momo-shop-note">' + escapeHtml(
          override === 'NONE' ? t('shop.scheduleOnly') : t('shop.overrideOn')
        ) + '</p>' +
        '<button type="button" class="momo-btn ' + (open ? 'momo-btn--ghost' : 'momo-btn--primary') +
          ' momo-shop-toggle" data-shop-toggle>' +
          icon(open ? 'close' : 'check') +
          '<span>' + escapeHtml(t(open ? 'shop.closeAction' : 'shop.openAction')) + '</span>' +
        '</button>' +
      '</div>';
  }

  /* ----------------------------------------------------------- quick links */
  function renderActions() {
    var host = document.getElementById('momo-actions');
    if (!host) return;

    var actions = [
      { id: 'sell', label: 'dash.sell', icon: 'cart' },
      { id: 'add', label: 'dash.addProduct', icon: 'plus' },
      { id: 'products', label: 'dash.products', icon: 'box' },
      { id: 'history', label: 'dash.history', icon: 'clock' },
      { id: 'settings', label: 'dash.settings', icon: 'settings' }
    ];

    host.innerHTML = actions.map(function (action) {
      var inner = icon(action.icon) + '<span>' + escapeHtml(t(action.label)) + '</span>';
      if (action.id === 'add') {
        return '<button type="button" class="momo-action" data-add-product>' + inner + '</button>';
      }
      if (action.id === 'products') {
        return '<a class="momo-action" href="momo-products.html">' + inner + '</a>';
      }
      return '<button type="button" class="momo-action" data-page="' + action.id + '">' +
        inner + '</button>';
    }).join('');
  }

  function renderAll() {
    state = Data.state();
    stats = Data.computeStats(state);
    renderStats();
    renderLowStock();
    renderShop();
    renderActions();
  }

  function bind() {
    document.addEventListener('click', function (event) {
      if (!event.target.closest('[data-shop-toggle]')) return;
      var open = Data.isShopOpen(state);
      Data.setShopOverride(state, open ? 'FORCE_CLOSED' : 'FORCE_OPEN', state.settings.ownerName);
      renderAll();
      Shell.toast(t(open ? 'toast.shopClosed' : 'toast.shopOpened'), 'info');
    });
  }

  function boot() {
    Shell.mount({
      page: 'dashboard',
      titleKey: 'page.dashboard',
      search: false,
      onDataChange: renderAll
    });
    renderAll();
    bind();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window, document);
