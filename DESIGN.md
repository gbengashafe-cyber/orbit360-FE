# Orbit 360 Design System

**Status:** approved 25 Nov 2026. This is the single source of truth for how Orbit 360 looks and behaves.
Everyone working on `orbit360-FE` (people and AI agents) follows it for new work and for any screen they touch.

- Visual reference with live examples: [`docs/design/design-system-proposal.html`](docs/design/design-system-proposal.html) (open it in a browser).
- Implementation status: **Steps 1–4 are closed following the product designer's visual review.** This records product design sign-off; it does not assert automated or comprehensive browser testing.
- Live reference in the running app: `/design-system` (development builds only; it renders the real components).

### Where things live

| Need                                                                                                                                      | Use                                                                                                                                                                                    |
| ----------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Buttons, inputs, select, dropdown menu, dialog, sheet, popover, calendar, table, tabs, tooltip, badge, card                               | `@/components/ui/*` (restyled shadcn)                                                                                                                                                  |
| Page header, status badge, table shell + pagination, row ⋯ menu, empty state, stat card, form section/field, confirm dialog, date pickers | `@/components/system`                                                                                                                                                                  |
| Date and money formatting (`formatDate`, `formatDateRange`, `formatDateTime`, `formatCurrency`, `countWorkingDays`)                       | `@/components/system`                                                                                                                                                                  |
| Toasts                                                                                                                                    | `toast` from `sonner` (`toast.success`, `toast.error`, `toast.info`, `toast.warning` for the pending tone, `toast()` for neutral)                                                      |
| Colours                                                                                                                                   | Tailwind tokens: `bg-primary`, `text-muted-foreground`, `border-border`, `bg-brand-50`, `text-status-danger`, `bg-status-success-bg`, … (`gray-*`/`slate-*` map to the Orbit neutrals) |
| Type scale                                                                                                                                | `text-page-title`, `text-section-title`, `text-card-title`, `text-body`, `text-label`, `text-caption`                                                                                  |
| Floating surfaces                                                                                                                         | `shadow-overlay` (the only shadow)                                                                                                                                                     |

---

## 1. Principles

1. **Quiet by default.** White and grey do most of the work. Borders separate things; shadows only lift things that float (menus, popovers, dialogs, toasts).
2. **One accent, used on purpose.** Brand blue marks the one primary action, the active page, links and focus. Nothing else.
3. **Icons earn their place.** An icon stays only if it helps someone find or recognise something faster.
4. **One status language.** Every module uses the same five status tones and plain-English labels.
5. **Dense, readable data.** 14px text, compact rows, right-aligned money in tabular figures.

## 2. Colour

### Brand

| Token       | Hex       | Use                                                            |
| ----------- | --------- | -------------------------------------------------------------- |
| `brand-600` | `#1A66E3` | Primary buttons, active nav, links, focus ring (from the logo) |
| `brand-700` | `#1553BD` | Hover / pressed                                                |
| `brand-100` | `#DCE8FC` | Focus ring halo, selected row                                  |
| `brand-50`  | `#EEF4FE` | Active nav background, selected range in calendars             |
| `indigo`    | `#14069A` | Logo and charts only                                           |

### Neutrals (slightly blue-biased)

| Token      | Hex       | Use                           |
| ---------- | --------- | ----------------------------- |
| `gray-0`   | `#FFFFFF` | Cards, inputs, popovers       |
| `gray-50`  | `#F6F8FB` | Page background, table header |
| `gray-100` | `#EEF1F6` | Hover, table row dividers     |
| `gray-200` | `#E2E7EF` | Borders                       |
| `gray-300` | `#CBD3DF` | Input borders                 |
| `gray-500` | `#636D7E` | Secondary text, captions      |
| `gray-700` | `#363F4F` | Labels                        |
| `gray-900` | `#141A26` | Body text, headings           |

`gray-500` (`--muted-foreground`) meets WCAG AA for text on `gray-0` (5.2:1), `gray-50` (4.9:1) and `gray-100` (4.6:1). Don't use it for text on `gray-200` or darker, and don't lower its opacity. It was darkened from `#6B7689` on 24 Dec 2026.

### Status tones

