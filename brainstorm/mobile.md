# Mobile UI/UX review — stdynt (under 1000px)

The phone shell is already unusually deliberate; the weak spots cluster in the sheet/menu lifecycle, not the layout.
Two are correctness bugs: the sheet's focus lands after the tap gesture (iOS keyboard), and Android back changes the route under an open dialog.
Two break the 48px rule: the row long-press menu (~34px items) and the account row actions (40px trigger, ~34px items).
Menus are the thin layer: the FAB's three actions have no dismiss, focus or backdrop handling, and can open behind the consent card.
The best returns are cheap: 8 of the 13 items are S effort, and none requires rethinking the five-tab bottom navigation.

## Ranked improvements

### 1. Open the keyboard when the expense sheet opens (iOS)
**Now:** `openSheet` calls `showModal()` (`src/App.jsx:1617`) and only focuses the amount field inside a later `requestAnimationFrame` (`src/App.jsx:1646-1647`). iOS Safari opens the keyboard only for `focus()` called inside the tap gesture, so the most-used action needs a second tap and the sheet arrives without a keyboard. That breaks the “save stays above the keyboard” assumption in `UX.md:12`.
**Change:** fill the form and call `amountInputRef.current.focus()` synchronously in the same task as `showModal()`, before returning from the click handler; keep the `rAF` only for scrolling the chosen account chip into view. If `preventScroll` is needed, pass it and let the sheet's own scroll handle reveal.
**Effort:** S.
**Risk/trade-off:** a synchronous scroll can nudge the page behind the sheet on older Android; test the sheet's internal scroll rather than `window.scrollY`.

### 2. Bring every action menu up to 48px
**Now:** the mobile long-press menu's items are `padding: 0.5rem 0.625rem` with no `min-height` (`src/index.css:1173-1182`), about 34px tall. The account row trigger is 40px (`src/index.css:2724-2732`) and its menu items are also ~34px (`src/index.css:2778-2789`). `DESIGN.md:143` and `UX.md:9` say every control is at least 48px.
**Change:** add `min-height: 3rem; align-items: center;` (with `display: flex` for the account items) to `.row-menu button`, `.acct-menu button`, and make `.acct-actions-btn` `3rem` square. Grow the popover padding rather than shrinking the rows.
**Effort:** S.
**Risk/trade-off:** each menu gets ~55px taller, so on a short phone the account menu can hit the viewport edge. Fix it with item 9 in the same pass.

### 3. Let the phone's back gesture close the open sheet
**Now:** sheets are `<dialog>`s (`src/App.jsx:6018`, `6226`), but opening one pushes no history entry and the `popstate` handler only deals with leaving Settings (`src/App.jsx:1056-1066`). On Android, Back therefore changes the hash route under the still-open dialog. `UX.md:27` already claims Back works “including a popstate handler for the sheet”.
**Change:** `history.pushState({ sheet: 'expense' })` on open, and add a `popstate` branch that calls `closeSheet()` / `closeAddSheet()` when a dialog is open. Have the close buttons call `history.back()` when their entry is current, with a guard so the X and Back don't both fire.
**Effort:** M.
**Risk/trade-off:** history bookkeeping can desync with the Settings/Back logic and with repeated open/close; cover the `?log=1` launch path (`src/App.jsx:1093-1097`) and the confirm slips too.

### 4. Pin the Add button in the add sheets too
**Now:** the expense, transfer, goal and intro sheets use `.sheet-foot` (`src/App.jsx:6218`, `6431`, `6449`, `6484`), but the account, subscription and loan add sheets end with a plain inline `<button type="submit" className="btn ink">Add</button>` (`src/App.jsx:6269`, `6326`, `6383`). Those forms scroll, so on a phone the primary action starts below the fold and can sit under the keyboard, against the pinned-footer rule in `UX.md:12` and `DESIGN.md:116`.
**Change:** wrap each add sheet's submit in the same `.sheet-foot`; the wrapping `.add-form` already stretches, so the button becomes a full-width footer action like Log expense.
**Effort:** S.
**Risk/trade-off:** `.sheet-foot` uses negative margins tuned to `.sheet-body`; verify the two-column field rows in the subscription and loan forms keep their rhythm at 360px.

