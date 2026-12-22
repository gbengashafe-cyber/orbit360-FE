# Navigation hierarchy and information architecture restructure

**Status:** initial hierarchy implemented on 29 Nov 2026; UX2 corrections development-verified on 18 Dec 2026; direct supervisor Leave discovery added and live-verified on 22 Dec 2026. Amelia's UX2–UX5 product acceptance remains pending.
**Scope:** sidebar placement, personal/HR Leave separation and a direct supervisor entry to the existing persisted-reporting-line queue. No permission, database or shared-authorization change.

## 1. Existing navigation audit (before this change)

Source of truth: `src/pages/Layout.jsx`, `src/pages/index.jsx`, `GET /api/auth/me` (`isHR`, `isSupervisor`, `role`, `permissions`, `employeeData`).

### 1.1 How visibility worked

| Flag           | Source                                                                                  | Meaning                                                                  |
| -------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `isHR`         | `/auth/me`: employee department is "Group - Human Resources", or `role = admin`         | Shows the **HR resources** group                                         |
| `isSupervisor` | `/auth/me`: has at least one direct report, or `role = admin`                           | Shows **Authorization Center** (`requiresSupervisor`)                    |
| `isAdmin`      | `role = admin`                                                                          | Shows **Administration**                                                 |
| HR Manager     | Frontend regex on the employee job role title: `/HUMAN RESOURCES MANAGER\|HR MANAGER/i` | Moves Authorization Center into its own **Authorization** section        |
| `permissions`  | `job_role_permissions`                                                                  | HR Staff Complaints requires `MANAGE_COMPLAINTS` or `APPROVE_COMPLAINTS` |

### 1.2 Previous order

**HR resources** (HR users; expanded by default): Staff Movement, HR Dashboard, Authorization Center\*, Employees, Payrolls, Payslips, Cooperative & Loans, Training Requests Review, Recruitment, Recruitment Approvals, Onboarding, Leave Approvals, Exit Review, Documents, Staff Complaints†.

**Employee portal** (flat for non-HR users; collapsed group for HR): Staff Movement‡, Dashboard, Authorization Center\*, Notification Hub, My Payslips, Loan Requests, Leave Management, Exit Management, Document Hub, Request Training, Staff Complaints.

**Authorization** (HR Managers who are supervisors): Authorization Center.
**Administration** (admins; collapsed): User Management, Install App.

\* supervisors only · † complaint permissions · ‡ every non-HR user with an employee record

### 1.3 Problems found

1. **Staff Movement above Dashboard** in both HR resources and the Employee portal. Dashboard was not the first item in either workspace.
2. **Staff Movement visible to every ordinary employee**, which conflicts with the revised rule that employees cannot initiate movement.
3. **HR Manager detection misses real titles.** The regex requires "Human Resource**s** Manager" or "HR Manager", so the seeded "Chief Human Resource Manager" was treated as an HR Officer. Their Authorization Center stayed inside HR resources and the separate Authorization section never appeared.
4. **No grouping:** 15 HR items in one flat list, with unrelated features next to each other (Payslips between Payrolls and Loans, Recruitment after Training).
5. **Inconsistent naming:** "Leave Approvals" (HR leave management), "Exit Review" vs the employee "Exit Management", "Payrolls" (plural), "Training Requests Review", "Document Hub" vs "Documents".
6. **Install App links to `/installapp`, which has no route** (pre-existing broken link; there is only an install prompt component). Recorded, not changed.
7. **Active state only matched exact paths**, so `/staff-movement/123` and `/staff-movement/new` showed no active item. For HR users, the employee portal stayed collapsed on refresh even when the current page lived there, hiding the active item.
8. **Hard-coded duplicates:** the same Staff Movement and Authorization Center objects appeared in two lists, with special-case flags (`employeeMovement`, `excludeAuthorization`) to hide one copy.

### 1.4 Mobile and collapsed behaviour (preserved)

- Mobile: closed-by-default drawer, hamburger button in the top bar, backdrop closes it, selecting an item closes it, the drawer's own close control. Notification bell stays in the top bar.
- Desktop collapse: every permitted destination as an 18px icon with a hover tooltip, groups separated by separators, no headings.