| Tone      | Text      | Background | Border    | Meaning                                    |
| --------- | --------- | ---------- | --------- | ------------------------------------------ |
| `pending` | `#8A5300` | `#FFF4DE`  | `#F2D49A` | Waiting for someone                        |
| `info`    | `#1553BD` | `#EEF4FE`  | `#C9DBFA` | In progress, active                        |
| `success` | `#157347` | `#E8F6EE`  | `#BFE5CF` | Approved, completed                        |
| `danger`  | `#B42318` | `#FDECEA`  | `#F5C2BD` | Rejected, errors (solid button: `#D92D20`) |
| `neutral` | `#4D5769` | `#EEF1F6`  | `#D7DDE7` | Cancelled, draft                           |

### Colour rules

- **Do:** brand blue for the main action, active nav, links and focus; status tones only for status, alerts, validation and toasts; everything else neutral.
- Primary action buttons use Orbit primary blue (`bg-primary`). Green is reserved for semantic success states, not ordinary primary actions.
- **Don't:** gradients anywhere (`bg-gradient-*`), a different colour per stat card or module, raw hex values in pages, Tailwind palette colours (`purple-500`, `emerald-600`, …) in pages, coloured shadows.
- Once step 1 lands, colours are used only through tokens (`bg-primary`, `text-muted-foreground`, `border-border`, status token classes). The shadcn CSS variables in `src/index.css` map to the values above (`--primary` = brand-600, `--background` = gray-50, `--border` = gray-200, …).

## 3. Typography

One family: **Inter** (self-hosted with the app so the installable app works offline). The logo keeps its own wordmark.

| Role           | Size / line height | Weight |
| -------------- | ------------------ | ------ |
| Page title     | 24 / 32            | 600    |
| Section title  | 18 / 28            | 600    |
| Card title     | 16 / 24            | 600    |
| Body (default) | 14 / 20            | 400    |
| Label          | 13 / 18            | 500    |
| Caption        | 12 / 16            | 400    |

- Money, counts and dates use `tabular-nums`. Money is right-aligned with separators and kobo: `₦1,250,000.00`.
- Sentence case for titles, buttons and labels ("New loan request", not "New Loan Request"). No ALL CAPS values.

## 4. Dates

- **Interface:** `02 Dec 2026` (two-digit day, short month, full year) in tables, lists, date pickers, dialogs and toasts.
  - Ranges: `01 Dec 2026 – 28 Feb 2027`. With time: `02 Dec 2026, 14:30`.
  - Always in **Africa/Lagos**. Use the shared `formatDate` helper (step 1); never `toLocaleDateString()`.
- **Exception:** notification messages keep the approved copy with `DD/MM/YYYY`, e.g. "Your leave request submitted on 02/12/2026 has been approved." These are generated by the backend.

## 5. Spacing, radius, elevation

- **Spacing:** 4px grid. Use 4, 8, 12, 16, 24, 32, 48. Use `gap` on flex/grid instead of per-element margins.
- All feature pages use consistent responsive horizontal padding and content alignment, so page headers, toolbars and content surfaces line up across modules.
- **Radius:** 4px badges · 6px buttons and inputs · 8px cards, dialogs, popovers, toasts. No `rounded-xl/2xl` on surfaces; `rounded-full` only for avatars and dots.
- **Elevation:** two levels only.
  - Flat + 1px border: cards, tables, panels.
  - Overlay shadow (`0 8px 24px rgba(20,26,38,.12), 0 1px 2px rgba(20,26,38,.08)`): menus, popovers, dialogs, toasts.
  - Never `shadow-lg/xl/2xl` on cards or buttons.

## 6. Components

### Buttons

| Variant                            | Use                                                      |
| ---------------------------------- | -------------------------------------------------------- |
| Primary (solid brand)              | The one main action on a page or dialog                  |
| Secondary (white, gray-300 border) | Other actions                                            |
| Ghost                              | Low-emphasis actions, toolbar actions                    |
| Destructive (solid red)            | **Only** the confirm button inside a confirmation dialog |
| Link                               | Inline navigation                                        |

