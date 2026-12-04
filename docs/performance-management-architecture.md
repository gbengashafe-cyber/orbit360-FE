# Integrated performance management architecture

## Boundary

KPI Management, Performance Management and Appraisal Management share one performance domain. A performance cycle is the common reporting boundary. Every record carries `organisationId` and the relevant employee, cycle and version identifiers.

The frontend foundation lives in `src/performance/`. Its contracts describe the data exchanged by the three areas, while `performanceMockService` provides fictional development data behind a replaceable adapter boundary.

## Shared relationships

```text
Performance cycle
  ├── KPI definitions and versions
  ├── KPI assignments ── employee + department
  │     └── validated achievements ── evidence
  ├── employee scorecard ── KPI assignments
  └── appraisal ── scorecard + appraisal template
        └── approval workflow and historical snapshot
```

Approved KPI assignments are the source of a scorecard. Validated achievements are the source of official KPI scores. A final appraisal references the scorecard and preserves its version rather than becoming a second copy of KPI data.

## Reusable UI foundation

`src/components/performance/shared/PerformanceFoundation.jsx` provides cycle and scope selectors, filter panels, status and score displays, rating displays, tables, approval timelines, evidence lists, comments, activity history, page shells and date filters. It composes the existing `@/components/system` and `@/components/ui` components.

## Module exchange

- KPI Management creates definitions, versions and employee assignments.
- Performance Management records objectives, achievements, validation and development activity against a cycle and employee.
- Appraisal Management reads the approved scorecard, collects self and manager assessments, and records approval history.
- Reports read the same cycle, assignment, achievement, scorecard and appraisal records.
- Employee profile views should read finalised appraisal snapshots through an authorised API adapter.

## Planned API boundary

The current mock service methods are intentionally small and replaceable. A later `performance.service.js` adapter can expose the same operations through `/v1/performance`, after the backend is secured with authentication, permission checks, organisation scoping and workflow validation.

## Current limitations

The live database has goals, appraisal cycles and appraisals, but no confirmed KPI, branch or job-grade tables. The existing performance backend does not yet provide complete tenant isolation or a complete permission model. Those changes require a separate backend and migration assessment.