## 2. Proposed (implemented) hierarchy

Section headings are **non-interactive labels**, not dropdowns. A heading is hidden when none of its items are visible to the user. Existing route labels are kept (see §5 for naming differences).

### 2.1 Ordinary employee (no reports, not HR)

Flat list, no groups, no headings:

1. Dashboard
2. Leave Management _(target: Leave Request)_
3. Loan Requests
4. My Payslips _(target: Payslips)_
5. Request Training
6. Document Hub _(target: Documents)_
7. Staff Complaints
8. Exit Management _(target: Exit Request)_

Appraisals is omitted because no route exists. Staff Movement is not shown. Notification history is not a sidebar item (see §2.6).

### 2.2 Supervisor (has direct reports, not HR)

Flat list with headings, no dropdowns:

- Dashboard
- **Team management:** Leave Approvals; Staff Movement when authoritative capabilities allow initiation.
- **Self service:** Leave Management, Loan Requests, My Payslips, Request Training, Document Hub, Staff Complaints, Exit Management

Authorization Center is not a supervisor navigation destination. **Leave Approvals** links directly to the existing queue for users reported by `/auth/me` as supervisors; the backend reporting-line check remains authoritative. Other direct-report authorization remains available through workflow notifications and secured routes.

### 2.3 HR Officer

- **HR resources** (collapsible, **expanded by default**)
  - HR Dashboard
  - **Workforce management:** Employees, Recruitment, Recruitment Approvals, Onboarding, Staff Movement, Exit Review
  - **HR operations:** Leave Approvals, Payrolls, Payslips, Cooperative & Loans, Training Requests Review, Documents
  - **Employee relations:** Staff Complaints (requires `MANAGE_COMPLAINTS` or `APPROVE_COMPLAINTS`)
- **Employee portal** (collapsible, **collapsed by default**): the personal destinations in §2.1. Staff Movement and organizational review queues are not repeated here.

### 2.4 HR Manager

- **Authorization** (collapsible, **collapsed by default**, **first in the sidebar**): Authorization Center. It is shown only for an HR Manager and is not repeated in HR resources or the Employee portal.
- Then the §2.3 groups: HR resources (expanded) and Employee portal (collapsed).

In the collapsed desktop sidebar, the Authorization icon also comes first.

### 2.5 Super Admin (`role = admin`)

`/auth/me` reports admins as HR and supervisors. They see HR resources (permission-bound items stay hidden without the permission), the Employee portal and **Administration** (collapsed): User Management. Authorization Center navigation remains HR Manager-only.

### 2.6 Headings with no destinations yet

**Performance & development** (KPI Management, Performance, Appraisals) and **Disciplinary Action** have no routes. They are not added, and their headings are not rendered. They will appear when those modules ship.

### 2.7 Notification history is an inner page (product decision, 29 Nov 2026)

Notification Hub is removed from the sidebar for every role. The top-bar bell's **View all** link opens `/notifications`, which now has a `BackButton` (previous in-app page, or `/dashboard` when opened directly). Its Category and Show filters use the shared `FilterSelect` dropdown instead of native selects. Notification preferences (`/notifications/preferences`) keep their existing back link to `/notifications`. The unread count stays on the bell.

## 3. Role and permission matrix

