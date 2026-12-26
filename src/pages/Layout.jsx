import { userService } from '@/api';
import NotificationBell from '@/components/notifications/NotificationBell';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarSeparator,
  SidebarTrigger,
  useSidebar,
} from '@/components/ui/sidebar';
import { NotificationCenterProvider } from '@/context/NotificationCenterContext';
import { GlobalContextProvider, useGlobalContext } from '@/state/context';
import { createPageUrl, logger } from '@/utils';
import { userFullName, userInitials } from '@/utils/user-initials';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  Banknote,
  Building,
  Building2,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  FileBox,
  FileText,
  FolderArchive,
  HandCoins,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  MessageSquareWarning,
  NotebookPen,
  PlaneTakeoff,
  UserCheck,
  UserRoundX,
  Users,
  Users2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { isLoggedIn } from '.';
import logo from '../ORBIT360_logo_white.png';
import { localStorageKeys, LocalStorageUtil } from '../utils/local-storage.util';

/*
 * Navigation hierarchy (see docs/NAVIGATION-RESTRUCTURE.md and DESIGN.md §10).
 * - Dashboard is always the first item of each workspace.
 * - Section `heading`s are non-interactive labels; a heading is hidden when none of its items are visible.
 * - Visibility only reads existing flags (isHR, isSupervisor, isAdmin, permissions, employee record). It never grants access.
 */

const SUPERVISOR_STAFF_MOVEMENT_READY = true;

const NAV = {
  // Employee portal
  dashboard: { title: 'Dashboard', url: createPageUrl('dashboard'), icon: LayoutDashboard },
  hrAuthorization: {
    title: 'Authorization Center',
    url: createPageUrl('authorization-center'),
    icon: ClipboardList,
  },
  teamStaffMovement: {
    title: 'Staff Movement',
    url: '/staff-movement',
    icon: Users2,
    requiresEmployeeRecord: true,
    requiresSupervisor: true,
    enabled: SUPERVISOR_STAFF_MOVEMENT_READY,
  },
  teamLeaveApprovals: {
    title: 'Leave Approvals',
    url: createPageUrl('leave-approvals'),
    icon: CheckCircle2,
    requiresEmployeeRecord: true,
    requiresDirectReports: true,
    hideForHr: true,
  },
  leave: { title: 'Leave Management', url: createPageUrl('leave-management'), icon: PlaneTakeoff },
  loans: { title: 'Loan Requests', url: createPageUrl('employee-cooperative'), icon: HandCoins },
  myPayslips: { title: 'My Payslips', url: createPageUrl('my-payslips'), icon: FileText },
  training: { title: 'Request Training', url: createPageUrl('request-training'), icon: NotebookPen },
  documentHub: { title: 'Document Hub', url: '/company-documents', icon: FileBox },
  complaints: { title: 'Staff Complaints', url: createPageUrl('staff-complaints'), icon: MessageSquareWarning },
  exit: { title: 'Exit Management', url: createPageUrl('exit-management'), icon: UserRoundX },

  // HR resources
  hrDashboard: {
    title: 'HR Dashboard',
    url: createPageUrl('hr-dashboard'),
    icon: LayoutDashboard,
    permissions: ['VIEW_HR_ANALYTICS'],
  },
  employees: { title: 'Employees', url: createPageUrl('employees'), icon: Users2 },
  recruitment: { title: 'Recruitment', url: createPageUrl('recruitment'), icon: UserCheck },
  // HR Managers approve job postings; HR Officers create them, so the item is hidden from officers.
  recruitmentApprovals: {
    title: 'Recruitment Approvals',
    url: '/recruitment-approvals',
    icon: CheckCircle2,
    permissions: ['APPROVE_JOB_POSTINGS'],
  },
  // The onboarding API requires MANAGE_ONBOARDING, so the item is hidden for users without it.
  onboarding: { title: 'Onboarding', url: createPageUrl('onboarding'), icon: ClipboardList, permissions: ['MANAGE_ONBOARDING'] },
  staffMovement: {
    title: 'Staff Movement',
    url: '/staff-movement',
    icon: Users2,
    requiresEmployeeRecord: true,
    permissions: ['REVIEW_STAFF_MOVEMENT', 'APPROVE_STAFF_MOVEMENT', 'MANAGE_STAFF_MOVEMENT_CONFIGURATION'],
  },
  exitReview: { title: 'Exit Review', url: '/exit-approvals', icon: UserRoundX },
  leaveApprovals: { title: 'Leave Approvals', url: createPageUrl('leave-approvals'), icon: CheckCircle2 },
  payrolls: { title: 'Payrolls', url: createPageUrl('payroll'), icon: Banknote },
  payslips: { title: 'Payslips', url: createPageUrl('payslips'), icon: FileText },
  cooperative: { title: 'Cooperative & Loans', url: createPageUrl('cooperative'), icon: HandCoins },
  trainingReview: { title: 'Training Requests Review', url: createPageUrl('training-request-reviews'), icon: NotebookPen },
  hrDocuments: { title: 'Documents', url: createPageUrl('document-management'), icon: FolderArchive },
  complaintManagement: {
    title: 'Staff Complaints',
    url: createPageUrl('complaint-management'),
    icon: MessageSquareWarning,
    permissions: ['MANAGE_COMPLAINTS', 'APPROVE_COMPLAINTS'],
  },
  // Administration
  userManagement: { title: 'User Management', url: createPageUrl('user-management'), icon: Users },
  jobRoles: { title: 'Job Roles', url: createPageUrl('job-roles'), icon: UserCheck },
  departments: { title: 'Departments', url: createPageUrl('departments'), icon: Building },
  companies: { title: 'Companies', url: createPageUrl('companies'), icon: Building2 },
  auditLeaves: { title: 'Leave requests', url: '/audit/leaves', icon: ClipboardList, permissions: ['AUDIT_LIST_LEAVES'] },
};

