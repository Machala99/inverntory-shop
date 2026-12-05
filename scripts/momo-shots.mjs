/* ==========================================================================
   momo-shots.mjs — Screen 2 checks: Today's sales/profit, shop status and
   manual override, low-stock list, quick actions, theme, language, mobile.
   Usage (from the project root):  node momo/scripts/momo-shots.mjs
   ========================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer-core';

const root = process.cwd();
const fileUrl = (name) => pathToFileURL(path.join(root, 'momo', name)).href;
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

function check(condition, message) {
  if (condition) console.log('ok   ' + message);
  else {
    console.error('FAIL ' + message);
    failures.push(message);
  }
}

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

  await page.goto(fileUrl('momo-dashboard.html'), { waitUntil: 'load' });
  await page.evaluate((nextTheme, nextLang, shouldReset) => {
    try {
      window.localStorage.setItem('momo.theme', nextTheme);
      window.localStorage.setItem('momo.lang', nextLang);
      if (shouldReset) window.localStorage.removeItem('momo.inventory.v1');
    } catch (error) {
      /* ignore */
    }
  }, theme, lang, reset);
  await page.reload({ waitUntil: 'load' });

  /* Force the schedule open so the demo is deterministic at any hour. */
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

async function dashboardState(page) {
  return page.evaluate(() => {
    const D = window.MomoData;
    const state = D.state();
    const stats = D.computeStats(state);
    const digits = (text) => (text || '').replace(/[^\d]/g, '');
    const values = Array.from(document.querySelectorAll('.momo-stat-value')).map((el) => el.textContent.trim());
    return {
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      h1: (document.querySelector('h1') || {}).textContent,
      stats: values,
      labels: Array.from(document.querySelectorAll('.momo-stat-label')).map((el) => el.textContent.trim()),
      lowRows: document.querySelectorAll('#momo-lowstock .momo-attn').length,
      expectedLow: stats.lowStock.length,
      todaySales: stats.todaySales,
      todayProfit: stats.todayProfit,
      salesDigits: digits(values[0]),
      profitDigits: digits(values[1]),
      open: D.isShopOpen(state),
      statusText: (values[2] || '').trim(),
      navItems: document.querySelectorAll('.momo-nav .momo-nav-item').length,
      quick: document.querySelectorAll('#momo-actions .momo-action').length,
      lang: document.documentElement.lang,
      theme: document.documentElement.getAttribute('data-theme')
    };
  });
}

/* ---------------------------------------------------------------- desktop */
const page = await openPage();
let m = await dashboardState(page);
check(m.overflow <= 1, 'dashboard has no horizontal overflow (' + m.overflow + 'px)');
check(m.h1.trim() === 'Dashboard', 'top bar says "Dashboard"');
check(m.stats.length === 4, 'four stat cards render');
check(m.labels.join('|').includes("Today's sales"), 'first card is Today\'s sales');
check(m.labels.join('|').includes("Today's profit"), 'second card is Today\'s profit');
check(m.salesDigits === String(m.todaySales), 'Today\'s sales matches the ledger (' + m.todaySales + ')');
check(m.profitDigits === String(m.todayProfit), 'Today\'s profit matches cost snapshots (' + m.todayProfit + ')');
check(m.lowRows === m.expectedLow, 'low-stock list shows every product at 5 or fewer (' + m.lowRows + ')');
check(m.open === true, 'shop reads OPEN inside the schedule');
check(m.statusText.toUpperCase().includes('OPEN'), 'shop status card says OPEN');
check(m.navItems === 5, 'sidebar lists the five V1 sections (' + m.navItems + ')');
check(m.quick === 5, 'quick actions expose five routes (' + m.quick + ')');
await page.screenshot({ path: path.join(outDir, 'momo-dashboard-desktop-light-en.png') });

/* manual override */
await page.click('[data-shop-toggle]');
await sleep(250);
let after = await dashboardState(page);
check(after.open === false, 'Close shop forces the shop closed');
check(after.statusText.toUpperCase().includes('CLOSED'), 'status card flips to CLOSED');
const closeHistory = await page.evaluate(() =>
  window.MomoData.state().history.some((entry) => entry.type === 'CLOSE_SHOP')
);
check(closeHistory, 'closing logs a CLOSE_SHOP history row');
await page.screenshot({ path: path.join(outDir, 'momo-dashboard-shop-closed.png') });

await page.click('[data-shop-toggle]');
await sleep(250);
after = await dashboardState(page);
check(after.open === true, 'Open shop restores selling');

/* theme + language */
await page.click('[data-theme-toggle]');
await page.click('[data-lang-btn="fr"]');
await sleep(350);
after = await dashboardState(page);
check(after.theme === 'dark' && after.lang === 'fr', 'dashboard switches to dark + French');
check(after.h1.trim() === 'Tableau de bord', 'French top bar renders');
check(after.labels.join('|').includes('Ventes du jour'), 'French stat labels render');
await page.screenshot({ path: path.join(outDir, 'momo-dashboard-desktop-dark-fr.png') });

/* navigation */
await page.click('.momo-nav-item[href="momo-products.html"]');
await sleep(400);
check(page.url().includes('momo-products.html'), 'sidebar Products link opens the catalogue');
await page.goBack({ waitUntil: 'load' });
await sleep(300);
check(page.url().includes('momo-dashboard.html'), 'browser back returns to the dashboard');

/* the Sell route is live in this gate */
await page.click('.momo-nav-item[href="momo-sell.html"]');
await sleep(400);
check(page.url().includes('momo-sell.html'), 'sidebar Sell link opens the Sell screen');
await page.goBack({ waitUntil: 'load' });
await sleep(300);
check(page.url().includes('momo-dashboard.html'), 'back returns from Sell to the dashboard');
await page.close();

/* ----------------------------------------------------------------- mobile */
const mobile = await openPage({ width: 390, height: 844, scale: 2 });
m = await dashboardState(mobile);
check(m.overflow <= 1, 'mobile dashboard has no horizontal overflow (' + m.overflow + 'px)');
const mobileNav = await mobile.evaluate(() => {
  const nav = document.querySelector('.momo-bottomnav');
  const bar = document.getElementById('momo-sidebar');
  return {
    visible: nav ? window.getComputedStyle(nav).display !== 'none' : false,
    hidden: bar ? bar.getBoundingClientRect().right <= 1 : false
  };
});
check(mobileNav.visible, 'mobile shows the bottom navigation');
check(mobileNav.hidden, 'mobile hides the sidebar off-canvas');
await mobile.screenshot({ path: path.join(outDir, 'momo-dashboard-mobile-light-en.png'), fullPage: true });
await mobile.click('[data-menu-open]');
await sleep(350);
const drawer = await mobile.evaluate(() => {
  const bar = document.getElementById('momo-sidebar');
  return bar.classList.contains('is-open') && bar.getBoundingClientRect().left >= -1;
});
check(drawer, 'hamburger opens the drawer');
await mobile.keyboard.press('Escape');
await mobile.close();

await browser.close();

console.log('\nconsole errors: ' + errors.length);
errors.slice(0, 8).forEach((message) => console.log('  ! ' + message));
check(errors.length === 0, 'no console or page errors');

if (failures.length) {
  console.error('\n' + failures.length + ' check(s) failed.');
  process.exit(1);
}
console.log('All dashboard checks passed.');
