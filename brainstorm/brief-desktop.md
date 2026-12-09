You are a UI/UX design reviewer. Work read-only: do not edit, create, or delete repo files except the one report file named below. Do not commit. Do not run npm install. Do not start long-running servers.

Context
Repo: /Users/mcvoid/Documents/codes/stdynt - "stdynt", a student budget tracker PWA.
Stack: React 19 + Vite, plain CSS. No UI framework, no Tailwind.
Key files:
- src/App.jsx (main app, ~6700 lines, all views)
- src/Shell.jsx, src/main.jsx
- src/index.css (~3450 lines, cascade layers + container queries + tokens)
- src/deferred.css (deferred layer: wide-screen-only panels)
- docs: PRODUCT.md, DESIGN.md, UX.md, PERFORMANCE.txt (read UX.md and DESIGN.md fully first, they define non-negotiables)

"Desktop mode" here means viewport >= 1000px (src/index.css around line 323), with extra layouts at >= 1280px (.loans-desktop, .subs-desktop in src/deferred.css) and max-width 1360px at >= 1536px.

Your task
Brainstorm UI/UX improvements specific to DESKTOP mode only. Ignore phone-specific concerns; another agent covers those.
Look at: information density and use of the wide canvas, multi-column/grid behavior and whether the grid is wasted, empty space, scanning and hierarchy on wide screens, keyboard and pointer affordances (focus rings, hover-only affordances, shortcuts), forms and data entry on desktop, tables/lists, nav and header behavior on wide screens, transitions between 1000/1280/1536 breakpoints, state persistence, settings/settings view, loading and empty states at desktop size.

Method
1. Read UX.md and DESIGN.md, then skim src/App.jsx structure (grep and read ranges; do not paste huge chunks) and the >= 1000px rules in src/index.css and src/deferred.css.
2. Ground every finding in code: cite file:line.
3. Do not propose changes that contradict DESIGN.md, existing tokens, or the existing component conventions.

Output
Write the report to brainstorm/desktop.md (repo-relative path) with:
- A 5-line summary at the top.
- 10-15 concrete improvements, each: title, what is wrong now (with file:line evidence), proposed change, effort S/M/L, risk or trade-off.
- 3 bolder ideas that are more than polish, each with why it fits this product and its main risk.
- A short list of things you checked and found already good, so nobody re-litigates them.
Rank by impact/effort. Be specific, no filler, no generic advice like "improve hierarchy".

When done, reply with exactly: the report path, then the 5-line summary. Nothing else.
