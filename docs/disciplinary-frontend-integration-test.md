# Disciplinary Action frontend integration test

The test harness ran the module’s development role simulator, React page components, memory router, shared mock services and an isolated session store. It supplied fictional authenticated identities in place of the login provider. A rendered-route check inspects React markup. It does not exercise browser events, layout, login or backend authorisation.

| Scenario | Executed result | Evidence and limits |
| --- | --- | --- |
| 1. Internal Control initiation | Pass in simulation | Rendered intake, saved an incomplete draft with a fictional employee and PDF metadata, rejected premature submission, reopened the attachment, edited and submitted. Verified the owner’s listing data and officer queue. Live login, file chooser and clicks remain unverified. |
| 2. Internal Audit initiation | Pass in simulation | Repeated intake under a distinct identity. Verified that the audit user could see its submission and could not read the unshared control case. |
| 3. Officer investigation | Pass in simulation | Accepted the new case, started investigation, scheduled a hearing with chair and secretary, recorded proceedings and completion, and persisted defence, witness statement, evidence, findings and conclusion. |
| 4. Written Warning | Pass in simulation | Rendered the dependent options for the selected decision, verified the expected description, added additional information and saved the decisions. |
| 5. Others | Pass in simulation | Rendered the custom field and verified the standard selector was absent. Rejected empty custom text, added the custom decision and persisted it in the decision draft before later removal. |
| 6. Multiple decisions | Pass in simulation | Combined Written Warning and Mandatory Training, edited a decision, removed another and saved two decisions. The decision suite executed same-scope conflict and duplicate rejection checks. |
| 7. Approval | Pass in simulation | Submitted a fresh report, located its task, rendered the manager’s report review including the fictional defence, approved it and verified two final decisions in scoped history. |
| 8. Decline | Pass in simulation | Completed and submitted a second fresh report, rejected an empty decline reason and verified a reasoned decline produced no final outcome for that case. |
| 9. Return for editing | Pass in simulation | The approval lifecycle suite exercised correction instructions, draft and revised findings, two return cycles, successive queue tasks, version preservation and locking. |
| 10. Further investigation | Pass in simulation | Approved a fictional further-investigation recommendation. Verified the investigation reopened and no final outcome was created. |
| 11. Security simulation | Pass for tested frontend controls | Both initiating roles were denied on direct renders of management, investigation, hearing, decision, report review, history, approval, analytics and settings routes. Lifecycle tests rejected self-approval, repeated decisions and writes to locked reports. These are frontend simulations only. |
| 12. Responsiveness and interaction | Blocked for browser acceptance | Executed loading, empty and corrupt-store error renders, required-field validation and decision-field switching in markup. Desktop, tablet and mobile layout, scrolling, keyboard navigation, dropdown interaction, modal focus and unsaved-change prompts require live verification. |

## Defect and correction

Reopening a draft without optional policy and witness arrays threw a TypeError during React rendering. Intake now initialises collection defaults before applying saved draft fields. Both initiator flows reproduced the input shape and passed after the correction.

## Checks and reproduction

Run from the frontend repository:

- `node scripts/test-disciplinary-integration.mjs` passed the cross-role harness.
- `node --test $(rg --files src -g '*.test.js')` passed all 31 frontend tests, including 25 module tests.
- `npm run build` passed with a bundle-size warning.
- ESLint passed for the disciplinary module and integration harness. Full `npm run lint` failed with the previously reported 123 errors and 23 warnings.
- The frontend has no type-check script or available TypeScript compiler. Type-checking was not run.

The browser access host reported unavailable. The native Chrome fallback timed out before it returned a usable interface. Live browser acceptance remains outstanding across all scenarios.