| Item                        | Route                       | Employee | Supervisor | HR Officer             | HR Manager                    | Super Admin            | Gate                                       |
| --------------------------- | --------------------------- | -------- | ---------- | ---------------------- | ----------------------------- | ---------------------- | ------------------------------------------ |
| Dashboard                   | `/dashboard`                | ✓        | ✓          | Portal                 | Portal                        | Portal                 | none                                       |
| Notifications (inner page)  | `/notifications`            | bell     | bell       | bell                   | bell                          | bell                   | none (not in the sidebar)                  |
| Authorization Center        | `/authorization-center`     | –        | –          | –                      | Authorization                 | –                      | HR Manager title (navigation only)          |
| Leave Management            | `/leave-management`         | ✓        | ✓          | Portal                 | Portal                        | Portal                 | none                                       |
| Loan Requests               | `/employee-cooperative`     | ✓        | ✓          | Portal                 | Portal                        | Portal                 | none                                       |
| My Payslips                 | `/my-payslips`              | ✓        | ✓          | Portal                 | Portal                        | Portal                 | none                                       |
| Request Training            | `/request-training`         | ✓        | ✓          | Portal                 | Portal                        | Portal                 | none                                       |
| Document Hub                | `/companydocuments`         | ✓        | ✓          | Portal                 | Portal                        | Portal                 | none                                       |
| Staff Complaints (employee) | `/staff-complaints`         | ✓        | ✓          | Portal                 | Portal                        | Portal                 | none                                       |
| Exit Management             | `/exit-management`          | ✓        | ✓          | Portal                 | Portal                        | Portal                 | none                                       |
| HR Dashboard                | `/hr-dashboard`             | –        | –          | ✓                      | ✓                             | ✓                      | `isHR`                                     |
| Employees                   | `/employees`                | –        | –          | ✓                      | ✓                             | ✓                      | `isHR`                                     |
| Recruitment                 | `/recruitment`              | –        | –          | ✓                      | ✓                             | ✓                      | `isHR`                                     |
| Recruitment Approvals       | `/RecruitmentApprovals`     | –        | –          | ✓                      | ✓                             | ✓                      | `isHR`                                     |
| Onboarding                  | `/onboarding`               | –        | –          | ✓                      | ✓ (granted 29 Nov)            | –                      | `MANAGE_ONBOARDING` (API requires it)      |
| Staff Movement              | `/staff-movement`           | –        | deferred   | ✓                      | ✓                             | – (no employee record) | `isHR` + employee record                   |
| Exit Review                 | `/ExitApprovals`            | –        | –          | ✓                      | ✓                             | ✓                      | `isHR`                                     |
| Leave Approvals             | `/leave-approvals`          | –        | Team       | ✓                      | ✓                             | ✓                      | supervisor flag or `isHR`; backend record checks remain authoritative |
| Payrolls                    | `/payroll`                  | –        | –          | ✓                      | ✓                             | ✓                      | `isHR`                                     |
| Payslips (HR)               | `/payslips`                 | –        | –          | ✓                      | ✓                             | ✓                      | `isHR`                                     |
| Cooperative & Loans         | `/cooperative`              | –        | –          | ✓                      | ✓                             | ✓                      | `isHR`                                     |
| Training Requests Review    | `/training-request-reviews` | –        | –          | ✓                      | ✓                             | ✓                      | `isHR`                                     |
| Documents (HR)              | `/documentmanagement`       | –        | –          | ✓                      | ✓                             | ✓                      | `isHR`                                     |
| Staff Complaints (HR)       | `/complaint-management`     | –        | –          | perm                   | perm                          | perm                   | `MANAGE_COMPLAINTS` / `APPROVE_COMPLAINTS` |
| User Management             | `/usermanagement`           | –        | –          | –                      | –                             | ✓                      | `isAdmin`                                  |
| Install App                 | `/installapp` (no route)    | –        | –          | –                      | –                             | ✓                      | `isAdmin`                                  |

"Portal" means inside the collapsed Employee portal group. No new permission or flag was introduced. Route-level access is unchanged: hiding a link does not block the route (see §6).

## 4. Features retained, relocated or hidden

- **Retained, regrouped:** every existing destination except Staff Movement for non-HR users. This includes Payslips (HR), Recruitment Approvals and the HR Dashboard (analytics), which the target list did not name.
- **Relocated:** Staff Movement moves from the top of both lists to HR resources › Workforce management. Authorization Center is a dedicated first group for HR Managers only.
- **Hidden:** Staff Movement for ordinary employees. Authorization Center navigation for employees, supervisors, HR Officers and Super Admin; their existing secured direct-route behavior is unchanged.
- **Removed from the sidebar (still reachable):** Notification Hub, now opened from the bell's "View all" (§2.7).
- **Bug fixes in scope:** HR Manager title detection accepts "Human Resource Manager" and "Human Resources Manager" as well as "HR Manager", including prefixed titles such as "Chief Human Resource Manager". Active state also matches nested routes such as `/staff-movement/123`. The group containing the current page opens on load and refresh.

