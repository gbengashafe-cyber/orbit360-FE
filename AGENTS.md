# Orbit360 frontend agent instructions

These instructions apply to every task in `Orbit360-FE`.

## Authoritative sources

Read only the sources relevant to the task, starting with:

- `DESIGN.md` for all visual, interaction, accessibility and responsive rules;
- `../Orbit360-BE/docs/PROJECT-TODO.md` for cross-repository status, ownership and sequencing;
- `../Orbit360-BE/docs/ARCHITECTURE.md` for current FE/BE boundaries;
- `../Orbit360-BE/docs/ENGINEERING-STANDARDS.md` for security, compatibility, data and Git rules;
- `../Orbit360-BE/docs/INTEGRATION-STRATEGY.md` for paired integration;
- `../Orbit360-BE/docs/REGRESSION-TEST-PLAN.md` for verification and closeout; and
- the applicable approved feature specification or handover.

Do not create a competing design system, backlog, architecture or implementation plan when an approved source already exists.

## Working rules

- Inspect the implementation and working tree before editing. Ask only when a material decision, contradiction, destructive action or new authority is required.
- Keep scope narrow, preserve unrelated work and avoid unnecessary refactoring.
- Respect module ownership. Do not implement another developer's module or reopen accepted behavior without a verified issue or approved improvement.
- Shared HR organizational authorization is paused under lead-developer coordination. Do not adopt `review/shared-hr-authorization`. `users.employee_id` remains authoritative; D2 and dedicated database isolation remain unresolved.
- Reuse `src/api/apiClient.js`, feature API services, `src/components/ui`, `src/components/system`, design tokens and formatting utilities.
- Navigation and hidden controls are usability only. The backend must enforce authentication, permission, record scope and workflow eligibility.
- Follow `DESIGN.md` for every touched interface. Extend shared patterns instead of creating local status, color, form, feedback or layout systems.
- Preserve keyboard access, visible focus, accessible names, responsive behavior and explicit loading/empty/error/denied states.
- Never expose credentials or secrets. Agents do not stage, commit, push, merge or deploy unless explicitly authorized.

## Verification and closeout

Run focused checks, frontend lint/build and relevant paired regression from the canonical test plan. User-facing workflows require installed-Edge verification through the rendered frontend against the actual backend and MySQL using isolated profiles and owned fixtures. Mocked browser tests are separate evidence.

Report commands, results, unrun checks, responsive/accessibility evidence, fixture cleanup, product acceptance status and exact Git status without overstating completion. Keep reports concise and reference canonical documents instead of repeating project history.
