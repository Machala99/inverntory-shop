/* ==========================================================================
   momo-shots-settings.mjs — Screen 8 checks: exactly three controls, shop
   hours validation, Seller create/reset with PIN rules, Owner PIN change,
   hashed storage (no plaintext), owner-only guards, FR/dark, mobile.
   Run:  node momo/scripts/momo-shots-settings.mjs
   ========================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer-core';

const root = process.cwd();
const pageUrl = pathToFileURL(path.join(root, 'momo', 'momo-settings.html')).href;
const outDir = path.join(root, 'momo', 'previews');
fs.mkdirSync(outDir, { recursive: true });

const CHROME_CANDIDATES = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
];
const executablePath = CHROME_CANDIDATES.find((candidate) => fs.existsSync(candidate));
if (!executablePath) {
  console.error('No Chrome or Edge executable found.');
  process.exit(1);
}

const errors = [];
const failures = [];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const check = (condition, message) => {
  if (condition) console.log('ok   ' + message);
  else {
    console.error('FAIL ' + message);
    failures.push(message);
  }
};

const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  args: ['--allow-file-access-from-files', '--hide-scrollbars', '--font-render-hinting=none']
});

async function openPage({ width = 1440, height = 1000, theme = 'light', lang = 'en', reset = true, scale = 2 } = {}) {
  const page = await browser.newPage();
  await page.setViewport({ width, height, deviceScaleFactor: scale });
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push('pageerror: ' + error.message));

  await page.goto(pageUrl, { waitUntil: 'load' });
  await page.evaluate((nextTheme, nextLang, shouldReset) => {
    try {
      if (shouldReset) window.localStorage.removeItem('momo.inventory.v1');
      window.localStorage.setItem('momo.theme', nextTheme);
      window.localStorage.setItem('momo.lang', nextLang);
    } catch (error) {
      /* ignore */
    }
  }, theme, lang, reset);
  await page.reload({ waitUntil: 'load' });
  await sleep(300);
  return page;
}

async function fill(page, selector, value) {
  await page.click(selector);
  await page.keyboard.down('Control');
  await page.keyboard.press('KeyA');
  await page.keyboard.up('Control');
  await page.keyboard.press('Backspace');
  if (value !== '') await page.type(selector, value);
}

async function submit(page, kind) {
  await page.click('[data-settings-form="' + kind + '"] button[type="submit"]');
  await sleep(450);
}

async function messageOf(page, kind) {
  return page.evaluate((name) => {
    const form = document.querySelector('[data-settings-form="' + name + '"]');
    const node = form ? form.querySelector('.settings-message') : null;
    return node ? node.textContent.trim() : '';
  }, kind);
}

async function uiState(page) {
  return page.evaluate(() => {
    const data = window.MomoData.state();
    const seller = window.MomoData.sellerUser(data);
    const owner = window.MomoData.owningUser(data);
    return {
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      h1: (document.querySelector('h1') || {}).textContent,
      cards: document.querySelectorAll('#momo-settings-host .momo-card').length,
      forms: Array.from(document.querySelectorAll('[data-settings-form]')).map(
        (form) => form.getAttribute('data-settings-form')
      ),
      hasSelect: document.querySelectorAll('#momo-settings-host select').length,
      hasFile: document.querySelectorAll('#momo-settings-host input[type="file"]').length,
      open: (document.getElementById('settings-open') || {}).value,
      close: (document.getElementById('settings-close') || {}).value,
      sellerMode: seller ? 'reset' : 'create',
      sellerName: seller ? seller.name : '',
      sellerUsername: seller ? seller.username : '',
      sellerHash: seller ? seller.pinHash : '',
      sellerVersion: seller ? seller.pinVersion : 0,
      ownerHasPin: Boolean(owner && owner.pinHash),
      ownerVersion: owner ? owner.pinVersion : 0,
      stored: JSON.stringify(data),
      settingsOpen: data.settings.openingTime,
      settingsClose: data.settings.closingTime,
      lang: document.documentElement.lang,
      theme: document.documentElement.getAttribute('data-theme')
    };
  });
}

/* ---------------------------------------------------------------- desktop */
const page = await openPage();
let m = await uiState(page);
check(m.overflow <= 1, 'settings page has no horizontal overflow (' + m.overflow + 'px)');
check(m.h1.trim() === 'Settings', 'top bar says "Settings"');
check(m.cards === 3, 'exactly three control cards render (' + m.cards + ')');
check(m.forms.sort().join('|') === 'hours|owner|seller', 'the controls are hours + seller + owner');
check(m.hasSelect === 0 && m.hasFile === 0, 'no extra selectors or file inputs');
check(m.open === '07:00' && m.close === '19:00', 'shop hours are prefilled (07:00–19:00)');
check(m.sellerMode === 'create', 'Seller card offers Create when no Seller exists');
check(!m.ownerHasPin, 'Owner card starts in "set PIN" mode');
check(await page.evaluate(() => Boolean(window.crypto && window.crypto.subtle)),
  'Web Crypto (PBKDF2) is available');
