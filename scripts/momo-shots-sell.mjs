/* ==========================================================================
   momo-shots-sell.mjs — Screen 3 checks: header totals, search, cards,
   quantity prompt, live total, validation order, stock/closing blocks,
   responsive + EN/FR + dark.
   Usage (from the project root):  node momo/scripts/momo-shots-sell.mjs
   ========================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer-core';

const root = process.cwd();
const pageUrl = pathToFileURL(path.join(root, 'momo', 'momo-sell.html')).href;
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

  /* open schedule + clear any override, then reload */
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
  return page.evaluate(() => {
    const D = window.MomoData;
    const data = D.state();
    const stats = D.computeStats(data);
    const digits = (text) => (text || '').replace(/[^\d]/g, '');
    return {
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      h1: (document.querySelector('h1') || {}).textContent,
      todayDigits: digits((document.querySelector('.sell-today-value') || {}).textContent),
      expectedSales: stats.todaySales,
      open: D.isShopOpen(data),
      status: ((document.querySelector('.sell-status .momo-shop-state') || {}).textContent || '').trim(),
      cards: document.querySelectorAll('.sell-card').length,
      disabledCards: document.querySelectorAll('.sell-card[disabled]').length,
      count: (document.getElementById('momo-sell-count') || {}).textContent || '',
      banner: Boolean(document.querySelector('.sell-banner')),
      lang: document.documentElement.lang,
      theme: document.documentElement.getAttribute('data-theme')
    };
  });
}

async function fill(page, selector, value) {
  await page.click(selector);
  await page.keyboard.down('Control');
  await page.keyboard.press('KeyA');
  await page.keyboard.up('Control');
  await page.keyboard.press('Backspace');
  if (value !== '') await page.type(selector, value);
}

/* ---------------------------------------------------------------- desktop */
const page = await openPage();
let m = await state(page);
check(m.overflow <= 1, 'sell page has no horizontal overflow (' + m.overflow + 'px)');
check(m.h1.trim() === 'Sell', 'top bar says "Sell"');
check(m.todayDigits === String(m.expectedSales), 'header shows Today\'s sales (' + m.expectedSales + ')');
check(m.open === true && m.status.toUpperCase().includes('OPEN'), 'header shows the shop OPEN');
check(m.cards === 8, 'eight product cards render (' + m.cards + ')');
check(m.count.includes('8'), 'count reads "Showing 8 of 8 products"');
await page.screenshot({ path: path.join(outDir, 'momo-sell-desktop-light-en.png') });

/* search by name and brand, case-insensitive + trimmed */
await page.type('[data-page-search]', '  OMO  ');
await sleep(250);
m = await state(page);
check(m.cards === 1, 'search "  OMO  " finds one card (' + m.cards + ')');
const firstName = await page.$eval('.sell-card-name', (el) => el.textContent);
check(firstName.includes('Soap'), 'search matches the brand "Omo" (' + firstName + ')');

await page.evaluate(() => {
  const field = document.querySelector('[data-page-search]');
  field.value = 'zzzz';
  field.dispatchEvent(new Event('input', { bubbles: true }));
});
await sleep(200);
check((await page.$('#momo-sell-grid .momo-empty')) !== null, 'no match shows an empty state');
await page.click('[data-clear-search]');
await sleep(200);
m = await state(page);
check(m.cards === 8, 'Clear search restores all cards');

/* ------------------------------------------------------------- make a sale */
const before = await page.evaluate(() => {
  const data = window.MomoData.state();
  const product = data.products.find((item) => item.id === 'prd-soap');
  return {
    qty: product.qty,
    sales: window.MomoData.computeStats(data).todaySales,
    salesCount: data.sales.length
  };
});
await page.click('.sell-card[data-sell="prd-soap"]');
await page.waitForSelector('#sell-form', { timeout: 3000 });
const modal = await page.evaluate(() => ({
  qty: document.getElementById('sell-qty').value,
  total: document.getElementById('sell-total').textContent,
  stock: (document.querySelector('.sell-stock-note') || {}).textContent || ''
}));
check(modal.qty === '1', 'quantity prompt defaults to 1');
check(modal.total.replace(/[^\d]/g, '') === '500', 'total starts at one unit (500 FCFA)');
check(modal.stock.includes('9') || modal.stock.includes('4'), 'modal shows the stock left');

await fill(page, '#sell-qty', '3');
await sleep(150);
const total3 = await page.$eval('#sell-total', (el) => el.textContent);
check(total3.replace(/[^\d]/g, '') === '1500', 'total updates live to 1 500 FCFA');
await page.click('#sell-confirm');
await sleep(350);

const after = await page.evaluate(() => {
  const data = window.MomoData.state();
  const product = data.products.find((item) => item.id === 'prd-soap');
  return {
    qty: product.qty,
    sales: window.MomoData.computeStats(data).todaySales,
    salesCount: data.sales.length,
    lastSale: data.sales[0],
    history: data.history[0].type,
    toast: ((document.querySelector('.momo-toast') || {}).textContent || '').replace(/\s+/g, ' ').trim()
  };
});
check((await page.$('#sell-form')) === null, 'modal closes after confirming');
check(after.qty === before.qty - 3, 'stock decreases by 3 (' + before.qty + ' → ' + after.qty + ')');
check(after.sales === before.sales + 1500, 'Today\'s sales rises by 1 500 FCFA');
check(after.salesCount === before.salesCount + 1, 'exactly one sale row is written');
check(after.lastSale.qty === 3 && after.lastSale.total === 1500, 'sale snapshots quantity and total');
check(after.history === 'SALE', 'history logs a SALE row');
check(after.toast.toLowerCase().includes('sold'), 'a sale toast confirms it');
const cardQty = await page.$eval('.sell-card[data-sell="prd-soap"] .sell-card-qty', (el) => el.textContent);
check(cardQty.includes('6'), 'card now shows 6 left (' + cardQty + ')');

