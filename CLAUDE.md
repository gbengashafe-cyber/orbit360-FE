@AGENTS.md

The imported project instructions, including the mandatory design system and implementation-plan requirements, apply to all frontend work. Read `DESIGN.md` before implementing a feature or modifying an interface.

Consult the canonical backlog at `../Orbit360-BE/docs/PROJECT-TODO.md` and follow the imported backlog maintenance instructions.

## Live verification for user-facing changes

Codex and Claude Code must run the local frontend and backend, sign in through the visible application, and exercise each affected user journey using the rendered controls. Inspect desktop and mobile layouts, browser console errors and failed network requests. Confirm writes reach the real backend and survive a page refresh. Use isolated authorized test accounts and remove temporary fixtures after verification.

Report backend automated tests, frontend automated tests, mocked browser tests, live browser tests and product-owner acceptance separately. Record the specific tooling or setup blocker and the journeys still pending whenever a live check cannot run. Fixture responses alone do not establish live acceptance.
