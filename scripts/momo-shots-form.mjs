/* ==========================================================================
   momo-shots-form.mjs — Screens 5 & 6: add/update validation, duplicate merge,
   Title-case brand, NAME-BRAND-001 IDs, price/cost/restock history, delete.
   Usage (from the project root):  node momo/scripts/momo-shots-form.mjs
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

async function openPage(url, { width = 1440, height = 1000, theme = 'light', lang = 'en', reset = false, scale = 2 } = {}) {
  const page = await browser.newPage();
  await page.setViewport({ width, height, deviceScaleFactor: scale });
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push('pageerror: ' + error.message));

  await page.goto(url, { waitUntil: 'load' });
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
  await sleep(300);
  return page;
}

async function fill(page, id, value) {
  await page.click('#' + id);
  await page.keyboard.down('Control');
  await page.keyboard.press('KeyA');
  await page.keyboard.up('Control');
  await page.keyboard.press('Backspace');
  if (value !== '') await page.type('#' + id, value);
}

async function submit(page) {
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'load', timeout: 5000 }).catch(() => null),
    page.click('#momo-product-form button[type="submit"]')
  ]);
  await sleep(350);
}

async function errorCount(page) {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll('.momo-field-error')).filter((el) => el.textContent.trim()).length
  );
}

/* ------------------------------------------------------------------ add */
const add = await openPage(fileUrl('momo-product-add.html'), { reset: true });
const basics = await add.evaluate(() => ({
  overflow: document.documentElement.scrollWidth - window.innerWidth,
  h1: (document.querySelector('h1') || {}).textContent,
  fields: document.querySelectorAll('#momo-product-form .momo-input, #momo-product-form .momo-select').length,
  hasCategory: Boolean(document.getElementById('momo-f-category')),
  hasReorder: Boolean(document.getElementById('momo-f-reorder')),
  hasPreview: Boolean(document.getElementById('momo-preview'))
}));
check(basics.overflow <= 1, 'add page has no horizontal overflow');
check(basics.h1.trim() === 'Add product', 'top bar says "Add product"');
check(basics.hasPreview, 'live preview renders');
check(basics.fields === 6, 'six spec fields render (' + basics.fields + ')');
check(!basics.hasCategory && !basics.hasReorder, 'no category or reorder fields (out of V1 scope)');

await submit(add);
const emptyErrors = await errorCount(add);
check(emptyErrors === 4, 'empty submit shows four inline errors (' + emptyErrors + ')');
check(add.url().includes('momo-product-add.html'), 'empty submit stays on the add page');

await fill(add, 'momo-f-name', 'Soap');
await fill(add, 'momo-f-cost', '-5');
await fill(add, 'momo-f-price', '12.5');
await fill(add, 'momo-f-qty', 'abc');
await submit(add);
const invalid = await add.evaluate(() => ({
  cost: (document.getElementById('momo-f-cost-error') || {}).textContent || '',
  price: (document.getElementById('momo-f-price-error') || {}).textContent || '',
  qty: (document.getElementById('momo-f-qty-error') || {}).textContent || ''
}));
check(invalid.cost && invalid.price && invalid.qty,
  'negative cost, decimal price and text quantity are rejected');
await add.screenshot({ path: path.join(outDir, 'momo-form-add-errors.png') });

/* duplicate → merge prompt (seed Soap has 9 units) */
await fill(add, 'momo-f-name', '  soap ');
await fill(add, 'momo-f-brand', 'oMo');
await fill(add, 'momo-f-cost', '400');
await fill(add, 'momo-f-price', '500');
await fill(add, 'momo-f-qty', '5');
const previewLabel = await add.$eval('.momo-preview-name', (el) => el.textContent);
check(previewLabel === 'soap - Omo', 'preview trims the name and Title-cases the brand (' + previewLabel + ')');
const previewSku = await add.$eval('.momo-preview-sku', (el) => el.textContent);
check(previewSku === 'SOAP-OMO-002', 'preview predicts the next ID (SOAP-OMO-002)');

