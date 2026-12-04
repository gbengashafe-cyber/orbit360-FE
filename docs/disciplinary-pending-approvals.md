# Disciplinary report approvals

1. List assigned approval tasks and display their immutable report versions. Derive queue totals and filters from these same tasks.
2. Validate the authenticated manager, explicit approval permission, assignment, submitter identity, current report version and pending state before writing a decision.
3. Persist the decision, notification, timeline and applicable outcome together. Preserve officer drafts and submitted snapshots across returns.
4. Verify all three decisions, repeat and stale attempts, privacy and role restrictions. Check responsive layout and shared dashboard, table, badge and dialog components.

## Acceptance

In the development app, sign in with the designated test HR Manager and open Human Resources → Disciplinary Action → Pending Approvals. For accounts without the approval permission, explicitly select HR Manager in the development role simulator with the designated test manager account.

- Open the fictional pending report DA-2026-0018. Check search, department and status filters, the decision description, and the read-only report.
- Return the report with a selected section and instructions. In the same browser session, open Case Management as the assigned officer, verify the instructions, revise and resubmit. Review both versions and the previous comments as manager.
- Approve the revised written warning and verify Pending Implementation in Case Management. On a separate report, decline with a reason and verify the officer notification and absence of a sanction.
- Check the table on a narrow screen and refresh after deciding. Confirm a completed review cannot be decided again.

The 19 disciplinary tests, scoped lint and production build passed. Live UI acceptance is pending because the browser access host was unavailable.

The current queue requests /v1/disciplinary/approval-queue. Opening a report retrieves its scoped workspace. Decisions use the selected submitted version ID. A return records the selected correction sections separately from instructions. Live positive-role acceptance remains outstanding.
