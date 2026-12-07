# Disciplinary Action functional completion plan

## Scope

Complete the first backend-backed HR Officer workspace slice and bring the shared navigation for Disciplinary Action, KPI Management, Performance Management and Appraisal Management into alignment with `DESIGN.md`. KPI, Performance and Appraisal functionality remain out of scope.

## Evidence-led findings

- The Disciplinary Dashboard request currently reaches `GET /api/v1/disciplinary` and receives HTTP 403 for the local HR Officer account.
- Case intake and dashboard listing have API entry points, but Case Management actions, Hearing Management, Investigation, Committee Decisions and Committee Report still contain session-backed mock flows.
- Backend workspace endpoints already exist for hearings, investigations, decisions, configuration, approvals, outcomes and closure.
- The current authorization model has company and department fields plus assigned HR Officer checks. No persisted SBU-assignment relation was found.

### Authorization architecture review

- Authentication reloads permissions from `job_role_permissions` through the user’s `jobRoleId`; user administration assigns job role and department, but no SBU assignment is persisted.
- Employees have `companyId` and `departmentId`; departments belong to companies. The product currently labels company as `SBU (Company)`, which is not an authoritative multi-SBU assignment model.
- Employee Management and Disciplinary Action derive scope from company/department and assigned-officer checks. Department scope must not be treated as SBU scope.
- Recommended shared architecture decision: introduce one centrally owned user-to-SBU assignment relationship, managed through existing administrative organizational flows, with a unique user/SBU pair and company ownership enforced by the SBU record. It must support multiple SBUs per HR Officer. HR Managers should receive company-wide scope through company membership and their manager permission, while all queries continue to enforce company isolation. This affects Employee Management, Disciplinary Action and any HR workflow claiming SBU scope, and requires an approved migration/backfill if existing users need assignments. No model or migration was added.

### Permission provisioning blocker

The supported grant mechanism is `job_role_permissions`, loaded on every authenticated request. The isolated fictional acceptance accounts use dedicated local HR job roles: HR Officer with `INITIATE_DISCIPLINARY`, `MANAGE_DISCIPLINARY`, and the minimum additional `LIST_EMPLOYEES` required by the existing case-intake employee selector; HR Manager with `VIEW_DISCIPLINARY` and `APPROVE_DISCIPLINARY`; employee and supervisor accounts with no disciplinary permissions. Provisioning is guarded to `orbit360_dev` and reversible through the cleanup command. No production roles or accounts were changed.

## Implementation sequence

1. Correct shared sidebar grouping, typography, spacing, active states and child-icon treatment without introducing a second navigation system.
2. Improve the dashboard error surface and verify the live 403 cause using the actual authenticated request. Do not weaken backend permission checks.
3. Integrate Case Management with the real workspace and transition APIs, including loading, empty, denied, error and stale-version states.
4. Integrate Hearing Management and Investigation and Findings with the existing backend endpoints, including evidence upload metadata and refresh persistence.
5. Preserve the existing quarantine/download security model; do not bypass malware scanning.
6. Add focused frontend/backend coverage and update the canonical backlog with verified results.
7. Run live browser verification with isolated fictional accounts for HR Officer, HR Manager, employee and supervisor roles.

## Authorization and database boundary

The approved SBU rules cannot be fully enforced from the current schema because no SBU assignment relation or authoritative organizational scope service exists. No migration or database modification will be made in this slice. Before implementing that policy, obtain approval for the source of truth and the required additive schema/API change. Until then, existing company isolation, department scope and assigned-officer checks must remain intact and must not be described as SBU enforcement.

## Verification criteria

- Shared navigation uses the existing sidebar components and preserves HR default expansion, employee-portal collapse and mobile drawer behavior.
- No user-facing Disciplinary Action officer workflow reads or writes the mock store after integration.
- Case, hearing, investigation and evidence changes persist after refresh through the running frontend and backend.
- Unauthorized accounts remain denied by backend permission checks.
- Focused tests, targeted lint and builds pass; live browser results are reported separately.
- No application files are staged, committed or pushed.

## Work completed in this slice

- Shared sidebar hierarchy now uses `HR Resources`, group-level icons for the four reviewed areas, compact child indentation and collapsed-mode icon fallbacks.
- The dashboard distinguishes an authenticated disciplinary 403 from a transport failure and no longer presents the live dashboard as mock data.
- Case Management now loads the case detail and workspace APIs, displays live allegations, evidence, findings, hearings and timeline data, and supports live case transitions and evidence upload.
- Hearing Management and Investigation and Findings now use the existing backend service methods for loading and persistence.
- Frontend targeted lint, 30 focused frontend tests and production build passed. Backend targeted lint, TypeScript check and 9 focused disciplinary tests passed.
- Chrome verification confirmed the shared navigation expansion/collapse behavior and the actual HR Officer authorization failure. Positive workflow persistence could not be exercised because the local HR Officer account has no disciplinary permission grant.

## Authorized local acceptance update — 2026-12-06

