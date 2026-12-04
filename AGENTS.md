# Orbit 360 frontend: instructions for AI agents and contributors

## UI and styling

All UI work follows **[DESIGN.md](DESIGN.md)**, the approved Orbit 360 design system. Read it before creating or changing any screen or component. The visual reference is `docs/design/design-system-proposal.html`.

These requirements are mandatory for all frontend development:

- Read and follow `DESIGN.md` before implementing a new feature or modifying an interface. All future features must follow the Orbit 360 design system.
- Reuse the existing design tokens, shared components and formatting utilities. Do not introduce hardcoded colours, inconsistent spacing, unnecessary gradients or independent styling systems.
- Follow established patterns for page headers, tables, tabs, buttons, forms, dialogs, status indicators and feedback. Preserve role-based navigation and responsive behaviour.
- When a new reusable UI pattern is required, extend the shared design system rather than building an isolated implementation, and document the pattern in `DESIGN.md`.
- Create a Markdown implementation plan only when requirements or material product/technical decisions are not already approved. Reuse approved specifications, revision records and handovers; do not create a redundant plan for established work.

Rules that are most often broken:

- No gradients (`bg-gradient-*`), no coloured shadows, no `shadow-lg/xl/2xl` on cards or buttons.
- No icon or coloured tile beside page titles; no icons on text buttons, card titles, form labels or stat cards.
- Brand blue (`#1A66E3`, `bg-primary` once tokens land) only for the main action, active nav, links and focus. No raw hex or Tailwind palette colours (`purple-500`, `emerald-600`, …) in pages.
- Statuses render through the shared status map (`StatusBadge`), never a local `getStatusColor`.
- Tables whose rows can have more than one action use a single `⋯` dropdown menu on every row.
- Interface dates read `02 Dec 2026` (Africa/Lagos). Notification messages from the backend keep `DD/MM/YYYY`.
- Toasts use Sonner only, in the five tones (success, error, info, pending, neutral), with no buttons or links inside. Don't use `NotificationBar`, `NotificationContext` or `showToast` in new code. No toast on sign-in.
- Field validation errors appear under the field, not in a toast.

When you touch an existing screen, bring it in line with DESIGN.md in the same change, and keep styling changes separate from logic changes.

## Project basics

- Before feature development, read the canonical cross-repository backlog at `../Orbit360-BE/docs/PROJECT-TODO.md` and the relevant feature specification. If a specification is missing, record the gap and resolve unclear product decisions before implementing.
- When approved requirements and a handover already exist, proceed directly with implementation. Create a plan only for genuinely new or unresolved scope. Update the canonical backlog after completing or partially completing a task, recording blockers and unresolved product decisions. Never mark a feature complete without appropriate verification and recorded results. Do not create a duplicate project backlog.

- React 18 + Vite, JSX, Tailwind CSS, shadcn/ui components in `src/components/ui/`, icons from `lucide-react`.
- API calls go through `src/api/*.service.js` and `apiClient`.
- Run `npm run lint` and `npm run build` before handing work back.

## Development execution principles

- When a proposed requirement contradicts an established and verified business decision, explicitly identify the contradiction, explain the implications, challenge the assumption and obtain clarification before implementing a fundamental workflow change. Do not blindly agree with contradictory requirements.
- Reuse approved specifications, revision records and handover documents as the source of truth.
- Do not create redundant implementation plans for approved requirements; proceed directly when the scope is established.
- Keep Markdown documentation concise and update it alongside implementation.
- Avoid repeated discovery and unnecessary approval checkpoints. Ask only for an unapproved product/technical decision, destructive action or authority the task does not already grant.
- Live browser testing against the actual frontend, backend and database remains mandatory for user-facing workflows. Mocked tests are separate evidence, not a substitute.
- Report blockers, unverified functionality and unapproved technical decisions explicitly. Never infer approval from an implementation detail.
- The developer personally handles all Git staging, commits and pushes. Agents may report commands and status but must not perform those operations unless the developer explicitly changes this rule.

## Live verification for user-facing changes

Codex and Claude Code must run the local frontend and backend, sign in through the visible application, and exercise each affected user journey using the rendered controls. Inspect desktop and mobile layouts, browser console errors and failed network requests. Confirm writes reach the real backend and survive a page refresh. Use isolated authorized test accounts and remove temporary fixtures after verification.

Report backend automated tests, frontend automated tests, mocked browser tests, live browser tests and product-owner acceptance separately. Record the specific tooling or setup blocker and the journeys still pending whenever a live check cannot run. Fixture responses alone do not establish live acceptance.

## Reusable isolated browser testing

Use the checked-in Playwright Core tests with the installed Microsoft Edge executable. `playwright-core` is a tracked development dependency and uses the existing browser; do not download another browser, attach to a personal Chrome/Edge session, reuse a personal profile or bypass browser/security restrictions.

Discover Edge in PowerShell:

```powershell
$edgeCandidates = @(
  'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
  'C:\Program Files\Microsoft\Edge\Application\msedge.exe'
)
$edge = $edgeCandidates | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
if (-not $edge) { throw 'Microsoft Edge executable not found' }
$env:BROWSER_BIN = $edge
```

Start the real services in separate terminals:

```powershell
cd ..\Orbit360-BE
npm.cmd run dev
```

```powershell
cd ..\orbit360-FE
npm.cmd run dev -- --host localhost
```

For disposable Staff Movement live acceptance, prepare the local-only synthetic fixtures. Remove them only after verifying that the fixture set contains no product-owner manual acceptance records:

```powershell
cd ..\Orbit360-BE
npm.cmd run seed:staff-movement:test-access
npm.cmd run seed:staff-movement:fixtures -- --remove
npm.cmd run seed:staff-movement:fixtures
```

`seed:staff-movement:test-access` is an idempotent approved local role/scope setup; do not revoke it unless requested. The fixture seed refuses non-local/non-`orbit360_dev` databases. Run the real and mocked browser tests from the frontend:

```powershell
cd ..\orbit360-FE
$env:BROWSER_BIN = $edge
node tests/staff-movement.live.mjs
node tests/staff-movement.browser.mjs
```

Targeted cleanup of records owned by the automated run is mandatory even after a failure. The global fixture removal command is allowed only when no manual acceptance records are present:

```powershell
cd ..\Orbit360-BE
npm.cmd run seed:staff-movement:fixtures -- --remove
```

The tests create isolated profiles with `mkdtemp()` under the OS temporary directory (`orbit-live-browser-rev4-*` and `orbit-movement-rev4-ui-*`) and close/remove them in `finally`. Generated screenshots and reports belong under ignored `test-results/`; reusable scripts in `tests/`, `package.json`, and `package-lock.json` remain tracked. The live script must continue to use actual UI/API/MySQL traffic without request interception or response mocking.

## Test-data integrity and cleanup

- Automated tests may delete only records they explicitly created or uniquely own, preferably by tracked primary key.
- Never use broad notification dedupe-key patterns for fixture cleanup; delete exact owned notification IDs or exact owned entity type/id pairs.
- Never delete unrelated local-development records or alter product-owner manual acceptance history.
- Preserve product-owner manual acceptance fixtures unless the product owner explicitly requests their removal.
- Cleanup must be targeted, repeatable and safe after both successful and interrupted runs.
- Report any unintended data change immediately; do not reconstruct missing history without reliable evidence and explicit authorization.