## 5. Naming discrepancies (existing labels kept)

| Target name           | Existing label kept      |
| --------------------- | ------------------------ |
| Leave Request         | Leave Management         |
| Payslips (employee)   | My Payslips              |
| Documents (employee)  | Document Hub             |
| Exit Request          | Exit Management          |
| Exit Management (HR)  | Exit Review              |
| Leave Management (HR) | Leave Approvals          |
| Payroll               | Payrolls                 |
| Cooperatives & Loans  | Cooperative & Loans      |
| Training Requests     | Training Requests Review |
| Dashboard (HR)        | HR Dashboard             |

Renaming these is a one-line change per item once product confirms the labels.

### 5.1 Personal and HR workflow separation (18 Dec 2026)

- Personal Leave Management contains only the page header and **New leave request** action, leave balance summary and personal leave history. The conditional **My Leave**, **Employee Leave** and embedded approval tabs were removed.
- HR Officer and HR Manager employee-leave review stays under **HR resources → Leave Approvals**. HR Officer review work for recruitment, training, documents, complaints, exits and employee maintenance likewise stays in its existing HR Resources destination.
- Supervisor direct-report Leave decisions now have a **Team management → Leave Approvals** entry in addition to notifications. Visibility reads the existing `isSupervisor` flag; the page and API still restrict actionable rows to the persisted reporting line. Removing Authorization navigation does not change supervisor authority.
- The audit found no equivalent cross-workspace tab duplication in employee loans/HR cooperative loans, employee training/HR training review, Document Hub/HR Documents, employee complaints/HR complaint management, Exit Management/Exit Review or My Payslips/HR Payslips. Those existing separated destinations were preserved.
- Personal Leave Management now uses the shared page header, statistic cards and data-panel loading/empty/error patterns, exposes labelled progress values and fixes selected-attachment removal. These are presentation and interaction corrections, not leave-policy changes.

## 6. Staff Movement: risks and dependencies

- **Supervisor link deferred.** For every non-HR user, `/staff-movement` currently presents the employee self-initiation experience: page copy "Request a change of assignment…", a "New request" button and the `EMPLOYEE_VOLUNTARY` path. That contradicts the revised rule, so the Team management › Staff Movement entry is defined but switched off (`SUPERVISOR_STAFF_MOVEMENT_READY = false` in `Layout.jsx`). Turn it on when the supervisor-initiated workflow ships.
- **Hiding the link is not enforcement.** These remain reachable and need remediation in the workflow revision:
  - Frontend `/staff-movement`, `/staff-movement/new`, `/staff-movement/:id` (no route guard; any signed-in user).
  - Backend `GET/POST /api/v1/staff-movement/requests`, `GET/PATCH /requests/:id`, `POST /requests/:id/actions`, `GET /requests/options` (authentication only at the router; eligibility is decided in the service).
  - `EMPLOYEE_VOLUNTARY` is still an accepted initiation path (`staff-movement.intake.ts`) with participant rules in `staff-movement.participants.ts`, so ordinary employees can still create voluntary drafts through the API.
- **Reviewer reach.** Configured HOD reviewers who are not HR lose the sidebar link to their assigned queue. They can still open requests from Notification Center links. The revised design plans role-specific tabs inside the module.
- **Super Admin** has no employee record, so Staff Movement stays hidden for them, as before.

## 7. Acceptance criteria

1. Dashboard is the first item in every workspace (flat list, HR resources, Employee portal).
2. Orders match §2 for each role. Headings appear only above visible items and are not interactive.
3. Employees and supervisors see a flat list with no collapsible groups.
4. HR resources is expanded by default; Employee portal, Authorization and Administration are collapsed by default, except that the group containing the current page opens on load and refresh.
5. Staff Movement is absent for ordinary employees and non-HR supervisors, and present under Workforce management for HR users with an employee record.
6. Every link resolves to its existing page (except the pre-existing `/installapp`).
7. The active state is correct after navigation and refresh, including nested Staff Movement routes.
8. Long sidebars scroll; collapsed desktop mode shows icons only with tooltips and no headings.
9. The mobile drawer opens from the hamburger and closes via backdrop, close control and item selection. The notification bell stays in the top bar.
10. No new console errors or failed requests caused by navigation. Lint, build and diff checks pass.

