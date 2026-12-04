# Returned disciplinary reports

1. Show returned reports in the assigned officer’s case queue with the manager’s correction instructions.
2. Compare report sections against the returned snapshot. Edit through existing investigation, decision and hearing forms. Keep the correction summary with the working draft.
3. Validate the working version, save a new locked snapshot and send the resubmission to the manager’s existing queue.
4. Test consecutive returns, assignment, stale updates, preserved history and design-system components. Check the responsive comparison and read-only previous version in the running app.

## Browser acceptance

1. As the assigned HR Officer, open Human Resources → Disciplinary Action → Case Management → Returned for Edit. Open fictional case DA-2026-0016.
2. Review the manager’s instructions and expand submitted version 1. Edit the committee conclusion through Investigation and Findings, then review the DC decisions. Compare the revised conclusion with version 1.
3. Enter a correction summary, save the corrections as a draft and refresh. Verify the summary persists and a blank summary prevents resubmission.
4. Preview the revised report, confirm the attestation and resubmit. Verify the officer sees a locked version 2. In the same browser session, check the HR Manager’s Pending Approvals queue for the resubmitted version and summary.
5. Return the report a second time. Check the new instructions, version 3 working copy, previous manager comments and original evidence. Check the comparison at a narrow screen width.

All 19 disciplinary tests, scoped lint, the production build and Git diff checks passed. Full frontend lint reported 123 errors and 23 warnings. Live browser acceptance remains pending because the browser access host was unavailable.
