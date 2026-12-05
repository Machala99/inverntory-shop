/* ==========================================================================
   momo-session.js — Screen 1 support: login, session, role guards, auto-lock
   Session lives in sessionStorage (per tab). PINs are verified against the
   PBKDF2 hashes in MomoData; nothing is stored in plain text.
   ========================================================================== */
(function (window, document) {
  'use strict';

  var SESSION_KEY = 'momo.session';
  var ATTEMPTS_KEY = 'momo.loginAttempts';
  var MAX_ATTEMPTS = 5;
  var LOCK_SECONDS = 60;
  var HOME = { owner: 'momo-dashboard.html', seller: 'momo-sell.html' };

  var timer = null;
  var locked = false;

  function get() {
    try {
      var raw = window.sessionStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      return parsed && parsed.userId ? parsed : null;
    } catch (error) {
      return null;
    }
  }

  function set(session) {
    try {
      window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } catch (error) {
      /* ignore */
    }
  }

  function clear() {
    try {
      window.sessionStorage.removeItem(SESSION_KEY);
    } catch (error) {
      /* ignore */
    }
  }

  function user() {
    var session = get();
    if (!session) return null;
    return window.MomoData.state().users.filter(function (item) {
      return item.id === session.userId;
    })[0] || null;
  }

  function role() {
    var session = get();
    return session ? session.role : '';
  }

  function isOwner() {
    return role() === 'owner';
  }

  function homeFor(who) {
    return HOME[who === 'seller' ? 'seller' : 'owner'];
  }

  /* --------------------------------------------------------------- throttling */
  function readAttempts() {
    try {
      var raw = window.localStorage.getItem(ATTEMPTS_KEY);
      var parsed = raw ? JSON.parse(raw) : null;
      return parsed && typeof parsed.count === 'number' ? parsed : { count: 0, until: 0 };
    } catch (error) {
      return { count: 0, until: 0 };
    }
  }

  function writeAttempts(value) {
    try {
      window.localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(value));
    } catch (error) {
      /* ignore */
    }
  }

  function bumpAttempts() {
    var current = readAttempts();
    var count = current.count + 1;
    var until = count >= MAX_ATTEMPTS ? Date.now() + LOCK_SECONDS * 1000 : 0;
    if (until) count = 0;
    writeAttempts({ count: count, until: until });
    return {
      remaining: Math.max(0, MAX_ATTEMPTS - (until ? MAX_ATTEMPTS : count)),
      seconds: until ? LOCK_SECONDS : 0
    };
  }

  function resetAttempts() {
    writeAttempts({ count: 0, until: 0 });
  }

  /* ------------------------------------------------------------------- login */
  function normalizeUsername(value) {
    return String(value == null ? '' : value).trim().toLowerCase();
  }

  async function login(state, username, pin) {
    var name = normalizeUsername(username);
    if (!name) return { error: 'USERNAME_REQUIRED' };
    if (!String(pin || '').trim()) return { error: 'PIN_REQUIRED' };

    var attempt = readAttempts();
    if (attempt.until > Date.now()) {
      return { error: 'THROTTLED', seconds: Math.ceil((attempt.until - Date.now()) / 1000) };
    }

    var match = state.users.filter(function (item) {
      return normalizeUsername(item.username) === name;
    })[0];

    if (!match) return { error: 'UNKNOWN_USER' };
    if (!match.isActive) return { error: 'INACTIVE' };
    if (!match.pinHash) return { error: 'PIN_NOT_SET' };

    var valid = await window.MomoData.verifyPin(match, String(pin).trim());
    if (!valid) {
      var info = bumpAttempts();
      if (info.seconds) return { error: 'THROTTLED', seconds: info.seconds };
      return { error: 'WRONG_PIN', remaining: info.remaining };
    }

    resetAttempts();
    set({
      userId: match.id,
      role: String(match.role).toLowerCase(),
      name: match.name,
      username: match.username,
      at: Date.now(),
      lastActivity: Date.now()
    });
    return { user: match };
  }

  /* -------------------------------------------------------------- page guard */
  function requirePage(page, required) {
    var session = get();
    var current = window.location.pathname.split('/').pop() + window.location.search;

    if (!session) {
      window.location.replace('momo-login.html?next=' + encodeURIComponent(current));
      return false;
    }

    var account = user();
    if (!account || !account.isActive) {
      clear();
      window.location.replace('momo-login.html?next=' + encodeURIComponent(current));
      return false;
    }

    if (required === 'OWNER' && session.role !== 'owner') {
      window.location.replace(homeFor('seller') + '?denied=' + encodeURIComponent(page || ''));
      return false;
    }
    return true;
  }

  /* --------------------------------------------------------------- auto-lock */
  function limitMs() {
    try {
      var custom = Number(window.localStorage.getItem('momo.autolockSeconds'));
      if (custom > 0) return custom * 1000;
    } catch (error) {
      /* ignore */
    }
    var minutes = window.MomoData.state().settings.autoLockMinutes || 5;
    return minutes * 60000;
  }

  function touch() {
    var session = get();
    if (!session || locked) return;
    session.lastActivity = Date.now();
    set(session);
  }

  function onActivity() {
    touch();
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function lockScreen() {
    var session = get();
    if (!session || locked) return;
    locked = true;
    if (document.getElementById('momo-lock')) return;

    var t = window.MomoI18n.t;
    var host = document.createElement('div');
    host.className = 'momo-backdrop';
    host.id = 'momo-lock';
    host.style.zIndex = '300';
    host.innerHTML =
      '<div class="momo-modal" role="dialog" aria-modal="true" aria-labelledby="momo-lock-title">' +
        '<div class="momo-modal-head"><div>' +
          '<h3 id="momo-lock-title">' + escapeHtml(t('lock.title')) + '</h3>' +
          '<p>' + escapeHtml(t('lock.subtitle', { name: session.name })) + '</p>' +
        '</div></div>' +
        '<form id="momo-lock-form" novalidate>' +
          '<div class="momo-modal-body">' +
            '<div class="momo-field">' +
              '<label class="momo-label" for="momo-lock-pin">' + escapeHtml(t('form.pin')) + '</label>' +
              '<input class="momo-input" id="momo-lock-pin" type="password" inputmode="numeric" ' +
                'maxlength="8" autocomplete="current-password" />' +
              '<span class="momo-field-error" id="momo-lock-error"></span>' +
            '</div>' +
          '</div>' +
          '<div class="momo-modal-foot">' +
            '<button type="button" class="momo-btn momo-btn--ghost" data-lock-logout>' +
              escapeHtml(t('auth.logout')) + '</button>' +
            '<button type="submit" class="momo-btn momo-btn--primary">' +
              escapeHtml(t('lock.unlock')) + '</button>' +
          '</div>' +
        '</form>' +
      '</div>';
    document.body.appendChild(host);
    document.body.style.overflow = 'hidden';

    var pin = document.getElementById('momo-lock-pin');
    if (pin) pin.focus();

    host.addEventListener('click', function (event) {
      if (event.target.closest('[data-lock-logout]')) logout();
    });

    document.getElementById('momo-lock-form').addEventListener('submit', async function (event) {
      event.preventDefault();
      var account = user();
      var errorNode = document.getElementById('momo-lock-error');
      var value = pin ? pin.value : '';
      if (!account || !value) {
        if (errorNode) errorNode.textContent = t('auth.pinRequired');
        return;
      }
      var ok = await window.MomoData.verifyPin(account, value);
      if (!ok) {
        if (errorNode) errorNode.textContent = t('auth.wrongPin');
        pin.value = '';
        pin.focus();
        return;
      }
      unlock();
    });
  }

  function unlock() {
    locked = false;
    var host = document.getElementById('momo-lock');
    if (host && host.parentNode) host.parentNode.removeChild(host);
    document.body.style.overflow = '';
    touch();
  }

  function checkIdle() {
    var session = get();
    if (!session || locked) return;
    if (Date.now() - (session.lastActivity || session.at) > limitMs()) lockScreen();
  }

  function startAutoLock() {
    if (timer) return;
    timer = window.setInterval(checkIdle, 1000);
    document.addEventListener('pointerdown', onActivity, true);
    document.addEventListener('keydown', onActivity, true);
    document.addEventListener('touchstart', onActivity, true);
    window.addEventListener('focus', checkIdle);
  }

  function stopAutoLock() {
    if (timer) window.clearInterval(timer);
    timer = null;
  }

  function logout() {
    clear();
    stopAutoLock();
    window.location.replace('momo-login.html');
  }

  window.MomoSession = {
    get: get,
    set: set,
    clear: clear,
    user: user,
    role: role,
    isOwner: isOwner,
    homeFor: homeFor,
    login: login,
    requirePage: requirePage,
    startAutoLock: startAutoLock,
    stopAutoLock: stopAutoLock,
    logout: logout,
    isLocked: function () {
      return locked;
    }
  };
})(window, document);
