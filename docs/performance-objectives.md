# Strategic objectives frontend

Use the existing KPI routes and performance adapter. Keep corporate objectives, departmental objectives and employee assignments in typed collections. A departmental objective may reference one corporate objective from the same cycle. Employee assignments pin their selected objective version. Preserve snapshots on every transition. Use shared page headers, form fields, badges, cards and tables. Verify scope, hierarchy, validation, review transitions, selection and browser persistence.

The mock directory contains Operations and Risk. Corporate and departmental pages use the existing view grants. Separate MANAGE and REVIEW grants for each objective level control workflow actions. Departmental management requires the matching department ID on the user profile. CREATE_OPERATIONAL_OBJECTIVES is the mock HR policy exception for an unlinked objective and requires justification. A different reviewer must review submitted work. Return and decline require comments.

The dashboard measures movement from baseline towards target, including decreasing targets. The fictional health thresholds are 90% for on track and 60% for at risk. Overall achievement is the weighted average of measured objectives in the filtered list. An omitted weight counts as one. New objectives remain unmeasured until measurement data exists. The hierarchy reads validated employee achievements separately.

KPI Assignment uses VIEW_KPI_KPI_ASSIGNMENT and MANAGE_KPI_ASSIGNMENTS. Draft creation pins the current approved or active objective version. Files, versions and assignments are fictional browser-local data shared across these screens. Real department mapping, health thresholds, operational exceptions, storage and permission provisioning require confirmation before live use.