- Sizes: 36px default, 32px small. Text buttons have **no icons**.
- Icon-only buttons are allowed for universal actions (refresh, close, more, previous/next) and always have an `aria-label` and tooltip.

### Inner pages (`BackButton`)

A page that isn't in the sidebar (opened from the bell, a link or a row) shows an icon-only `BackButton` to the left of its `PageHeader`. It returns to the previous in-app page; if the page was opened directly, it goes to its `fallback` route (default `/dashboard`). It always carries an `aria-label` and tooltip ("Go back"). Don't add a sidebar item for an inner page.

```jsx
<div className="flex items-start gap-2">
  <BackButton fallback="/dashboard" />
  <PageHeader className="flex-1" title="Notifications" description="…" actions={…} />
</div>
```

### Page header (`PageHeader`)

Title (what the page is), one-line description (what you can do there), actions on the right. **No icon or coloured tile beside the title.** Actions move below the title when they would squeeze it.

Keep the page title, description and content hierarchy consistent across features, using the approved type scale and spacing.

### Tables and tabs

- Do not add table headings or descriptions that repeat the page title. Retain a heading when it is needed to distinguish multiple datasets.
- Table toolbars contain only relevant functional controls, such as applicable filters, search and actions.
- Use the shared `Tabs` without local classes. Tabs stay on one row that scrolls sideways when space is short; they never wrap. Show a count with `TabsCount` inside the tab.

### Forms

Label above the field (13px/500), 36px inputs with gray-300 border and brand focus ring, hint or error text under the field (12px). Field errors are shown inline under the field, never in a toast.

Wrap every field in `FormField` so labels and spacing match. Text inputs (`Input`), selects (`SelectTrigger`), searchable lookups (`Combobox` from `@/components/shared/combobox`) and file pickers (`FileField`) share the same 36px height, border, padding, muted placeholder and focus ring. Don't use the browser's native file control (`<Input type="file">`); use `FileField`, which shows a "Choose file" button and the selected file name, or `MultiFileField` for several files, each with its own remove button.

- **Side sheet forms:** use `FormSheet`. The title and buttons stay in view, clicking outside doesn't discard what was typed, and a failed request is shown above the buttons.
- **Validation:** no browser pop-ups and no single banner for field errors. Spread `fieldAria(id, error)` on the control so its message is announced; on submit, focus moves to the first invalid field.
- **Read-only values** (employee facts in a form, a details dialog) use `DetailList`.

### Select (single value from a list)

Same height and border as text inputs; a check marks the chosen option; lists longer than about 8 items get a search box (combobox).

### Dropdown menu (row and page actions)

- **Any table where rows can have more than one action shows a single `⋯` button on every row** that opens a dropdown menu, even on rows where only one item applies, so the column lines up.
- Actions that don't apply to a row are hidden from its menu.
- Items are text only. The destructive item is last, in red, and ends with "…" when it opens a confirmation.
- Clicking anywhere on a row opens its details. A table with only one possible action has no menu; the whole row is clickable.
- Clickable rows use `rowOpenProps(open)`, so Enter opens them and Enter on the `⋯` button only opens the menu.

### Date picker (`DatePicker`, `DateRangePicker`)

Replaces the native `<input type="date">`. The field shows `02 Dec 2026`; the calendar starts weeks on Monday; weekends and public holidays are greyed out when a form counts working days; ranges show the count of working days.

### Modal (dialog)

- Title is a question or a task; description says what will happen.
- Buttons say exactly what they do ("Keep request" / "Cancel request", never "Yes" / "No"). Primary action on the right; footer on a gray-50 band.
- Forms longer than one screen open in a side sheet instead (`FormSheet`).
- Closing a dialog or sheet returns focus to the row or button that opened it. The shared `Dialog` and `Sheet` do this.

### Toasts (Sonner only)

- **One system:** Sonner (`toast` from `sonner`). The custom `NotificationBar` / `NotificationContext` / `showToast` helper is being retired; don't use it in new code.
- **Five tones**, each with its own tinted background, border, icon and title colour: `success`, `error` (danger), `info`, `pending` (warning), `neutral`.
- **One shape:** icon, title, one line of text, close button. **No buttons or links inside toasts**, so every toast is the same height. Text longer than one line is cut with "…".
- Errors stay until dismissed; the rest close after 5 seconds. Position: top right.
- Real-time notification banners use the `info` tone.

