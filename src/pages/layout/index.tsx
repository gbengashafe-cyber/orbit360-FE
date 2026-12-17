import NotificationBell from '@/components/notifications/NotificationBell';
import { Button } from '@/components/ui/button';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarProvider,
  SidebarSeparator,
  SidebarTrigger,
  useSidebar,
} from '@/components/ui/sidebar';
import { NotificationCenterProvider } from '@/context/NotificationCenterContext';
import { GlobalContextProvider, useGlobalContext } from '@/state/context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Loader2, LogOut, UserCheck } from 'lucide-react';
import { Fragment, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router';
import logo from '../../ORBIT360_logo_white.png';
import { adminNav, auditNav, authorizationItem, employeePortalNav, hrNav, isVisible } from './nav-config';
import { isActivePath, NavGroup, NavigationItems } from './sidebar-nav';
import { useLogout } from './use-logout';
import { usePermissions } from './use-permissions';

const PUBLIC_PAGES = ['publicjobview', 'scrollboard', 'login', 'design-system'];

const queryClient = new QueryClient();

function SidebarStatus({ children }) {
  return <div className="flex min-h-0 flex-1 items-center justify-center p-6 text-muted-foreground">{children}</div>;
}

const LayoutContent = ({ children }) => {
  const { pathname } = useLocation();
  const { currentUser, isAdmin, isLoadingUser, refreshUser } = useGlobalContext();
  const { setOpenMobile, state, toggleSidebar } = useSidebar();
  const logout = useLogout();
  const permissions = usePermissions(currentUser);

  const isSidebarCollapsed = state === 'collapsed';
  const hasMovementHrAuthority = permissions.hasAny(['REVIEW_STAFF_MOVEMENT', 'APPROVE_STAFF_MOVEMENT', 'MANAGE_STAFF_MOVEMENT_CONFIGURATION']);
  const userIsHR = Boolean(currentUser?.isHR) || hasMovementHrAuthority;
  const limitedMovementHr = !currentUser?.isHR && hasMovementHrAuthority;
  const canSeeAuthorizationCenter = Boolean(currentUser?.isSupervisor) || permissions.hasPrefix('APPROVE_') || userIsHR || isAdmin;
  const canSeeAudit = permissions.has('AUDIT_LIST_LEAVES');

  // The nav is described once as data; the expanded and collapsed sidebars are two ways of rendering it.
  const sections = useMemo(() => {
    const visible = (items) => items.filter((item) => isVisible(item, currentUser, permissions));

    return [
      { id: 'authorization', title: 'Authorization', collapsible: true, items: userIsHR && canSeeAuthorizationCenter ? [authorizationItem] : [] },
      { id: 'hr', title: 'HR resources', collapsible: true, items: userIsHR ? hrNav.filter((item) => !limitedMovementHr || item.url === '/staff-movement') : [] },
      { id: 'employee', title: 'Employee portal', collapsible: userIsHR, items: employeePortalNav.flatMap((item) => [item, ...(!userIsHR && canSeeAuthorizationCenter && item.title === 'Dashboard' ? [{ ...authorizationItem, section: 'Team management' }] : [])]).filter((item) => !userIsHR || item.url !== '/staff-movement') },
      { id: 'admin', title: 'Administration', collapsible: true, items: isAdmin ? adminNav : [] },
      { id: 'audit', title: 'Audit', collapsible: true, items: canSeeAudit ? auditNav : [] },
    ]
      .map((section) => ({ ...section, items: visible(section.items) }))
      .filter((section) => section.items.length > 0);
  }, [currentUser, permissions, canSeeAuthorizationCenter, userIsHR, limitedMovementHr, isAdmin, canSeeAudit]);

  const [openGroups, setOpenGroups] = useState({ hr: true });

  // Only ever opens the group that contains the active route. It never closes a group the user opened.
  useEffect(() => {
    if (isLoadingUser) return;
    const active = sections.find((section) => section.items.some((item) => isActivePath(pathname, item.url)));
    if (active) {
      setOpenGroups((prev) => (prev[active.id] ? prev : { ...prev, [active.id]: true }));
    }
  }, [isLoadingUser, pathname, sections]);

  useEffect(() => {
    setOpenMobile(false);
  }, [pathname, setOpenMobile]);

  const renderSidebarBody = () => {
    if (isLoadingUser) {
      return (
        <SidebarStatus>
          <Loader2 className="h-5 w-5 animate-spin" aria-label="Loading navigation" />
        </SidebarStatus>
      );
    }

    if (!currentUser) {
      return (
        <SidebarStatus>
          <div className="space-y-3 text-center group-data-[collapsible=icon]:hidden">
            <p role="alert" className="text-sm">
              We couldn't load your profile.
            </p>
            <div className="flex justify-center gap-2">
              <Button size="sm" onClick={() => refreshUser()}>
                Try again
              </Button>
              <Button size="sm" variant="outline" onClick={logout}>
                Log out
              </Button>
            </div>
          </div>
        </SidebarStatus>
      );
    }

    return (
      <SidebarContent className="overflow-x-hidden overflow-y-auto px-3 py-4 group-data-[collapsible=icon]:overflow-y-auto group-data-[collapsible=icon]:[scrollbar-width:none] group-data-[collapsible=icon]:[&::-webkit-scrollbar]:hidden">
        {sections.map((section, index) => (
          <Fragment key={section.id}>
            {index > 0 && sections[index - 1].id !== 'authorization' ? (
              <SidebarSeparator className="mx-0 my-3 w-full shrink-0 group-data-[collapsible=icon]:my-2" />
            ) : null}
            <SidebarGroup className="shrink-0 p-0">
              {!isSidebarCollapsed && section.collapsible ? (
                <NavGroup
                  title={section.title}
                  isOpen={Boolean(openGroups[section.id])}
                  onOpenChange={(open) => setOpenGroups((prev) => ({ ...prev, [section.id]: open }))}
                  items={section.items}
                  pathname={pathname}
                />
              ) : (
                <SidebarGroupContent>
                  <NavigationItems items={section.items} pathname={pathname} />
                </SidebarGroupContent>
              )}
            </SidebarGroup>
          </Fragment>
        ))}
      </SidebarContent>
    );
  };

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

        {renderSidebarBody()}

        {currentUser ? (
          <SidebarFooter className="border-t border-sidebar-border p-3">
            <div className="flex items-center gap-2.5 group-data-[collapsible=icon]:flex-col">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-primary">
                <UserCheck className="h-[18px] w-[18px]" strokeWidth={1.75} />
              </div>
              <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
                <p className="truncate text-label font-medium text-foreground">
                  {currentUser.firstName} {currentUser.lastName}
                </p>
                <p className="truncate text-caption text-muted-foreground">{currentUser.email}</p>
              </div>
              <Button
                variant="ghost"
                size="icon-sm"
                className="text-muted-foreground hover:text-foreground"
                onClick={logout}
                aria-label="Log out"
              >
                <LogOut />
              </Button>
            </div>
          </SidebarFooter>
        ) : null}
      </Sidebar>

      <main className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between border-b border-border bg-background px-3 sm:px-5">
          {/* SidebarTrigger already toggles the mobile sheet, so one trigger covers both layouts */}
          <SidebarTrigger aria-label="Toggle navigation" />
          <NotificationBell />
        </header>
        <div className="min-h-0 flex-1 overflow-auto">
          <div className="min-h-full">{children}</div>
        </div>
      </main>
    </div>
  );
};

export function Layout({ children, currentPageName }) {
  if (PUBLIC_PAGES.includes(currentPageName?.toLowerCase())) return <>{children}</>;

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
