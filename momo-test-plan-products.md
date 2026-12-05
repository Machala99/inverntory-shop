# Screen 4 — Products List · manual test script

Open `momo/momo-products.html` (or Products in the sidebar).

## A. Catalogue

1. **Expect** the active products sorted A–Z with: Name - Brand, SKU, **Unit**, Cost,
   Selling price, Quantity left, Stock value.
2. Stock badges: green **In stock** above 5, amber **Low** at 1–5, red **Out** at 0.
3. Summary chips: number of products, units in stock, stock cost, and the fixed threshold note
   ("Low stock at 5 or fewer").
4. **Expect no category filters, no sorting menu and no restock button** — they are not in V1;
   restocking lives inside Update Product.

## B. Search

5. Type `omo` → only **Soap - Omo** remains; the count reads "Showing 1 of 8 products".
6. Type `bag` → only products whose unit is Bag (Detergent - Sunlight).
7. Type `zzzz` → "No products match" with a **Clear search** button; press it and all rows return.
8. Narrow under 720 px: the same search field sits at the top of the toolbar.

## C. Rows

9. Click a product name → **Update Product** opens for that item, prefilled.
10. Go back: the list is unchanged.
11. Soft-deleted products never appear (delete one from Update Product to check).

## D. Language, theme, mobile

12. **FR:** "Produits", "Tous les produits", "Unité", "Achat", "Vente", "Stock", "Valeur du stock",
   "En stock / Faible / Rupture".
13. Moon icon: dark theme; reload keeps it.
14. Under ~720 px the table becomes labelled cards; no horizontal scrolling.

## E. Automated check

```
node momo/scripts/momo-shots-products.mjs
```
17 assertions + screenshots (`momo/previews/momo-products-*.png`).

Next gate after this one: **Screen 3 — Sell**.
