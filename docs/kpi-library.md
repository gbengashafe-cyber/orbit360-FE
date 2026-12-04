# KPI library frontend

Use the existing KPI Library route, view grant and shared performance adapter. Keep one KPI identity across revisions. Publish an immutable definition snapshot on approval and pin its version on employee assignments. Reuse the system page header, form sections, status badges, data panel and pagination. Verify scoring boundaries, governance permissions, version history, unchanged employee scorecards and the live browser workflow.

## Using the mock library

Open KPI Management → KPI Library. The existing view grant is `VIEW_KPI_KPI_LIBRARY`. Browser tests simulate `MANAGE_KPI_LIBRARY` for authors and `APPROVE_KPI_LIBRARY` for reviewers. Approval requires a different user. Returning a submission requires correction instructions. Browser-local changes survive refresh and simulated user handoffs.

The table lists versions. Each summary card counts distinct KPI identities, so an active KPI with a draft successor appears in both cards. A future-dated approval becomes selectable on its effective date in Africa/Lagos. Existing employee assignments retain their published version, including its measurement rules, target and weight. Department, grade and role restrictions apply when creating new assignments.

## Preview conventions

The sample represents the aggregate result for one reporting period. The form records the intended aggregation method. Higher, percentage, milestone and five-point rating measurements use actual divided by standard target. Lower-is-better starts at 100 at target and varies linearly with the difference from target. Target-range scoring awards 100 inside the range and reduces the score proportionately outside it. Binary accepts zero or one. Ratio-based examples use positive standard targets. Custom formulas are selected from a fixed catalogue of implemented calculations. The preview applies the missing and zero-value choices, any threshold gate, score bounds, the overachievement cap and the selected precision.

Source module, integration, import, validation and evidence settings describe a definition. Production ingestion, evidence collection and server-side permissions require backend integration.