| Situation                                                         | Feedback                                                           |
| ----------------------------------------------------------------- | ------------------------------------------------------------------ |
| An action finished and the screen doesn't already show the result | Success toast ("Leave request submitted")                          |
| An action failed                                                  | Error toast ("Couldn't submit your request")                       |
| Something happened elsewhere that affects the user                | Info toast (real-time notification)                                |
| A warning about time or state                                     | Pending toast ("Session ends in 2 minutes")                        |
| Something was cancelled, removed or undone                        | Neutral toast ("Loan request cancelled")                           |
| Page data couldn't load                                           | Inline error in the page, no toast                                 |
| A form field is wrong                                             | Inline message under the field, no toast                           |
| The result is already visible                                     | No toast                                                           |
| Signing in                                                        | No toast: a greeting in the dashboard header ("Good morning, Ada") |

### Empty, loading and error states

- Empty: a short title, one sentence, and at most one action. No illustrations or big icons.
- Loading: skeleton rows for tables and lists. The page header stays visible.
- Error: inline message in the panel with the cause and how to recover (`LoadError`, built into `DataPanel`), never an empty state and never a toast.
- Access denied: `AccessDenied` for a whole page; a refused list shows "Access denied" in its panel, without "Try again". Use it only when permissions are known.
- A figure that is loading or failed to load shows "–", never zero.
- Load page data with `useLoad` (`@/hooks/use-load`): it clears old data and errors, ignores replaced requests and supplies the retry. Pass `DataPanel` the rejected request, not only its message, so a 403 is recognised.

### Stat cards (`StatCard`)

Neutral surface. Colour only when the number is itself a status (e.g. a pending count uses the pending tone). Never a different colour per card. Give cards that hold money at least 15rem, with fewer per row on narrow screens, so large amounts fit.

## 7. Status labels (`StatusBadge`)

Badges show a dot plus a sentence-case label, never raw values like `PENDING_REVIEW`. One shared map covers every module:

| Tone    | Label(s)                                                                                            | Values                                                                                                                     |
| ------- | --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| pending | Pending review · Pending approval · Awaiting supervisor · Awaiting HR review · Awaiting HR approval | `pending`, `PENDING_REVIEW`, `PENDING_APPROVAL`, `PENDING_SUPERVISOR_APPROVAL`, `PENDING_HR_REVIEW`, `PENDING_HR_APPROVAL` |
| info    | Awaiting disbursement · Active · On leave                                                           | `PENDING_DISBURSEMENT`, `ACTIVE`, `ON_LEAVE`                                                                               |
| success | Approved · Paid off                                                                                 | `approved`, `APPROVED`, `PAID_OFF`                                                                                         |
| danger  | Rejected                                                                                            | `rejected`, `REJECTED`, `SUPERVISOR_REJECTED`, `HR_REJECTED`, `REJECTED_BY_REVIEWER`, `REJECTED_BY_APPROVER`               |
| neutral | Cancelled · Draft                                                                                   | `CANCELLED`, `draft`                                                                                                       |

New statuses are added to the map in `src/components/system/status.js`, not styled locally (no new `getStatusColor` functions). Unknown values render as a neutral badge with a readable label.

Priority and urgency (low to critical) use `PriorityBadge`: the same tones, without the dot, so they aren't read as a status.

## 8. Icons

One set (`lucide-react`), 16px (18px in the sidebar), stroke 1.75.

- **Keep icons in:** sidebar navigation; icon-only buttons (refresh, close, more actions, pagination); alerts and toasts (to show their tone); inputs where the icon is the meaning (search, calendar).
- **Remove icons from:** page titles (including coloured tiles); card and section titles; text buttons ("New loan request" needs no plus); form labels; stat cards.

## 9. Copy

- Write from the user's side: name things the way employees and HR say them.
- Buttons state exactly what happens ("Submit request", "Download schedule (CSV)").
- Errors say what went wrong and how to fix it, without apologising.

## 10. Navigation and app shell