await page.screenshot({ path: path.join(outDir, 'momo-settings-desktop-light-en.png') });

/* control 1 — shop hours */
await fill(page, '#settings-open', '08:00');
await fill(page, '#settings-close', '20:00');
await submit(page, 'hours');
m = await uiState(page);
check(m.settingsOpen === '08:00' && m.settingsClose === '20:00', 'valid hours are saved');
check((await messageOf(page, 'hours')).toLowerCase().includes('saved'), 'hours save confirms');

await fill(page, '#settings-close', '06:00');
await submit(page, 'hours');
m = await uiState(page);
check(m.settingsClose === '20:00', 'closing before opening is rejected');
check((await messageOf(page, 'hours')).toLowerCase().includes('earlier'), 'hours error explains the rule');

/* control 2 — seller PIN validation */
await fill(page, '#settings-seller-name', 'Mira');
await fill(page, '#settings-seller-username', 'mira');
await fill(page, '#settings-seller-pin', '0000');
await fill(page, '#settings-seller-confirm', '0000');
await submit(page, 'seller');
check((await messageOf(page, 'seller')).toLowerCase().includes('easy'), 'repeated PIN is rejected');

await fill(page, '#settings-seller-pin', '1234');
await fill(page, '#settings-seller-confirm', '1234');
await submit(page, 'seller');
check((await messageOf(page, 'seller')).toLowerCase().includes('easy'), 'sequential PIN is rejected');

await fill(page, '#settings-seller-pin', '12');
await fill(page, '#settings-seller-confirm', '12');
await submit(page, 'seller');
check((await messageOf(page, 'seller')).toLowerCase().includes('4 to 8'), 'short PIN is rejected');

await fill(page, '#settings-seller-pin', '1357');
await fill(page, '#settings-seller-confirm', '2468');
await submit(page, 'seller');
check((await messageOf(page, 'seller')).toLowerCase().includes('match'), 'mismatched PINs are rejected');

await fill(page, '#settings-seller-name', 'Mira');
await fill(page, '#settings-seller-username', 'owner');
await fill(page, '#settings-seller-pin', '1357');
await fill(page, '#settings-seller-confirm', '1357');
await submit(page, 'seller');
check((await messageOf(page, 'seller')).toLowerCase().includes('already'),
  'a taken username is rejected');

/* create the Seller for real */
await fill(page, '#settings-seller-name', 'Mira');
await fill(page, '#settings-seller-username', 'mira');
await fill(page, '#settings-seller-pin', '1357');
await fill(page, '#settings-seller-confirm', '1357');
await submit(page, 'seller');
m = await uiState(page);
check((await messageOf(page, 'seller')).toLowerCase().includes('created'), 'Seller is created');
check(m.sellerMode === 'reset', 'seller card switches to reset mode');
check(m.sellerName === 'Mira' && m.sellerUsername === 'mira', 'seller name and username saved');
check(m.sellerHash.length > 20, 'seller PIN stored as a hash, not plain text');
check(!m.stored.includes('1357') && !m.stored.includes('"pin":'),
  'no plaintext PIN anywhere in storage');
const sellerVerify = await page.evaluate(async () => {
  const data = window.MomoData.state();
  const seller = window.MomoData.sellerUser(data);
  return {
    ok: await window.MomoData.verifyPin(seller, '1357'),
    bad: await window.MomoData.verifyPin(seller, '0000')
  };
});
check(sellerVerify.ok && !sellerVerify.bad, 'the stored hash verifies the right PIN only');
await page.screenshot({ path: path.join(outDir, 'momo-settings-seller-created.png') });

/* 1 Owner + 1 Seller limit */
const secondSeller = await page.evaluate(async () => {
  const data = window.MomoData.state();
  try {
    await window.MomoData.createSeller(data, {
      name: 'Second', username: 'second', pin: '1357', role: 'owner'
    });
    return 'created';
  } catch (error) {
    return error.code;
  }
});
check(secondSeller === 'SELLER_EXISTS', 'a second Seller is refused');

/* reset the Seller PIN */
const beforeReset = m.sellerVersion;
await fill(page, '#settings-seller-pin', '2468');
await fill(page, '#settings-seller-confirm', '2468');
await submit(page, 'seller');
m = await uiState(page);
check((await messageOf(page, 'seller')).toLowerCase().includes('reset'), 'Seller PIN reset confirms');
check(m.sellerVersion > beforeReset, 'PIN reset bumps the pin version (invalidates old login)');
const resetVerify = await page.evaluate(async () => {
  const data = window.MomoData.state();
  const seller = window.MomoData.sellerUser(data);
  return {
    old: await window.MomoData.verifyPin(seller, '1357'),
    fresh: await window.MomoData.verifyPin(seller, '2468')
  };
});
check(!resetVerify.old && resetVerify.fresh, 'the old Seller PIN stops working');

