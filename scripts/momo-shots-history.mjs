/* ==========================================================================
   momo-shots-history.mjs — Screen 7 checks: read-only feed, Today/All in WAT,
   owner details, row → Update Product, deleted-product block, incremental
   loading, seller stripping, responsive + EN/FR + dark.
   Run:  node momo/scripts/momo-shots-history.mjs
   ========================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer-core';

const root = process.cwd();
const pageUrl = pathToFileURL(path.join(root, 'momo', 'momo-history.html')).href;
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

  /* open schedule + clear any override (like the Sell suite) */
  await page.evaluate(() => {
    const raw = JSON.parse(window.localStorage.getItem('momo.inventory.v1'));
    raw.settings.openingTime = '00:00';
    raw.settings.closingTime = '23:59';
    raw.settings.manualOverride = 'NONE';
    raw.settings.overrideDate = '';
    window.localStorage.setItem('momo.inventory.v1', JSON.stringify(raw));
  });
  await page.reload({ waitUntil: 'load' });
  await sleep(300);
  return page;
}

async function state(page) {
  return page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - window.innerWidth,
    h1: (document.querySelector('h1') || {}).textContent,
    rows: document.querySelectorAll('#momo-history tbody tr').length,
    count: (document.querySelector('.history-count') || {}).textContent || '',
    headers: Array.from(document.querySelectorAll('#momo-history thead th')).map((el) => el.textContent.trim()),
    ownerLines: document.querySelectorAll('.history-owner').length,
    deletedChips: document.querySelectorAll('.history-deleted').length,
    emptyTitle: ((document.querySelector('#momo-history .momo-empty b') || {}).textContent || '').trim(),
    readOnlyControls: document.querySelectorAll('#momo-history button, #momo-history a, #momo-history input').length,
    period: (document.querySelector('.history-seg [aria-pressed="true"]') || {}).textContent || '',
    lang: document.documentElement.lang,
    theme: document.documentElement.getAttribute('data-theme')
  }));
}

/* ---------------------------------------------------------------- desktop */
const page = await openPage();
let m = await state(page);
check(m.overflow <= 1, 'history page has no horizontal overflow (' + m.overflow + 'px)');
check(m.h1.trim() === 'History', 'top bar says "History"');
check(m.rows >= 2, 'today\'s feed renders rows (' + m.rows + ')');
check(m.headers.join('|') === 'When|Type|User|Details', 'columns are When / Type / User / Details');
check(m.readOnlyControls === 0, 'feed is read-only (no buttons or links inside the table)');
check(m.ownerLines >= 2, 'Owner sees owner-only detail lines (' + m.ownerLines + ')');
check(m.period.trim() === 'Today', 'Today filter is active by default');
await page.screenshot({ path: path.join(outDir, 'momo-history-desktop-light-en.png') });

/* Today vs All */
const todayRows = m.rows;
await page.click('.history-seg [data-period="all"]');
await sleep(250);
m = await state(page);
check(m.rows > todayRows, 'All shows more rows than Today (' + todayRows + ' → ' + m.rows + ')');
check(m.period.trim() === 'All', 'All filter becomes active');
await page.screenshot({ path: path.join(outDir, 'momo-history-all-light-en.png') });

/* row opens Update Product for an active product */
const activeProductId = await page.evaluate(() => {
  const row = document.querySelector('#momo-history tbody tr[data-active="1"]');
  return row ? row.getAttribute('data-product') : '';
});
check(Boolean(activeProductId), 'rows for active products are clickable');
await page.click('#momo-history tbody tr[data-active="1"]');
await sleep(400);
check(page.url().includes('momo-product-edit.html?id=' + activeProductId),
  'clicking a row opens Update Product for that product');
await page.goBack({ waitUntil: 'load' });
await sleep(300);
check(page.url().includes('momo-history.html'), 'back returns to History');

/* ------------------------------------------------------- deleted product row */
await page.evaluate(() => {
  const D = window.MomoData;
  const data = D.state();
  const created = D.addProduct(data, {
    name: 'Throwaway', brand: 'Temp', unit: 'piece', cost: 100, price: 200, qty: 1
  });
  D.deleteProduct(data, created.product.id, data.settings.ownerName);
});
await page.reload({ waitUntil: 'load' });
await sleep(300);
await page.click('.history-seg [data-period="all"]');
await sleep(250);
m = await state(page);
check(m.deletedChips >= 1, 'deleted products are flagged in the feed (' + m.deletedChips + ')');
const beforeClick = page.url();
const blocked = await page.evaluate(() => {
  const row = document.querySelector('#momo-history tbody tr.is-blocked');
  if (!row) return false;
  row.click();
  return true;
});
await sleep(300);
check(blocked, 'a blocked row exists for the deleted product');
check(page.url() === beforeClick, 'clicking a deleted product does not navigate');
const toastText = await page.evaluate(
  () => ((document.querySelector('.momo-toast') || {}).textContent || '').trim()
);
check(toastText.toLowerCase().includes('deleted'), 'it shows a "Product deleted" message');
await page.screenshot({ path: path.join(outDir, 'momo-history-deleted.png') });
await page.close();

