# Screen 2 — Owner Dashboard · manual test script

Open `momo/momo-dashboard.html`.

The shop follows its schedule (07:00–19:00 WAT by default). If it is OPEN/CLOSED
outside those hours, use the **Open shop / Close shop** button in the Shop status card —
that is the spec's manual override for today.

## A. Cards

1. **Expect four cards:** Today's sales · Today's profit · Shop status · Low stock.
2. Today's sales shows the sum of today's sales (WAT) and how many sales were made.
3. Today's profit shows `(selling price at sale − cost at sale) × quantity`, so changing a
   cost later never rewrites yesterday's profit.
4. Shop status shows **OPEN** or **CLOSED** with the scheduled hours.
5. Low stock counts active products at **5 units or fewer** and says how many are out of stock.

## B. Low-stock list

6. **Expect every active product at ≤ 5 units**, lowest first, each with a red "Out" or amber
   "Low" badge, its quantity, and an **Update** link.
7. Update opens Screen 6 for that product.
8. If nothing is low: "All products are well-stocked" / "No product is at 5 units or fewer."

## C. Shop status + override

9. Press **Close shop**. **Expect:** the status card flips to CLOSED, the stat card follows,
   a toast confirms it, and a `CLOSE_SHOP` row is appended to history.
10. Press **Open shop**. **Expect:** OPEN again and an `OPEN_SHOP` history row.
11. Reload: the override persists for today; at 00:00 WAT it expires automatically.

## D. Navigation

12. Sidebar lists exactly the five V1 sections: **Dashboard, Sell, Products, History, Settings**.
13. **Sell**, **History** and **Settings** open their screens; the remaining gate is **Login**
    (Screen 1).
14. **Products** opens the catalogue; browser Back returns.
15. Quick actions repeat the same five routes, plus **Add product**.
16. Press the bell: "You are all caught up."

## E. Language, theme, mobile

17. Click **FR**: "Tableau de bord", "Ventes du jour", "Bénéfice du jour", "Statut de la boutique",
   "Stock faible" — and the page title changes.
18. Click the moon icon: everything switches to dark; reload keeps it.
19. Narrow to ~390 px: sidebar hidden, bottom nav visible, cards stack, no horizontal scroll.

## F. Automated check

```
node momo/scripts/momo-shots.mjs
```
25 assertions + screenshots in `momo/previews/`.

**Reply "Gate passed"** and the next gate is **Screen 3 — Sell**.
