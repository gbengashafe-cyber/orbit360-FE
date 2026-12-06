import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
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
import { NotificationCenterProvider, useNotificationCenter } from '@/context/NotificationCenterContext';
import { GlobalContextProvider, useGlobalContext } from '@/state/context';
import { createPageUrl, logger } from '@/utils';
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
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { isLoggedIn } from '.';
import logo from '../ORBIT360_logo_white.png';
import { localStorageKeys, LocalStorageUtil } from '../utils/local-storage.util';

const authorizationItem = { title: 'Authorization Center', url: createPageUrl('authorization-center'), icon: ClipboardList };

const hrNav = [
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

const employeePortalNav = [
  { title: 'Dashboard', url: createPageUrl('dashboard'), icon: LayoutDashboard },
  { title: 'My Payslips', url: createPageUrl('my-payslips'), icon: FileText },
  { title: 'Loan Requests', url: createPageUrl('employee-cooperative'), icon: HandCoins },
  { title: 'Leave Management', url: createPageUrl('leave-management'), icon: PlaneTakeoff },
  { title: 'Leave Approvals', url: createPageUrl('leave-approvals'), icon: CheckCircle2 },
  { title: 'Exit Management', url: createPageUrl('exit-management'), icon: UserRoundX },
  { title: 'Document Hub', url: '/company-documents', icon: FileBox },
  { title: 'Request Training', url: createPageUrl('request-training'), icon: NotebookPen },
  { title: 'Staff Complaints', url: createPageUrl('staff-complaints'), icon: MessageSquareWarning },
];

const adminNav = [
  { title: 'User Management', url: createPageUrl('user-management'), icon: Users },
  { title: 'Job Roles', url: createPageUrl('job-roles'), icon: UserCheck },
  { title: 'Departments', url: createPageUrl('departments'), icon: Building },
  { title: 'Companies', url: createPageUrl('companies'), icon: Building2 },
];

const auditNav = [{ title: 'Leave requests', url: '/audit/leaves', icon: ClipboardList }];

const hasAnyPermission = (user, permissions) => {
  const userPermissions = (user?.permissions ?? []).map((permission) => permission?.toString().toUpperCase());
  return permissions.some((permission) => userPermissions.includes(permission));
};

const isVisible = (item, user) => {
  if (item.permissions && !hasAnyPermission(user, item.permissions)) return false;
  if (item.requiresSupervisor && !user?.isSupervisor) return false;
  return true;
};

const LayoutContent = ({ children }) => {
  const location = useLocation();
  const [isHrNavOpen, setHrNavOpen] = useState(true);
  const [isEmployeePortalNavOpen, setEmployeePortalNavOpen] = useState(false);
  const [isAdminNavOpen, setIsAdminNavOpen] = useState(false);
  const [isAuditNavOpen, setIsAuditNavOpen] = useState(false);
  const initializedNavigation = useRef(false);
  const { currentUser, isAdmin, isLoadingUser } = useGlobalContext();
  const { setOpenMobile, state, toggleSidebar } = useSidebar();
  const { unread } = useNotificationCenter();
  const userIsHR = Boolean(currentUser?.isHR);
  const canApprove = currentUser?.permissions?.some((permission) => permission.toUpperCase().startsWith('APPROVE_'));
  const canSeeAuthorizationCenter = currentUser?.isSupervisor || canApprove || isAdmin;
  const canSeeAudit = currentUser?.permissions?.includes('AUDIT_LIST_LEAVES');

  useEffect(() => {
    setOpenMobile(false);
  }, [location.pathname, setOpenMobile]);

  useEffect(() => {
    if (isLoadingUser) return;
    if (userIsHR && !initializedNavigation.current) {
      setHrNavOpen(true);
      setEmployeePortalNavOpen(false);
      initializedNavigation.current = true;
      return;
    }

    initializedNavigation.current = true;
    setHrNavOpen(hrNav.some((item) => location.pathname === item.url));
    setEmployeePortalNavOpen(employeePortalNav.some((item) => location.pathname === item.url));
    setIsAdminNavOpen(adminNav.some((item) => location.pathname === item.url));
    setIsAuditNavOpen(auditNav.some((item) => location.pathname === item.url));
  }, [isLoadingUser, location.pathname, userIsHR]);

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
    const active = location.pathname === item.url;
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
            {item.notificationHub && unread.total > 0 ? (
              <span className="rounded-sm bg-primary px-1.5 text-xs font-semibold leading-5 text-primary-foreground">
                {unread.total > 99 ? '99+' : unread.total}
              </span>
            ) : null}
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
    );
  };

  const NavigationItems = ({ items }) => (
    <SidebarMenu className="space-y-1">
      {items
        .filter((item) => isVisible(item, currentUser))
        .map((item) => (
          <NavItem key={item.title} item={item} />
        ))}
    </SidebarMenu>
  );

  const NavGroup = ({ title, isOpen, onOpenChange, items }) => (
    <Collapsible open={isOpen} onOpenChange={onOpenChange} className="group/collapsible">
      <CollapsibleTrigger className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-label font-semibold text-muted-foreground hover:bg-accent hover:text-foreground">
        {title}
        <ChevronDown className="h-4 w-4 transition-transform group-data-[state=open]/collapsible:rotate-180" strokeWidth={1.75} />
      </CollapsibleTrigger>
      <CollapsibleContent className="pt-1">
        <NavigationItems items={items} />
      </CollapsibleContent>
    </Collapsible>
  );

  const employeeItems = employeePortalNav.filter((item) => isVisible(item, currentUser));
  const compactHrItems = userIsHR ? hrNav.filter((item) => isVisible(item, currentUser)) : [];
  const compactEmployeeItems = employeeItems.filter((item) => !compactHrItems.some((hrItem) => hrItem.url === item.url));
  const compactAdminItems = adminNav.filter(
    (item) => ![...compactHrItems, ...compactEmployeeItems].some((other) => other.url === item.url),
  );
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
        </SidebarHeader>

        {isLoadingUser ? (
          <div className="flex min-h-0 flex-1 items-center justify-center p-6 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" aria-label="Loading navigation" />
          </div>
        ) : (
          <SidebarContent className="overflow-x-hidden overflow-y-auto px-3 py-4 group-data-[collapsible=icon]:overflow-y-auto group-data-[collapsible=icon]:[scrollbar-width:none] group-data-[collapsible=icon]:[&::-webkit-scrollbar]:hidden">
            {canSeeAuthorizationCenter && (
              <SidebarGroup className="shrink-0 p-0">
                <SidebarGroupContent>
                  <NavigationItems items={[authorizationItem]} />
                </SidebarGroupContent>
              </SidebarGroup>
            )}
            {isSidebarCollapsed ? (
              <>
                {userIsHR && compactHrItems.length > 0 ? (
                  <SidebarGroup className="shrink-0 p-0">
                    <SidebarGroupContent>
                      <NavigationItems items={compactHrItems} />
                    </SidebarGroupContent>
                  </SidebarGroup>
                ) : null}
                {userIsHR && compactHrItems.length > 0 && compactEmployeeItems.length > 0 ? (
                  <SidebarSeparator className="mx-0 my-2 w-full shrink-0" />
                ) : null}
                <SidebarGroup className="shrink-0 p-0">
                  <SidebarGroupContent>
                    <NavigationItems items={compactEmployeeItems} />
                  </SidebarGroupContent>
                </SidebarGroup>
                {isAdmin && compactAdminItems.length > 0 ? (
                  <>
                    <SidebarSeparator className="mx-0 my-2 w-full shrink-0" />
                    <SidebarGroup className="shrink-0 p-0">
                      <SidebarGroupContent>
                        <NavigationItems items={compactAdminItems} />
                      </SidebarGroupContent>
                    </SidebarGroup>
                  </>
                ) : null}
                {canSeeAudit && (
                  <SidebarGroup className="shrink-0 p-0">
                    <SidebarGroupContent>
                      <NavigationItems items={auditNav} />
                    </SidebarGroupContent>
                  </SidebarGroup>
                )}
              </>
            ) : (
              <>
                {userIsHR ? (
                  <SidebarGroup className="p-0">
                    <NavGroup title="HR resources" isOpen={isHrNavOpen} onOpenChange={setHrNavOpen} items={hrNav} />
                  </SidebarGroup>
                ) : null}

                {userIsHR ? <SidebarSeparator className="my-3" /> : null}
                <SidebarGroup className="p-0">
                  {userIsHR ? (
                    <NavGroup
                      title="Employee portal"
                      isOpen={isEmployeePortalNavOpen}
                      onOpenChange={setEmployeePortalNavOpen}
                      items={employeePortalNav}
                    />
                  ) : (
                    <SidebarGroupContent>
                      <NavigationItems items={employeeItems} />
                    </SidebarGroupContent>
                  )}
                </SidebarGroup>

                {isAdmin ? (
                  <>
                    <SidebarSeparator className="my-3" />
                    <SidebarGroup className="p-0">
                      <NavGroup
                        title="Administration"
                        isOpen={isAdminNavOpen}
                        onOpenChange={setIsAdminNavOpen}
                        items={adminNav}
                      />
                    </SidebarGroup>
                  </>
                ) : null}
                {canSeeAudit && (
                  <SidebarGroup className="p-0">
                    <NavGroup title="Audit" isOpen={isAuditNavOpen} onOpenChange={setIsAuditNavOpen} items={auditNav} />
                  </SidebarGroup>
                )}
              </>
            )}
          </SidebarContent>
        )}

        {isLoadingUser ? null : (
          <SidebarFooter className="border-t border-sidebar-border p-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-primary">
                <UserCheck className="h-[18px] w-[18px]" strokeWidth={1.75} />
              </div>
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

const queryClient = new QueryClient();

export default function Layout({ children, currentPageName }) {
  if (['publicjobview', 'scrollboard', 'login', 'design-system'].includes(currentPageName?.toLowerCase())) return <>{children}</>;

  return (
    <QueryClientProvider client={queryClient}>
      <GlobalContextProvider>
        <SidebarProvider style={{ '--sidebar-width': '18rem', '--sidebar-width-mobile': '20rem' }}>
          <NotificationCenterProvider>
            <LayoutContent>{children}</LayoutContent>
          </NotificationCenterProvider>
        </SidebarProvider>
      </GlobalContextProvider>
    </QueryClientProvider>
  );
}
