# Desktop mode (≥1000px): UI/UX review

**Summary**
Desktop has real structure (rail, 12-col main, table views), but ≥1280 collapses Today to one full-width column (≈904px at 1280) and the 12 columns are consumed only by Loans.
The 1000–1279 band leaves Subs and Loans in a 680px list with up to ~190px of canvas empty, then swaps to full-width tables at exactly 1280.
Desktop-only affordances are half-finished: shortcuts exist but stay hidden until the rail is hovered, table sorts reset on every visit, and money text cannot be selected.
Row menus are clipped by the scroll containers and card paint containment they live in, and the table ARIA overpromises (`aria-expanded` on `<tr>`, `role="menu"` without arrow keys).
The biggest wins are small: restore the 7/5 Today split, persist table state, fix the Settings grid, and let money text be selected.

---

## Improvements (ranked by impact ÷ effort)

### 1. Today loses its two-column split at ≥1280 — the widest screen is the least dense
**Wrong now.** The 1000px rule gives Today `1.12fr / 1fr` (card / History) at `src/deferred.css:1581-1590`. At ≥1280 `.main` becomes a 12-column grid (`:2571`) and `.pane-today` switches to `grid-template-columns: subgrid` (`:2579-2586`) while every child is forced to `grid-column: 1 / -1` (`:2590-2596`). That overrides the split, so the card and History stack in one full-width column (≈904px at 1280, ≈1064px at 1536); the only consumer of the 12 tracks is `.loans-desktop` (`:2628-2660`). The well keeps its 340px cap (`src/index.css:680`) and 96px figure (`:782`) but is now roughly twice as wide, so the right half of the well is empty dark; History drops below the fold into a nested scroll region (`src/deferred.css:2120-2126`).
**Change.** At ≥1280 scope the span rule to this pane's children: `.pane-today > .today-col { grid-column: span 7 }`, `.pane-today > .history { grid-column: span 5 }`, keeping the 1000–1279 layout untouched. That restores DESIGN.md:123 ("Today splits into card and History columns, the card gets the larger share") and matches the 8/4 split Loans already uses (`src/deferred.css:2639`, `:2658`).
**Effort.** S.
**Risk.** The History table at ~470px needs its column widths rechecked (`:2142-2154`); the `tableLayout` JS match stays viewport-based (`src/App.jsx:825`), so it still switches to a table at 1280 in a narrower column.

### 2. Subs and Loans waste ~35–190px of canvas from 1000–1279, then jump at 1280
**Wrong now.** `.pane-subs`, `.pane-loans`, `.pane-accounts` are capped at `42.5rem` from 1000px (`src/deferred.css:1603-1607`) while `.main` is ~715–872px wide there, so the Subs and Loans cards sit left-aligned with up to ~190px of empty canvas on the right. At 1280 the cap is removed (`:2598-2602`) and two things change in the same pixel: the mobile card is swapped for a full table (`:3205-3212`, `:2618-2630`) and the pane doubles in width. Between the two states there is no intermediate density.
**Change.** Use the free column at 1000–1279: place the existing "Next payments" aside (`src/App.jsx:5152-5191`) beside the Loans list, and the "Upcoming bills" block (`:4615-4635`) beside the Subs list, as a 320px second column. Then move the table switch to a container query on the pane rather than the viewport so it fires when the pane is wide enough for the fixed columns (they need ~640px, `src/deferred.css:3452-3476`).
**Effort.** M.
**Risk.** Moving `tableLayout` (`src/App.jsx:825`) off a media query needs a ResizeObserver and a third column set for the table (drop Annual and Account between ~700–1000px of pane).

