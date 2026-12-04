import KpiTemplates, { MyTemplateScorecards } from './KpiTemplates';
import KpiAssignment from './KpiAssignment';
import KpiApprovals from './KpiApprovals';
import KpiAmendments from './KpiAmendments';
import KpiDashboard from './KpiDashboard';
import PerformanceDashboardPage from './PerformanceDashboardPage';
import EmployeeScorecards from './EmployeeScorecards';
import PerformanceAchievements from './PerformanceAchievements';
import PerformanceValidation from './PerformanceValidation';
import ContinuousFeedback from './ContinuousFeedback';
import KpiLibrary from './KpiLibrary';
import { ObjectiveManagement } from './ObjectiveManagement';
import PerformanceCycles from './PerformanceCycles';
import { Navigate } from 'react-router';
import { EmptyState, PageHeader } from '@/components/system';
import { useGlobalContext } from '@/state/context';
import { canOpenPerformancePage } from '@/performance/navigation';

export default function PerformanceSection({ page }) {
  const { currentUser, isLoadingUser } = useGlobalContext();
  if (isLoadingUser) return <p role="status">Loading permissions…</p>;
  if (!canOpenPerformancePage(currentUser, page)) return <Navigate to="/dashboard" replace />;

  if (page.url === '/employee/my-performance') return <MyTemplateScorecards user={currentUser} />;
  if (page.url === '/kpi/kpi-templates') return <KpiTemplates user={currentUser} />;
  if (page.url === '/kpi/kpi-assignment') return <KpiAssignment user={currentUser} />;
  if (page.url === '/kpi/kpi-approvals') return <KpiApprovals user={currentUser} />;
  if (page.url === '/kpi/kpi-amendments') return <KpiAmendments user={currentUser} />;
  if (page.url === '/kpi/dashboard') return <KpiDashboard user={currentUser} />;
  if (page.url === '/performance/dashboard') return <PerformanceDashboardPage user={currentUser} />;
  if (page.url === '/performance/employee-scorecards') return <EmployeeScorecards user={currentUser} />;
  if (page.url === '/performance/performance-updates') return <PerformanceAchievements user={currentUser} />;
  if (page.url === '/performance/performance-validation') return <PerformanceValidation user={currentUser} />;
  if (page.url === '/performance/feedback') return <ContinuousFeedback user={currentUser} />;
  if (page.url === '/kpi/kpi-library') return <KpiLibrary user={currentUser} />;
  if (page.url === '/kpi/performance-cycles') return <PerformanceCycles user={currentUser} />;

  if (page.url === '/kpi/corporate-objectives') return <ObjectiveManagement key="corporate" user={currentUser} kind="corporate" />;
  if (page.url === '/kpi/departmental-objectives') return <ObjectiveManagement key="departmental" user={currentUser} kind="departmental" />;

  return (
    <section className="min-w-0 space-y-5 p-4 sm:p-6">
      <div className="rounded-lg border-l-4 border-[hsl(var(--chart-4))] bg-performance-navy p-5 sm:p-6">
        <p className="mb-2 text-sm text-white">{page.group}</p>
        <PageHeader title={page.title} className="[&_h1]:font-bold [&_h1]:text-white" />
      </div>
      <div className="rounded-lg border bg-card shadow-sm">
        <EmptyState title="No records to display" description={page.description} />
      </div>
    </section>
  );
}
