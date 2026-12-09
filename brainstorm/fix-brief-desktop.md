You are implementing a review you wrote earlier. Work in /Users/mcvoid/Documents/codes/stdynt (React 19 + Vite, plain CSS, no framework). git branch: main, clean tree.

Read brainstorm/desktop.md, the section "Improvements (ranked by impact ÷ effort)" - items 1 through 15. Implement all 15 items. Do NOT implement the "Three bolder ideas" section (A, B, C) - those are proposals only. Do not re-litigate the "Checked and already good" list.

Rules
- Touch only src/ files. Do not edit dist/, docs, package.json, or the brainstorm reports other than the one report you write below.
- No code comments in anything you add or change.
- Surgical: every changed line must trace to one of the 15 items. Match the surrounding style and existing tokens/conventions. Do not reformat, do not tidy neighbors.
- Do not commit or push. Do not run npm install. Do not run a dev server.
- Keep each fix small and localized; another agent will edit these same files afterwards for mobile.

Verification (must pass, run all three at the end)
  npm test
  npm run build
  npx stylelint "src/**/*.{css,scss}"
If an item cannot be done without breaking the build, tests, or a DESIGN.md non-negotiable, skip that item, leave the code as it was, and record why.

Report
Write brainstorm/desktop-fixes.md with one line per item: number, one-clause status (done / skipped: reason), and the files+lines you changed. Then a "Checks" section with the three commands and their result. Then a short "Deviations" list if a fix differs from what the report proposed.

When done, reply with exactly: the report path, then how many items done and how many skipped.
