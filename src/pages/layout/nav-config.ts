import { createPageUrl } from '@/utils';
import {
  Banknote,
  Building,
  Building2,
  CheckCircle2,
  ClipboardList,
  FileBox,
  FileText,
  FolderArchive,
  HandCoins,
  LayoutDashboard,
  MessageSquareWarning,
  NotebookPen,
  PlaneTakeoff,
  UserCheck,
  UserRoundX,
  Users,
  Users2,
} from 'lucide-react';

export const authorizationItem = {
  title: 'Authorization Center',
  url: createPageUrl('authorization-center'),
  icon: ClipboardList,
};

export const hrNav = [
  { title: 'HR Dashboard', url: createPageUrl('hr-dashboard'), icon: LayoutDashboard },
  { title: 'Employees', url: createPageUrl('employees'), icon: Users2 },
  { title: 'Payrolls', url: createPageUrl('payroll'), icon: Banknote },
  { title: 'Payslips', url: createPageUrl('payslips'), icon: FileText },
  { title: 'Cooperative & Loans', url: createPageUrl('cooperative'), icon: HandCoins },
  { title: 'Training Requests Review', url: createPageUrl('training-request-reviews'), icon: NotebookPen },
  { title: 'Recruitment', url: createPageUrl('recruitment'), icon: UserCheck },
  { title: 'Recruitment Approvals', url: '/recruitment-approvals', icon: CheckCircle2 },
  { title: 'Onboarding', url: createPageUrl('onboarding'), icon: ClipboardList },
  { title: 'Exit Review', url: '/exit-approvals', icon: UserRoundX },
  { title: 'Documents', url: createPageUrl('document-management'), icon: FolderArchive },
  {
    title: 'Staff Complaints',
    url: createPageUrl('complaint-management'),
    icon: MessageSquareWarning,
    permissions: ['MANAGE_COMPLAINTS', 'APPROVE_COMPLAINTS'],
  },
];

export const employeePortalNav = [
  { title: 'Dashboard', url: createPageUrl('dashboard'), icon: LayoutDashboard },
  { title: 'My Payslips', url: createPageUrl('my-payslips'), icon: FileText },
  { title: 'Loan Requests', url: createPageUrl('employee-cooperative'), icon: HandCoins },
  { title: 'Leave Management', url: createPageUrl('leave-management'), icon: PlaneTakeoff },
  // Shown to everyone today. Add `requiresSupervisor: true` if it should be supervisors only.
  { title: 'Leave Approvals', url: createPageUrl('leave-approvals'), icon: CheckCircle2 },
  { title: 'Exit Management', url: createPageUrl('exit-management'), icon: UserRoundX },
  { title: 'Document Hub', url: '/company-documents', icon: FileBox },
  { title: 'Request Training', url: createPageUrl('request-training'), icon: NotebookPen },
  { title: 'Staff Complaints', url: createPageUrl('staff-complaints'), icon: MessageSquareWarning },
];

export const adminNav = [
  { title: 'User Management', url: createPageUrl('user-management'), icon: Users },
  { title: 'Job Roles', url: createPageUrl('job-roles'), icon: UserCheck },
  { title: 'Departments', url: createPageUrl('departments'), icon: Building },
  { title: 'Companies', url: createPageUrl('companies'), icon: Building2 },
];

export const auditNav = [{ title: 'Leave requests', url: '/audit/leaves', icon: ClipboardList }];

export const isVisible = (item, user, permissions) => {
  if (item.permissions && !permissions.hasAny(item.permissions)) return false;
  if (item.requiresSupervisor && !user?.isSupervisor) return false;
  return true;
};