/* quantity 0 is rejected */
await page.click('.sell-card[data-sell="prd-soap"]');
await page.waitForSelector('#sell-form', { timeout: 3000 });
await fill(page, '#sell-qty', '0');
await page.click('#sell-confirm');
await sleep(200);
const zeroError = await page.$eval('#sell-error', (el) => el.textContent);
check(zeroError.length > 0, 'quantity 0 is rejected with a message');
check((await page.$('#sell-form')) !== null, 'the prompt stays open on error');
await page.keyboard.press('Escape');
await sleep(200);

/* over stock */
await page.click('.sell-card[data-sell="prd-para"]');
await page.waitForSelector('#sell-form', { timeout: 3000 });
await fill(page, '#sell-qty', '4');
await page.click('#sell-confirm');
await sleep(200);
const stockError = await page.$eval('#sell-error', (el) => el.textContent);
check(stockError.includes('3'), 'selling more than stock says "Only 3 left." (' + stockError + ')');
await page.keyboard.press('Escape');

/* ------------------------------------------------------------- closed shop */
await page.evaluate(() => {
  const data = window.MomoData.state();
  window.MomoData.setShopOverride(data, 'FORCE_CLOSED', data.settings.ownerName);
});
await page.reload({ waitUntil: 'load' });
await sleep(300);
m = await state(page);
check(m.open === false, 'manual close makes the shop CLOSED');
check(m.banner, 'closed shop shows the blocking banner');
check(m.disabledCards === m.cards, 'every card is disabled while closed');
const closedAttempt = await page.evaluate(() => {
  const data = window.MomoData.state();
  return window.MomoData.sell(data, 'prd-soap', 1, data.settings.ownerName);
});
check(closedAttempt.error === 'CLOSED', 'a sale is refused while the shop is closed');
await page.screenshot({ path: path.join(outDir, 'momo-sell-closed.png') });
await page.close();

/* ------------------------------------------------------- dark French + mobile */
const fr = await openPage({ theme: 'dark', lang: 'fr' });
m = await state(fr);
check(m.theme === 'dark' && m.lang === 'fr', 'sell screen opens dark + French');
check(m.h1.trim() === 'Vendre', 'French heading is "Vendre" (' + m.h1.trim() + ')');
check(m.status.toUpperCase().includes('OUVERTE'), 'French status reads OUVERTE');
check(m.overflow <= 1, 'dark FR sell screen has no horizontal overflow');
const frLabels = await fr.evaluate(() => ({
  today: (document.querySelector('.sell-label') || {}).textContent || '',
  confirm: document.body.innerText.includes('Vendre')
}));
check(frLabels.today.includes('Ventes du jour'), 'French header label renders (' + frLabels.today + ')');
await fr.screenshot({ path: path.join(outDir, 'momo-sell-desktop-dark-fr.png') });

/* open the prompt in French to prove the modal is translated too */
await fr.click('.sell-card[data-sell="prd-soap"]');
await fr.waitForSelector('#sell-form', { timeout: 3000 });
const frModal = await fr.evaluate(() => ({
  title: (document.getElementById('sell-title') || {}).textContent || '',
  total: (document.querySelector('.sell-summary span') || {}).textContent || '',
  confirm: (document.getElementById('sell-confirm') || {}).textContent || ''
}));
check(frModal.title.includes('Confirmer la vente'), 'French sale dialog title');
check(frModal.total.includes('Total'), 'French total label');
check(frModal.confirm.includes('Confirmer'), 'French confirm button');
await fr.screenshot({ path: path.join(outDir, 'momo-sell-modal-dark-fr.png') });
await fr.keyboard.press('Escape');
await fr.close();

const mobile = await openPage({ width: 390, height: 844, scale: 2 });
m = await state(mobile);
check(m.overflow <= 1, 'mobile sell page has no horizontal overflow (' + m.overflow + 'px)');
check(m.cards === 8, 'mobile renders all product cards');
const columns = await mobile.evaluate(
  () => getComputedStyle(document.getElementById('momo-sell-grid')).gridTemplateColumns
);
check(columns.split(' ').length === 1, 'mobile uses a single-column product grid');
await mobile.screenshot({ path: path.join(outDir, 'momo-sell-mobile-light-en.png'), fullPage: true });
await mobile.close();

await browser.close();

console.log('\nconsole errors: ' + errors.length);
errors.slice(0, 8).forEach((message) => console.log('  ! ' + message));
check(errors.length === 0, 'no console or page errors');

if (failures.length) {
  console.error('\n' + failures.length + ' check(s) failed.');
  process.exit(1);
}
console.log('All Sell checks passed.');