### 5. Lift the sheet above the keyboard at every phone width
**Now:** the `--kb` lift (and the bottom-corner change) is gated to `@media (width <= 639px)` (`src/deferred.css:2552-2556`). A landscape phone is 640–999px wide; there the sheet is a centred dialog (`DESIGN.md:123`) and the sticky footer is not lifted, so the keyboard covers it. `UX.md:12` says the save never scrolls under the keyboard.
**Change:** apply the same `margin-bottom: var(--kb, 0)` rule under `(width <= 999px) and (height <= 520px) and (orientation: landscape)` — the query the compact nav already uses (`src/deferred.css:1748`) — or, more simply, for any touch viewport under 1000px.
**Effort:** S.
**Risk/trade-off:** a hardware keyboard reports `--kb: 0` and is unaffected; check the centred dialog doesn't jump while the keyboard animates open.

### 6. Make the FAB add menu dismiss like a menu
**Now:** `fabOpen` is only reset on view change (`src/App.jsx:782`). The three actions (`src/App.jsx:3569-3624`) float over the page with no scrim (`src/index.css:3095-3102`), no outside-pointerdown or Escape close, no initial focus, and no focus return to the FAB. The page underneath stays tappable, so a stray tap can activate a row behind the menu.
**Change:** while open, listen for `pointerdown` outside `.fab-actions` / `.fab` and for Escape; focus the first `.fab-action`; return focus to the FAB on close; and add a transparent full-screen backdrop (or `inert` on `.main`) so taps can't reach the page. The `subMenuId` effect (`src/App.jsx:789-802`) is the pattern to copy.
**Effort:** S.
**Risk/trade-off:** the FAB lives inside `.rail`; make sure the backdrop does not cover the FAB itself or its close state.

### 7. Make the phone nav order match the DOM order
**Now:** the DOM order is Today, Categories, Subs, Loans, Accounts (`src/App.jsx:329-335`, `src/Shell.jsx:52-71`), but at ≤999px CSS `order` redraws it as Categories, Subs, Today, Loans, Accounts (`src/deferred.css:1642-1658`). Screen-reader browse order and Tab order therefore disagree with what is drawn — a WCAG 1.3.2 / 2.4.3 problem — and `aria-keyshortcuts` follows the DOM, not the visible slots.
**Change:** either compute the phone order in JS and render the links in that order under 1000px (keeping the desktop rail order separately), or apply the same `order` to the desktop rail so the DOM is never contradicted. The JS option is more code but removes the mismatch.
**Effort:** M.
**Risk/trade-off:** changing DOM order also reorders the desktop rail unless scoped; keep the number-key handler (`src/App.jsx:1144-1147`) and `aria-keyshortcuts` mapped to the same order as the DOM.

### 8. Give both sheets an accessible name
**Now:** the `sheetRef` and `addSheetRef` dialogs have no `aria-labelledby`, and their `<h2>` headings have no `id` (`src/App.jsx:6018-6048`, `6226-6240`). A screen reader announces “dialog” with no title.
**Change:** add `id="expense-sheet-title"` / `id="add-sheet-title"` and `aria-labelledby` on each `<dialog>`; do the same for the intro dialog's existing `intro-title` (`src/App.jsx:6468-6470`).
**Effort:** S.
**Risk/trade-off:** none; the headings are already the only title.

### 9. Position the row menu from measured size, not 188/150
**Now:** `openRowMenu` hard-codes a 188px width and 150px height (`src/App.jsx:1964-1970`). A 360px screen, larger text or a longer translated label can push the menu off the right edge or under the home indicator, and the flip test is wrong as soon as the menu's content changes.
**Change:** render the menu hidden, measure it with `getBoundingClientRect()` in `useLayoutEffect`, then clamp `left` to `env(safe-area-inset-left/right)` and `top` to the `visualViewport` minus the measured height. Store only the anchor rect in state.
**Effort:** M.
**Risk/trade-off:** one frame at the wrong position unless it starts `visibility: hidden`; reuse the fix for `.acct-menu`, which has the same class of latent bug.