## 8. Implementation scope

`src/pages/Layout.jsx` only: navigation configuration, section rendering, visibility and open-state logic. `DESIGN.md` §10 and `../Orbit360-BE/docs/PROJECT-TODO.md` are updated. No changes to routes (`index.jsx`), pages, `ui/sidebar`, permissions, backend or database. The temporary verification account (§9) is removed after testing.

Two additions found during live testing:

- **Mobile close button.** The drawer had no visible close button; the shared `ui/sidebar` hides the sheet's built-in one (`[&>button]:hidden`, unchanged since the initial commit). `Layout.jsx` now renders an icon-only close button (`aria-label="Close navigation menu"`) in the drawer header on mobile only. The shared component is untouched.
- **Landing-page exception.** Everyone lands on the employee `/dashboard` after sign-in, so the "open the group containing the current page" rule would always expand the Employee portal for HR users. On `/` and `/dashboard` the collapsed default wins; every other Employee portal page still opens its group on load and refresh.

## 9. Verification record (29 Nov 2026)

Reported separately as required by `AGENTS.md`.

| Check                                                                   | Result                                                                                                                          |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Frontend production build (`vite build`)                                | Passed (existing large-chunk and Browserslist warnings)                                                                         |
| Frontend unit tests (`node --test` on the 4 existing `*.test.js` files) | 12 of 12 passed                                                                                                                 |
| ESLint, changed file (`src/pages/Layout.jsx`)                           | 0 errors, 0 warnings. Repository-wide lint was not re-run; it has known existing failures.                                      |
| Prettier, changed files                                                 | `Layout.jsx` and this document pass. `DESIGN.md` already failed Prettier at `HEAD`; its existing formatting was left unchanged. |
| `git diff --check` (both repositories)                                  | Passed                                                                                                                          |
| Backend tests                                                           | Not applicable; no backend code changed                                                                                         |
| Mocked browser tests                                                    | None                                                                                                                            |
| Live browser tests                                                      | Passed (below)                                                                                                                  |
| Product-owner acceptance                                                | Pending                                                                                                                         |

### Live browser verification

Local backend (port 3000) and Vite frontend (port 5173), signed in through the visible login page, in the Claude desktop in-app browser.

| Account                                                                                                                                                                             | Verified                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Temporary ordinary employee `nav-test-employee@example.invalid` (created for this test because every seeded employee account has direct reports; deleted afterwards, 0 rows remain) | Flat list in §2.1 order, no groups or headings, no Staff Movement. Staff Complaints link plus refresh keeps the active state. Mobile (375px): drawer closed by default, opens from the hamburger, closes via the new close button, Escape, backdrop click and item selection, no horizontal overflow, bell in the top bar. Direct `/staff-movement` still loads with "New request" (see §6).                                                       |
| `test-supervisor@gmail.com`                                                                                                                                                         | §2.2 order with Team management and Self service headings, no dropdowns. Authorization Center link plus refresh keeps the active state.                                                                                                                                                                                                                                                                                                            |
| `test-hr@gmail.com` (HR Officer, not a supervisor)                                                                                                                                  | HR resources expanded, Employee portal collapsed on landing, no Authorization section. All three headings shown. The sidebar scrolls (content 837px in a 644px viewport). The HR link and `/staff-movement/new` after refresh both keep Staff Movement active. Refreshing `/leave-management` opens the Employee portal with the item active. All 23 visible links opened their existing pages with content. No failed API requests.               |
| `test-hr-manager@gmail.com` (title "Chief Human Resource Manager")                                                                                                                  | Detected as HR Manager: HR resources expanded, Authorization and Employee portal collapsed. Authorization Center appears exactly once; refreshing it opens Authorization with the item active. Collapsed desktop mode shows 24 unique icons in hierarchy order with no headings or group buttons and 2 separators. Mobile drawer shows the groups and headings, close button and scrolling. 0 runtime errors after sign-in, 0 failed API requests. |
| `admin@orbit360.com` (Super Admin)                                                                                                                                                  | HR resources expanded; Employee portal and Administration collapsed. Employee portal shows Team management because admins are reported as supervisors. No Staff Movement (no employee record). User Management opens. `/installapp` renders an empty page (pre-existing).                                                                                                                                                                          |