/* control 3 — Owner PIN */
await fill(page, '#settings-owner-pin', '9753');
await fill(page, '#settings-owner-confirm', '9753');
await submit(page, 'owner');
m = await uiState(page);
check((await messageOf(page, 'owner')).toLowerCase().includes('saved'), 'Owner PIN is set');
check(m.ownerHasPin, 'Owner now has a PIN');
check(await page.$('#settings-owner-current') !== null, 'changing it now requires the current PIN');

await fill(page, '#settings-owner-current', '0000');
await fill(page, '#settings-owner-pin', '8642');
await fill(page, '#settings-owner-confirm', '8642');
await submit(page, 'owner');
check((await messageOf(page, 'owner')).toLowerCase().includes('incorrect'),
  'a wrong current PIN is rejected');
const stillOld = await page.evaluate(async () => {
  const data = window.MomoData.state();
  return window.MomoData.verifyPin(window.MomoData.owningUser(data), '9753');
});
check(stillOld, 'the Owner PIN is unchanged after a failed change');

await fill(page, '#settings-owner-current', '9753');
await fill(page, '#settings-owner-pin', '8642');
await fill(page, '#settings-owner-confirm', '8642');
await submit(page, 'owner');
const ownerChanged = await page.evaluate(async () => {
  const data = window.MomoData.state();
  const owner = window.MomoData.owningUser(data);
  return {
    old: await window.MomoData.verifyPin(owner, '9753'),
    fresh: await window.MomoData.verifyPin(owner, '8642')
  };
});
check(!ownerChanged.old && ownerChanged.fresh, 'the Owner PIN changes with the current PIN');

/* owner-only guards in the data layer */
const guards = await page.evaluate(async () => {
  const data = window.MomoData.state();
  const codes = {};
  try { await window.MomoData.saveShopHours(data, '07:00', '19:00', 'seller'); }
  catch (error) { codes.hours = error.code; }
  try {
    await window.MomoData.createSeller(data, {
      name: 'X', username: 'xxxx', pin: '1357', role: 'seller'
    });
  } catch (error) { codes.seller = error.code; }
  try {
    await window.MomoData.setOwnerPin(data, { currentPin: '8642', pin: '1357', role: 'seller' });
  } catch (error) { codes.owner = error.code; }
  return codes;
});
check(guards.hours === 'FORBIDDEN' && guards.seller === 'FORBIDDEN' && guards.owner === 'FORBIDDEN',
  'a Seller session cannot change any setting');
await page.close();

/* ------------------------------------------------------- dark French + mobile */
const fr = await openPage({ theme: 'dark', lang: 'fr' });
m = await uiState(fr);
check(m.theme === 'dark' && m.lang === 'fr', 'settings opens dark + French');
check(m.h1.trim() === 'Paramètres', 'French heading is "Paramètres" (' + m.h1.trim() + ')');
const frUi = await fr.evaluate(() => ({
  cards: Array.from(document.querySelectorAll('#momo-settings-host .momo-card-head h3'))
    .map((el) => el.textContent.trim()),
  labels: Array.from(document.querySelectorAll('#momo-settings-host .momo-label'))
    .map((el) => el.textContent.trim())
}));
check(frUi.cards.join('|') === 'Heures de la boutique|PIN du vendeur|PIN du propriétaire',
  'French card titles render');
check(frUi.labels.some((label) => label.startsWith("Heure d'ouverture")),
  'French field labels render');
check(m.overflow <= 1, 'dark FR settings has no horizontal overflow');
await fr.screenshot({ path: path.join(outDir, 'momo-settings-desktop-dark-fr.png') });
await fr.close();

const mobile = await openPage({ width: 390, height: 844, scale: 2 });
m = await uiState(mobile);
check(m.overflow <= 1, 'mobile settings has no horizontal overflow (' + m.overflow + 'px)');
check(m.cards === 3, 'mobile still renders the three controls');
const mobileCols = await mobile.evaluate(
  () => getComputedStyle(document.querySelector('.settings-grid')).gridTemplateColumns
);
check(mobileCols.split(' ').length === 1, 'mobile stacks the three controls in one column');
await mobile.screenshot({ path: path.join(outDir, 'momo-settings-mobile-light-en.png'), fullPage: true });
await mobile.close();

await browser.close();

console.log('\nconsole errors: ' + errors.length);
errors.slice(0, 8).forEach((message) => console.log('  ! ' + message));
check(errors.length === 0, 'no console or page errors');

if (failures.length) {
  console.error('\n' + failures.length + ' check(s) failed.');
  process.exit(1);
}
console.log('All settings checks passed.');