Step 2 implements the shared sidebar, top bar and mobile navigation drawer. The app shell uses the sidebar design tokens, 18px Lucide navigation icons, compact 36px navigation rows, and the standard active state (`brand-50` background with brand text). On desktop, collapsing the sidebar retains every permitted navigation destination as an icon with a hover label. It uses borders and separators for hierarchy; navigation surfaces do not use gradients or decorative shadows.

### Navigation principles (permanent)

1. **Dashboard comes first** in every workspace: the flat employee list, HR resources and the Employee portal.
2. **Employees and supervisors get direct navigation.** No collapsible portal groups. Authorization Center is not a sidebar destination for supervisors; supervisors get a direct **Team management → Leave Approvals** destination for their persisted direct-report queue, while other legitimate actions remain available through notifications and their secured workflow routes.
3. **Collapsible groups are for HR and admins only.** HR resources starts expanded. Employee portal, Authorization and Administration start collapsed. The group containing the current page opens on load and refresh so the active item is always visible.
4. **Section headings group related items.** They are plain, non-interactive labels (12px caption, medium weight, uppercase, muted), subordinate to the items. They are never dropdowns and never nested. A heading is hidden when none of its items are visible. Ordinary employees, who have only one section, see no headings.
5. **No duplicate destinations.** An item appears once per user. HR users find Staff Movement and role-appropriate review queues in HR resources. Only HR Managers find the Authorization Center in Authorization, which is their first group; HR Officers use the dedicated HR Resources review pages.
6. **Personal and organizational work stay separate.** Employee Portal destinations show only the signed-in employee's requests and history. HR-wide review and administration belong under HR Resources. Personal Leave Management contains its page header and request action, leave balance summary and personal leave history—never employee-wide or approval tabs.
7. **Inner pages aren't sidebar items.** Pages reached from somewhere else, such as notification history (from the bell's "View all") and notification preferences, use a `BackButton` instead of a sidebar entry.
8. **Navigation never grants access.** Visibility only reads existing flags (`isHR`, `isSupervisor`, `isAdmin`, permissions, employee record). Hiding a link does not secure its route; enforce access in the route and API.
9. **Unfinished features stay out of the navigation.** Add an item only when its route works for that audience, and add a heading only when it has a working item.
10. Items keep the shell styling: 36px rows, 18px icons, `brand-50` active background. Nested routes (`/staff-movement/123`) keep their parent item active.

### Approved hierarchy (corrected 18 Dec 2026)

Full audit, permission matrix and route map: [`docs/NAVIGATION-RESTRUCTURE.md`](docs/NAVIGATION-RESTRUCTURE.md). Existing labels are kept where they differ from the conceptual names.

| User type | Sidebar |
| --- | --- |
| Employee | Dashboard, Leave Management, Loan Requests, My Payslips, Request Training, Document Hub, Staff Complaints, Exit Management. No headings. |
| Supervisor | Dashboard · **Team management:** Leave Approvals; Staff Movement when authoritative capabilities allow initiation · **Self service:** the employee items above. Direct-report leave eligibility still comes from the backend reporting relationship, not navigation. |
| HR Officer | **HR resources** (expanded): HR Dashboard · **Workforce management:** Employees, Recruitment, Onboarding, Staff Movement, Exit Review · **HR operations:** Leave Approvals, Payrolls, Payslips, Cooperative & Loans, Training Requests Review, Documents · **Employee relations:** Staff Complaints (complaint permissions). **Employee portal** (collapsed): personal employee destinations only. |
| HR Manager | **Authorization** first (collapsed): Authorization Center, shown once and not repeated in the Employee portal. Then the HR Officer groups, plus Recruitment Approvals (`APPROVE_JOB_POSTINGS`) after Recruitment. |
| Super Admin | HR resources, Employee portal and **Administration** (collapsed): User Management. Authorization Center navigation remains HR Manager-only. |

Reserved headings, added only when their modules ship: **Performance & development** (KPI Management, Performance, Appraisals) and Disciplinary Action under **Employee relations**.

### Top bar and mobile drawer

The shared top bar contains the navigation control and the existing Notification Center bell. The bell is the only entry point to notification history: its "View all" link opens `/notifications`, an inner page with a back control. The shell does not alter notification polling, preferences, read state, acknowledgement or duplicate-alert suppression.