### 3. Categories at ≥1280: a 280px donut in a 370px+ column, a dead-end list, a stretched chart
**Wrong now.** At container ≥34rem `.cat-layout` is `0.9fr / 1.1fr` with the donut capped at `17.5rem` (`src/deferred.css:1448-1459`); the donut stays 280px while its column grows to ~370px at 1280 and ~445px at 1536, so the left column is increasingly air. Picking a category renders at most 8 expenses and ends in plain text "+N more" (`src/App.jsx:4437-4439`) — the Miller's-law "door" in UX.md:37 is missing, while there is empty canvas next to it. The 12 trend bars are fixed at `11.25rem` tall (`src/deferred.css:2406-2418`) and stretch to ~900px, flattening the chart.
**Change.** Add a `@container cat (width >= 60rem)` rule: donut track `minmax(20rem, 24rem)` (so the donut grows past 280px), and lift `.picked` out of `.cat-side` (`src/App.jsx:4419-4441`) into its own third track that shows all matched entries in a scroll area instead of 8 + text. Cap `.trend-bars` at ~40rem, or let it share the row with the legend.
**Effort.** M.
**Risk.** `.picked` moves in the DOM, so the `month-body` view transition (`src/deferred.css:578-596`) and the `key={pickedCat}` re-entry animation need checking; the trend cap leaves a gap unless the card is restructured in the same change.

### 4. Text cannot be selected anywhere on desktop
**Wrong now.** `body` sets `user-select: none` (`src/index.css:330-339`) and only `input`, `textarea` and `[contenteditable]` restore it (`:345-351`). `.well.live.stirring` removes selection only while stirring (`:738-741`), which implies the rest of the well should be selectable, and DESIGN.md:82 says "The figure stays selectable". In practice the big number, ledger amounts, dates and history rows are all unselectable on a desktop, where copying a figure is normal.
**Change.** At ≥1000 add `user-select: text` to the well/stamp, `.num`, `.d`, `.date-stamp` and History text, keeping buttons, chips and rows non-selectable. This makes DESIGN.md:82 true and nothing else changes.
**Effort.** S.
**Risk.** `.row-gesture` pointer handlers (`src/App.jsx:2060-2066`) are active with a mouse, so a selection drag on a ledger row could be read as a swipe; keep row labels non-selectable or gate the gesture to coarse pointers.

### 5. Desktop table state resets on every visit and reload
**Wrong now.** `loanFilter`, `loanSort`, `subSort` and `subTotalMode` are plain `useState` (`src/App.jsx:840-843`), and the view pane is keyed by view (`:3903`), so leaving Subs and coming back resets the sort, filter and monthly/yearly toggle; a reload resets them again. `historySort` is persisted in `prefs` (`:1406`) — the same kind of control, opposite behaviour.
**Change.** Persist these four in `data.prefs` the way `historySort` already is, with the current values as defaults, and write on change.
**Effort.** S.
**Risk.** Every sort click writes to localStorage (already the pattern for history); old saves need a default fallback, and a restored filter should still show the count line and Clear (`src/App.jsx:4161-4169`).

### 6. Settings' two-column grid has an install-dependent hole and reorders the data card
**Wrong now.** `.pane-settings` is a 2×2 grid with the first card spanning two rows (`src/deferred.css:1592-1601`) and the rest auto-placed. Card order is Budget (`src/App.jsx:5672`), Categories (`:5799`), Install (`:5894`, conditional), App (`:5921`), Your data (`:5937`). With Install absent there are four cards, so "Your data" lands at row 3 column 1 and row 3 column 2 is empty; with Install present it lands in column 2. The same card changes position and reading order depending on whether the browser offers install.
**Change.** Define explicit areas/classes instead of auto-placement: Budget in column 1 spanning, Categories + Install + App in column 2, Your data spanning both columns at the bottom. That also gives the dangerous card its own full-width row.
**Effort.** S.
**Risk.** Test with and without Install, and with the budget fold open (default at ≥1000, `src/App.jsx:3548`), since the left column's height drives the whole grid.