await submit(add);
const merge = await add.evaluate(() => {
  const dialog = document.getElementById('momo-merge');
  return {
    open: Boolean(dialog),
    sum: (document.querySelector('.momo-merge-sum') || {}).textContent || ''
  };
});
check(merge.open, 'duplicate Name + Brand opens the merge prompt');
check(merge.sum.includes('9') && merge.sum.includes('5') && merge.sum.includes('14'),
  'merge prompt previews 9 + 5 = 14');
await add.screenshot({ path: path.join(outDir, 'momo-form-merge.png') });

await add.click('[data-merge-no]');
await sleep(200);
check((await add.$('#momo-merge')) === null, 'No closes the merge prompt');

await submit(add);
await add.waitForSelector('#momo-merge-yes', { timeout: 3000 });
await Promise.all([
  add.waitForNavigation({ waitUntil: 'load', timeout: 5000 }).catch(() => null),
  add.click('#momo-merge-yes')
]);
await sleep(400);
const merged = await add.evaluate(() => {
  const saved = JSON.parse(window.localStorage.getItem('momo.inventory.v1') || 'null');
  const product = saved ? saved.products.find((item) => item.sku === 'SOAP-OMO-001') : null;
  return {
    url: location.href,
    qty: product ? product.qty : null,
    rows: document.querySelectorAll('#momo-products tbody tr').length,
    toast: ((document.querySelector('.momo-toast') || {}).textContent || '').replace(/\s+/g, ' ').trim()
  };
});
check(merged.url.includes('momo-products.html'), 'Yes returns to the catalogue');
check(merged.qty === 14, 'merge is additive (9 + 5 = ' + merged.qty + ')');
check(merged.rows === 8, 'catalogue still lists eight products');
check(merged.toast.length > 0, 'catalogue shows the merge toast');
await add.close();

/* --------------------------------------------------------- create a product */
const create = await openPage(fileUrl('momo-product-add.html'));
await fill(create, 'momo-f-name', 'Sugar');
await fill(create, 'momo-f-brand', 'momo');
await create.select('#momo-f-unit', 'bag');
await fill(create, 'momo-f-cost', '700');
await fill(create, 'momo-f-price', '900');
await fill(create, 'momo-f-qty', '12');
const newPreview = await create.evaluate(() => ({
  label: document.querySelector('.momo-preview-name').textContent,
  sku: document.querySelector('.momo-preview-sku').textContent
}));
check(newPreview.label === 'Sugar - Momo', 'Title-case brand renders "Sugar - Momo"');
check(newPreview.sku === 'SUGAR-MOMO-001', 'new ID follows NAME-BRAND-001 (' + newPreview.sku + ')');
await create.screenshot({ path: path.join(outDir, 'momo-form-add-filled.png') });

await submit(create);
const created = await create.evaluate(() => {
  const saved = JSON.parse(window.localStorage.getItem('momo.inventory.v1') || 'null');
  const product = saved ? saved.products.find((item) => item.sku === 'SUGAR-MOMO-001') : null;
  return {
    url: location.href,
    product: product ? {
      id: product.id, name: product.name, brand: product.brand, sku: product.sku,
      qty: product.qty, price: product.price, cost: product.cost, unit: product.unit
    } : null,
    rows: document.querySelectorAll('#momo-products tbody tr').length,
    addRows: saved ? saved.history.filter((entry) => entry.type === 'ADD_PRODUCT').length : 0
  };
});
check(created.url.includes('momo-products.html'), 'creating a product returns to the catalogue');
check(created.rows === 9, 'catalogue now lists nine products');
check(created.product && created.product.brand === 'Momo', 'brand is Title-cased on save');
check(created.product && created.product.qty === 12 && created.product.price === 900,
  'price and opening quantity saved');