const SELF_SERVICE_ITEMS = [NAV.leave, NAV.loans, NAV.myPayslips, NAV.training, NAV.documentHub, NAV.complaints, NAV.exit];

// Employee workspace. Supervisors get headings; ordinary employees get a flat list (headings hide when Team management is empty).
const employeeSections = () => [
  // Notification history is an inner page, opened from the top-bar bell ("View all"), not a sidebar item.
  { key: 'home', items: [NAV.dashboard] },
  {
    key: 'team',
    heading: 'Team management',
    items: [NAV.teamStaffMovement, NAV.teamLeaveApprovals],
  },
  { key: 'self', heading: 'Self service', items: SELF_SERVICE_ITEMS },
];

// KPI Management, Performance, Appraisals and Disciplinary Action have no routes yet, so their headings are not rendered.
const HR_SECTIONS = [
  { key: 'hr-home', items: [NAV.hrDashboard] },
  {
    key: 'workforce',
    heading: 'Workforce management',
    items: [NAV.employees, NAV.recruitment, NAV.recruitmentApprovals, NAV.onboarding, NAV.staffMovement, NAV.exitReview],
  },
  {
    key: 'operations',
    heading: 'HR operations',
    items: [NAV.leaveApprovals, NAV.payrolls, NAV.payslips, NAV.cooperative, NAV.trainingReview, NAV.hrDocuments],
  },
  { key: 'relations', heading: 'Employee relations', items: [NAV.complaintManagement] },
];

const AUTHORIZATION_SECTIONS = [{ key: 'authorization', items: [NAV.hrAuthorization] }];
const ADMIN_SECTIONS = [{ key: 'admin', items: [NAV.userManagement, NAV.jobRoles, NAV.departments, NAV.companies] }];
const AUDIT_SECTIONS = [{ key: 'audit', items: [NAV.auditLeaves] }];

const hasAnyPermission = (user, permissions) => {
  const userPermissions = (user?.permissions ?? []).map((permission) => permission?.toString().toUpperCase());
  return permissions.some((permission) => userPermissions.includes(permission));
};

const STAFF_MOVEMENT_HR_PERMISSIONS = [
  'REVIEW_STAFF_MOVEMENT',
  'APPROVE_STAFF_MOVEMENT',
  'MANAGE_STAFF_MOVEMENT_CONFIGURATION',
];

const hasSupervisorAuthority = (user) =>
  Boolean(user?.isSupervisor) &&
  (hasAnyPermission(user, ['SUPERVISE_EMPLOYEES']) || Boolean(user?.isAdmin));

const isHrManager = (user) => {
  const title = user?.employeeData?.jobRole?.title ?? user?.jobRole?.title ?? user?.jobRoleTitle ?? '';
  return /\b(?:HR|HUMAN RESOURCES?) MANAGER\b/i.test(title);
};

const isVisible = (item, user) => {
  if (item.enabled === false) return false;
  if (item.hideForHr && user?.isHR) return false;
  if (item.requiresEmployeeRecord && !user?.employeeData?.id) return false;
  if (item.permissions && !hasAnyPermission(user, item.permissions)) return false;
  if (item.requiresDirectReports && !user?.isSupervisor) return false;
  if (item.requiresSupervisor && !hasSupervisorAuthority(user)) return false;
  return true;
};