### 7. Empty states are one grey line in a 900px+ card
**Wrong now.** `.card-empty` is a single paragraph with a top rule (`src/index.css:651-656`), used by Subs (`src/App.jsx:4612`), Loans (`:4929`), Accounts (`:5200`), Categories (`:4374`) and History (`:4096`). At desktop width that is one line at the top of a 900px+ card, and the add control is in the rail, far from the sentence. A richer pattern already exists — `.empty-state` with icon, copy and an inline CTA (`src/index.css:2806-2865`), used for Transfers (`src/App.jsx:5434`) and Goals (`:5647`).
**Change.** Use `.empty-state` for the empty Subs, Loans, Accounts and Categories cards, with the add action inline (it already collapses to a 2-column row at ≥640, `src/index.css:2850-2864`). Keep the one-line `.empty` for History, where a CTA would be wrong.
**Effort.** S.
**Risk.** Taller empty cards; verify the 1000–1279 two-column Settings/Subs panes do not get pushed below the fold.

### 8. Keyboard shortcuts exist but are effectively undiscoverable
**Wrong now.** `1`–`5`, `,`, `n` and Escape on Settings are wired at `src/App.jsx:1136-1163`, with `aria-keyshortcuts` on the rail links and fab (`src/Shell.jsx:58`, `src/App.jsx:3614`). The only visual hint is `.nav-kbd`, which is `opacity: 0` until `.rail:hover` or `.rail:focus-within` (`src/deferred.css:1676-1695`), and the fab's `N` chip is under the same rule (`:1697-1704`). There is no `?` help, no `/` to focus the History search (`src/App.jsx:4108`), and no Escape to close the add sheet or an inline row editor.
**Change.** Reveal the kbd chips when the rail is focused (already) and at rest at low contrast (`--text-3`) instead of hidden; add `/` to focus History search on Today, `?` to a small shortcuts dialog, and Escape to close `fabOpen`/`rowEdit`. Keep `aria-keyshortcuts` as the machine-readable copy.
**Effort.** S.
**Risk.** Always-on chips add noise to a deliberately quiet rail; the `?` dialog must not collide with the native `<dialog>` stack or the sheet's Escape handling.

### 9. The expense sheet is still a 520px phone column at ≥1000
**Wrong now.** `.sheet` is `max-width: 32.5rem` with a single-column body from 640px up (`src/deferred.css:1398-1403`, `:86-92`); at 1000px+ every field group stacks in 520px, the Recent slips and account chips still scroll sideways (`src/deferred.css:661-674`, `:2329-2342`), and the amount field is as wide as the note field.
**Change.** At ≥1000 widen the sheet to ~44rem and lay it out in two columns: amount + note in one, category chips + Paid from in the other, with the pinned footer full width. Keep DOM order (amount → category → account → note → when) so the Tab order and the `nth-child` field-in stagger (`src/deferred.css:64-77`) still work.
**Effort.** M.
**Risk.** Hick's law argues for the one-column rhythm; a two-column sheet adds a scan path. Test the keyboard sequence and the date/time fold behaviour (`src/App.jsx:6187`).

### 10. The ≥1280 History table spends 34% of its width on the date
**Wrong now.** Column widths are `34 / 17 / 17 / 17 / 15%` (`src/deferred.css:2142-2154`); in the ~900px card the date cell is ~305px for "10 Nov" while In/Out/Net get ~153px each and Entries ~135px. Nothing else is shown, so the widest column carries the least information.
**Change.** Drop the date column to ~18% and give the freed width a "Top category" cell (ink dot + name) or a per-day spend bar, keeping the existing tabular figures and `--sun`/`--red` rules. Do not add a Carried column: DESIGN.md:67 keeps carry on the card for a reason.
**Effort.** M.
**Risk.** Needs a per-day dominant-category computation; the sticky header (`src/deferred.css:2128-2134`) and the `colSpan={5}` entry rows (`src/App.jsx:4235`) must be updated together.

