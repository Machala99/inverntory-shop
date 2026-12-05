/* ==========================================================================
   momo-shots-i18n.mjs â€” guard: every page must render in French AND English,
   in light AND dark, with no untranslated keys and no missing dictionary
   entries. Run:  node momo/scripts/momo-shots-i18n.mjs
   ========================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer-core';

const root = process.cwd();
const fileUrl = (name) => pathToFileURL(path.join(root, 'momo', name)).href;
const specUrl = (file) => {
  const parts = file.split('?');
  return fileUrl(parts[0]) + (parts[1] ? '?' + parts[1] : '');
};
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

const PAGES = [
  { file: 'momo-dashboard.html', id: 'dashboard', fr: 'Tableau de bord', en: 'Dashboard' },
  { file: 'momo-sell.html', id: 'sell', fr: 'Vendre', en: 'Sell' },
  { file: 'momo-products.html', id: 'products', fr: 'Produits', en: 'Products' },
  { file: 'momo-history.html', id: 'history', fr: 'Historique', en: 'History' },
  { file: 'momo-settings.html', id: 'settings', fr: 'Paramètres', en: 'Settings' },
  { file: 'momo-product-add.html', id: 'product-add', fr: 'Ajouter un produit', en: 'Add product' },
  {
    file: 'momo-product-edit.html?id=prd-soap', id: 'product-edit',
    fr: 'Modifier le produit', en: 'Edit product'
  }
];

const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  args: ['--allow-file-access-from-files', '--hide-scrollbars', '--font-render-hinting=none']
});

async function open(page, url, lang, theme) {
  await page.goto(url, { waitUntil: 'load' });
  await page.evaluate((nextLang, nextTheme) => {
    try {
      window.localStorage.setItem('momo.lang', nextLang);
      window.localStorage.setItem('momo.theme', nextTheme);
    } catch (error) {
      /* ignore */
    }
  }, lang, theme);
  await page.reload({ waitUntil: 'load' });
  await sleep(300);
}

function luminance(rgb) {
  const parts = (rgb.match(/\d+(\.\d+)?/g) || ['0', '0', '0']).slice(0, 3).map(Number);
  const chan = parts.map((value) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * chan[0] + 0.7152 * chan[1] + 0.0722 * chan[2];
}

async function audit(page) {
  return page.evaluate(() => {
    const keyPattern = /^[a-z][a-zA-Z0-9]*(\.[a-zA-Z0-9]+)+$/;
    const leaks = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const text = walker.currentNode.nodeValue.trim();
      if (!text || text.length > 60) continue;
      if (keyPattern.test(text)) leaks.push(text);
    }
    const untranslated = Array.from(document.querySelectorAll('[data-i18n]'))
      .filter((el) => el.textContent.trim() === el.getAttribute('data-i18n'))
      .map((el) => el.getAttribute('data-i18n'));

    const bodyBg = getComputedStyle(document.body).backgroundColor;
    const card = document.querySelector('.momo-card, .momo-stat, .momo-hero');
    const cardBg = card ? getComputedStyle(card).backgroundColor : bodyBg;
    const cardColor = card ? getComputedStyle(card).color : getComputedStyle(document.body).color;

    return {
      lang: document.documentElement.lang,
      theme: document.documentElement.getAttribute('data-theme'),
      h1: (document.querySelector('h1') || {}).textContent || '',
      leaks: Array.from(new Set(leaks)).slice(0, 6),
      untranslated: Array.from(new Set(untranslated)).slice(0, 6),
      missingFr: Object.keys(window.MOMO_EN || {}).filter((key) => !(key in (window.MOMO_FR || {}))),
      missingEn: Object.keys(window.MOMO_FR || {}).filter((key) => !(key in (window.MOMO_EN || {}))),
      bodyBg,
      cardBg,
      cardColor,
      overflow: document.documentElement.scrollWidth - window.innerWidth
    };
  });
}

/* one page instance per file, reused for light/dark + EN/FR */
for (const spec of PAGES) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 2 });
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(spec.id + ': ' + message.text());
  });
  page.on('pageerror', (error) => errors.push(spec.id + ': ' + error.message));

  /* English, light */
  await open(page, specUrl(spec.file), 'en', 'light');
  let a = await audit(page);
  check(a.lang === 'en', spec.id + ': English sets <html lang="en">');
  check(a.theme === 'light', spec.id + ': light theme applies');
  check(a.leaks.length === 0,
    spec.id + ': no untranslated keys in English (' + a.leaks.join(', ') + ')');
  check(a.missingFr.length === 0 && a.missingEn.length === 0,
    spec.id + ': FR/EN dictionaries have identical keys');

  /* French, dark */
  await open(page, specUrl(spec.file), 'fr', 'dark');
  a = await audit(page);
  check(a.lang === 'fr', spec.id + ': French sets <html lang="fr">');
  check(a.theme === 'dark', spec.id + ': dark theme persists');
  check(a.h1.trim() === spec.fr,
    spec.id + ': French heading is "' + spec.fr + '" (' + a.h1.trim() + ')');
  check(a.leaks.length === 0, spec.id + ': no untranslated keys in French (' + a.leaks.join(', ') + ')');
  check(a.untranslated.length === 0,
    spec.id + ': every data-i18n node is translated (' + a.untranslated.join(', ') + ')');
  check(a.missingFr.length === 0 && a.missingEn.length === 0,
    spec.id + ': dictionaries still match after switching');
  check(luminance(a.bodyBg) < 0.2, spec.id + ': dark background is genuinely dark (' + a.bodyBg + ')');
  check(luminance(a.cardColor) > 0.35, spec.id + ': dark text is light enough (' + a.cardColor + ')');
  check(a.overflow <= 1, spec.id + ': no horizontal overflow in dark FR');

  await page.screenshot({
    path: path.join(outDir, 'momo-i18n-' + spec.id + '-dark-fr.png'),
    fullPage: spec.id === 'dashboard' || spec.id === 'products'
  });

  if (spec.id === 'dashboard') {
    await page.setViewport({ width: 1200, height: 820, deviceScaleFactor: 1 });
    await sleep(200);
    await page.screenshot({
      path: path.join(outDir, 'momo-i18n-dashboard-dark-fr-compact.png')
    });
    await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 2 });
  }

  /* back to English, light (round trip) */
  await open(page, specUrl(spec.file), 'en', 'light');
  a = await audit(page);
  check(a.lang === 'en' && a.theme === 'light', spec.id + ': round-trips back to English + light');
  check(a.h1.trim() === spec.en, spec.id + ': English heading restored');
  await page.close();
}

await browser.close();

console.log('\nconsole errors: ' + errors.length);
errors.slice(0, 8).forEach((message) => console.log('  ! ' + message));
check(errors.length === 0, 'no console or page errors');

if (failures.length) {
  console.error('\n' + failures.length + ' check(s) failed.');
  process.exit(1);
}
console.log('All language + theme checks passed.');

