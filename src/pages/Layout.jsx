import { corporateGroups, employeeGroup, canOpenPerformancePage } from '@/performance/navigation';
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
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarSeparator,
  SidebarTrigger,
  useSidebar,
} from '@/components/ui/sidebar';
import { NotificationCenterProvider, useNotificationCenter } from '@/context/NotificationCenterContext';
import { GlobalContextProvider, useGlobalContext } from '@/state/context';
import { createPageUrl } from '@/utils';
import {
  Banknote,
  Bell,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  ClipboardCheck,
  Download,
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
  Gavel,
  Target,
  TrendingUp,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { isLoggedIn } from './auth.util';
import EmployeeGate from '../components/EmployeeGate';
import { localStorageKeys, LocalStorageUtil } from '../utils/local-storage.util';
import logo from '../ORBIT360_logo_white.png';
import { DISCIPLINARY_ROUTES } from './disciplinary-action/disciplinary-action.routes';
import { canAccessDisciplinaryCapability, canViewDisciplinarySettings, getDisciplinaryRole } from './disciplinary-action/disciplinary-action.access';

const authorizationItem = { title: 'Authorization Center', url: createPageUrl('authorization-center'), icon: ClipboardList, requiresSupervisor: true };

const hrNav = [
  { title: 'HR Dashboard', url: createPageUrl('hr-dashboard'), icon: LayoutDashboard },
  authorizationItem,
  { title: 'Employees', url: createPageUrl('Employees'), icon: Users2 },
  { title: 'Payrolls', url: createPageUrl('payroll'), icon: Banknote },
  { title: 'Payslips', url: createPageUrl('payslips'), icon: FileText },
  { title: 'Cooperative & Loans', url: createPageUrl('Cooperative'), icon: HandCoins },
  { title: 'Training Requests Review', url: createPageUrl('training-request-reviews'), icon: NotebookPen },
  { title: 'Recruitment', url: createPageUrl('Recruitment'), icon: UserCheck },
  { title: 'Recruitment Approvals', url: '/RecruitmentApprovals', icon: CheckCircle2 },
  { title: 'Onboarding', url: createPageUrl('Onboarding'), icon: ClipboardList },
  { title: 'Leave Approvals', url: createPageUrl('leave-approvals'), icon: CheckCircle2 },
  { title: 'Exit Review', url: '/ExitApprovals', icon: UserRoundX },
  { title: 'Documents', url: createPageUrl('DocumentManagement'), icon: FolderArchive },
  { title: 'Staff Complaints', url: createPageUrl('complaint-management'), icon: MessageSquareWarning, permissions: ['MANAGE_COMPLAINTS', 'APPROVE_COMPLAINTS'] },
];

const employeePortalNav = [
  ...employeeGroup.items.map((item) => ({ ...item, icon: ClipboardList })),
  { title: 'Dashboard', url: createPageUrl('dashboard'), icon: LayoutDashboard },
  authorizationItem,
  { title: 'Notification Hub', url: '/notifications', icon: Bell, notificationHub: true },
  { title: 'My Payslips', url: createPageUrl('my-payslips'), icon: FileText },
  { title: 'Loan Requests', url: createPageUrl('employee-cooperative'), icon: HandCoins },
  { title: 'Leave Management', url: createPageUrl('leave-management'), icon: PlaneTakeoff },
  { title: 'Exit Management', url: createPageUrl('exit-management'), icon: UserRoundX },
  { title: 'Document Hub', url: createPageUrl('CompanyDocuments'), icon: FileBox },
  { title: 'Request Training', url: createPageUrl('request-training'), icon: NotebookPen },
  { title: 'Staff Complaints', url: createPageUrl('staff-complaints'), icon: MessageSquareWarning },
];

const adminNav = [
  { title: 'User Management', url: createPageUrl('UserManagement'), icon: Users },
  { title: 'Install App', url: createPageUrl('InstallApp'), icon: Download },
];

const disciplinaryNav = [
  { title: 'Disciplinary Dashboard', url: DISCIPLINARY_ROUTES.dashboard, disciplinaryCapability: 'dashboard' },
  { title: 'Initiate Disciplinary Case', url: DISCIPLINARY_ROUTES.initiate, disciplinaryCapability: 'initiate' },
  { title: 'My Initiated Cases', url: DISCIPLINARY_ROUTES.mine, disciplinaryCapability: 'mine' },
  { title: 'Case Management', url: DISCIPLINARY_ROUTES.manage, disciplinaryCapability: 'manage' },
  { title: 'DC Hearing Management', url: DISCIPLINARY_ROUTES.hearing, disciplinaryCapability: 'hearing' },
  { title: 'Investigation and Findings', url: DISCIPLINARY_ROUTES.investigation, disciplinaryCapability: 'investigation' },
  { title: 'DC Decisions', url: DISCIPLINARY_ROUTES.decisions, disciplinaryCapability: 'decisions' },
  { title: 'Pending Approvals', url: DISCIPLINARY_ROUTES.approvals, disciplinaryCapability: 'approvals' },
  { title: 'Disciplinary History', url: DISCIPLINARY_ROUTES.history, disciplinaryCapability: 'history' },
  { title: 'Reports and Analytics', url: DISCIPLINARY_ROUTES.reports, disciplinaryCapability: 'reports' },
  { title: 'Disciplinary Settings', url: DISCIPLINARY_ROUTES.settings, disciplinarySettings: true },
];

const hasAnyPermission = (user, permissions) => {
  const userPermissions = (user?.permissions ?? []).map((permission) => permission?.toString().toUpperCase());
  return permissions.some((permission) => userPermissions.includes(permission));
};

const navigationRowClassName = 'h-9 rounded-md px-2.5 text-sm font-medium text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[active=true]:bg-sidebar-accent data-[active=true]:text-sidebar-accent-foreground';

const isHRManager = (user) => {
  const roleTitle = user?.employeeData?.jobRole?.title ?? user?.employeeData?.jobRole?.name ?? '';
  return /HUMAN RESOURCES MANAGER|HR MANAGER/i.test(roleTitle);
};

const isVisible = (item, user) => {
  if (item.permission && !canOpenPerformancePage(user, item)) return false;
  if (item.permissions && !hasAnyPermission(user, item.permissions)) return false;
  if (item.requiresSupervisor && !user?.isSupervisor) return false;
  if (item.disciplinaryCapability && !canAccessDisciplinaryCapability(user, item.disciplinaryCapability)) return false;
  if (item.disciplinarySettings && !canViewDisciplinarySettings(user)) return false;
  return true;
};

function PerformanceMenuGroup({ group, pathname, renderGroup }) {
  const active = group.items.some((item) => item.url === pathname);
  const [open, setOpen] = useState(active);
  useEffect(() => {
    if (active) setOpen(true);
  }, [active, pathname]);
  return renderGroup({ title: group.title, items: group.items, isOpen: open, onOpenChange: setOpen, active });
}

const LayoutContent = ({ children }) => {
  const location = useLocation();
  const [isHrNavOpen, setHrNavOpen] = useState(true);
  const [isEmployeePortalNavOpen, setEmployeePortalNavOpen] = useState(false);
  const [isAdminNavOpen, setIsAdminNavOpen] = useState(false);
  const [isDisciplinaryNavOpen, setIsDisciplinaryNavOpen] = useState(false);
  const [, refreshDisciplinaryNavigation] = useState(0);
  const { currentUser, isAdmin, isLoadingUser } = useGlobalContext();
  const performanceGroups = corporateGroups.map((group) => ({
    ...group,
    items: group.items.filter((item) => canOpenPerformancePage(currentUser, item)),
  })).filter((group) => group.items.length);
  const initializedNavigation = useRef(false);
  const { setOpenMobile, state, toggleSidebar } = useSidebar();
  const { unread } = useNotificationCenter();
  const userIsHR = Boolean(currentUser?.isHR);
  const disciplinaryRole = getDisciplinaryRole(currentUser);
  const nestUnderHR = ['hr-officer', 'hr-manager'].includes(disciplinaryRole) ||
    (userIsHR && !disciplinaryRole);
  const userIsHRManager = userIsHR && isHRManager(currentUser);

  useEffect(() => { setOpenMobile(false); }, [location.pathname, setOpenMobile]);

  useEffect(() => {
    if (isLoadingUser) return;
    if (userIsHR && !initializedNavigation.current) {
      setHrNavOpen(true);
      setEmployeePortalNavOpen(employeeGroup.items.some((item) => item.url === location.pathname));
      setIsDisciplinaryNavOpen(disciplinaryNav.some((item) => location.pathname === item.url));
      initializedNavigation.current = true;
      return;
    }

    initializedNavigation.current = true;
    setHrNavOpen(hrNav.some((item) => location.pathname === item.url) ||
      (nestUnderHR && location.pathname.startsWith('/disciplinary-action/')));
    setEmployeePortalNavOpen(employeePortalNav.some((item) => location.pathname === item.url));
    setIsAdminNavOpen(adminNav.some((item) => location.pathname === item.url));
    setIsDisciplinaryNavOpen(disciplinaryNav.some((item) => location.pathname === item.url));
  }, [isLoadingUser, location.pathname, userIsHR, nestUnderHR]);

  useEffect(() => {
    const handleRoleSimulationChange = () => refreshDisciplinaryNavigation((value) => value + 1);
    window.addEventListener('orbit360:disciplinary-action-role-change', handleRoleSimulationChange);
    return () => window.removeEventListener('orbit360:disciplinary-action-role-change', handleRoleSimulationChange);
  }, []);

  if (!isLoggedIn()) return <Navigate to="/login" replace />;

  const handleLogout = async () => {
    await userService.logout();
    LocalStorageUtil.delete(localStorageKeys.ACCESS_TOKEN);
    LocalStorageUtil.delete(localStorageKeys.ACCESS_TOKEN_EXPIRES_AT);
    LocalStorageUtil.delete(localStorageKeys.CURRENT_USER);
    window.location.href = '/login';
  };

  const NavItem = ({ item }) => {
    const active = location.pathname === item.url;
    return (
      <SidebarMenuItem>
        <SidebarMenuButton asChild isActive={active} tooltip={item.permission ? item.group + ' · ' + item.title : item.title} className={navigationRowClassName}>
          <Link aria-current={active ? 'page' : undefined} aria-label={item.permission ? item.group + ', ' + item.title : undefined} style={active && item.permission ? { borderInlineStart: '3px solid hsl(var(--chart-4))' } : undefined} to={item.url} onClick={() => setOpenMobile(false)} className="flex items-center gap-2.5">
            {item.icon ? <item.icon className="h-[18px] w-[18px]" strokeWidth={1.75} /> : null}
            <span className="flex-1 truncate">{item.title}</span>
            {item.notificationHub && unread.total > 0 ? <span className="rounded-sm bg-primary px-1.5 text-xs font-semibold leading-5 text-primary-foreground">{unread.total > 99 ? '99+' : unread.total}</span> : null}
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
    );
  };

  const NavigationItems = ({ items, excludeAuthorization = false }) => (
    <SidebarMenu className="space-y-1">
      {items.filter((item) => isVisible(item, currentUser) && (!excludeAuthorization || item.url !== authorizationItem.url)).map((item) => <NavItem key={item.title} item={item} />)}
    </SidebarMenu>
  );

  const NavGroup = ({ title, icon: Icon, isOpen, onOpenChange, items, excludeAuthorization, active = false, children }) => (
    <Collapsible open={isOpen} onOpenChange={onOpenChange} className="group/collapsible">
      <CollapsibleTrigger data-active={active} className={`flex w-full items-center justify-between ${navigationRowClassName}`}>
        <span className="flex items-center gap-2.5">{Icon ? <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} /> : null}<span className="truncate">{title}</span></span>
        <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 transition-transform group-data-[state=open]/collapsible:rotate-180" strokeWidth={1.75} />
      </CollapsibleTrigger>
      <CollapsibleContent className="pt-1 pl-2">
        <NavigationItems items={items} excludeAuthorization={excludeAuthorization} />
        {children}
      </CollapsibleContent>
    </Collapsible>
  );

  const employeeItems = employeePortalNav.filter((item) => isVisible(item, currentUser));
  const compactHrItems = userIsHR ? hrNav.filter((item) => isVisible(item, currentUser)) : [];
  const compactEmployeeItems = employeeItems.filter((item) => !compactHrItems.some((hrItem) => hrItem.url === item.url));
  const compactAdminItems = adminNav.filter((item) => ![...compactHrItems, ...compactEmployeeItems].some((other) => other.url === item.url));
  const compactDisciplinaryItems = disciplinaryNav.filter((item) => isVisible(item, currentUser));
  const nestedItems = nestUnderHR ? compactDisciplinaryItems : [];
  const isSidebarCollapsed = state === 'collapsed';
  const compactItems = (items) => items.map((item) => ({ ...item, icon: item.icon || (item.disciplinaryCapability ? Gavel : FileText) }));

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
        </SidebarHeader>

        {isLoadingUser ? (
          <div className="flex min-h-0 flex-1 items-center justify-center p-6 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" aria-label="Loading navigation" />
          </div>
        ) : (
          <SidebarContent className="overflow-x-hidden overflow-y-auto px-3 py-4 group-data-[collapsible=icon]:overflow-y-auto group-data-[collapsible=icon]:[scrollbar-width:none] group-data-[collapsible=icon]:[&::-webkit-scrollbar]:hidden">
            {isSidebarCollapsed ? (
              <>
                {compactHrItems.length + nestedItems.length > 0 ? (
                  <SidebarGroup className="shrink-0 p-0">
                    <SidebarGroupContent><NavigationItems items={compactItems([...compactHrItems, ...nestedItems])} /></SidebarGroupContent>
                  </SidebarGroup>
                ) : null}
                {userIsHR && compactHrItems.length > 0 && compactEmployeeItems.length > 0 ? <SidebarSeparator className="mx-0 my-2 w-full shrink-0" /> : null}
                <SidebarGroup className="shrink-0 p-0">
                  <SidebarGroupContent><NavigationItems items={compactItems(compactEmployeeItems)} /></SidebarGroupContent>
                </SidebarGroup>
                {userIsHR && performanceGroups.map((group) => <NavigationItems key={group.title} items={compactItems(group.items)} />)}
                {isAdmin && compactAdminItems.length > 0 ? (
                  <>
                    <SidebarSeparator className="mx-0 my-2 w-full shrink-0" />
                    <SidebarGroup className="shrink-0 p-0"><SidebarGroupContent><NavigationItems items={compactItems(compactAdminItems)} /></SidebarGroupContent></SidebarGroup>
                  </>
                ) : null}
                {!nestUnderHR && compactDisciplinaryItems.length > 0 ? (
                  <>
                    <SidebarSeparator className="mx-0 my-2 w-full shrink-0" />
                    <SidebarGroup className="shrink-0 p-0"><SidebarGroupContent><NavigationItems items={compactItems(compactDisciplinaryItems)} /></SidebarGroupContent></SidebarGroup>
                  </>
                ) : null}
              </>
            ) : (
              <>
                {userIsHR || nestedItems.length > 0 ? (
              <SidebarGroup className="p-0">
                <NavGroup title="HR Resources" icon={Users2} isOpen={isHrNavOpen} onOpenChange={setHrNavOpen} items={userIsHR ? hrNav : []} excludeAuthorization={userIsHRManager} active={hrNav.some((item) => item.url === location.pathname)}>
                  {userIsHR && performanceGroups.map((group) => (
                    <div className="mt-1" key={group.title}>
                      <PerformanceMenuGroup group={group} pathname={location.pathname} renderGroup={(props) => <NavGroup {...props} icon={group.title === 'KPI Management' ? Target : group.title === 'Performance Management' ? TrendingUp : ClipboardCheck} />} />
                    </div>
                  ))}
                  {nestedItems.length > 0 && <div className="mt-1"><NavGroup title="Disciplinary Action" icon={Gavel} isOpen={isDisciplinaryNavOpen} onOpenChange={setIsDisciplinaryNavOpen} items={nestedItems} active={nestedItems.some((item) => item.url === location.pathname)} /></div>}
                </NavGroup>
              </SidebarGroup>
                ) : null}

                {userIsHRManager && currentUser?.isSupervisor ? (
              <>
                <SidebarSeparator className="my-3" />
                <SidebarGroup className="p-0">
                  <SidebarGroupLabel className="px-2.5 py-1.5 text-label font-semibold text-muted-foreground">Authorization</SidebarGroupLabel>
                  <SidebarGroupContent><NavigationItems items={[authorizationItem]} /></SidebarGroupContent>
                </SidebarGroup>
              </>
                ) : null}

                {!userIsHR && performanceGroups.map((group) => (
                  <SidebarGroup key={group.title} className="p-0">
                    <PerformanceMenuGroup group={group} pathname={location.pathname} renderGroup={(props) => <NavGroup {...props} icon={group.title === 'KPI Management' ? Target : group.title === 'Performance Management' ? TrendingUp : ClipboardCheck} />} />
                  </SidebarGroup>
                ))}
                {userIsHR ? <SidebarSeparator className="my-3" /> : null}
                <SidebarGroup className="p-0">
                  {userIsHR ? (
                    <NavGroup title="Employee portal" isOpen={isEmployeePortalNavOpen} onOpenChange={setEmployeePortalNavOpen} items={employeePortalNav} excludeAuthorization={userIsHRManager} />
                  ) : (
                    <SidebarGroupContent><NavigationItems items={employeeItems} /></SidebarGroupContent>
                  )}
                </SidebarGroup>

                {isAdmin ? (
              <>
                <SidebarSeparator className="my-3" />
                <SidebarGroup className="p-0"><NavGroup title="Administration" isOpen={isAdminNavOpen} onOpenChange={setIsAdminNavOpen} items={adminNav} /></SidebarGroup>
              </>
                ) : null}
                {!nestUnderHR && compactDisciplinaryItems.length > 0 ? (
                  <>
                    <SidebarSeparator className="my-3" />
                    <SidebarGroup className="p-0">
                    <NavGroup title="Disciplinary Action" icon={Gavel} isOpen={isDisciplinaryNavOpen} onOpenChange={setIsDisciplinaryNavOpen} items={disciplinaryNav} active={disciplinaryNav.some((item) => item.url === location.pathname)} />
                    </SidebarGroup>
                  </>
                ) : null}
              </>
            )}
          </SidebarContent>
        )}

        {isLoadingUser ? null : (
          <SidebarFooter className="border-t border-sidebar-border p-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-primary"><UserCheck className="h-[18px] w-[18px]" strokeWidth={1.75} /></div>
              <div className="min-w-0 flex-1"><p className="truncate text-label font-medium text-foreground">{currentUser?.firstName} {currentUser?.lastName}</p><p className="truncate text-caption text-muted-foreground">{currentUser?.email}</p></div>
              <Button variant="ghost" size="icon-sm" className="text-muted-foreground hover:text-foreground" onClick={handleLogout} aria-label="Log out"><LogOut /></Button>
            </div>
          </SidebarFooter>
        )}
      </Sidebar>

      <main className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between border-b border-border bg-white px-3 sm:px-5">
          <Button variant="ghost" size="icon" onClick={toggleSidebar} className="md:hidden" aria-label="Open navigation menu"><Menu /></Button>
          <SidebarTrigger aria-label="Toggle navigation" className="hidden md:inline-flex" />
          <NotificationBell />
        </header>
        <div className="min-h-0 flex-1 overflow-auto"><div className="min-h-full">{children}</div></div>
      </main>
    </div>
  );
};

export default function Layout({ children, currentPageName }) {
  if (['PublicJobView', 'ScrollBoard', 'login', 'design-system'].includes(currentPageName?.toLowerCase())) return <>{children}</>;

  return (
    <EmployeeGate>
      <GlobalContextProvider>
        <SidebarProvider style={{ '--sidebar-width': '18rem', '--sidebar-width-mobile': '20rem' }}>
          <NotificationCenterProvider><LayoutContent>{children}</LayoutContent></NotificationCenterProvider>
        </SidebarProvider>
      </GlobalContextProvider>
    </EmployeeGate>
  );
}