check(created.product && created.product.unit === 'bag', 'unit saved');
check(created.addRows >= 1, 'creation writes an ADD_PRODUCT history row');
const sugarId = created.product ? created.product.id : '';

/* ------------------------------------------------------------- edit product */
const edit = await openPage(fileUrl('momo-product-edit.html') + '?id=' + encodeURIComponent(sugarId));
const prefill = await edit.evaluate(() => ({
  h1: (document.querySelector('h1') || {}).textContent,
  name: (document.getElementById('momo-f-name') || {}).value,
  brand: (document.getElementById('momo-f-brand') || {}).value,
  price: (document.getElementById('momo-f-price') || {}).value,
  current: (document.getElementById('momo-f-current') || {}).value,
  sku: (document.querySelector('.momo-preview-sku') || {}).textContent,
  hasDelete: Boolean(document.querySelector('[data-delete]'))
}));
check(prefill.h1.trim() === 'Edit product', 'edit page top bar says "Edit product"');
check(prefill.name === 'Sugar' && prefill.brand === 'Momo', 'edit form is filled from the product');
check(prefill.price === '900' && prefill.current === '12', 'price and current stock are prefilled');
check(prefill.sku === 'SUGAR-MOMO-001', 'edit keeps the existing ID');
check(prefill.hasDelete, 'update screen offers Delete');
await edit.screenshot({ path: path.join(outDir, 'momo-form-edit-light-en.png') });

/* duplicate name in edit mode is blocked inline */
await fill(edit, 'momo-f-name', 'Soap');
await fill(edit, 'momo-f-brand', 'Omo');
await submit(edit);
const editDuplicate = await edit.evaluate(() => ({
  url: location.href,
  error: (document.getElementById('momo-f-name-error') || {}).textContent || ''
}));
check(editDuplicate.error.toLowerCase().includes('already'), 'editing into a duplicate shows an inline error');
check(editDuplicate.url.includes('momo-product-edit.html'), 'duplicate edit stays on the form');

/* real edits: price + additive restock */
await fill(edit, 'momo-f-name', 'Sugar');
await fill(edit, 'momo-f-brand', 'momo');
await fill(edit, 'momo-f-price', '1000');
await fill(edit, 'momo-f-addqty', '5');
await fill(edit, 'momo-f-ref', 'PO-9001');
const newStockField = await edit.$eval('#momo-f-new', (el) => el.value);
check(newStockField === '17', 'new stock field previews 12 + 5 = 17');
await submit(edit);

const edited = await edit.evaluate(() => {
  const saved = JSON.parse(window.localStorage.getItem('momo.inventory.v1') || 'null');
  const product = saved ? saved.products.find((item) => item.sku === 'SUGAR-MOMO-001') : null;
  const productId = product ? product.id : '';
  return {
    url: location.href,
    price: product ? product.price : null,
    qty: product ? product.qty : null,
    priceRows: saved ? saved.history.filter(
      (entry) => entry.type === 'PRICE_CHANGE' && entry.productId === productId
    ).length : 0,
    qtyRows: saved ? saved.history.filter(
      (entry) => entry.type === 'ADD_QUANTITY' && entry.productId === productId
    ).length : 0
  };
});
check(edited.url.includes('momo-products.html'), 'saving an edit returns to the catalogue');
check(edited.price === 1000, 'edited price saved (' + edited.price + ')');
check(edited.qty === 17, 'additive restock saved (12 + 5 = ' + edited.qty + ')');
check(edited.priceRows >= 1, 'price change writes a PRICE_CHANGE row');
check(edited.qtyRows >= 1, 'restock writes an ADD_QUANTITY row');

