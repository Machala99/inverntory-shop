/* ==========================================================================
   momo-settings-app.js — Screen 8: Settings (Owner only, exactly three controls)
   1) shop opening/closing time  2) create/reset Seller PIN  3) Owner PIN.
   PINs are hashed with PBKDF2-SHA256 + per-user salt and never stored/displayed
   in plain text.
   ========================================================================== */
(function (window, document) {
  'use strict';

  var I18n = window.MomoI18n;
  var Data = window.MomoData;
  var Shell = window.MomoShell;
  var t = I18n.t;
  var icon = Shell.icon;
  var escapeHtml = Shell.escapeHtml;

  var ERROR_KEYS = {
    FORBIDDEN: 'settings.forbidden',
    SELLER_EXISTS: 'settings.sellerExists',
    NO_SELLER: 'settings.noSeller',
    NO_OWNER: 'settings.forbidden',
    NAME_REQUIRED: 'settings.nameRequired',
    USERNAME_INVALID: 'settings.usernameInvalid',
    USERNAME_TAKEN: 'settings.usernameTaken',
    PIN_LENGTH: 'settings.pinLength',
    PIN_WEAK: 'settings.pinWeak',
    PIN_MISMATCH: 'settings.pinMismatch',
    CURRENT_REQUIRED: 'settings.currentRequired',
    CURRENT_WRONG: 'settings.currentWrong',
    HOURS_INVALID: 'settings.hoursInvalid',
    CRYPTO_UNAVAILABLE: 'settings.crypto'
  };

  var state = Data.state();
  var role = 'owner'; /* the Login gate will supply the real session role */
  var flash = { hours: null, seller: null, owner: null };
  var busy = false;

  function messageFor(code) {
    return ERROR_KEYS[code] || 'settings.forbidden';
  }

  function setFlash(section, key, tone) {
    flash[section] = { key: key, tone: tone || 'ok' };
    render();
  }

  function flashHtml(section) {
    var entry = flash[section];
    if (!entry) return '<p class="settings-message" role="status"></p>';
    return '<p class="settings-message' + (entry.tone === 'error' ? ' is-error' : '') +
      '" role="status">' + escapeHtml(t(entry.key)) + '</p>';
  }

  function field(id, labelKey, value, type, autocomplete) {
    return (
      '<div class="momo-field">' +
        '<label class="momo-label" for="' + id + '">' + escapeHtml(t(labelKey)) + '</label>' +
        '<input class="momo-input" id="' + id + '" type="' + (type || 'text') + '"' +
          (value ? ' value="' + escapeHtml(value) + '"' : '') +
          (type === 'password'
            ? ' inputmode="numeric" maxlength="8" autocomplete="' + (autocomplete || 'new-password') + '"'
            : '') + ' />' +
      '</div>'
    );
  }

  function actionButton(labelKey) {
    return '<div class="settings-action">' +
      '<button type="submit" class="momo-btn momo-btn--primary">' +
        icon('check') + escapeHtml(t(labelKey)) +
      '</button>' +
    '</div>';
  }

  /* -------------------------------------------------------------- control 1 */
  function renderHours() {
    var settings = state.settings;
    return (
      '<article class="momo-card">' +
        '<div class="momo-card-head">' +
          '<div><h3>' + escapeHtml(t('settings.hoursTitle')) + '</h3>' +
          '<p>' + escapeHtml(t('settings.hoursSubtitle')) + '</p></div>' +
        '</div>' +
        '<form class="settings-body" data-settings-form="hours" novalidate>' +
          '<div class="settings-row">' +
            field('settings-open', 'settings.openLabel', settings.openingTime, 'time') +
            field('settings-close', 'settings.closeLabel', settings.closingTime, 'time') +
          '</div>' +
          '<p class="settings-note">' + escapeHtml(t('settings.hoursNote')) + '</p>' +
          flashHtml('hours') +
          actionButton('settings.saveHours') +
        '</form>' +
      '</article>'
    );
  }

  /* -------------------------------------------------------------- control 2 */
  function renderSeller() {
    var seller = Data.sellerUser(state);
    var head =
      '<div class="momo-card-head">' +
        '<div><h3>' + escapeHtml(t('settings.sellerTitle')) + '</h3>' +
        '<p>' + escapeHtml(t('settings.sellerSubtitle')) + '</p></div>' +
        (seller
          ? '<span class="momo-chip momo-chip--brand">' + escapeHtml(t('settings.limitNote')) + '</span>'
          : '') +
      '</div>';

    var body;
    if (seller) {
      body =
        '<div class="settings-body">' +
          '<p class="settings-who"><b>' + escapeHtml(seller.name) + '</b>' +
            '<span class="momo-chip momo-chip--neutral">' + escapeHtml(seller.username) + '</span></p>' +
          '<form data-settings-form="seller" novalidate style="display:flex;flex-direction:column;gap:12px">' +
            '<div class="settings-row">' +
              field('settings-seller-pin', 'settings.newPin', '', 'password') +
              field('settings-seller-confirm', 'settings.confirmPin', '', 'password') +
            '</div>' +
            '<p class="settings-note">' + escapeHtml(t('settings.pinRule')) + '</p>' +
            '<p class="settings-note">' + escapeHtml(t('settings.sellerReset')) + '</p>' +
            flashHtml('seller') +
            actionButton('settings.resetSeller') +
          '</form>' +
        '</div>';
    } else {
      body =
        '<form class="settings-body" data-settings-form="seller" novalidate>' +
          '<div class="settings-row">' +
            field('settings-seller-name', 'settings.sellerName', '') +
            field('settings-seller-username', 'settings.sellerUsername', '') +
          '</div>' +
          '<div class="settings-row">' +
            field('settings-seller-pin', 'settings.newPin', '', 'password') +
            field('settings-seller-confirm', 'settings.confirmPin', '', 'password') +
          '</div>' +
          '<p class="settings-note">' + escapeHtml(t('settings.pinRule')) + '</p>' +
          '<p class="settings-note">' + escapeHtml(t('settings.limitNote')) + '</p>' +
          flashHtml('seller') +
          actionButton('settings.createSeller') +
        '</form>';
    }

    return '<article class="momo-card">' + head + body + '</article>';
  }

  /* -------------------------------------------------------------- control 3 */
  function renderOwner() {
    var owner = Data.owningUser(state);
    var hasPin = Boolean(owner && owner.pinHash);

    return (
      '<article class="momo-card">' +
        '<div class="momo-card-head">' +
          '<div><h3>' + escapeHtml(t('settings.ownerTitle')) + '</h3>' +
          '<p>' + escapeHtml(t('settings.ownerSubtitle')) + '</p></div>' +
          (owner
            ? '<span class="momo-chip momo-chip--neutral">' + escapeHtml(owner.name) + '</span>'
            : '') +
        '</div>' +
        '<form class="settings-body" data-settings-form="owner" novalidate>' +
          (hasPin
            ? field('settings-owner-current', 'settings.currentPin', '', 'password', 'current-password')
            : '') +
          '<div class="settings-row">' +
            field('settings-owner-pin', 'settings.newPin', '', 'password') +
            field('settings-owner-confirm', 'settings.confirmPin', '', 'password') +
          '</div>' +
          '<p class="settings-note">' + escapeHtml(t('settings.pinRule')) + '</p>' +
          flashHtml('owner') +
          actionButton(hasPin ? 'settings.changeOwner' : 'settings.setOwner') +
        '</form>' +
      '</article>'
    );
  }

  function render() {
    var host = document.getElementById('momo-settings-host');
    if (!host) return;
    state = Data.state();
    host.innerHTML = '<div class="settings-grid">' +
      renderHours() + renderSeller() + renderOwner() +
    '</div>';
  }

  /* -------------------------------------------------------------- handlers */
  async function submitHours(form) {
    var open = form.querySelector('#settings-open').value;
    var close = form.querySelector('#settings-close').value;
    if (!open || !close || close <= open) {
      setFlash('hours', 'settings.hoursInvalid', 'error');
      return;
    }
    try {
      await Data.saveShopHours(state, open, close, role);
      setFlash('hours', 'settings.hoursSaved', 'ok');
    } catch (error) {
      setFlash('hours', messageFor(error.code), 'error');
    }
  }

  async function submitSeller(form) {
    var seller = Data.sellerUser(state);
    var pin = form.querySelector('#settings-seller-pin').value;
    var confirm = form.querySelector('#settings-seller-confirm').value;

    if (pin !== confirm) {
      setFlash('seller', 'settings.pinMismatch', 'error');
      return;
    }
    var problem = Data.validatePin(pin);
    if (problem) {
      setFlash('seller', messageFor(problem), 'error');
      return;
    }

    try {
      if (seller) {
        await Data.resetSellerPin(state, { pin: pin, role: role });
        setFlash('seller', 'settings.sellerReset', 'ok');
      } else {
        var name = form.querySelector('#settings-seller-name').value;
        var username = form.querySelector('#settings-seller-username').value;
        await Data.createSeller(state, { name: name, username: username, pin: pin, role: role });
        setFlash('seller', 'settings.sellerCreated', 'ok');
      }
    } catch (error) {
      setFlash('seller', messageFor(error.code), 'error');
    }
  }

  async function submitOwner(form) {
    var owner = Data.owningUser(state);
    var hasPin = Boolean(owner && owner.pinHash);
    var currentField = form.querySelector('#settings-owner-current');
    var pin = form.querySelector('#settings-owner-pin').value;
    var confirm = form.querySelector('#settings-owner-confirm').value;

    if (pin !== confirm) {
      setFlash('owner', 'settings.pinMismatch', 'error');
      return;
    }
    var problem = Data.validatePin(pin);
    if (problem) {
      setFlash('owner', messageFor(problem), 'error');
      return;
    }
    if (hasPin && !currentField.value) {
      setFlash('owner', 'settings.currentRequired', 'error');
      return;
    }

    try {
      await Data.setOwnerPin(state, {
        currentPin: hasPin ? currentField.value : '',
        pin: pin,
        role: role
      });
      setFlash('owner', 'settings.ownerSaved', 'ok');
    } catch (error) {
      setFlash('owner', messageFor(error.code), 'error');
    }
  }

  async function onSubmit(event) {
    var form = event.target.closest('[data-settings-form]');
    if (!form) return;
    event.preventDefault();
    if (busy) return;

    busy = true;
    try {
      var kind = form.getAttribute('data-settings-form');
      if (kind === 'hours') await submitHours(form);
      else if (kind === 'seller') await submitSeller(form);
      else if (kind === 'owner') await submitOwner(form);
    } finally {
      busy = false;
    }
  }

  function bind() {
    document.addEventListener('submit', onSubmit);
  }

  function boot() {
    Shell.mount({
      page: 'settings',
      titleKey: 'page.settings',
      search: false,
      onDataChange: render
    });
    render();
    bind();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window, document);
