# Momo Stores — Shop Management System V1 (offline UI)

A static, offline UI for the app described in `__Consolidated_Specification.pdf`
and the Codex prompt pack. **Only the V1 scope is implemented**: the 8 screens,
1 Owner + 1 Seller, whole-integer FCFA, WAT day rules, fixed low-stock threshold
of 5, additive restock, soft delete, immutable history.

**Stock Movements, Suppliers, Purchase Orders, Reports, categories and per-product
reorder levels were removed** — they are not in the spec ("no extra fields",
"no screens beyond the 8", "no exports/reports").

Every file contains `momo` in its name.

---

## The 8 V1 screens (spec) and their status

| # | Screen | File | Status |
|---|---|---|---|
| 1 | Login | *(next gate)* | not built |
| 2 | Owner Dashboard | `momo-dashboard.html` | built |
| 3 | Sell | `momo-sell.html` | built |
| 4 | Products List | `momo-products.html` | built |
| 5 | Add Product | `momo-product-add.html` | built |
| 6 | Update Product | `momo-product-edit.html?id=…` | built |
| 7 | History | `momo-history.html` | built |
| 8 | Settings | `momo-settings.html` | built |

Not built yet because it is its own gate: **Login + role guards** (Screen 1). Until
then the sidebar has no Login entry.

## What the finished screens do

**Owner Dashboard (Screen 2)**
- Today's Sales and Today's Profit, computed over 00:00–23:59 WAT from immutable sale snapshots.
- Shop status OPEN/CLOSED with a manual override for today (FORCE_OPEN / FORCE_CLOSED),
  resetting at 00:00 WAT, logging `OPEN_SHOP` / `CLOSE_SHOP`.
- Low-stock list of active products at 5 units or fewer (red), with the "well-stocked" empty state.
- Direct navigation to Sell, Add Product, Products List, History and Settings.

**Sell (Screen 3)**
- Header with **Today's Sales** and the **Shop Status** (schedule + manual override).
- Instant, case-insensitive, trimmed search by **name or brand**.
- Product cards with Name - Brand, selling price and quantity left (amber at 1–5, red out of stock, disabled at 0 or while closed).
- Tap a card → quantity prompt **defaulting to 1**, live total, **Confirm Sale**.
- Strict order: shop OPEN → quantity whole and > 0 → stock available ("Insufficient stock. Only X left.").
- On success: stock decrements, a sale row is written with price/cost snapshots, `SALE` is logged, Today's Sales updates and a toast confirms it.

**Products List (Screen 4)**
- Instant, case-insensitive trimmed search by name, brand, SKU or unit.
- Name - Brand, unit, cost, selling price, quantity left with red low/out badges, stock value.
- Tapping a product name opens Update Product; the Add button sits in the hero/top bar.

**Add Product (Screen 5)**
- Name, Brand (Title-cased), Unit (9 options), Cost (≥ 0), Selling price (> 0), Initial quantity (≥ 0).
- Duplicate Name + Brand (any casing/spacing) blocks creation and asks
  “Already exists. Add X to existing Y? New will be X+Y.” — Yes merges additively, No aborts.
- IDs are `NAME-BRAND-001`, incremented past soft-deleted IDs (`SOAP-OMO-002`).

**Update Product (Screen 6)**
- Owner edits cost/selling price, adds stock with `+N` (additive only), and can soft-delete.
- Price/cost/restock write `PRICE_CHANGE`, `COST_CHANGE`, `ADD_QUANTITY`; delete writes `DELETE`.
- Editing into another product's Name + Brand is blocked inline.

**History (Screen 7)**
- Read-only audit feed, newest first, times in WAT, with a **Today / All** filter.
- Owner sees every row plus an owner-only detail line (cost/profit); Seller rows are limited
  to her own actions with those details stripped (`MomoData.historyFor`).
- Rows for active products open Update Product; soft-deleted products show
  "Product deleted" and do not navigate.
- Incremental loading (20 per page with **Load more**); empty states for "No history yet"
  and "Nothing today".
- No edit, delete, export or share control anywhere.

**Settings (Screen 8) — exactly three controls**
- **Shop hours:** opening/closing in WAT, opening must be earlier than closing, overnight rejected.
- **Seller PIN:** creates the Seller (name, username, PIN + confirmation) or resets her PIN;
  exactly 1 Owner + 1 Seller, and a reset bumps `pinVersion` so her cached login is invalidated.