### 11. The History table's scroll height is measured once and goes stale
**Wrong now.** `useFoldOffset` measures the table's document offset on mount and on `resize` only (`src/App.jsx:477-490`), and the ≥1280 `max-height` is computed from that `--fold-top` (`src/deferred.css:2120-2126`). Opening the "Earlier" fold above it (`src/App.jsx:4017-4035`) grows the card without a resize, so the table keeps the old budget: it can overflow the viewport or leave a gap. This only exists because Today is one column (item 1).
**Change.** Observe the card with a ResizeObserver (or drop the calculation and let the pane's grid row bound the table). Recompute when `earlierOpen` changes.
**Effort.** S.
**Risk.** A careless observer on the table itself can loop; observe the card, not the table.

### 12. Row action menus are clipped by the container they sit in, and two scroll indicators overlap
**Wrong now.** The Subs menu is absolutely positioned inside `.subs-table-wrap { overflow-y: auto }` (`src/deferred.css:3228-3234`, `:3655-3667`), so the last row's menu is cut off at the scroll box and can force the table to scroll. The loan `<details>` menu has the same problem inside `.loan-table-wrap` (`:2667-2672`, `:3007`). The Accounts menu is absolute inside `.card { overflow: hidden; contain: layout paint }` (`src/index.css:604-611`, `:2746-2762`), so a row near the card's bottom clips it; it also opens on hover (`:2769-2776`), unlike the click-to-open "…" on Subs (`src/App.jsx:4716`). On the same scroll regions the native scrollbar (`src/deferred.css:2789-2809`) and the overlay `.scroll-rail` (`:2686-2703`) both draw at the right edge.
**Change.** Render the menus in a popover/portal anchored to the trigger, flipping up near the bottom edge; make Accounts click-to-open with Escape and outside-click like the Subs menu; keep one scroll indicator per region (delete the overlay rail where the native scrollbar is styled).
**Effort.** M.
**Risk.** Portal positioning code and focus return; `contain: layout paint` must stay for the card's performance, so the menu has to leave the card rather than the containment being removed.

### 13. Adding a subscription, loan or account opens a modal even at ≥1280
**Wrong now.** The add controls open `addSheetRef` as a dialog (`src/App.jsx:6227-6244`, `:1676-1689`) while an inline editor pattern already exists for the same fields (`.row-edit` at `src/deferred.css:924-955`, `.subs-edit-panel` at `src/App.jsx:4764-4786`). DESIGN.md:105 describes the add form opening under the list, with Cancel beside Add. On desktop the table is fully visible behind the dialog.
**Change.** At ≥1280 open the add form as a row at the top of the table (same fields, Cancel/Add), and keep the dialog below 1280 and for the Accounts transfer/goal kinds. Extract the three add forms from the dialog so both surfaces share one component.
**Effort.** M.
**Risk.** Two validation/focus paths for the same form; the "form closes once the row is added" behaviour (`src/App.jsx:1692-1702`) must be re-tested in the inline path.

### 14. The desktop tables and menus overpromise to assistive tech
**Wrong now.** History rows are `<tr tabIndex={0} aria-expanded aria-controls>` (`src/App.jsx:4211-4218`); `aria-expanded` is not allowed on the `row` role, and the controlled panel is the same `<tbody>` that contains the trigger. The Subs and Accounts menus declare `role="menu"`/`role="menuitem"` (`:4721-4742`, `:5385-5409`) but only Tab moves between items; the role promises ArrowUp/Down/Home/End. (Arrow keys are implemented on the History rows, `:1464-1477`, which shows the pattern.)
**Change.** Put a real `<button aria-expanded aria-controls>` in the first cell (consistent with "rows are buttons", DESIGN.md:120) or drop `aria-expanded` and rely on the chevron plus the expanded region; either implement arrow keys in the menus or use a plain list of buttons.
**Effort.** S.
**Risk.** The whole row must stay clickable; the button has to fill the cell without stealing the chevron's click target.

### 15. The header's glass band overhangs the page box by 16px at ≥1280
**Wrong now.** `.topbar` uses `margin-inline: -2.5rem` and `padding-inline: 2.75rem` (`src/deferred.css:1474-1479`), tuned for the 1000px app padding of 40px (`:1471`), where the band matches the app box exactly. At ≥1280 the app padding becomes 24px (`:2566`) while the header keeps -40px/44px, so the header and its glass edge extend 16px past the app box on each side. The brand's 4px inset still lines up, which is why the mismatch is easy to miss until the page scrolls and the glass edge appears wider than the cards.
**Change.** Tie the header inset to the same value as the app padding at each breakpoint: at ≥1280 `margin-inline: -1.5rem; padding-inline: 1.75rem`, or introduce a single `--page-pad` token used by `.app` and `.topbar`.
**Effort.** S.
**Risk.** The header is intentionally a band inside the app box, not full-bleed; keep it matching rather than making it viewport-wide, which would break the 1000px alignment.

---

## Three bolder ideas

### A. Make the rail a quiet instrument panel
The rail is 184–216px wide and holds only Log expense plus five 48px links — about 340px of content in a column that stays sticky all the way down (`src/deferred.css:1485-1494`, `:1543-1551`). Below it is several hundred pixels of empty ground. Put the month's state there at ≥1280: a thin left/remaining bar with the number, the next bill, and the alert threshold. **Why it fits:** it turns the one persistent desktop surface into the "read one number" loop, without touching the well, and it survives every view (including Settings, where the rail is currently hidden entirely, `:1577-1579`). **Main risk:** it duplicates the month strip inside the card (DESIGN.md:70) and can become a second focal point; it must use `--text-2` and a 2px bar, never tan fill, and must not repeat the subscription total.

### B. A keyboard-first quick-log row inside the Today card
`N` already opens the sheet (`src/App.jsx:1152-1158`); make the next step inline: at ≥1000, `N` focuses a single amount field at the top of today's ledger, Enter logs it with `prefs.lastCategory` and the default account, and the sheet stays for date/note/account detail. **Why it fits:** the core loop is "log an expense, watch the level move", and the sheet's amount field already has focus on open (`src/App.jsx:1647`); a desktop user can log in one keystroke + one number without a modal. **Main risk:** a second entry path duplicates validation and category defaults, and it bends the "one primary action" rule (UX.md:17); the sheet must remain the only place for anything that is not a plain expense today.

### C. History as a master–detail pane at ≥1280
Replace the accordion table with the layout Loans already proves: a day list (span 7) and a sticky day-detail panel (span 5) showing the selected day's entries and its spent/carried arithmetic, instead of `tbody` expansion plus a nested scroll (`src/deferred.css:2120-2126`, `src/App.jsx:4198-4242`). **Why it fits:** the product's unit of memory is the day ("what each day carried", DESIGN.md:67), and a wide screen can show the list and one day at once without the nested scroll trap; it also uses the 12-column grid that only Loans uses today. **Main risk:** two interaction models (accordion under 1280, selection at 1280+), a selection state that must survive view switches, and the phone's day rows must not be touched.

---

## Checked and already good (do not re-litigate)

- **Loans at ≥1280** is the model the rest should follow: 8/4 split, sticky side panel, sticky header and footer totals, contained table scroll (`src/deferred.css:2618-2660`, `:2747-2778`).
- **History table mechanics**: full-history windowing with no "Show more" (`src/App.jsx:1454-1456`, `:4312`), sticky header (`src/deferred.css:2128-2134`), ArrowUp/Down row focus (`src/App.jsx:1470-1477`).
- **Keyboard set** `1`–`5`, `,`, `n`, Escape on Settings, with `aria-keyshortcuts` and `title` hints on Back and Settings (`src/App.jsx:1136-1163`, `src/Shell.jsx:27-42`). Only discovery is weak (item 8).
- **Scroll memory per view** and manual `history.scrollRestoration` (`src/App.jsx:1034-1083`).
- **Budget fold opens by default at ≥1000** and is remembered once touched (`src/App.jsx:3548`).
- **Sheet is centred above 640** and focuses the amount on open (`src/deferred.css:1398-1403`, `src/App.jsx:1647`).
- **Focus rings** on rows, table rows and menu items, and every hover style behind `(hover: hover) and (pointer: fine)` (`src/index.css:433-437`, `src/deferred.css:2206-2219`).
- **The rail width clamp** keeps the Today card wider than the phone from 1000px, as DESIGN.md:123 intends (`src/index.css:300`, `src/deferred.css:1468`).
- **Desktop nav labels and the `N` chip** stay in the rail while the phone nav is icons-only (`src/Shell.jsx:65-66`, `src/deferred.css:1736-1738`).