const visibleSections = (sections, user) =>
  sections
    .map((section) => ({ ...section, items: section.items.filter((item) => isVisible(item, user)) }))
    .filter((section) => section.items.length > 0);

const flattenItems = (sections) => sections.flatMap((section) => section.items);

const isActivePath = (pathname, url) => {
  const current = pathname.toLowerCase().replace(/\/$/, '');
  const target = url.toLowerCase();
  return current === target || current.startsWith(`${target}/`);
};

const LayoutContent = ({ children }) => {
  const location = useLocation();
  const [isHrNavOpen, setHrNavOpen] = useState(true);
  const [isAuthorizationNavOpen, setAuthorizationNavOpen] = useState(false);
  const [isEmployeePortalNavOpen, setEmployeePortalNavOpen] = useState(false);
  const [isAdminNavOpen, setIsAdminNavOpen] = useState(false);
  const [isAuditNavOpen, setIsAuditNavOpen] = useState(false);
  const initializedNavigation = useRef(false);
  const { currentUser, isAdmin, isLoadingUser } = useGlobalContext();
  const { isMobile, setOpenMobile, state, toggleSidebar } = useSidebar();
  // Local and deliberately restricted HR fixtures may sit outside the production-named HR department.
  // Their explicit Staff Movement authority still needs the HR navigation hierarchy, but must not reveal
  // unrelated HR destinations that their limited fixture role was never granted.
  const hasMovementHrAuthority = hasAnyPermission(currentUser, STAFF_MOVEMENT_HR_PERMISSIONS);
  const limitedMovementHr = !currentUser?.isHR && hasMovementHrAuthority;
  const userIsHR = Boolean(currentUser?.isHR) || hasMovementHrAuthority;
  const showAuthorizationGroup = userIsHR && isHrManager(currentUser);

  const hrSections = userIsHR
    ? visibleSections(HR_SECTIONS, currentUser)
        .map((section) => ({
          ...section,
          items: limitedMovementHr ? section.items.filter((item) => item.url === NAV.staffMovement.url) : section.items,
        }))
        .filter((section) => section.items.length > 0)
    : [];
  const authorizationSections = showAuthorizationGroup ? visibleSections(AUTHORIZATION_SECTIONS, currentUser) : [];
  // Authorization navigation is reserved for HR Managers. Supervisors retain direct-route and notification access
  // to their legitimate queues; HR Officers use the dedicated review pages under HR resources.
  const portalSections = visibleSections(employeeSections(), currentUser);
  const adminSections = isAdmin ? visibleSections(ADMIN_SECTIONS, currentUser) : [];
  const auditSections = visibleSections(AUDIT_SECTIONS, currentUser);

  const inGroup = (sections) => flattenItems(sections).some((item) => isActivePath(location.pathname, item.url));

  useEffect(() => {
    setOpenMobile(false);
  }, [location.pathname, setOpenMobile]);

  // Defaults: HR resources expanded; Employee portal, Authorization and Administration collapsed.
  // The group that contains the current page is opened (on refresh and navigation) so its active item stays visible.
  // Exception: everyone lands on the employee dashboard after sign-in, so the landing page alone does not
  // expand the Employee portal; the collapsed default wins there.
  useEffect(() => {
    if (isLoadingUser) return;
    if (!initializedNavigation.current) {
      initializedNavigation.current = true;
      setHrNavOpen(true);
    }
    const onLandingPage = ['/', '/dashboard'].includes(location.pathname.toLowerCase().replace(/(.)\/$/, '$1'));
    if (inGroup(hrSections)) setHrNavOpen(true);
    if (inGroup(authorizationSections)) setAuthorizationNavOpen(true);
    if (inGroup(portalSections) && !onLandingPage) setEmployeePortalNavOpen(true);
    if (inGroup(adminSections)) setIsAdminNavOpen(true);
    if (inGroup(auditSections)) setIsAuditNavOpen(true);
    // Section arrays are rebuilt each render from currentUser; re-run only when the user or page changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoadingUser, location.pathname, currentUser?.id]);

  if (!isLoggedIn()) return <Navigate to="/login" replace />;

  const handleLogout = async () => {
    try {
      await userService.logout();
    } catch (error) {
      logger.error({ caller: 'Logging out', payload: error });
    } finally {
      LocalStorageUtil.remove(localStorageKeys.ACCESS_TOKEN);
      LocalStorageUtil.remove(localStorageKeys.ACCESS_TOKEN_EXPIRES_AT);
      LocalStorageUtil.remove(localStorageKeys.CURRENT_USER);
      window.location.href = '/login';
    }
  };

  const NavItem = ({ item }) => {
    const active = isActivePath(location.pathname, item.url);
    return (
      <SidebarMenuItem>
        <SidebarMenuButton
          asChild
          isActive={active}
          tooltip={item.title}
          className="h-9 rounded-md px-2.5 text-sm font-medium text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[active=true]:bg-sidebar-accent data-[active=true]:text-sidebar-accent-foreground"
        >
          <Link to={item.url} onClick={() => setOpenMobile(false)} className="flex items-center gap-2.5">
            <item.icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
            <span className="flex-1 truncate">{item.title}</span>
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
    );
  };

  // Renders sections in order. Headings are plain, non-interactive labels, subordinate to the items.
  // They are shown only when the workspace has more than one headed section (so ordinary employees get a flat list).
  const NavSections = ({ sections }) => {
    const showHeadings = sections.filter((section) => section.heading).length > 1;
    return (
      <div className="space-y-1">
        {sections.map((section) => {
          const headingId = `nav-heading-${section.key}`;
          const heading = showHeadings && section.heading;
          return (
            <div key={section.key} className={heading ? 'pt-3 first:pt-0' : undefined}>
              {heading ? (
                <p id={headingId} className="px-2.5 pb-1 text-caption font-medium uppercase tracking-wide text-muted-foreground">
                  {section.heading}
                </p>
              ) : null}
              <SidebarMenu className="space-y-1" aria-labelledby={heading ? headingId : undefined}>
                {section.items.map((item) => (
                  <NavItem key={`${section.key}-${item.title}`} item={item} />
                ))}
              </SidebarMenu>
            </div>
          );
        })}
      </div>
    );
  };

  const NavGroup = ({ title, isOpen, onOpenChange, sections }) => (
    <Collapsible open={isOpen} onOpenChange={onOpenChange} className="group/collapsible">
      <CollapsibleTrigger className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-label font-semibold text-muted-foreground hover:bg-accent hover:text-foreground">
        {title}
        <ChevronDown className="h-4 w-4 transition-transform group-data-[state=open]/collapsible:rotate-180" strokeWidth={1.75} />
      </CollapsibleTrigger>
      <CollapsibleContent className="pt-1">
        <NavSections sections={sections} />
      </CollapsibleContent>
    </Collapsible>
  );

  // Collapsed desktop sidebar: icons only, no headings, groups separated by separators, no duplicate destinations.
  const compactGroups = (() => {
    const seen = new Set();
    return [authorizationSections, hrSections, portalSections, adminSections, auditSections]
      .map((sections) =>
        flattenItems(sections).filter((item) => {
          if (seen.has(item.url)) return false;
          seen.add(item.url);
          return true;
        }),
      )
      .filter((items) => items.length > 0);
  })();
  const isSidebarCollapsed = state === 'collapsed';

  return (
    <div className="flex min-h-screen w-full bg-background">
      <Sidebar collapsible="icon" className="border-r border-sidebar-border bg-sidebar text-sidebar-foreground">
        <SidebarHeader className="flex h-16 shrink-0 flex-row items-center border-b border-white/20 bg-primary px-4 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-2">
          <div className="w-24 group-data-[collapsible=icon]:hidden">
            <img src={logo} alt="Orbit 360" className="h-auto w-24" />
          </div>
          <div className="hidden w-8 overflow-hidden group-data-[collapsible=icon]:block" aria-label="Orbit 360">
            <img src={logo} alt="" className="h-auto w-24 max-w-none" />
          </div>
          {isMobile ? (
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => setOpenMobile(false)}
              className="ml-auto text-primary-foreground hover:bg-white/15 hover:text-primary-foreground"
              aria-label="Close navigation menu"
            >
              <X />
            </Button>
          ) : null}
        </SidebarHeader>

        {isLoadingUser ? (
          <div className="flex min-h-0 flex-1 items-center justify-center p-6 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" aria-label="Loading navigation" />
          </div>
        ) : (
          <SidebarContent className="overflow-x-hidden overflow-y-auto px-3 py-4 group-data-[collapsible=icon]:overflow-y-auto group-data-[collapsible=icon]:[scrollbar-width:none] group-data-[collapsible=icon]:[&::-webkit-scrollbar]:hidden">
            {isSidebarCollapsed ? (
              compactGroups.map((items, index) => (
                <div key={index} className="shrink-0">
                  {index > 0 ? <SidebarSeparator className="mx-0 my-2 w-full shrink-0" /> : null}
                  <SidebarGroup className="shrink-0 p-0">
                    <SidebarGroupContent>
                      <SidebarMenu className="space-y-1">
                        {items.map((item) => (
                          <NavItem key={item.url} item={item} />
                        ))}
                      </SidebarMenu>
                    </SidebarGroupContent>
                  </SidebarGroup>
                </div>
              ))
            ) : userIsHR ? (
              <>
                {/* HR Managers: Authorization comes first, above HR resources. */}
                {authorizationSections.length > 0 ? (
                  <>
                    <SidebarGroup className="p-0">
                      <NavGroup
                        title="Authorization"
                        isOpen={isAuthorizationNavOpen}
                        onOpenChange={setAuthorizationNavOpen}
                        sections={authorizationSections}
                      />
                    </SidebarGroup>
                    <SidebarSeparator className="my-3" />
                  </>
                ) : null}

                {hrSections.length > 0 ? (
                  <SidebarGroup className="p-0">
                    <NavGroup title="HR resources" isOpen={isHrNavOpen} onOpenChange={setHrNavOpen} sections={hrSections} />
                  </SidebarGroup>
                ) : null}

                <SidebarSeparator className="my-3" />
                <SidebarGroup className="p-0">
                  <NavGroup
                    title="Employee portal"
                    isOpen={isEmployeePortalNavOpen}
                    onOpenChange={setEmployeePortalNavOpen}
                    sections={portalSections}
                  />
                </SidebarGroup>
              </>
            ) : (
              // Employees and supervisors: direct navigation, no portal dropdowns.
              <SidebarGroup className="p-0">
                <SidebarGroupContent>
                  <NavSections sections={portalSections} />
                </SidebarGroupContent>
              </SidebarGroup>
            )}
            {!isSidebarCollapsed && adminSections.length > 0 ? (
              <>
                <SidebarSeparator className="my-3" />
                <SidebarGroup className="p-0">
                  <NavGroup
                    title="Administration"
                    isOpen={isAdminNavOpen}
                    onOpenChange={setIsAdminNavOpen}
                    sections={adminSections}
                  />
                </SidebarGroup>
              </>
            ) : null}
            {!isSidebarCollapsed && auditSections.length > 0 ? (
              <>
                <SidebarSeparator className="my-3" />
                <SidebarGroup className="p-0">
                  <NavGroup title="Audit" isOpen={isAuditNavOpen} onOpenChange={setIsAuditNavOpen} sections={auditSections} />
                </SidebarGroup>
              </>
            ) : null}
          </SidebarContent>
        )}

        {isLoadingUser ? null : (
          <SidebarFooter className="border-t border-sidebar-border p-3">
            <div className="flex items-center gap-2.5">
              <Avatar className="h-9 w-9" aria-label={`${userFullName(currentUser)} avatar`}>
                <AvatarFallback className="bg-brand-50 text-sm font-medium text-primary">
                  {userInitials(currentUser)}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="truncate text-label font-medium text-foreground">
                  {currentUser?.firstName} {currentUser?.lastName}
                </p>
                <p className="truncate text-caption text-muted-foreground">{currentUser?.email}</p>
              </div>
              <Button
                variant="ghost"
                size="icon-sm"
                className="text-muted-foreground hover:text-foreground"
                onClick={handleLogout}
                aria-label="Log out"
              >
                <LogOut />
              </Button>
            </div>
          </SidebarFooter>
        )}
      </Sidebar>

      <main className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between border-b border-border bg-white px-3 sm:px-5">
          <Button variant="ghost" size="icon" onClick={toggleSidebar} className="md:hidden" aria-label="Open navigation menu">
            <Menu />
          </Button>
          <SidebarTrigger aria-label="Toggle navigation" className="hidden md:inline-flex" />
          <NotificationBell />
        </header>
        <div className="min-h-0 flex-1 overflow-auto">
          <div className="min-h-full">{children}</div>
        </div>
      </main>
    </div>
  );
};

export default function Layout({ children, currentPageName }) {
  if (['publicjobview', 'scrollboard', 'login', 'design-system'].includes(currentPageName?.toLowerCase())) return <>{children}</>;

  return (
    <GlobalContextProvider>
      <SidebarProvider style={{ '--sidebar-width': '18rem', '--sidebar-width-mobile': '20rem' }}>
        <NotificationCenterProvider>
          <LayoutContent>{children}</LayoutContent>
        </NotificationCenterProvider>
      </SidebarProvider>
    </GlobalContextProvider>
  );
}