- **Owner PIN:** set on first use, then change with the current PIN.
- PIN rules: 4–8 digits, no repeated digits, no straight sequence. PINs are hashed with
  PBKDF2-SHA256 + a per-user salt (120 000 iterations) and never stored or displayed in plain text.
- Every write is Owner-only in the data layer (`FORBIDDEN` for a Seller session).
- Nothing else: no auto-lock setting, currency selector, export or extra accounts.

## Data model (matches the spec's 5 tables)

```
settings  { store, ownerName, sellerName, openingTime, closingTime,
            manualOverride, overrideDate, autoLockMinutes }        ← shop_settings
users     { id, name, role: OWNER|SELLER, username, pinHash, pinSalt,
            pinIterations, pinVersion, isActive, createdAt }       ← 1 Owner + 1 Seller
products  { id, name, brand, unit, sku, cost, price, qty, isDeleted, dateAdded, updatedAt }
sales     { id, at, productId, productName, qty, priceAtSale, costAtSale, total, profit, soldBy }
history   { id, at, type, productId, userName, details, ownerOnly }   ← append-only audit
```

Money is whole-integer FCFA; timestamps are UTC ISO and rendered in WAT
(`Africa/Douala`); "Today" is the WAT calendar day.

Storage key: `momo.inventory.v1` (delete it, or call `MomoData.reset()`, to reseed).

## Files

```
momo/
  momo-dashboard.html          Screen 2
  momo-sell.html               Screen 3
  momo-products.html           Screen 4
  momo-product-add.html        Screen 5
  momo-product-edit.html       Screen 6 (?id=…)
  momo-history.html            Screen 7
  momo-settings.html           Screen 8
  assets/
    momo-theme.css             tokens, light + dark
    momo-layout.css            shell, sidebar, top bar, breakpoints, bottom nav
    momo-components.css        buttons, chips, cards, table, modal, toasts
    momo-dashboard.css         shop status + quick actions
    momo-sell.css              sell header, product grid, sale dialog
    momo-products.css          catalogue toolbar + rows
    momo-history.css           history filter bar + detail lines
    momo-settings.css          three-control settings grid
    momo-product-form.css      form layout, preview, merge summary
    momo-i18n.js               EN/FR state, t(), Intl money/date in WAT
    momo-en.js  momo-fr.js     dictionaries
    momo-data.js               data model, shop hours, sell/restock/add/update/delete, history
    momo-shell.js              shared sidebar/top bar/nav, theme, language, toasts, routes
    momo-app.js                dashboard renderers
    momo-sell-app.js           sell header, grid, sale dialog
    momo-products-app.js       catalogue renderers + search
    momo-history-app.js        read-only audit feed, filters, paging
    momo-settings-app.js       three controls, PIN hashing, owner guards
    momo-product-form-app.js   add/update form, validation, merge, delete
  scripts/
    momo-shots.mjs             dashboard checks + screenshots
    momo-shots-sell.mjs        sell checks + screenshots
    momo-shots-products.mjs    catalogue checks + screenshots
    momo-shots-history.mjs     history checks + screenshots
    momo-shots-settings.mjs    settings checks + screenshots
    momo-shots-form.mjs        add/update checks + screenshots
    momo-shots-i18n.mjs        EN/FR + light/dark guard for every page
  momo-test-plan*.md           manual test scripts per gate
  previews/                    generated screenshots
```

## Run it

- Open `momo/momo-dashboard.html` (double-click; no server needed).
- Language: **EN / FR** in the top bar (persisted in `momo.lang`).
- Theme: **moon / sun** icon in the top bar (persisted in `momo.theme`, applied before first paint).
- Checks: `node momo/scripts/momo-shots.mjs`, `…-sell.mjs`, `…-products.mjs`, `…-form.mjs`,
  `…-history.mjs`, `…-settings.mjs` and `…-i18n.mjs` (language + theme guard), from the project root.

## Deliberately out of reach in a static demo

The spec's backend requirements (Supabase RLS, RPCs, Dexie outbox, PWA install,
role enforcement server-side, deployment) need a server and are not implemented.
The UI, business rules, validation, snapshot pricing and audit trail are.
