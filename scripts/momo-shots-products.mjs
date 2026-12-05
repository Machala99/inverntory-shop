/* ==========================================================================
   momo-shots-products.mjs — Screen 4 checks: catalogue, search, badges,
   row link to Update Product, responsive + EN/FR + dark.
   Usage (from the project root):  node momo/scripts/momo-shots-products.mjs
   ========================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer-core';

const root = process.cwd();
const pageUrl = pathToFileURL(path.join(root, 'momo', 'momo-products.html')).href;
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

async function openPage({ width = 1440, height = 1000, theme = 'light', lang = 'en', scale = 2 } = {}) {
  const page = await browser.newPage();
  await page.setViewport({ width, height, deviceScaleFactor: scale });
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push('pageerror: ' + error.message));

  await page.goto(pageUrl, { waitUntil: 'load' });
  await page.evaluate((nextTheme, nextLang) => {
    try {
      window.localStorage.setItem('momo.theme', nextTheme);
      window.localStorage.setItem('momo.lang', nextLang);
      window.localStorage.removeItem('momo.inventory.v1');
    } catch (error) {
      /* ignore */
    }
  }, theme, lang);
  await page.reload({ waitUntil: 'load' });
  await sleep(300);
  return page;
}

async function state(page) {
  return page.evaluate(() => {
    const link = document.querySelector('#momo-products tbody tr .momo-product-link');
    return {
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      h1: (document.querySelector('h1') || {}).textContent,
      rows: document.querySelectorAll('#momo-products tbody tr').length,
      summary: document.querySelectorAll('#momo-summary .momo-chip').length,
      headers: Array.from(document.querySelectorAll('#momo-products thead th')).map((el) => el.textContent.trim()),
      count: (document.getElementById('momo-count') || {}).textContent || '',
      firstRow: (document.querySelector('#momo-products tbody tr .momo-cell-product strong') || {}).textContent || '',
      firstLink: link ? link.getAttribute('href') : '',
      hasCategoryChips: Boolean(document.getElementById('momo-categories')),
      lang: document.documentElement.lang,
      theme: document.documentElement.getAttribute('data-theme')
    };
  });
}

/* ---------------------------------------------------------------- desktop */
const page = await openPage();
let m = await state(page);
check(m.overflow <= 1, 'catalogue has no horizontal overflow (' + m.overflow + 'px)');
check(m.h1.trim() === 'Products', 'top bar says "Products"');
check(m.rows === 8, 'eight active products render (' + m.rows + ')');
check(m.summary === 4, 'four summary chips render');
check(m.headers.includes('Unit') && !m.headers.includes('Category'),
  'columns are Product / Unit / Cost / Price / Stock / Value');
check(m.count.includes('8'), 'count reads "Showing 8 of 8 products"');
check(!m.hasCategoryChips, 'no category filters (out of V1 scope)');
check(m.firstLink.includes('momo-product-edit.html?id='), 'product names link to Update Product');
await page.screenshot({ path: path.join(outDir, 'momo-products-desktop-light-en.png') });

/* search */
await page.type('[data-page-search]', 'omo');
await sleep(250);
m = await state(page);
check(m.rows === 1, 'top-bar search finds one product (' + m.rows + ')');
check(m.firstRow.includes('Soap'), 'search result is Soap - Omo');

await page.evaluate(() => {
  const input = document.querySelector('[data-page-search]');
  input.value = 'zzzz';
  input.dispatchEvent(new Event('input', { bubbles: true }));
});
await sleep(250);
const empty = await page.evaluate(() => ({
  none: Boolean(document.querySelector('#momo-products .momo-empty')),
  clear: Boolean(document.querySelector('[data-clear-search]'))
}));
check(empty.none && empty.clear, 'no match shows the empty state with Clear search');
await page.click('[data-clear-search]');
await sleep(250);
m = await state(page);
check(m.rows === 8, 'Clear search restores the catalogue');

/* theme + language */
await page.click('[data-theme-toggle]');
await page.click('[data-lang-btn="fr"]');
await sleep(350);
m = await state(page);
check(m.theme === 'dark' && m.lang === 'fr', 'catalogue switches to dark + French');
check(m.h1.trim() === 'Produits', 'French top bar renders');
await page.screenshot({ path: path.join(outDir, 'momo-products-desktop-dark-fr.png') });
await page.close();

/* ----------------------------------------------------------------- mobile */
const mobile = await openPage({ width: 390, height: 844, scale: 2 });
m = await state(mobile);
check(m.overflow <= 1, 'mobile catalogue has no horizontal overflow (' + m.overflow + 'px)');
check(m.rows === 8, 'mobile renders all eight products as cards');
const searchVisible = await mobile.evaluate(() => {
  const field = document.querySelector('.momo-toolbar-search');
  return field ? window.getComputedStyle(field).display !== 'none' : false;
});
check(searchVisible, 'mobile shows the in-page search field');
await mobile.screenshot({ path: path.join(outDir, 'momo-products-mobile-light-en.png'), fullPage: true });
await mobile.close();

await browser.close();

console.log('\nconsole errors: ' + errors.length);
errors.slice(0, 8).forEach((message) => console.log('  ! ' + message));
check(errors.length === 0, 'no console or page errors');

if (failures.length) {
  console.error('\n' + failures.length + ' check(s) failed.');
  process.exit(1);
}
console.log('All catalogue checks passed.');
