# Performance cycle management

Extend the shared in-memory performance adapter with a versioned cycle workflow. HR inputters prepare schedules and eligibility, and a separate authorised reviewer approves submissions and active-cycle amendments. Use the existing KPI route, shared form sections, status labels and summary cards. Verify chronology, eligibility overlap, permissions, version conflicts, history preservation and the rendered portal.

## Operating the frontend

Open KPI Management → Performance Cycles. The existing route grant is `VIEW_KPI_PERFORMANCE_CYCLES`. HR users with `MANAGE_PERFORMANCE_CYCLES` prepare, activate, close and archive cycles. A different HR user with `APPROVE_PERFORMANCE_CYCLES` reviews submissions and amendments. `OVERRIDE_PERFORMANCE_CYCLE_CONFLICTS` additionally permits a reasoned exception to overlapping eligibility. These frontend grants still require mapping to real roles.

The fictional directory and cycles belong to org-demo. All three modules reference the same cycle ID through the shared performance adapter. Browser-local storage keeps fictional changes across refreshes and simulated reviewer handoffs. Persisted audit snapshots are for demonstration. Central storage, server authorisation, reliable concurrent updates, immutable audit storage and actual reminder delivery require backend integration.

Eligibility uses any selected value within a dimension and every selected dimension across branches, departments, grades, roles and employee categories. Overlap includes shared boundary dates and compares eligible employees and cycle purpose. Drafts need a name. Submission requires a complete schedule. Same-day milestones are allowed, the cycle end must follow its start, and appraisal deadlines can extend beyond the performance period. Each reporting deadline is paired with a manager validation deadline. Approved amendments take effect on the original cycle ID.