/* ------------------------------------------------------------- delete product */
const remove = await openPage(fileUrl('momo-product-edit.html') + '?id=' + encodeURIComponent(sugarId));
await remove.click('[data-delete]');
await remove.waitForSelector('#momo-delete', { timeout: 3000 });
await Promise.all([
  remove.waitForNavigation({ waitUntil: 'load', timeout: 5000 }).catch(() => null),
  remove.click('#momo-delete-yes')
]);
await sleep(400);
const deleted = await remove.evaluate(() => {
  const saved = JSON.parse(window.localStorage.getItem('momo.inventory.v1') || 'null');
  const product = saved ? saved.products.find((item) => item.sku === 'SUGAR-MOMO-001') : null;
  return {
    url: location.href,
    isDeleted: product ? product.isDeleted : null,
    rows: document.querySelectorAll('#momo-products tbody tr').length,
    deleteRows: saved ? saved.history.filter((entry) => entry.type === 'DELETE').length : 0,
    toast: ((document.querySelector('.momo-toast') || {}).textContent || '').replace(/\s+/g, ' ').trim()
  };
});
check(deleted.url.includes('momo-products.html'), 'deleting returns to the catalogue');
check(deleted.isDeleted === true, 'product is soft-deleted, not removed');
check(deleted.rows === 8, 'catalogue hides the deleted product');
check(deleted.deleteRows >= 1, 'delete writes a DELETE history row');
check(deleted.toast.toLowerCase().includes('deleted'), 'catalogue shows the delete toast');
await remove.close();

/* not found */
const missing = await openPage(fileUrl('momo-product-edit.html') + '?id=does-not-exist');
const notFound = await missing.evaluate(() => ({
  text: (document.getElementById('momo-form-host') || {}).innerText || '',
  hasForm: Boolean(document.getElementById('momo-product-form'))
}));
check(!notFound.hasForm, 'missing product shows no form');
check(notFound.text.toLowerCase().includes('no longer exists'), 'missing product explains the problem');
await missing.close();

/* ----------------------------------------------------- theme / language / mobile */
const fr = await openPage(fileUrl('momo-product-add.html'), { theme: 'dark', lang: 'fr' });
const frState = await fr.evaluate(() => ({
  overflow: document.documentElement.scrollWidth - window.innerWidth,
  h1: (document.querySelector('h1') || {}).textContent,
  nameLabel: (document.querySelector('label[for="momo-f-name"]') || {}).textContent || '',
  lang: document.documentElement.lang,
  theme: document.documentElement.getAttribute('data-theme')
}));
check(frState.theme === 'dark' && frState.lang === 'fr', 'form opens dark + French');
check(frState.h1.trim() === 'Ajouter un produit', 'French form title renders');
check(frState.nameLabel.trim().startsWith('Nom'), 'French field labels render');
check(frState.overflow <= 1, 'dark FR form has no horizontal overflow');
await fr.screenshot({ path: path.join(outDir, 'momo-form-add-dark-fr.png') });
await fr.close();

const mobile = await openPage(fileUrl('momo-product-add.html'), {
  width: 390, height: 844, scale: 2
});
const mobileState = await mobile.evaluate(() => ({
  overflow: document.documentElement.scrollWidth - window.innerWidth,
  columns: getComputedStyle(document.querySelector('.momo-form-layout')).gridTemplateColumns,
  previewFirst: document.querySelector('.momo-preview-card').getBoundingClientRect().top <
    document.querySelector('#momo-product-form').getBoundingClientRect().top
}));
check(mobileState.overflow <= 1, 'mobile form has no horizontal overflow');
check(mobileState.columns.split(' ').length === 1, 'mobile stacks the form in one column');
check(mobileState.previewFirst, 'mobile shows the preview above the form');
await mobile.screenshot({ path: path.join(outDir, 'momo-form-add-mobile-light-en.png'), fullPage: true });
await mobile.close();

await browser.close();

console.log('\nconsole errors: ' + errors.length);
errors.slice(0, 8).forEach((message) => console.log('  ! ' + message));
check(errors.length === 0, 'no console or page errors');

if (failures.length) {
  console.error('\n' + failures.length + ' check(s) failed.');
  process.exit(1);
}
console.log('All product-form checks passed.');