### 10. Stop transitioning the whole history list on every search keystroke
**Now:** the search field's `onChange` calls `setHistoryFilter` (`src/App.jsx:4107-4108`), which calls `runRowTransition` (`src/App.jsx:1426-1432`) and starts a View Transition with `flushSync` on every character (`src/App.jsx:1776-1784`). On a phone that competes with the keyboard and can drop keystrokes on a long history.
**Change:** skip the transition while the search input is focused (or debounce the filter ~120ms and drop `runRowTransition` for text input). Keep the transition for the filter chips and sort, where it is a deliberate moment.
**Effort:** S.
**Risk/trade-off:** filtering loses an animation while typing — that is the point, and reduced-motion users already get none.

### 11. Decide portrait lock vs landscape support
**Now:** the manifest locks the installed app to `"orientation": "portrait"` (`public/manifest.json:35`), while the CSS ships a full landscape phone layout (`src/deferred.css:1748-1799`, `DESIGN.md:124`) and `index.html` ships portrait-only iOS splash sizes (`index.html:19-28`). Installed Android users can never reach the landscape layout; iOS users who rotate get a stretched portrait splash.
**Change:** either set `"orientation": "any"` and add landscape splashes for the same device widths, or drop the landscape phone rules and the `max-height: 520px` nav and state that phones are portrait-only. One or the other, not both.
**Effort:** M.
**Risk/trade-off:** landscape splash is about a dozen assets; removing the landscape CSS is a visible regression for browser users who rotate.

### 12. Give 640–999px a layout that is not a stretched phone
**Now:** below 1000px everything is the phone shell. A 768–932px tablet or landscape phone gets the five-tab bottom nav, the round FAB and a single column, and the sheet only becomes a centred dialog at 640 (`DESIGN.md:123`). The 1000px swap jumps straight to a rail (`src/deferred.css:1462-1480`).
**Change:** add a middle band (roughly 700–999px) that keeps the bottom nav but widens the sheet, uses two-column cards where the content already pairs (Today summary, accounts), and turns the FAB into a labelled pill. Lowest priority because few students hold a tablet.
**Effort:** L.
**Risk/trade-off:** a third layout to test; keep it CSS-only and reuse the existing container queries where possible.

### 13. Keep the consent card from covering the add menu
**Now:** `.consent` is fixed at `z-index: 45` with `bottom: calc(var(--nav-h) + var(--safe-b) + 5.25rem)` (`src/deferred.css:394-404`), while `.fab-actions` sits at `z-index: 20` with `bottom: calc(var(--nav-h) + 1rem + var(--safe-b) + 4.5rem)` (`src/index.css:3095-3102`). On a first run with analytics configured, tapping the FAB opens the three actions *behind* the consent card, so nothing appears to happen.
**Change:** while the consent card is mounted, hide or disable the FAB menu, or raise `.fab-actions` above the consent and give the consent a scrim. The simplest is to render the FAB below the consent until a choice is made.
**Effort:** S.
**Risk/trade-off:** only affects builds where `analyticsEnabled` is true (`src/ConsentBanner.jsx:10`), so it is easy to miss in dev.

## 3 bolder ideas

### A. Make “Log expense” a phone route, not a dialog
A full-height compose screen for `<640px`, entered from the FAB and exited by any Back gesture, would fix items 1, 3 and 5 at once: the keyboard opens from the route transition's own focus, Android Back is just history, and the save footer is part of the layout rather than a lift calculation. It fits the product because logging is the one action a student does in a checkout queue, one-handed, and the sheet is already nearly full-height.
**Risk:** it gives up the drag-to-dismiss gesture and the “peek at the card behind” feel, and it means a second layout for the same form. Keep the dialog for editing an existing row and use the route only for a new entry.

