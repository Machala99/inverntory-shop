/* ==========================================================================
   momo-history-app.js — Screen 7: History
   Read-only audit feed, newest first, Today/All in WAT, incremental loading,
   row links to Update Product, "Product deleted" block, Owner-only details.
   ========================================================================== */
(function (window, document) {
  'use strict';

  var I18n = window.MomoI18n;
  var Data = window.MomoData;
  var Shell = window.MomoShell;
  var t = I18n.t;
  var icon = Shell.icon;
  var escapeHtml = Shell.escapeHtml;

  var PAGE_SIZE = 20;
  var TYPE_CLASS = {
    SALE: 'momo-chip--green',
    ADD_PRODUCT: 'momo-chip--brand',
    ADD_QUANTITY: 'momo-chip--blue',
    PRICE_CHANGE: 'momo-chip--brand',
    COST_CHANGE: 'momo-chip--amber',
    DELETE: 'momo-chip--red',
    OPEN_SHOP: 'momo-chip--neutral',
    CLOSE_SHOP: 'momo-chip--neutral',
    SYNC_CONFLICT: 'momo-chip--red'
  };

  var state = Data.state();
  var period = 'today';
  var limit = PAGE_SIZE;
  var role = 'owner'; /* the session role arrives with the Login gate */
  var userName = state.settings.ownerName;

  function historyRows() {
    var all = Data.historyFor(state, role, userName);
    if (period === 'all') return all;
    var key = Data.todayKey();
    return all.filter(function (entry) {
      return Data.watDateKey(new Date(entry.at)) === key;
    });
  }

  function productFor(entry) {
    if (!entry.productId) return null;
    return state.products.filter(function (product) {
      return product.id === entry.productId;
    })[0] || null;
  }

  function typeLabel(type) {
    var key = 'history.type.' + type;
    var label = t(key);
    return label === key ? type : label;
  }

  function typeChip(type) {
    return '<span class="momo-chip ' + (TYPE_CLASS[type] || 'momo-chip--neutral') + '">' +
      escapeHtml(typeLabel(type)) + '</span>';
  }

  /* -------------------------------------------------------------------- bar */
  function renderBar(rows) {
    var host = document.getElementById('momo-history-bar');
    if (!host) return;
    host.innerHTML =
      '<div class="history-bar">' +
        '<div class="history-seg" role="group" aria-label="' + escapeHtml(t('history.period')) + '">' +
          '<button type="button" data-period="today" aria-pressed="' + (period === 'today') + '">' +
            escapeHtml(t('history.today')) + '</button>' +
          '<button type="button" data-period="all" aria-pressed="' + (period === 'all') + '">' +
            escapeHtml(t('history.all')) + '</button>' +
        '</div>' +
        '<span class="history-count" aria-live="polite">' +
          escapeHtml(t('history.showing', {
            shown: I18n.formatNumber(Math.min(limit, rows.length)),
            total: I18n.formatNumber(rows.length)
          })) +
        '</span>' +
      '</div>';
  }

  /* ------------------------------------------------------------------ table */
  function renderTable(rows) {
    var host = document.getElementById('momo-history');
    var more = document.getElementById('momo-history-more');
    if (more) more.innerHTML = '';
    if (!host) return;

    if (!rows.length) {
      var today = period === 'today';
      host.innerHTML =
        '<div class="momo-empty">' +
          '<span class="momo-empty-ico">' + icon('clock') + '</span>' +
          '<b>' + escapeHtml(t(today ? 'history.emptyTodayTitle' : 'history.emptyTitle')) + '</b>' +
          '<p>' + escapeHtml(t(today ? 'history.emptyTodayBody' : 'history.emptyBody')) + '</p>' +
        '</div>';
      return;
    }

    var body = rows.slice(0, limit).map(function (entry) {
      var product = productFor(entry);
      var deleted = Boolean(entry.productId) && (!product || product.isDeleted);
      var clickable = Boolean(product) && !product.isDeleted;

      var details = '<span class="history-details">' + escapeHtml(entry.details);
      if (deleted) {
        details += ' <span class="momo-chip momo-chip--neutral history-deleted">' +
          escapeHtml(t('history.productDeleted')) + '</span>';
      }
      if (role !== 'seller' && entry.ownerOnly) {
        details += '<span class="history-owner">' + escapeHtml(entry.ownerOnly) + '</span>';
      }
      details += '</span>';

      return (
        '<tr' + (entry.productId ? ' data-product="' + escapeHtml(entry.productId) + '"' : '') +
          (clickable ? ' data-active="1"' : '') +
          (entry.productId ? ' tabindex="0"' : '') +
          ' class="' + (clickable ? 'is-clickable' : deleted ? 'is-blocked' : '') + '">' +
          '<td data-label="' + escapeHtml(t('history.colWhen')) + '">' +
            '<span class="momo-date"><b>' + escapeHtml(I18n.formatDate(entry.at)) + '</b>' +
            '<small>' + escapeHtml(I18n.formatTime(entry.at)) + '</small></span>' +
          '</td>' +
          '<td data-label="' + escapeHtml(t('history.colType')) + '">' + typeChip(entry.type) + '</td>' +
          '<td data-label="' + escapeHtml(t('history.colUser')) + '">' +
            escapeHtml(entry.userName) + '</td>' +
          '<td data-label="' + escapeHtml(t('history.colDetails')) + '">' + details + '</td>' +
        '</tr>'
      );
    }).join('');

    host.innerHTML =
      '<div class="momo-table-wrap">' +
        '<table class="momo-table momo-table--history">' +
          '<caption class="momo-sr">' + escapeHtml(t('history.subtitle')) + '</caption>' +
          '<thead><tr>' +
            '<th scope="col">' + escapeHtml(t('history.colWhen')) + '</th>' +
            '<th scope="col">' + escapeHtml(t('history.colType')) + '</th>' +
            '<th scope="col">' + escapeHtml(t('history.colUser')) + '</th>' +
            '<th scope="col">' + escapeHtml(t('history.colDetails')) + '</th>' +
          '</tr></thead>' +
          '<tbody>' + body + '</tbody>' +
        '</table>' +
      '</div>';

    if (more && rows.length > limit) {
      more.innerHTML = '<button type="button" class="momo-btn momo-btn--ghost" data-history-more>' +
        icon('chevronDown') + escapeHtml(t('history.loadMore')) + '</button>';
    }
  }

  function renderAll() {
    state = Data.state();
    userName = state.settings.ownerName;
    var rows = historyRows();
    renderBar(rows);
    renderTable(rows);
  }

  /* ----------------------------------------------------------------- events */
  function openProduct(productId) {
    window.location.href = 'momo-product-edit.html?id=' + encodeURIComponent(productId);
  }

  function bind() {
    document.addEventListener('click', function (event) {
      var periodBtn = event.target.closest('[data-period]');
      if (periodBtn) {
        period = periodBtn.getAttribute('data-period');
        limit = PAGE_SIZE;
        renderAll();
        return;
      }

      if (event.target.closest('[data-history-more]')) {
        limit += PAGE_SIZE;
        renderAll();
        return;
      }

      var row = event.target.closest('tr[data-product]');
      if (row) {
        if (row.getAttribute('data-active') === '1') openProduct(row.getAttribute('data-product'));
        else Shell.toast(t('history.productDeleted'), 'info');
      }
    });

    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Enter') return;
      var row = event.target.closest('tr[data-product]');
      if (!row) return;
      event.preventDefault();
      if (row.getAttribute('data-active') === '1') openProduct(row.getAttribute('data-product'));
      else Shell.toast(t('history.productDeleted'), 'info');
    });
  }

  function boot() {
    Shell.mount({
      page: 'history',
      titleKey: 'page.history',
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
