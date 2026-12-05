# Screen 8 — Settings · manual test script

Open `momo/momo-settings.html` (or **Settings** in the sidebar). Owner only.

**Expect exactly three control cards** and nothing else: no auto-lock setting, no currency
selector, no export, no extra accounts.

## A. Shop hours (control 1)

1. **Expect** Opening `07:00` and Closing `19:00` prefilled.
2. Set `08:00` / `20:00` → **Save hours** → "Shop hours saved." and the dashboard/Sell screens
   pick up the new schedule.
3. Set closing `06:00` → **Save hours** → "Opening must be earlier than closing." and nothing changes.
4. Reload: valid hours persist.

## B. Seller PIN (control 2)

5. First run (no Seller yet): fields **Seller name, Username, New PIN, Confirm PIN** and
   **Create Seller**.
6. Try PIN `0000` → "Too easy…"; `1234` → "Too easy…"; `12` → "Use 4 to 8 digits.";
   mismatched confirmation → "The PINs do not match."; username `owner` → "That username is already used."
7. Create with name `Mira`, username `mira`, PIN `1357` twice → "Seller created…".
   **Expect** the card switch to reset mode and show Mira / mira.
8. In Local Storage `momo.inventory.v1` the user has `pinHash` + `pinSalt` and **no plaintext PIN**.
9. Reset her PIN to `2468` → "Seller PIN reset…". The old PIN no longer verifies and
   `pinVersion` increased (her cached offline login is invalidated).
10. Creating a second Seller is impossible (exactly 1 Owner + 1 Seller).

## C. Owner PIN (control 3)

11. First run: **Set Owner PIN** (no current PIN needed). Use `9753`.
12. **Expect** the card to become **Change Owner PIN** with a **Current PIN** field.
13. Try current `0000` → "Current PIN is incorrect."; the PIN does not change.
14. Current `9753`, new `8642` twice → "Owner PIN saved."; the old PIN stops working.

## D. Owner-only + scope

15. In DevTools console:
    ```js
    const d = MomoData.state();
    await MomoData.saveShopHours(d, '07:00', '19:00', 'seller').catch(e => e.code); // FORBIDDEN
    ```
16. **Expect** every settings write to refuse a Seller session.
17. Confirm there are only three forms on the page (`hours`, `seller`, `owner`) and no other setting.

## E. Language, theme, mobile

18. **FR:** "Paramètres", "Heures de la boutique", "PIN du vendeur", "PIN du propriétaire",
    "Nouveau PIN", "Confirmer le PIN".
19. Moon icon → dark theme; both choices persist.
20. Under ~720 px the three cards stack in one column; no horizontal scrolling.

## F. Automated check

```
node momo/scripts/momo-shots-settings.mjs
```
All checks + screenshots (`momo/previews/momo-settings-*.png`), and the language/theme guard
`node momo/scripts/momo-shots-i18n.mjs` now covers Settings too.

Last gate: **Screen 1 — Login + role guards** (Owner → Dashboard, Seller → Sell, 5-minute auto-lock).
