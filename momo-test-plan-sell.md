# Screen 3 — Sell · manual test script

Open `momo/momo-sell.html` (or **Sell** in the sidebar / the dashboard hero button).

Shop hours default to 07:00–19:00 WAT. Outside them the shop is CLOSED and selling is
blocked — use **Open shop** on the dashboard to force it open for today.

## A. Header

1. **Expect** a header card with **Today's sales** (amount + number of sales) on the left
   and the **shop status** (OPEN/CLOSED + scheduled hours) on the right.
2. Today's sales equals the sum of today's sale snapshots (WAT).

## B. Cards and search

3. **Expect** one card per active product: Name - Brand, SKU, selling price, quantity left.
   Amber for 1–5 left, red "Out of stock" at 0 (card disabled), green otherwise.
4. Type `  OMO  ` in search → only Soap - Omo (case-insensitive, trimmed, matches the brand).
5. Type `zzzz` → "No products match" with **Clear search**; press it to restore all cards.
6. Sold-out products cannot be tapped.

## C. Making a sale

7. Tap **Soap - Omo**. **Expect** a dialog: quantity **1**, total = one unit, stock left.
8. Change quantity to **3** → the total updates live to 1 500 FCFA.
9. Press **Confirm sale**. **Expect:** dialog closes, toast "Sold 3 × Soap - Omo · 1 500 FCFA",
   the card shows **6 left**, Today's sales rises by 1 500, and a `SALE` row appears in history.
10. In DevTools → Local Storage → `momo.inventory.v1`: one new `sales` row with
    `priceAtSale`, `costAtSale`, `total`, `profit`, `soldBy`; `history[0].type === "SALE"`.

## D. Validation order

11. Open a product and set quantity **0** → "Enter a whole number greater than 0.", dialog stays open.
12. Set quantity **4** on Paracetamol (3 in stock) → "Insufficient stock. Only 3 left."
13. Close the dialog with Cancel, the ✕, the backdrop, or `Esc` — nothing is saved.

## E. Closed shop

14. On the dashboard press **Close shop**, then open Sell.
15. **Expect:** red banner "Shop is closed", the status chip CLOSED, and **every card disabled**.
16. Reload: still closed. Press **Open shop** on the dashboard → cards re-enable.

## F. Language, theme, mobile

17. **FR:** "Vendre", "Ventes du jour", "Ouverte/Fermée", "Confirmer la vente", "Total",
   "Vendu 3 × Soap - Omo · 1 500 FCFA".
18. Moon icon → dark theme; reload keeps both choices.
19. Under ~560 px: single-column cards, no horizontal scrolling.

## G. Automated check

```
node momo/scripts/momo-shots-sell.mjs
```
All checks + screenshots (`momo/previews/momo-sell-*.png`), plus the language/theme guard
`node momo/scripts/momo-shots-i18n.mjs` which now covers Sell too.

Next gate: **Screen 7 — History**.
