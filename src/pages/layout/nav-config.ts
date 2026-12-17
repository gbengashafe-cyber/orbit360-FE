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
  { title: 'HR Dashboard', url: createPageUrl('hr-dashboard'), icon: LayoutDashboard, permissions: ['VIEW_HR_ANALYTICS'] },
  { title: 'Employees', url: createPageUrl('employees'), icon: Users2, section: 'Workforce management' },
  { title: 'Recruitment', url: createPageUrl('recruitment'), icon: UserCheck, section: 'Workforce management' },
  { title: 'Recruitment Approvals', url: '/recruitment-approvals', icon: CheckCircle2, section: 'Workforce management' },
  { title: 'Onboarding', url: createPageUrl('onboarding'), icon: ClipboardList, permissions: ['MANAGE_ONBOARDING'], section: 'Workforce management' },
  { title: 'Staff Movement', url: '/staff-movement', icon: Users2, requiresEmployeeRecord: true, permissions: ['REVIEW_STAFF_MOVEMENT', 'APPROVE_STAFF_MOVEMENT', 'MANAGE_STAFF_MOVEMENT_CONFIGURATION'], section: 'Workforce management' },
  { title: 'Exit Review', url: '/exit-approvals', icon: UserRoundX, section: 'Workforce management' },
  { title: 'Leave Approvals', url: createPageUrl('leave-approvals'), icon: CheckCircle2, section: 'HR operations' },
  { title: 'Payrolls', url: createPageUrl('payroll'), icon: Banknote, section: 'HR operations' },
  { title: 'Payslips', url: createPageUrl('payslips'), icon: FileText, section: 'HR operations' },
  { title: 'Cooperative & Loans', url: createPageUrl('cooperative'), icon: HandCoins, section: 'HR operations' },
  { title: 'Training Requests Review', url: createPageUrl('training-request-reviews'), icon: NotebookPen, section: 'HR operations' },
  { title: 'Documents', url: createPageUrl('document-management'), icon: FolderArchive, section: 'HR operations' },
  {
    title: 'Staff Complaints',
    url: createPageUrl('complaint-management'),
    icon: MessageSquareWarning,
    section: 'Employee relations',
    permissions: ['MANAGE_COMPLAINTS', 'APPROVE_COMPLAINTS'],
  },
];

export const employeePortalNav = [
  { title: 'Dashboard', url: createPageUrl('dashboard'), icon: LayoutDashboard },
  { title: 'Staff Movement', url: '/staff-movement', icon: Users2, requiresEmployeeRecord: true, requiresSupervisor: true, section: 'Team management' },
  { title: 'Leave Management', url: createPageUrl('leave-management'), icon: PlaneTakeoff, section: 'Self service' },
  { title: 'Loan Requests', url: createPageUrl('employee-cooperative'), icon: HandCoins, section: 'Self service' },
  { title: 'My Payslips', url: createPageUrl('my-payslips'), icon: FileText, section: 'Self service' },
  { title: 'Request Training', url: createPageUrl('request-training'), icon: NotebookPen, section: 'Self service' },
  { title: 'Document Hub', url: '/company-documents', icon: FileBox, section: 'Self service' },
  { title: 'Staff Complaints', url: createPageUrl('staff-complaints'), icon: MessageSquareWarning, section: 'Self service' },
  { title: 'Exit Management', url: createPageUrl('exit-management'), icon: UserRoundX, section: 'Self service' },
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
  if (item.requiresEmployeeRecord && !user?.employeeData?.id) return false;
  if (item.requiresSupervisor && (!user?.isSupervisor || (!permissions.has('SUPERVISE_EMPLOYEES') && !user?.isAdmin))) return false;
  return true;
};