Console errors observed were pre-existing or transient: 401s and a `logger.error` misuse in `apiClient.js` raised on the login page by the expired-session refresh; the Radix "`DialogContent` requires a `DialogTitle`" warning from the shared mobile sidebar sheet; a duplicate React key (`2026-03`) in a Payroll page select; and hot-reload errors while `Layout.jsx` was mid-edit, which did not recur after the final code loaded.

Screenshots (local, not committed): `C:\Users\kelly\Projects\Orbit360\nav-verification-screenshots\`, files `01-employee-desktop.jpg` through `10-super-admin-administration.jpg` (employee desktop and mobile, supervisor, HR Officer top and scrolled, HR Manager expanded, collapsed and mobile, Super Admin).

### Product review changes (29 Nov 2026)

Changes after the first review: Notification Hub removed from the sidebar (§2.7); Authorization placed first for HR Managers (§2.4); new shared `BackButton` (DESIGN.md §6, Inner pages); Notifications filters moved to `FilterSelect`.

| Check                                                                      | Result                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Build, 12 frontend unit tests, ESLint on changed files, `git diff --check` | Passed                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Prettier                                                                   | `Layout.jsx`, `BackButton.jsx`, `index.js` and this document pass. `NotificationCenter.jsx` was never Prettier-formatted (long single-line JSX), so only the changed lines were edited and the file was not reformatted.                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Live, `test-hr-manager@gmail.com`                                          | Sidebar order is Authorization (collapsed), HR resources (expanded), Employee portal (collapsed). No `/notifications` link anywhere in the sidebar. Bell › **View all** opens Notifications, with no sidebar item active. The page has the back arrow, the shared header with Preferences and Mark all read buttons, and two `FilterSelect` dropdowns and no native selects. Category › Loans showed "Category: Loans" in the active style and only loan notifications (3). Show › Unread showed "Show: Unread". Back returned to `/dashboard`; opening `/notifications` directly (history index 0) and pressing back also went to `/dashboard`. 0 runtime errors. |

Screenshots: `11-hr-manager-authorization-first.jpg`, `12-notifications-inner-page.jpg`, `13-notifications-category-dropdown.jpg` in the same folder.

## 10. UX2 correction verification (18 Dec 2026)

- Installed Microsoft Edge against the actual frontend, backend and local `orbit360_dev` passed retained Employee, Supervisor, HR Officer and HR Manager role checks.
- Authorization Center navigation was absent for Employee, Supervisor and HR Officer and present once for HR Manager. The Supervisor's existing direct route still rendered, and HR Officer/Manager retained **HR resources → Leave Approvals**.
- Personal Leave Management rendered no role-dependent tabs and consistently showed its page header/action, balance summary and personal history. Shared skeleton, empty and retry/error structures replaced the page-local loading presentation.
- Desktop and 390px mobile layouts had no page-level horizontal overflow. Before/after screenshots are under ignored `test-results/ux2-ux5/`.
- The focused Leave security suite passed its negative access cases, persisted a legitimate direct-supervisor decision and completed an eligible owner cancellation through rendered UI; its exact owned rows and notifications were removed.
- HR Analytics live acceptance passed all 15 groups, including shared date-picker behavior and the corrected role navigation. Frontend lint passed with zero errors and 19 inherited warnings; frontend and backend production builds passed; seven focused backend dashboard tests passed.

Product acceptance of the UX2-UX5 cycle remains pending Amelia. This correction does not claim complete application-wide accessibility acceptance or resolve the documented live-acceptance gaps in other state-changing modules.
