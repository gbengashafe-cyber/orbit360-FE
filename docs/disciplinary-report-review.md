# Disciplinary committee report review

## Implementation plan

1. Assemble the case submission, hearings, investigation and decisions into one report with 22 sections. Reuse the source forms’ validation rules and link checklist issues to the relevant case and form.
2. Use the existing case assignment and manager branch scope for access. Keep drafts, versioned snapshots, approval tasks, notifications and timeline entries in the session-backed case service.
3. Verify access, stale updates, confirmation, locked submissions and initiator confidentiality. Check design-system components, Lagos date formatting, responsive reading and print layout.

## Browser acceptance

Use a fictional assigned case in Lagos Head Office or Abuja Branch. Complete its hearing, investigation and decisions. Choose **Continue to Report Review**.

- Verify the 22 sections against the source forms. Check an incomplete hearing, follow the checklist link and complete the missing information.
- Save a draft, refresh, and check the version and creation date. Open Print Preview and inspect the printed pages at desktop and mobile widths.
- Check the attestation, cancel the submission dialog, then confirm submission. Refresh and verify the locked report and case timeline.
- Sign in as the designated mock HR Manager in the same browser tab and open Pending Approvals. Verify the notification and matching report version. Verify an initiator cannot open the report.
