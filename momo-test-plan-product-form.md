# Screens 5 & 6 — Add / Update Product · manual test script

Open `momo/momo-product-add.html` (or Products → Add product), or click a product
name in the catalogue for **Update Product**.

## A. Fields (spec only)

1. **Expect exactly:** Name*, Brand, Unit (Piece, Pack, Bag, Bottle, Kg, Litre, Bunch, Heap, Basket),
   Cost price, Selling price, and Opening quantity (Add) / Current stock + **+N** + Reference + New stock (Update).
2. **Expect no category, no supplier, no per-product reorder level** — those are out of V1 scope.
3. The right-hand preview updates live: label, `NAME-BRAND-001` ID, price, unit, stock badge,
   quantity, cost and margin.

## B. Validation

4. Submit an empty form → four inline errors (name, cost, price, quantity) and a red toast; you stay on the page.
5. Cost `-5`, price `12.5`, quantity `abc` → each rejected with its own message and your text kept.
6. Price `0` → "Selling price must be a whole number above 0."

## C. Duplicate merge (Add)

7. Name `  soap `, Brand `oMo`, cost `400`, price `500`, quantity `5`.
8. Preview shows **soap - Omo** (name trimmed, brand Title-cased) and **SOAP-OMO-002**.
9. Press **Create product** → "Already exists" with `9 + 5 = 14`.
10. **No, cancel** → nothing saved. Repeat and press **Yes, add** → back on the catalogue,
    Soap - Omo now has 14 units, and an `ADD_QUANTITY` row is logged.

## D. Create

11. Name `Sugar`, Brand `momo`, Unit `Bag`, cost `700`, price `900`, quantity `12`.
12. **Create product** → catalogue lists nine products, `SUGAR-MOMO-001`, brand saved as **Momo**,
    stock 12, value 10 800 FCFA, toast confirms, `ADD_PRODUCT` logged.

## E. Update

13. Open Sugar - Momo. **Expect** fields prefilled (price 900, current stock 12) and a **Delete** button.
14. Set **+N** to `5` → "New stock" shows 17. Change price to `1000`, reference `PO-9001`, **Save changes**.
15. **Expect** price 1 000, stock 17, `PRICE_CHANGE` (900 → 1000) and `ADD_QUANTITY` rows in history.
16. Rename it to `Soap` + `Omo` and save → inline "Another product already uses this name and brand.",
    nothing saved.

## F. Delete (soft)

17. Open a throwaway product → **Delete** → confirm. **Expect:** back on the catalogue, the product is
    gone from the list, it still exists in storage with `isDeleted: true`, a `DELETE` row is logged,
    and past sales/history remain.

## G. Guards

18. `momo-product-edit.html?id=does-not-exist` → "That product no longer exists." + Back to products.

## H. Language, theme, mobile

19. **FR:** "Ajouter un produit", "Nom", "Marque", "Unité", "Prix d'achat", "Prix de vente",
   "Stock initial", "Supprimer".
20. Dark theme applies to the form, selects and dialogs; reload keeps it.
21. Under ~720 px: one column, preview above the form, full-width actions, no horizontal scroll.

## I. Automated check

```
node momo/scripts/momo-shots-form.mjs
```
52 assertions + screenshots (`momo/previews/momo-form-*.png`).

Next gate: **Screen 3 — Sell** (search, quantity prompt, Confirm Sale, TODAY's sales, closed-shop block).
