# Screen 7 — History · manual test script

Open `momo/momo-history.html` (or **History** in the sidebar).

## A. Feed

1. **Expect:** the **Today** filter active, rows newest first with When (date + time in WAT),
   Type chip, User and Details. Today's rows come from the seeded sales.
2. Owner view shows a second, muted line under SALE rows with cost/profit ("Profit … · cost …").
3. **Expect no edit, delete, export or share control** anywhere — the feed is read-only.

## B. Today / All

4. Press **All** → more rows appear (older product/restock entries). The count updates
   ("Showing X of Y entries").
5. Press **Today** → only today's rows remain (WAT day).

## C. Rows

6. Click a row for an active product → **Update Product** opens for that product.
7. Back → the feed is unchanged.
8. Delete a product from Update Product, then return to History → its rows show a
   **"Product deleted"** chip; clicking them does **not** navigate and shows the same message.
   (Owner can see the row but cannot edit a deleted product.)
9. Rows for shop open/close (no product) are not clickable.

## D. Incremental loading

10. With more than 20 entries the table shows 20 and a **Load more** button; pressing it
    appends the next 20 without reloading the page.
11. With no entries at all: "No history yet". With none today: "Nothing today".

## E. Roles (data level until the Login gate)

12. In DevTools console run:
    ```js
    const d = MomoData.state();
    MomoData.sell(d, 'prd-soap', 1, d.settings.sellerName);
    MomoData.historyFor(d, 'seller', d.settings.sellerName).map(e => [e.type, 'ownerOnly' in e]);
    ```
13. **Expect:** the Seller sees only her own rows and **no `ownerOnly` key**;
    `historyFor(d, 'owner', d.settings.ownerName)` still includes the owner-only details.

## F. Language, theme, mobile

14. **FR:** "Historique", "Aujourd'hui / Tout", "Heure / Type / Utilisateur / Détails",
    type chips "Vente", "Stock ajouté", "Changement de prix", "Produit supprimé".
15. Moon icon → dark theme; both choices persist across reloads.
16. Under ~720 px the table becomes labelled cards; no horizontal scrolling.

## G. Automated check

```
node momo/scripts/momo-shots-history.mjs
```
All checks + screenshots (`momo/previews/momo-history-*.png`), and the language/theme guard
`node momo/scripts/momo-shots-i18n.mjs` now covers History too.

Next gate: **Screen 8 — Settings** (exactly three controls: shop hours, create/reset Seller PIN,
change Owner PIN).
