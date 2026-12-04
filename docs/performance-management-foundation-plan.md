# Performance management foundation plan

## Scope

Create a frontend-only foundation shared by KPI Management, Performance Management and Appraisal Management. This phase defines contracts, reusable UI patterns and a consistent mock service. It does not add routes, backend endpoints, database tables or production permissions.

## Verification criteria

- KPI definitions, assignments, achievements, scorecards and appraisals use the shared contracts.
- A scorecard is derived from KPI assignments for the same employee and cycle.
- Achievements remain linked to their assignments and can carry validation state and evidence references.
- Appraisals reference the scorecard and cycle instead of copying KPI values into a separate source of truth.
- UI components use the existing Orbit design-system components and shared status language.
- The mock service can be replaced by an API adapter with the same method shapes.

## Later implementation work

Backend permissions, tenant scoping, migrations, API adapters, notification events, audit events and production workflow rules remain separate tasks.