/* --------------------------------------------- seller view + incremental load */
const second = await openPage();
const roleCheck = await second.evaluate(() => {
  const D = window.MomoData;
  const data = D.state();
  const seller = data.settings.sellerName;
  const result = D.sell(data, 'prd-soap', 1, seller);
  const sellerRows = D.historyFor(data, 'seller', seller);
  const ownerRows = D.historyFor(data, 'owner', data.settings.ownerName);
  return {
    saleOk: Boolean(result.sale),
    sellerCount: sellerRows.length,
    sellerHasOwnerDetails: sellerRows.some((entry) => 'ownerOnly' in entry && entry.ownerOnly),
    ownerHasDetails: ownerRows.some((entry) => entry.ownerOnly),
    sellerNames: Array.from(new Set(sellerRows.map((entry) => entry.userName)))
  };
});
check(roleCheck.saleOk, 'a Seller sale can be recorded');
check(roleCheck.sellerCount === 1, 'Seller sees only her own row (' + roleCheck.sellerCount + ')');
check(roleCheck.sellerNames.length === 1, 'Seller rows all belong to the Seller');
check(!roleCheck.sellerHasOwnerDetails, 'Seller rows never carry ownerOnly details');
check(roleCheck.ownerHasDetails, 'Owner rows still carry cost/profit details');

await second.evaluate(() => {
  const D = window.MomoData;
  const data = D.state();
  for (let i = 0; i < 30; i += 1) {
    data.history.push({
      id: 'h-bulk-' + i,
      at: new Date(Date.now() - i * 60000).toISOString(),
      type: 'ADD_QUANTITY',
      productId: null,
      userName: data.settings.ownerName,
      details: 'Bulk entry ' + i,
      ownerOnly: ''
    });
  }
  D.save(data);
});
await second.reload({ waitUntil: 'load' });
await sleep(300);
await second.click('.history-seg [data-period="all"]');
await sleep(250);
m = await state(second);
check(m.rows === 20, 'first page loads 20 entries (' + m.rows + ')');
check(await second.$('[data-history-more]') !== null, 'a Load more button appears');
await second.click('[data-history-more]');
await sleep(250);
m = await state(second);
check(m.rows > 20, 'Load more appends more entries (' + m.rows + ')');
await second.screenshot({ path: path.join(outDir, 'momo-history-paged.png') });
await second.close();

/* ------------------------------------------------------- dark French + mobile */
const fr = await openPage({ theme: 'dark', lang: 'fr' });
m = await state(fr);
check(m.theme === 'dark' && m.lang === 'fr', 'history opens dark + French');
check(m.h1.trim() === 'Historique', 'French heading is "Historique" (' + m.h1.trim() + ')');
const frUi = await fr.evaluate(() => ({
  period: Array.from(document.querySelectorAll('.history-seg button')).map((el) => el.textContent.trim()),
  types: Array.from(document.querySelectorAll('#momo-history .momo-chip')).map((el) => el.textContent.trim()),
  headers: Array.from(document.querySelectorAll('#momo-history thead th')).map((el) => el.textContent.trim())
}));
check(frUi.period.join('|').includes("Aujourd'hui"), 'French Today filter renders');
check(frUi.headers.join('|') === 'Heure|Type|Utilisateur|Détails', 'French column headers render');
check(frUi.types.some((label) => label === 'Vente'), 'French type chip renders "Vente"');
check(m.overflow <= 1, 'dark FR history has no horizontal overflow');
await fr.screenshot({ path: path.join(outDir, 'momo-history-desktop-dark-fr.png') });
await fr.close();

const mobile = await openPage({ width: 390, height: 844, scale: 2 });
m = await state(mobile);
check(m.overflow <= 1, 'mobile history has no horizontal overflow (' + m.overflow + 'px)');
check(m.rows >= 2, 'mobile renders history rows as cards');
const mobileLayout = await mobile.evaluate(() => {
  const head = document.querySelector('#momo-history thead');
  return head ? getComputedStyle(head).display : 'missing';
});
check(mobileLayout === 'none', 'mobile hides the table head and uses labelled cards');
await mobile.screenshot({ path: path.join(outDir, 'momo-history-mobile-light-en.png'), fullPage: true });
await mobile.close();

await browser.close();

console.log('\nconsole errors: ' + errors.length);
errors.slice(0, 8).forEach((message) => console.log('  ! ' + message));
check(errors.length === 0, 'no console or page errors');

if (failures.length) {
  console.error('\n' + failures.length + ' check(s) failed.');
  process.exit(1);
}
console.log('All history checks passed.');
