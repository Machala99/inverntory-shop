/* ==========================================================================
   momo-product-form-app.js — Screen 5 (Add) and Screen 6 (Update)
   Fields exactly as the spec: Name, Brand, Unit, Cost, Selling price, Quantity.
   Duplicate Name + Brand merges additively; edits log price/cost/restock;
   Owner can soft-delete from the update screen.
   ========================================================================== */
(function (window, document) {
  'use strict';

  var I18n = window.MomoI18n;
  var Data = window.MomoData;
  var Shell = window.MomoShell;
  var t = I18n.t;
  var icon = Shell.icon;
  var escapeHtml = Shell.escapeHtml;
  var initials = Shell.initials;

  var state = Data.state();
  var mode = document.body.getAttribute('data-mode') === 'edit' ? 'edit' : 'add';
  var editing = null;

  function money(value) {
    return I18n.formatMoney(value);
  }

  function isWhole(value) {
    return /^\d+$/.test(String(value == null ? '' : value).trim());
  }

  function toInt(value) {
    return Number(String(value == null ? '' : value).trim()) || 0;
  }

  function field(opts) {
    var id = opts.id;
    var control;
    if (opts.type === 'select') {
      control = '<select class="momo-select" id="' + id + '" name="' + id + '">' +
        opts.options + '</select>';
    } else {
      control = '<input class="momo-input" id="' + id + '" name="' + id + '" type="' +
        (opts.type || 'text') + '" value="' + escapeHtml(opts.value) + '"' +
        (opts.inputmode ? ' inputmode="' + opts.inputmode + '"' : '') +
        (opts.placeholder ? ' placeholder="' + escapeHtml(opts.placeholder) + '"' : '') +
        (opts.readonly ? ' readonly' : '') + ' autocomplete="off" />';
    }
    return (
      '<div class="momo-field">' +
        '<label class="momo-label" for="' + id + '">' + escapeHtml(t(opts.labelKey)) +
          (opts.required ? '<span>' + escapeHtml(t('form.required')) + '</span>' : '') +
        '</label>' +
        control +
        (opts.hint ? '<span class="momo-field-hint">' + escapeHtml(opts.hint) + '</span>' : '') +
        '<span class="momo-field-error" id="' + id + '-error"></span>' +
      '</div>'
    );
  }

  function unitOptions(selected) {
    return Data.UNITS.map(function (unit) {
      return '<option value="' + escapeHtml(unit) + '"' +
        (unit === selected ? ' selected' : '') + '>' + escapeHtml(t('unit.' + unit)) + '</option>';
    }).join('');
  }

  function renderForm(values) {
    var host = document.getElementById('momo-form-host');
    if (!host) return;

    var stockFields;
    if (mode === 'add') {
      stockFields = field({
        id: 'momo-f-qty', labelKey: 'form.initialQty', type: 'number', inputmode: 'numeric',
        value: values.qty, hint: t('form.qtyHint')
      });
    } else {
      stockFields =
        field({
          id: 'momo-f-current', labelKey: 'form.currentStock', type: 'text',
          value: String(values.currentQty), readonly: true
        }) +
        field({
          id: 'momo-f-addqty', labelKey: 'form.addQty', type: 'number', inputmode: 'numeric',
          value: values.addQty, hint: t('form.qtyHint')
        }) +
        field({
          id: 'momo-f-ref', labelKey: 'form.reference', value: values.ref,
          placeholder: 'PO-0034'
        }) +
        field({
          id: 'momo-f-new', labelKey: 'form.newStock', type: 'text',
          value: String(values.currentQty + toInt(values.addQty)), readonly: true
        });
    }

    host.innerHTML =
      '<div class="momo-form-layout">' +
        '<form class="momo-card momo-form-card" id="momo-product-form" novalidate>' +
          '<div class="momo-form-section">' +
            '<p class="momo-form-section-head">' + icon('tag') +
              '<span>' + escapeHtml(t('form.sectionDetails')) + '</span></p>' +
            '<div class="momo-form-grid">' +
              field({
                id: 'momo-f-name', labelKey: 'form.name', value: values.name, required: true,
                placeholder: t('form.namePlaceholder')
              }) +
              field({
                id: 'momo-f-brand', labelKey: 'form.brand', value: values.brand,
                placeholder: t('form.brandPlaceholder')
              }) +
              field({
                id: 'momo-f-unit', labelKey: 'form.unit', type: 'select',
                options: unitOptions(values.unit)
              }) +
            '</div>' +
          '</div>' +

          '<div class="momo-form-section">' +
            '<p class="momo-form-section-head">' + icon('wallet') +
              '<span>' + escapeHtml(t('form.sectionPricing')) + '</span></p>' +
            '<div class="momo-form-grid">' +
              field({
                id: 'momo-f-cost', labelKey: 'form.cost', type: 'number', inputmode: 'numeric',
                value: values.cost, hint: t('form.costHint')
              }) +
              field({
                id: 'momo-f-price', labelKey: 'form.price', type: 'number', inputmode: 'numeric',
                value: values.price, hint: t('form.priceHint')
              }) +
            '</div>' +
          '</div>' +

          '<div class="momo-form-section">' +
            '<p class="momo-form-section-head">' + icon('box') +
              '<span>' + escapeHtml(t('form.sectionStock')) + '</span></p>' +
            '<div class="momo-form-grid">' + stockFields + '</div>' +
          '</div>' +

          '<div class="momo-form-actions">' +
            (mode === 'edit'
              ? '<button type="button" class="momo-btn momo-btn--danger momo-form-delete" data-delete>' +
                icon('close') + '<span>' + escapeHtml(t('form.delete')) + '</span></button>'
              : '') +
            '<a class="momo-btn momo-btn--ghost" href="momo-products.html">' +
              escapeHtml(t('form.cancel')) + '</a>' +
            '<button type="submit" class="momo-btn momo-btn--primary">' + icon('check') +
              '<span>' + escapeHtml(t(mode === 'add' ? 'form.saveNew' : 'form.saveEdit')) +
              '</span></button>' +
          '</div>' +
        '</form>' +

        '<aside class="momo-card momo-preview-card">' +
          '<div class="momo-card-head">' +
            '<div><h3>' + escapeHtml(t('form.preview')) + '</h3>' +
            '<p>' + escapeHtml(t('form.previewHint')) + '</p></div>' +
          '</div>' +
          '<div class="momo-preview" id="momo-preview"></div>' +
        '</aside>' +
      '</div>';
  }

  function initialValues() {
    if (mode === 'edit' && editing) {
      return {
        name: editing.name,
        brand: editing.brand || '',
        unit: editing.unit || 'piece',
        cost: String(editing.cost),
        price: String(editing.price),
        qty: '0',
        addQty: '0',
        ref: '',
        currentQty: editing.qty
      };
    }
    return {
      name: '',
      brand: '',
      unit: 'piece',
      cost: '',
      price: '',
      qty: '',
      addQty: '0',
      ref: '',
      currentQty: 0
    };
  }

  function readValues() {
    function val(id) {
      var el = document.getElementById(id);
      return el ? el.value : '';
    }
    return {
      name: val('momo-f-name'),
      brand: val('momo-f-brand'),
      unit: val('momo-f-unit'),
      cost: val('momo-f-cost'),
      price: val('momo-f-price'),
      qty: mode === 'add' ? val('momo-f-qty') : '0',
      addQty: mode === 'edit' ? val('momo-f-addqty') : '0',
      ref: mode === 'edit' ? val('momo-f-ref') : '',
      currentQty: editing ? editing.qty : 0
    };
  }

  /* --------------------------------------------------------------- preview */
  function renderPreview(values) {
    var host = document.getElementById('momo-preview');
    if (!host) return;

    var name = Data.normalizeName(values.name);
    var brand = Data.normalizeBrand(values.brand);
    var label = [name, brand].filter(Boolean).join(' - ') || '—';
    var sku = mode === 'edit' && editing
      ? editing.sku
      : Data.nextProductId(name || 'Item', brand, state.products);
    var price = toInt(values.price);
    var cost = toInt(values.cost);
    var qty = mode === 'add'
      ? toInt(values.qty)
      : values.currentQty + toInt(values.addQty);
    var limit = Data.LOW_STOCK_THRESHOLD;
    var status = qty === 0
      ? ['momo-chip--red', t('products.stockOut')]
      : qty <= limit
        ? ['momo-chip--amber', t('products.stockLow')]
        : ['momo-chip--green', t('products.stockInBadge')];
    var margin = price - cost;

    host.innerHTML =
      '<div class="momo-preview-top">' +
        '<span class="momo-thumb">' + escapeHtml(initials(name || '?')) + '</span>' +
        '<div>' +
          '<span class="momo-preview-name">' + escapeHtml(label) + '</span>' +
          '<span class="momo-preview-sku">' + escapeHtml(sku) + '</span>' +
        '</div>' +
      '</div>' +
      '<p class="momo-preview-price">' + escapeHtml(money(price)) +
        '<small>· ' + escapeHtml(t('unit.' + (values.unit || 'piece'))) + '</small></p>' +
      '<div class="momo-preview-meta">' +
        (name || brand
          ? '<span class="momo-chip ' + status[0] + '">' + escapeHtml(status[1]) + '</span>' +
            '<span class="momo-chip momo-chip--brand">' + escapeHtml(I18n.formatNumber(qty)) + '</span>'
          : '') +
      '</div>' +
      '<div class="momo-preview-rows">' +
        '<div class="momo-preview-row"><span>' + escapeHtml(t('form.cost')) + '</span><b>' +
          escapeHtml(money(cost)) + '</b></div>' +
        '<div class="momo-preview-row"><span>' + escapeHtml(t('form.marginLabel')) + '</span><b class="' +
          (margin < 0 ? 'is-negative' : '') + '">' + escapeHtml(money(margin)) + '</b></div>' +
        '<div class="momo-preview-row"><span>' + escapeHtml(t('products.colStock')) + '</span><b>' +
          escapeHtml(I18n.formatNumber(qty)) + '</b></div>' +
      '</div>' +
      '<p class="momo-preview-note">' + escapeHtml(t('form.previewNote')) + '</p>';
  }

  /* ------------------------------------------------------------ validation */
  function validate(values) {
    var errors = {};
    if (!Data.normalizeName(values.name)) errors.name = t('err.name');
    if (!isWhole(values.cost)) errors.cost = t('err.cost');
    if (!isWhole(values.price) || toInt(values.price) <= 0) errors.price = t('err.price');
    if (mode === 'add' && !isWhole(values.qty)) errors.qty = t('err.qty');
    if (mode === 'edit' && !isWhole(values.addQty)) errors.qty = t('err.qty');
    return errors;
  }

  function showErrors(errors) {
    var map = {
      name: 'momo-f-name',
      cost: 'momo-f-cost',
      price: 'momo-f-price',
      qty: mode === 'add' ? 'momo-f-qty' : 'momo-f-addqty'
    };
    Object.keys(map).forEach(function (key) {
      var el = document.getElementById(map[key]);
      var err = document.getElementById(map[key] + '-error');
      if (!el || !err) return;
      var message = errors[key] || '';
      err.textContent = message;
      el.classList.toggle('is-invalid', Boolean(message));
      if (message) el.setAttribute('aria-invalid', 'true');
      else el.removeAttribute('aria-invalid');
    });
    var first = document.querySelector('#momo-product-form .is-invalid');
    if (first && first.focus) first.focus();
  }

  function finish(type, name, extra) {
    window.location.href = 'momo-products.html?saved=' + type + '&name=' +
      encodeURIComponent(name) + (extra || '');
  }

  function onSubmit(event) {
    event.preventDefault();
    var values = readValues();
    var errors = validate(values);
    showErrors(errors);
    var keys = Object.keys(errors);
    if (keys.length) {
      Shell.toast(errors[keys[0]], 'error');
      return;
    }

    if (mode === 'add') {
      var qty = toInt(values.qty);
      var created = Data.addProduct(state, {
        name: values.name,
        brand: values.brand,
        unit: values.unit,
        cost: values.cost,
        price: values.price,
        qty: qty
      });
      if (created.duplicate) {
        openMerge(created.duplicate, qty);
        return;
      }
      finish('added', Data.label(created.product),
        '&sku=' + encodeURIComponent(created.product.sku));
      return;
    }

    var updated = Data.updateProduct(state, editing.id, {
      name: values.name,
      brand: values.brand,
      unit: values.unit,
      cost: values.cost,
      price: values.price,
      addQty: values.addQty,
      ref: values.ref
    });

    if (updated.duplicate) {
      var nameField = document.getElementById('momo-f-name');
      var nameError = document.getElementById('momo-f-name-error');
      if (nameError) nameError.textContent = t('err.duplicate');
      if (nameField) {
        nameField.classList.add('is-invalid');
        nameField.setAttribute('aria-invalid', 'true');
        nameField.focus();
      }
      Shell.toast(t('err.duplicate'), 'error');
      return;
    }

    finish('updated', Data.label(updated.product));
  }

  /* ----------------------------------------------------------- merge dialog */
  function closeDialog() {
    var el = document.getElementById('momo-merge');
    if (el && el.parentNode) el.parentNode.removeChild(el);
    document.body.style.overflow = '';
  }

  function openMerge(existing, qty) {
    if (!qty) {
      Shell.toast(t('err.duplicate'), 'error');
      return;
    }
    closeDialog();
    var total = existing.qty + qty;

    var backdrop = document.createElement('div');
    backdrop.className = 'momo-backdrop';
    backdrop.id = 'momo-merge';
    backdrop.innerHTML =
      '<div class="momo-modal" role="dialog" aria-modal="true" aria-labelledby="momo-merge-title">' +
        '<div class="momo-modal-head">' +
          '<div>' +
            '<h3 id="momo-merge-title">' + escapeHtml(t('merge.title')) + '</h3>' +
            '<p>' + escapeHtml(t('merge.body', {
              qty: qty, product: Data.label(existing), total: total
            })) + '</p>' +
          '</div>' +
        '</div>' +
        '<div class="momo-modal-body">' +
          '<div class="momo-merge-sum">' +
            escapeHtml(I18n.formatNumber(existing.qty)) +
            '<span>+</span>' + escapeHtml(I18n.formatNumber(qty)) +
            '<span>=</span><b>' + escapeHtml(I18n.formatNumber(total)) + '</b>' +
          '</div>' +
        '</div>' +
        '<div class="momo-modal-foot">' +
          '<button type="button" class="momo-btn momo-btn--ghost" data-merge-no>' +
            escapeHtml(t('merge.no')) + '</button>' +
          '<button type="button" class="momo-btn momo-btn--primary" id="momo-merge-yes">' +
            escapeHtml(t('merge.yes')) + '</button>' +
        '</div>' +
      '</div>';

    document.body.appendChild(backdrop);
    document.body.style.overflow = 'hidden';

    backdrop.addEventListener('click', function (event) {
      if (event.target === backdrop || event.target.closest('[data-merge-no]')) closeDialog();
    });

    var yes = document.getElementById('momo-merge-yes');
    yes.addEventListener('click', function () {
      Data.mergeInto(state, existing, qty, 'MERGE', null);
      closeDialog();
      finish('merged', Data.label(existing), '&qty=' + qty + '&total=' + total);
    });
    yes.focus();
  }

  /* ---------------------------------------------------------- delete dialog */
  function openDelete() {
    closeDialog();
    var label = Data.label(editing);

    var backdrop = document.createElement('div');
    backdrop.className = 'momo-backdrop';
    backdrop.id = 'momo-delete';
    backdrop.innerHTML =
      '<div class="momo-modal" role="dialog" aria-modal="true" aria-labelledby="momo-delete-title">' +
        '<div class="momo-modal-head">' +
          '<div>' +
            '<h3 id="momo-delete-title">' + escapeHtml(t('form.deleteTitle')) + '</h3>' +
            '<p>' + escapeHtml(t('form.deleteBody', { product: label })) + '</p>' +
          '</div>' +
        '</div>' +
        '<div class="momo-modal-foot">' +
          '<button type="button" class="momo-btn momo-btn--ghost" data-delete-no>' +
            escapeHtml(t('merge.no')) + '</button>' +
          '<button type="button" class="momo-btn momo-btn--danger" id="momo-delete-yes">' +
            escapeHtml(t('form.delete')) + '</button>' +
        '</div>' +
      '</div>';

    document.body.appendChild(backdrop);
    document.body.style.overflow = 'hidden';

    backdrop.addEventListener('click', function (event) {
      if (event.target === backdrop || event.target.closest('[data-delete-no]')) closeDialog();
    });

    var yes = document.getElementById('momo-delete-yes');
    yes.addEventListener('click', function () {
      Data.deleteProduct(state, editing.id, null);
      closeDialog();
      finish('deleted', label);
    });
    yes.focus();
  }

  /* ------------------------------------------------------------- not found */
  function renderNotFound() {
    var host = document.getElementById('momo-form-host');
    if (!host) return;
    host.innerHTML =
      '<div class="momo-card"><div class="momo-empty">' +
        '<span class="momo-empty-ico">' + icon('alert') + '</span>' +
        '<b>' + escapeHtml(t('err.notFound')) + '</b>' +
        '<a class="momo-btn momo-btn--ghost" href="momo-products.html">' +
          escapeHtml(t('form.backToProducts')) + '</a>' +
      '</div></div>';
  }

  /* --------------------------------------------------------------- events */
  function bind() {
    document.addEventListener('input', function (event) {
      if (!event.target.closest('#momo-product-form')) return;
      if (event.target.id === 'momo-f-addqty') {
        var next = document.getElementById('momo-f-new');
        if (next) next.value = String((editing ? editing.qty : 0) + toInt(event.target.value));
      }
      renderPreview(readValues());
    });

    document.addEventListener('change', function (event) {
      if (event.target.closest('#momo-product-form')) renderPreview(readValues());
    });

    document.addEventListener('submit', function (event) {
      if (event.target.id === 'momo-product-form') onSubmit(event);
    });

    document.addEventListener('click', function (event) {
      if (event.target.closest('[data-delete]')) openDelete();
    });
  }

  function refresh() {
    if (mode === 'edit' && !editing) {
      renderNotFound();
      return;
    }
    var values = document.getElementById('momo-product-form') ? readValues() : initialValues();
    renderForm(values);
    renderPreview(readValues());
  }

  function boot() {
    var params = new window.URLSearchParams(window.location.search);
    if (mode === 'edit') {
      var id = params.get('id');
      editing = state.products.filter(function (item) {
        return item.id === id && !item.isDeleted;
      })[0] || null;
    }

    Shell.mount({
      page: 'products',
      titleKey: mode === 'add' ? 'page.addProduct' : 'page.editProduct',
      search: false,
      onDataChange: refresh
    });

    if (mode === 'edit' && !editing) {
      renderNotFound();
      return;
    }

    renderForm(initialValues());
    renderPreview(readValues());
    bind();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window, document);
