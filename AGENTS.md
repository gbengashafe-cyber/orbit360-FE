# Orbit 360 frontend: instructions for AI agents and contributors

## UI and styling

All UI work follows **[DESIGN.md](DESIGN.md)**, the approved Orbit 360 design system. Read it before creating or changing any screen or component. The visual reference is `docs/design/design-system-proposal.html`.

These requirements are mandatory for all frontend development:

- Read and follow `DESIGN.md` before implementing a new feature or modifying an interface. All future features must follow the Orbit 360 design system.
- Reuse the existing design tokens, shared components and formatting utilities. Do not introduce hardcoded colours, inconsistent spacing, unnecessary gradients or independent styling systems.
- Follow established patterns for page headers, tables, tabs, buttons, forms, dialogs, status indicators and feedback. Preserve role-based navigation and responsive behaviour.
- When a new reusable UI pattern is required, extend the shared design system rather than building an isolated implementation, and document the pattern in `DESIGN.md`.
- Reuse approved specifications and plans. Create a Markdown implementation plan for genuinely new or unresolved feature or UX scope, and include design system compliance in verification.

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

- Use British English in documentation; preserve exact code identifiers, API names and literal interface labels.
- Track work, blockers and unresolved decisions in the local issue tracker described in `docs/agents/issue-tracker.md`. Record verification before marking work complete.

- React 18 + Vite, JSX, Tailwind CSS, shadcn/ui components in `src/components/ui/`, icons from `lucide-react`.
- API calls go through `src/api/*.service.js` and `apiClient`.
- Run `npm run lint` and `npm run build` before handing work back.

---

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
