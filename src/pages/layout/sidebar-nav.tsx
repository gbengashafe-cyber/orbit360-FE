import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import { ChevronDown } from 'lucide-react';
import { Link } from 'react-router';

// Matches nested routes too (/employees/42 highlights "Employees")
export const isActivePath = (pathname, url) => pathname === url || pathname.startsWith(`${url}/`);

// These live at module scope on purpose: components declared inside another component
// get a new identity every render, so React would remount the whole nav each time.

export function NavItem({ item, pathname }) {
  const active = isActivePath(pathname, item.url);

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        asChild
        isActive={active}
        tooltip={item.title}
        className="h-9 rounded-md px-2.5 text-sm font-medium text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[active=true]:bg-sidebar-accent data-[active=true]:text-sidebar-accent-foreground"
      >
        <Link to={item.url} aria-current={active ? 'page' : undefined} className="flex items-center gap-2.5">
          <item.icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
          <span className="flex-1 truncate">{item.title}</span>
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

export function NavigationItems({ items, pathname }) {
  return (
    <SidebarMenu className="space-y-1">
      {items.map((item) => (
        <NavItem key={item.url} item={item} pathname={pathname} />
      ))}
    </SidebarMenu>
  );
}

export function NavGroup({ title, isOpen, onOpenChange, items, pathname }) {
  return (
    <Collapsible open={isOpen} onOpenChange={onOpenChange} className="group/collapsible">
      <CollapsibleTrigger className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-label font-semibold text-muted-foreground hover:bg-accent hover:text-foreground">
        {title}
        <ChevronDown className="h-4 w-4 transition-transform group-data-[state=open]/collapsible:rotate-180" strokeWidth={1.75} />
      </CollapsibleTrigger>
      <CollapsibleContent className="pt-1">
        <NavigationItems items={items} pathname={pathname} />
      </CollapsibleContent>
    </Collapsible>
  );
}