### B. One bottom action-sheet primitive for every row and account menu
Replace the absolutely positioned `.row-menu`, `.acct-menu` and `.subs-menu` popovers with a single native `<dialog>` action sheet that slides from the bottom, always opens with a visible 48px trigger, and owns focus, Escape, Back and safe areas. On a phone a bottom sheet is in thumb reach by definition, and it removes the hard-coded 188/150 maths, the 34px items and the “long-press only” discovery problem in one move.
**Risk:** action sheets are heavier than a 3-item popover and can hide the row you are acting on; keep a compact popover on desktop and show the sheet only under 1000px. It also needs a visible trigger on dense lists without adding noise.

### C. A “your data is safe” strip as a first-class mobile surface
A compact, always-current line on Today or Settings (offline ready, storage persisted, last backup, installed or browser, update waiting) would make the local-first promise legible instead of hidden in Settings. It fits a PWA whose entire value proposition is “your money stays on this phone”, and it would give the existing `navigator.storage.persist()` call, the backup nudge and the update toast a single home.
**Risk:** settings bloat and a second place that can disagree with the backup card and the update toast; make it read-only status, not another set of buttons, and hide it once everything is green.

## Checked and already good

- **48px controls generally:** `.btn` is 48px (`src/index.css:2266-2279`), the FAB and sheet saves are 56px, and the named controls in `UX.md:9` (`.icon-btn`, `.row-del`, `.recent-pick`, `.legend-btn`, `.hfield`, `.settle`, `.toast-undo`) are at or above it.
- **Safe areas:** topbar, bottom nav, FAB, content bottom padding and the sheet footer all use `--safe-b`, and landscape adds left/right insets (`src/index.css:301`, `462`, `3004`, `3124-3144`; `src/deferred.css:1729-1799`, `2271-2277`).
- **Bottom nav in the thumb zone:** fixed, 66px tall plus inset, five targets, a fading ground above it (`src/index.css:3124-3144`) and a 52px icon row in landscape (`src/deferred.css:1748-1780`). It is the right pattern; only the DOM order needs item 7.
- **Expense sheet ergonomics:** sticky `.sheet-foot` (`src/deferred.css:2271-2277`), `--vvh`/`--kb` from `visualViewport` (`src/App.jsx:903-930`), `scroll-padding-block-end` so a focused field is not hidden (`src/deferred.css:103`), and drag-to-close under 640px.
- **Mobile form inputs:** `inputMode="decimal"` / `"numeric"`, native `date` / `time` pickers, `autoComplete="off"` where it would fight the app, `touch-action: manipulation`, and text selection restored only on inputs (`src/index.css:345-386`).
- **Row gestures:** tap opens edit, long-press opens the menu, swipe is supported, and `rowSuppressClickRef` prevents a long-press from also firing the click (`src/App.jsx:1964-2040`, `1990-2005`). The menu also restores focus on close (`src/App.jsx:1972-1980`).
- **Undo:** 5s timer held while focused or hovered (`src/App.jsx:1025-1032`), announced through a persistent `role="status"` slot (`src/App.jsx:5990`).
- **PWA lifecycle:** all files precached at install, `skipWaiting` + `clients.claim` (`public/sw.js:7-25`), and the install card covers both the Chromium prompt and the iOS Share → Add to Home Screen steps with a permanent “Not now” (`src/App.jsx:5893`, `6501`).
- **Storage durability:** `navigator.storage.persist()` is requested once (`src/App.jsx:1013-1018`), and the backup nudge respects an open notice or undo (`src/App.jsx:1486-1503`).
- **History on a phone:** a container query drops category and time under the name below 480px (`DESIGN.md:126`), the day accordion, search, filters, paging and per-view scroll restoration (`src/App.jsx:1068-1075`) all work.
- **Reduced motion and keyboard:** `runViewTransition` and `useTweened` short-circuit when motion is reduced (`src/App.jsx:394-418`), and the global key handler ignores keys while a dialog is open or an input is focused (`src/App.jsx:1141`).
