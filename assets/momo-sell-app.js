/* ==========================================================================
   momo-sell-app.js — Screen 3: Sell
   Header (Today's Sales + Shop Status), instant name/brand search, product
   cards with price and quantity left, quantity prompt defaulting to 1 with a
   live total, Confirm Sale, strict closed/quantity/stock checks.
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
  var query = '';
  var open = Data.isShopOpen(state);

  function money(value) {
    return I18n.formatMoney(value);
  }

  function thumb(product) {
    return '<span class="momo-thumb">' + escapeHtml(initials(product.name)) + '</span>';
  }

  function activeProducts() {
    return state.products.filter(function (product) {
      return !product.isDeleted;
    });
  }

  function visibleProducts() {
    var needle = query.trim().toLowerCase();
    return activeProducts()
      .filter(function (product) {
        if (!needle) return true;
        return [product.name, product.brand || '', product.sku]
          .join(' ').toLowerCase().indexOf(needle) !== -1;
      })
      .sort(function (a, b) {
        return a.name.localeCompare(b.name);
      });
  }

  /* ----------------------------------------------------------------- header */
  function renderHead() {
    var host = document.getElementById('momo-sell-head');
    if (!host) return;
    var settings = state.settings;
    host.innerHTML =
      '<div class="sell-head">' +
        '<div>' +
          '<span class="sell-label">' + escapeHtml(t('dash.sales')) + '</span>' +
          '<p class="sell-today-value">' + escapeHtml(money(stats.todaySales)) + '</p>' +
          '<p class="sell-meta">' + escapeHtml(tPlural('dash.salesCount', stats.todayCount)) +
            ' · ' + escapeHtml(t('dash.salesMeta')) + '</p>' +
        '</div>' +
        '<div class="sell-status">' +
          '<span class="momo-shop-state ' + (open ? 'is-open' : 'is-closed') + '">' +
            '<span class="momo-shop-dot" aria-hidden="true"></span>' +
            escapeHtml(t(open ? 'shop.open' : 'shop.closed')) +
          '</span>' +
          '<span class="sell-hours">' + escapeHtml(t('shop.hours', {
            open: settings.openingTime, close: settings.closingTime
          })) + '</span>' +
        '</div>' +
      '</div>';
  }

  function renderBanner() {
    var host = document.getElementById('momo-sell-banner');
    if (!host) return;
    if (open) {
      host.innerHTML = '';
      return;
    }
    host.innerHTML =
      '<div class="sell-banner" role="status">' + icon('alert') +
        '<div><b>' + escapeHtml(t('sell.closedTitle')) + '</b>' +
        '<p>' + escapeHtml(t('sell.closedBody')) + '</p></div>' +
      '</div>';
  }

  /* ------------------------------------------------------------------- grid */
  function renderGrid() {
    var host = document.getElementById('momo-sell-grid');
    if (!host) return;

    var count = document.getElementById('momo-sell-count');
    var total = activeProducts().length;

    if (!total) {
      if (count) count.textContent = '';
      host.innerHTML =
        '<div class="momo-empty">' +
          '<span class="momo-empty-ico">' + icon('box') + '</span>' +
          '<b>' + escapeHtml(t('sell.noProducts')) + '</b>' +
          '<p>' + escapeHtml(t('sell.noProductsBody')) + '</p>' +
          '<a class="momo-btn momo-btn--primary" href="momo-product-add.html">' +
            icon('plus') + escapeHtml(t('products.emptyAdd')) + '</a>' +
        '</div>';
      return;
    }

    var rows = visibleProducts();
    if (count) {
      count.textContent = t('products.showing', { shown: rows.length, total: total });
    }

    if (!rows.length) {
      host.innerHTML =
        '<div class="momo-empty">' +
          '<span class="momo-empty-ico">' + icon('search') + '</span>' +
          '<b>' + escapeHtml(t('sell.noMatch')) + '</b>' +
          '<p>' + escapeHtml(t('sell.noMatchBody')) + '</p>' +
          '<button type="button" class="momo-btn momo-btn--ghost" data-clear-search>' +
            escapeHtml(t('products.clearSearch')) + '</button>' +
        '</div>';
      return;
    }

    host.innerHTML = rows.map(function (product) {
      var out = product.qty === 0;
      var low = !out && product.qty <= Data.LOW_STOCK_THRESHOLD;
      var disabled = out || !open;
      var qtyClass = out ? ' is-out' : low ? ' is-low' : '';
      var qtyText = out
        ? t('products.stockOut')
        : t('sell.qtyLeft', { n: I18n.formatNumber(product.qty) });
      return (
        '<button type="button" class="sell-card" data-sell="' + escapeHtml(product.id) + '"' +
          (disabled ? ' disabled' : '') + '>' +
          '<span class="sell-card-top">' + thumb(product) +
            '<span><span class="sell-card-name">' + escapeHtml(Data.label(product)) + '</span>' +
            '<span class="sell-card-sku">' + escapeHtml(product.sku) + '</span></span>' +
          '</span>' +
          '<span class="sell-card-foot">' +
            '<span class="sell-card-price">' + escapeHtml(money(product.price)) + '</span>' +
            '<span class="sell-card-qty' + qtyClass + '">' + escapeHtml(qtyText) + '</span>' +
          '</span>' +
        '</button>'
      );
    }).join('');
  }

  function renderAll() {
    state = Data.state();
    stats = Data.computeStats(state);
    open = Data.isShopOpen(state);
    renderHead();
    renderBanner();
    renderGrid();
  }

  /* ------------------------------------------------------------- sale modal */
  function closeSale() {
    var el = document.getElementById('momo-modal');
    if (el && el.parentNode) el.parentNode.removeChild(el);
    document.body.style.overflow = '';
  }

  function openSale(product) {
    if (!open || product.qty <= 0) return;
    closeSale();

    var backdrop = document.createElement('div');
    backdrop.className = 'momo-backdrop';
    backdrop.id = 'momo-modal';
    backdrop.innerHTML =
      '<div class="momo-modal" role="dialog" aria-modal="true" aria-labelledby="sell-title">' +
        '<div class="momo-modal-head">' +
          '<div>' +
            '<h3 id="sell-title">' + escapeHtml(t('sell.confirmTitle')) + '</h3>' +
            '<p>' + escapeHtml(t('sell.confirmSubtitle', {
              product: Data.label(product), price: money(product.price)
            })) + '</p>' +
          '</div>' +
          '<button type="button" class="momo-modal-close" data-sale-cancel aria-label="' +
            escapeHtml(t('modal.close')) + '">' + icon('close') + '</button>' +
        '</div>' +
        '<form id="sell-form" novalidate>' +
          '<div class="momo-modal-body">' +
            '<div class="momo-field">' +
              '<label class="momo-label" for="sell-qty">' + escapeHtml(t('form.qty')) + '</label>' +
              '<input class="momo-input" id="sell-qty" name="qty" type="number" min="1" step="1" ' +
                'inputmode="numeric" value="1" />' +
              '<span class="sell-stock-note">' + escapeHtml(t('sell.qtyLeft', {
                n: I18n.formatNumber(product.qty)
              })) + ' · ' + escapeHtml(t('unit.' + product.unit)) + '</span>' +
              '<span class="momo-field-error" id="sell-error"></span>' +
            '</div>' +
            '<div class="sell-summary">' +
              '<span>' + escapeHtml(t('sell.total')) + '</span>' +
              '<b id="sell-total">' + escapeHtml(money(product.price)) + '</b>' +
            '</div>' +
          '</div>' +
          '<div class="momo-modal-foot">' +
            '<button type="button" class="momo-btn momo-btn--ghost" data-sale-cancel>' +
              escapeHtml(t('form.cancel')) + '</button>' +
            '<button type="submit" class="momo-btn momo-btn--primary" id="sell-confirm">' +
              icon('check') + escapeHtml(t('sell.confirm')) + '</button>' +
          '</div>' +
        '</form>' +
      '</div>';

    document.body.appendChild(backdrop);
    document.body.style.overflow = 'hidden';

    var qtyInput = document.getElementById('sell-qty');
    var totalNode = document.getElementById('sell-total');

    function updateTotal() {
      var qty = Number(qtyInput.value);
      var safe = Number.isFinite(qty) && qty > 0 ? Math.round(qty) : 0;
      totalNode.textContent = money(product.price * safe);
    }

    qtyInput.addEventListener('input', updateTotal);
    updateTotal();
    qtyInput.focus();
    qtyInput.select();

    backdrop.addEventListener('click', function (event) {
      if (event.target === backdrop || event.target.closest('[data-sale-cancel]')) closeSale();
    });

    document.getElementById('sell-form').addEventListener('submit', function (event) {
      event.preventDefault();
      submitSale(product);
    });
  }

  function submitSale(product) {
    var qtyInput = document.getElementById('sell-qty');
    var errorNode = document.getElementById('sell-error');
    var button = document.getElementById('sell-confirm');
    if (!qtyInput || !errorNode || (button && button.disabled)) return;

    var qty = Number(qtyInput.value);
    errorNode.textContent = '';

    if (!Number.isInteger(qty) || qty <= 0) {
      errorNode.textContent = t('err.qty');
      qtyInput.focus();
      return;
    }

    if (button) button.disabled = true;

    var result;
    try {
      result = Data.sell(state, product.id, qty, state.settings.ownerName);
    } catch (error) {
      if (button) button.disabled = false;
      errorNode.textContent = t('err.qty');
      return;
    }

    if (result.error === 'CLOSED') {
      if (button) button.disabled = false;
      errorNode.textContent = t('sell.errClosed');
      renderAll();
      return;
    }
    if (result.error === 'STOCK') {
      if (button) button.disabled = false;
      errorNode.textContent = t('sell.errStock', { n: I18n.formatNumber(result.left) });
      return;
    }
    if (result.error) {
      if (button) button.disabled = false;
      errorNode.textContent = t('err.qty');
      return;
    }

    closeSale();
    renderAll();
    Shell.toast(t('sell.sold', {
      qty: I18n.formatNumber(qty),
      product: Data.label(product),
      total: money(result.sale.total)
    }));
  }

  /* ----------------------------------------------------------------- events */
  function bind() {
    document.addEventListener('input', function (event) {
      if (!event.target.matches('[data-page-search]')) return;
      query = event.target.value;
      renderGrid();
    });

    document.addEventListener('click', function (event) {
      var card = event.target.closest('[data-sell]');
      if (card && !card.disabled) {
        var product = state.products.filter(function (item) {
          return item.id === card.getAttribute('data-sell');
        })[0];
        if (product) openSale(product);
        return;
      }

      if (event.target.closest('[data-clear-search]')) {
        query = '';
        var field = document.querySelector('[data-page-search]');
        if (field) field.value = '';
        renderGrid();
      }
    });
  }

  function boot() {
    Shell.mount({
      page: 'sell',
      titleKey: 'page.sell',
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
