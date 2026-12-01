@AGENTS.md

The imported project instructions, including the mandatory design system and approved-requirements execution rules, apply to all frontend work. Read `DESIGN.md` before implementing a feature or modifying an interface. Reuse approved specifications and handovers; do not create another implementation plan when requirements are already approved.

Consult the canonical backlog at `../Orbit360-BE/docs/PROJECT-TODO.md` and follow the imported backlog maintenance instructions.

## Live verification for user-facing changes

Codex and Claude Code must run the local frontend and backend, sign in through the visible application, and exercise each affected user journey using the rendered controls. Inspect desktop and mobile layouts, browser console errors and failed network requests. Confirm writes reach the real backend and survive a page refresh. Use isolated authorized test accounts and remove temporary fixtures after verification.

Report backend automated tests, frontend automated tests, mocked browser tests, live browser tests and product-owner acceptance separately. Record the specific tooling or setup blocker and the journeys still pending whenever a live check cannot run. Fixture responses alone do not establish live acceptance.

## Playwright Core and Edge

Use the exact isolated Playwright Core workflow in `AGENTS.md`. Discover the installed executable with `Test-Path` against `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe` and `C:\Program Files\Microsoft\Edge\Application\msedge.exe`, set `$env:BROWSER_BIN`, then run:

```powershell
node tests/staff-movement.live.mjs
node tests/staff-movement.browser.mjs
```

Start the real backend/frontend first and bracket the live run with `npm.cmd run seed:staff-movement:fixtures` and `npm.cmd run seed:staff-movement:fixtures -- --remove` from `Orbit360-BE`. The tests use temporary OS profiles; never use a personal browser session or bypass security restrictions. Keep `tests/*.mjs`, `playwright-core`, `package.json` and `package-lock.json` tracked; generated `test-results/` stays ignored. The developer handles all staging, commits and pushes.
