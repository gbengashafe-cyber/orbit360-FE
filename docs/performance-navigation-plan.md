# Performance portal navigation

Register the corporate and employee destinations from one catalogue. Use the authenticated user's explicit grants to filter the sidebar and guard direct routes. Reuse the portal shell, disclosure controls, page header and empty state. Verify route uniqueness, permission boundaries, build, lint and responsive keyboard navigation against the design system.

## View permissions

The route catalogue in `src/performance/navigation.js` defines the grant for each page. For example, KPI Dashboard uses `VIEW_KPI_DASHBOARD` and My KPIs uses `VIEW_EMPLOYEE_MY_KPIS`. These are proposed read permissions for the existing user permission list. Product and backend owners must map and provision them before ordinary accounts can see the menus. Future data endpoints must independently enforce authorisation and employee or organisation scope.
