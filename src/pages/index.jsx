import { localStorageKeys, LocalStorageUtil } from '@/utils/local-storage.util';
import { lazy, Suspense } from 'react';
import { Navigate, Route, BrowserRouter as Router, Routes, useLocation } from 'react-router';
import AuthorizationCenter from './authorization-center';
import CompanyDocuments from './CompanyDocuments';
import ComplaintManagement from './complaints/complaint-management';
import DocumentManagement from './DocumentManagement';
import { Dashboard } from './employee-portal/dashboard/Dashboard';
import { EmployeeCooperative } from './employee-portal/employee-cooperative/cooperative-loan';
import EmployeeDocuments from './EmployeeDocuments';
import { Employees } from './employees/employees-page';
import ExitApprovals from './ExitApprovals';
import ExitManagement from './ExitManagement';
import { HRDashboard } from './hr-portal/dashboard/Dashboard';
import Cooperative from './hr-portal/loans/Cooperative';
import MyPayslips from './hr-portal/payslip/payslips';
import { TrainingRequestReview } from './hr-portal/training-request-review';
import Layout from './Layout.jsx';
import LeaveApprovals from './LeaveApprovals';
import LeaveManagement from './LeaveManagement';
import { LoginPage } from './login/Login';
import { CompletePasswordSetup, RequestPasswordSetup } from './login/PasswordSetup';
import Onboarding from './Onboarding';
import NotificationCenter, { NotificationPreferences } from './notifications/NotificationCenter';
import Payroll from './Payroll';
import Recruitment from './Recruitment';
import RecruitmentApprovals from './RecruitmentApprovals';
import StaffComplaints from './complaints/staff-complaints';
import TaxCalculator from './TaxCalculator';
import RequestTraining from './training-requests/RequestTraining';
import UserManagement from './user-management/user-change-management';
import JobRoles from './user-management/job-roles';
import Departments from './user-management/departments';
import Companies from './user-management/companies';
import AuditLeaves from './audit/audit-leaves';
import PublicJobView from './PublicJobView';

// Development-only reference for DESIGN.md. Not included in production builds.
const DesignSystemPage = import.meta.env.DEV ? lazy(() => import('./design-system')) : null;

const PAGES = {
  HRDashboard: HRDashboard,

  UserManagement: UserManagement,
  JobRoles: JobRoles,
  Departments: Departments,
  Companies: Companies,

  Payroll: Payroll,

  Recruitment: Recruitment,

  RecruitmentApprovals: RecruitmentApprovals,

  Employees: Employees,

  TaxCalculator: TaxCalculator,

  DocumentManagement: DocumentManagement,

  EmployeeDocuments: EmployeeDocuments,

  Onboarding: Onboarding,

  MyPayslips: MyPayslips,

  payslips: MyPayslips,

  LeaveManagement: LeaveManagement,

  LeaveApprovals: LeaveApprovals,

  ExitManagement: ExitManagement,

  ExitApprovals: ExitApprovals,

  'staff-complaints': StaffComplaints,

  'complaint-management': ComplaintManagement,

  RequestTraining: RequestTraining,

  Cooperative: Cooperative,

  CompanyDocuments: CompanyDocuments,

  login: LoginPage,
  AuthorizationCenter,
  TrainingRequestReview,
  notifications: NotificationCenter,
  preferences: NotificationPreferences,
  ...(DesignSystemPage ? { 'design-system': DesignSystemPage } : {}),
};

function _getCurrentPage(url) {
  if (url.endsWith('/')) {
    url = url.slice(0, -1);
  }
  let urlLastPart = url.split('/').pop();
  if (urlLastPart.includes('?')) {
    urlLastPart = urlLastPart.split('?')[0];
  }

  const pageName = Object.keys(PAGES).find((page) => page.toLowerCase() === urlLastPart.toLowerCase());
  return pageName || Object.keys(PAGES)[0];
}