On mobile, the sidebar is a closed-by-default drawer. The menu button opens it, the backdrop closes it, and selecting a navigation item closes it. The notification bell remains in the top bar at every breakpoint.

## 11. Rollout

**Steps 1–4: closed following the product designer's visual review.** The earlier implementation notes and checklist below are retained as historical context, not as the current sign-off status. Visual review does not substitute for automated tests or comprehensive browser testing.

1. ✅ Tokens and base components (`src/index.css`, `tailwind.config.js`, shadcn restyle, shared components in `src/components/system/`, dev-only `/design-system` page). No page logic changes.
2. App shell: sidebar, shared top bar with the notification bell, mobile menu.
3. ✅ Initial employee and HR portal standardisation: employee dashboard, HR analytics dashboard, employee loan requests and HR cooperative loans now use the shared page-header/status/formatting patterns. Legacy Material gradients, page-local backgrounds, decorative title tiles and local loan status badges were removed from these views.
4. ✅ Employees and leave management: employee directory, employee list statuses/dates, employee leave requests, embedded approver view and leave approvals now use the shared page header, status, empty-state, date-range and statistic-card patterns. Legacy gradients, page-local backgrounds and local leave status badge styles were removed without changing the existing workflows.
   Additional partial coverage: the employee training request page and authorization center use shared page headers and status badges; authorization details and complaint details also use shared status badges, preserving audience-specific complaint labels.
5. Future work: ESLint guard (flags `bg-gradient-*`, raw hex colours, `shadow-lg/xl/2xl` and Tailwind palette colours in pages) and removal of dead files (`Login copy.jsx` and `RequestTraining_NEW.jsx` await developer confirmation; see B6 in `PROJECT-TODO.md`).

When you change a screen, bring it in line with this document in the same change, without mixing in logic changes.

### Historical Step 3 working checklist

This checklist captures earlier implementation notes before the product designer's visual review; it is not the current closure decision.

- [ ] Recruitment and approvals — partial: shared headers and status badges; forms, cards, dialogs and actions remain.
- [x] Onboarding — shared page header, employee search, private file upload, loading/empty/error states, status/date presentation, responsive checklist and confirmation actions. Distinct reviewer assignment remains a product decision, not a design-system gap.
- [ ] Payroll — pending.
- [ ] HR and employee payslips — pending.
- [ ] Employee training requests and forms — partial: request header and statuses; forms, priority and dialogs remain.
- [ ] HR training review — pending.
- [x] HR documents and employee document hub — shared browser with folder path, search and filters, private upload, row actions, reviewer tab, inline validation and 390px layouts. Product acceptance pending.
- [ ] HR and employee complaints — partial: detail status badge; page and dialogs remain.
- [ ] Employee exits and HR exit review — pending.
- [ ] Authorization center and details — partial: header, summary and some status badges; dialogs and remaining fields remain.
- [ ] Performance and appraisal — pending review of existing components and routing.
- [ ] Notification center and preferences — pending.
- [ ] Other legacy pages, forms and tables — pending.

Latest hierarchy pass: HR and employee complaints, employee exit management, exit approvals, payroll, HR training review, payslips, and document hubs have updated main headings and page surfaces. Their forms, tables and dialogs remain subject to the partial/pending items above.

## Live verification for user-facing changes

Codex and Claude Code must run the local frontend and backend, sign in through the visible application, and exercise each affected user journey using the rendered controls. Inspect desktop and mobile layouts, browser console errors and failed network requests. Confirm writes reach the real backend and survive a page refresh. Use isolated authorized test accounts and remove temporary fixtures after verification.

Report backend automated tests, frontend automated tests, mocked browser tests, live browser tests and product-owner acceptance separately. Record the specific tooling or setup blocker and the journeys still pending whenever a live check cannot run. Fixture responses alone do not establish live acceptance.

Use the shared `Stepper` for sequential forms. Mark the current step, allow revisiting completed stages and validate before advancing. Use shared Select for short lists and searchable Combobox for employee and organizational lookups. Retain selected values on validation failures and explain empty scoped lookups beside the field.