- Guarded local provisioning created dedicated fictional HR Manager and HR Officer job roles, plus the existing synthetic employee and supervisor accounts. The officer additionally has `LIST_EMPLOYEES`, which is required by the existing case-intake employee selector; no disciplinary permissions were added to the employee or supervisor accounts.
- Live API checks confirmed the HR Manager can read the disciplinary case list and approval queue. Employee and supervisor requests are rejected by the backend (`403` for case detail and `404` for the protected workspace).
- Chrome acceptance confirmed dashboard loading, case creation/submission, queue persistence, case assignment, hearing scheduling, hearing proceedings and status persistence through refresh. The investigation workspace now loads live allegations and the synthetic investigation was saved through the approved local API path after macOS browser automation could not enter the two finding textareas.
- Positive SBU authorization acceptance remains explicitly blocked: the repository still has no authoritative HR Officer-to-SBU assignment relation. Existing company isolation, department checks and assigned-officer checks remain in force.
- Committee Decisions and Committee Report remain mock-backed in the frontend. The backend configuration endpoint currently returns no active `DC Decisions` options in the local development database, so no decision can be submitted without an approved configuration fixture or policy decision. No database configuration was added.

## Next authorized implementation slice

1. Coordinate the shared SBU assignment source of truth with Amelia and the main developer; do not add a competing relation or migration in this repository.
2. The Committee Decisions and Committee Report operational paths now use `disciplinaryService.saveDecisions`, `submitReport` and the existing workspace data. The guarded local fixture provides one supported Written Warning rule.
3. Continue focused live acceptance for returned-report correction/resubmission, evidence quarantine UI interaction, refresh persistence and outcome closure. API acceptance has verified decision persistence, report submission, manager approval, sanction implementation and closure.

## 2026-12-06 completion update

- HR Manager access is now company-scoped for disciplinary review and outcomes, preserving company isolation while avoiding an unsupported department-as-SBU restriction.
- Returned reports are converted back to a working draft after manager return, allowing correction summaries and resubmission through the existing report API.
- Notification events are emitted by the existing central notification service for report submission, approval and outcome implementation. API verification confirmed eligible manager and officer feed entries for report submission and approval, with generic case references only and no confidential investigation content. Browser navigation verification remains pending because the live browser tab could not be restored after the frontend rebuild.
- The earlier browser-routing issue was resolved by signing into the existing local Chrome tab and using the shared sidebar navigation. The remaining decision/report routes had no eligible completed-hearing fixture because the isolated cases were already in `PENDING_IMPLEMENTATION` or `CLOSED`; no completed history was changed to manufacture another run.

## 2026-12-07 final browser verification

- Live Chrome verification used the isolated `test-hr@gmail.com` HR Officer account against `http://localhost:5173`.
- Verified with actual browser interaction: Disciplinary Dashboard data and status cards, Case Management queue, Hearing Management, Investigation and Findings route, Committee Decisions empty-state handling, notification-center delivery and navigation affordance, Disciplinary History outcome visibility, and dashboard persistence after a browser refresh.
- The browser showed the expected live records: three synthetic cases, two `PENDING_IMPLEMENTATION`, one `CLOSED`; history showed the approved `Written Warning`, `SUBSTANTIATED` finding, approving HR Manager and implemented/closed case.
- Committee Decisions was live and correctly displayed “Select a completed hearing case” because no synthetic case remained eligible. Committee Report, manager approval details and outcome implementation were not replayed in Chrome; those transitions remain API-accepted using the documented fixtures. This avoids mutating completed case history solely for screenshots.
- Screenshots for Dashboard, Case Management, Hearing Management, Investigation and Findings, Committee Decisions, Notification Center and Disciplinary History were captured in the browser session attached to the verification report; no screenshot files were written to the repositories.
- No positive SBU authorization claim is made. The authoritative HR Officer-to-SBU relationship remains a shared architecture and release blocker.

## Release blockers and follow-up

- Pending SBU authorization architecture and enforcement; department/company scope is not an SBU substitute.
- Historical migration rehearsal and backup/upgrade verification remain outstanding.
- Evidence scanning infrastructure is not configured locally; the accepted evidence fixture remains quarantined with `PENDING_SCAN` until an approved scanner is available.
- Unresolved disciplinary policy decisions (including final retention, appeals and sensitive-case visibility) remain outside this slice.
- Notification Center delivery was verified for officer report-return/approval entries; manager browser delivery and every possible notification destination were not separately browser-tested.

## 2026-12-07 acceptance closeout attempt

- Created isolated synthetic case `DISC-2026-000004` through supported authenticated case-create, submit, review and investigation transitions. The backend list confirms it is assigned to the local HR Officer and currently `DC_HEARING_COMPLETED` after supported investigation and hearing preparation.
- The browser rendered `DISC-2026-000004` in the Investigation selector. macOS CUA could populate scope, methodology, summary and employee response, but could not populate the Finding or Justification textareas; Save therefore remained disabled. This is an automation limitation, not a functional defect claim.
- After supported fixture preparation, the backend returned `DISC-2026-000004` in the officer case list, but the already-authenticated Chrome session still showed an empty Committee Decisions selector after a hard refresh. This live-session refresh discrepancy prevented a trustworthy populated-screen acceptance claim.
- No browser acceptance is claimed for findings save, evidence upload, Committee Decisions save, Committee Report submission/correction, manager approval, implementation or closure in this run. Existing API acceptance remains separately recorded.
- Manual handoff: sign in as `test-hr@gmail.com`, open `http://localhost:5173/disciplinary-action/investigation`, select `DISC-2026-000004`, enter dates plus Finding and Justification, save; open `/disciplinary-action/decisions`, select the same case, choose `WARNING` / `Written Warning issued`, save; open the report route and submit; sign in as `test-hr-manager@gmail.com` and use Pending Approvals to return the report, then approve the corrected resubmission; return to the officer account, implement the outcome and close the case. Refresh after each save and record Notification Center entries.