function PagesContent() {
  const location = useLocation();
  const currentPath = location.pathname.replace(/\/+$/, '').toLowerCase() || '/';
  const isPasswordSetupPage = ['/setup-password', '/request-password-setup'].includes(currentPath);
  const currentPage = isPasswordSetupPage ? 'login' : _getCurrentPage(location.pathname);

  return (
    <Layout currentPageName={currentPage}>
      <Routes>
        <Route path="/login" element={isLoggedIn() ? <Navigate to="/dashboard" replace /> : <LoginPage />} />
        <Route path="/setup-password" element={<CompletePasswordSetup />} />
        <Route path="/request-password-setup" element={<RequestPasswordSetup />} />
        <Route path="/" element={<Dashboard />} />

        {/* HR Routes */}
        <Route path="/hr-dashboard" element={<HRDashboard />} />
        <Route path="/authorization-center" element={<AuthorizationCenter />} />
        <Route path="/training-request-reviews" element={<TrainingRequestReview />} />
        <Route path="/DocumentManagement" element={<DocumentManagement />} />
        <Route path="/payroll" element={<Payroll />} />
        <Route path="/employees" element={<Employees />} />
        <Route path="/payslips" element={<MyPayslips />} />
        <Route path="/leave-approvals" element={<LeaveApprovals />} />
        <Route path="/ExitApprovals" element={<ExitApprovals />} />

        {/* Employee routes */}
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/my-payslips" element={<MyPayslips />} />
        <Route path="/employee-cooperative" element={<EmployeeCooperative />} />
        <Route path="/leave-management" element={<LeaveManagement />} />
        <Route path="/exit-management" element={<ExitManagement />} />
        <Route path="/company-documents" element={<CompanyDocuments />} />
        <Route path="/CompanyDocuments" element={<CompanyDocuments />} />
        <Route path="/request-training" element={<RequestTraining />} />

        {/* Admin routes */}
        <Route path="/user-management" element={<UserManagement />} />
        <Route path="/job-roles" element={<JobRoles />} />
        <Route path="/departments" element={<Departments />} />
        <Route path="/companies" element={<Companies />} />
        <Route path="/audit/leaves" element={<AuditLeaves />} />

        <Route path="/EmployeeDocuments" element={<EmployeeDocuments />} />

        <Route path="/Recruitment" element={<Recruitment />} />

        <Route path="/RecruitmentApprovals" element={<RecruitmentApprovals />} />

        <Route path="/TaxCalculator" element={<TaxCalculator />} />

        <Route path="/Onboarding" element={<Onboarding />} />

        <Route path="/staff-complaints" element={<StaffComplaints />} />
        <Route path="/StaffComplaints" element={<Navigate to="/staff-complaints" replace />} />

        <Route path="/complaint-management" element={<ComplaintManagement />} />
        <Route path="/ComplaintManagement" element={<Navigate to="/complaint-management" replace />} />

        <Route path="/notifications" element={<NotificationCenter />} />
        <Route path="/notifications/preferences" element={<NotificationPreferences />} />
        <Route path="/cooperative" element={<Cooperative />} />

        {DesignSystemPage ? (
          <Route
            path="/design-system"
            element={
              <Suspense fallback={null}>
                <DesignSystemPage />
              </Suspense>
            }
          />
        ) : null}
      </Routes>
    </Layout>
  );
}

export default function Pages() {
  return (
    <Router>
      <Routes>
        <Route path="/PublicJobView" element={<PublicJobView />} />
        <Route
          path="/*"
          element={
            <RequireAuth>
              <PagesContent />
            </RequireAuth>
          }
        />
      </Routes>
    </Router>
  );
}

export const isLoggedIn = () => {
  // const expiresAt = LocalStorageUtil.get(localStorageKeys.ACCESS_TOKEN_EXPIRES_AT);
  const accessToken = LocalStorageUtil.get(localStorageKeys.ACCESS_TOKEN);

  if (!accessToken) return false;

  return true;
};

const RequireAuth = ({ children }) => {
  const location = useLocation();

  const publicPaths = ['/login', '/setup-password', '/request-password-setup'];
  const currentPath = location.pathname.replace(/\/+$/, '').toLowerCase() || '/';

  if (!isLoggedIn() && !publicPaths.includes(currentPath)) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
};
