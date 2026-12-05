/* ==========================================================================
   momo-products-app.js — Screen 4: Products List
   Search plus the active catalogue (Name-Brand, unit, price, quantity left),
   stock badges, Restock and a row link to Update Product.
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

  function money(value) {
    return I18n.formatMoney(value);
  }

  function thumb(product) {
    return '<span class="momo-thumb">' + escapeHtml(initials(product.name)) + '</span>';
  }

  function readParams() {
    try {
      var params = new window.URLSearchParams(window.location.search);
      var q = params.get('q');
      if (q) query = q;
    } catch (error) {
      /* ignore malformed query strings */
    }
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
        return [
          product.name,
          product.brand || '',
          product.sku,
          t('unit.' + product.unit)
        ].join(' ').toLowerCase().indexOf(needle) !== -1;
      })
      .sort(function (a, b) {
        return a.name.localeCompare(b.name);
      });
  }

  /* -------------------------------------------------------------- rendering */
  function renderSummary() {
    var host = document.getElementById('momo-summary');
    if (!host) return;
    host.innerHTML =
      '<span class="momo-chip">' + escapeHtml(tPlural('products.summaryProducts', stats.productCount)) +
        '</span>' +
      '<span class="momo-chip">' + escapeHtml(tPlural('products.summaryUnits', stats.units)) + '</span>' +
      '<span class="momo-chip">' +
        escapeHtml(t('products.summaryCost', { value: I18n.formatMoneyCompact(stats.costValue) })) +
        '</span>' +
      '<span class="momo-chip">' + escapeHtml(t('products.thresholdNote', { n: stats.threshold })) + '</span>';
  }

  function stockBadge(product) {
    var limit = stats.threshold;
    var chip;
    var label;
    if (product.qty === 0) {
      chip = 'momo-chip--red';
      label = t('products.stockOut');
    } else if (product.qty <= limit) {
      chip = 'momo-chip--amber';
      label = t('products.stockLow');
    } else {
      chip = 'momo-chip--green';
      label = t('products.stockInBadge');
    }
    return '<span class="momo-stock"><b>' + I18n.formatNumber(product.qty) + '</b>' +
      '<span class="momo-chip ' + chip + '">' + escapeHtml(label) + '</span></span>';
  }

  function renderList() {
    var host = document.getElementById('momo-products');
    if (!host) return;

    var total = activeProducts().length;
    var count = document.getElementById('momo-count');

    if (!total) {
      if (count) count.textContent = '';
      host.innerHTML =
        '<div class="momo-empty">' +
          '<span class="momo-empty-ico">' + icon('box') + '</span>' +
          '<b>' + escapeHtml(t('products.emptyTitle')) + '</b>' +
          '<p>' + escapeHtml(t('products.emptyBody')) + '</p>' +
          '<button type="button" class="momo-btn momo-btn--primary" data-add-product>' +
            icon('plus') + escapeHtml(t('products.emptyAdd')) + '</button>' +
        '</div>';
      return;
    }

    var rows = visibleProducts();
    if (count) count.textContent = t('products.showing', { shown: rows.length, total: total });

    if (!rows.length) {
      host.innerHTML =
        '<div class="momo-empty">' +
          '<span class="momo-empty-ico">' + icon('search') + '</span>' +
          '<b>' + escapeHtml(t('products.noneTitle')) + '</b>' +
          '<p>' + escapeHtml(t('products.noneBody')) + '</p>' +
          '<button type="button" class="momo-btn momo-btn--ghost" data-clear-search>' +
            escapeHtml(t('products.clearSearch')) + '</button>' +
        '</div>';
      return;
    }

    var body = rows.map(function (product) {
      return (
        '<tr data-product="' + escapeHtml(product.id) + '">' +
          '<td class="momo-cell-main" data-label="' + escapeHtml(t('products.colProduct')) + '">' +
            '<span class="momo-cell-product">' + thumb(product) +
              '<span><strong><a class="momo-product-link" href="momo-product-edit.html?id=' +
                encodeURIComponent(product.id) + '">' + escapeHtml(Data.label(product)) +
                '</a></strong><small>' + escapeHtml(product.sku) + '</small></span>' +
            '</span>' +
          '</td>' +
          '<td data-label="' + escapeHtml(t('form.unit')) + '">' +
            '<span class="momo-chip momo-chip--neutral">' + escapeHtml(t('unit.' + product.unit)) +
            '</span></td>' +
          '<td class="momo-price" data-label="' + escapeHtml(t('products.colCost')) + '">' +
            escapeHtml(money(product.cost)) + '</td>' +
          '<td class="momo-price" data-label="' + escapeHtml(t('products.colPrice')) + '">' +
            '<b>' + escapeHtml(money(product.price)) + '</b></td>' +
          '<td data-label="' + escapeHtml(t('products.colStock')) + '">' + stockBadge(product) + '</td>' +
          '<td class="momo-price" data-label="' + escapeHtml(t('products.colValue')) + '">' +
            escapeHtml(money(product.qty * product.price)) + '</td>' +
        '</tr>'
      );
    }).join('');

    host.innerHTML =
      '<div class="momo-table-wrap">' +
        '<table class="momo-table momo-table--products">' +
          '<caption class="momo-sr">' + escapeHtml(t('products.ariaTable')) + '</caption>' +
          '<thead><tr>' +
            '<th scope="col">' + escapeHtml(t('products.colProduct')) + '</th>' +
            '<th scope="col">' + escapeHtml(t('form.unit')) + '</th>' +
            '<th scope="col">' + escapeHtml(t('products.colCost')) + '</th>' +
            '<th scope="col">' + escapeHtml(t('products.colPrice')) + '</th>' +
            '<th scope="col">' + escapeHtml(t('products.colStock')) + '</th>' +
            '<th scope="col">' + escapeHtml(t('products.colValue')) + '</th>' +
          '</tr></thead>' +
          '<tbody>' + body + '</tbody>' +
        '</table>' +
      '</div>';
  }

  function syncSearchFields() {
    if (!query) return;
    var top = document.querySelector('[data-search]');
    if (top) top.value = query;
    var pageField = document.querySelector('[data-page-search]');
    if (pageField) pageField.value = query;
  }

  function announceSaved() {
    var params = new window.URLSearchParams(window.location.search);
    var saved = params.get('saved');
    if (!saved) return;
    var name = params.get('name') || '';
    var message = '';
    if (saved === 'added') {
      message = t('toast.added', { product: name, sku: params.get('sku') || '' });
    } else if (saved === 'updated') {
      message = t('toast.updated', { product: name });
    } else if (saved === 'deleted') {
      message = t('toast.deleted', { product: name });
    } else if (saved === 'merged') {
      message = t('toast.merged', {
        product: name, qty: params.get('qty') || '', total: params.get('total') || ''
      });
    }
    if (message) Shell.toast(message, 'success');
    try {
      window.history.replaceState(null, '', window.location.pathname);
    } catch (error) {
      /* file:// may block history rewrites */
    }
  }

  function render() {
    state = Data.state();
    stats = Data.computeStats(state);
    renderSummary();
    renderList();
  }

  function bind() {
    document.addEventListener('input', function (event) {
      if (!event.target.matches('[data-page-search]')) return;
      query = event.target.value;
      Shell.setSearchValue(query);
      renderList();
    });

    document.addEventListener('click', function (event) {
      if (!event.target.closest('[data-clear-search]')) return;
      query = '';
      Shell.setSearchValue('');
      var pageField = document.querySelector('[data-page-search]');
      if (pageField) pageField.value = '';
      renderList();
    });
  }

  function boot() {
    readParams();
    Shell.mount({
      page: 'products',
      titleKey: 'page.products',
      search: false,
      onDataChange: render
    });
    render();
    syncSearchFields();
    announceSaved();
    bind();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window, document);
