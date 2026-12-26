import { apiClient } from '@/api/apiClient';
import { notificationService } from '@/api/notification.service';
import { PageHeader, StatCard, StatusBadge, formatDate, formatDateTime, formatPeriod } from '@/components/system';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { notificationDestination } from '@/notifications/destination';
import { useGlobalContext } from '@/state/context';
import { userFullName, userInitials } from '@/utils/user-initials';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';

const actions = [['Request leave', '/leave-management'], ['Request loan', '/employee-cooperative'], ['Request training', '/request-training'], ['View payslips', '/my-payslips'], ['View documents', '/company-documents'], ['Submit a complaint', '/staff-complaints']];

export function PersonalDashboard() {
  const { currentUser } = useGlobalContext();
  const [summary, setSummary] = useState(null);
  const [summaryState, setSummaryState] = useState('loading');
  const [notifications, setNotifications] = useState([]);
  const [notificationState, setNotificationState] = useState('loading');

  const loadSummary = useCallback(() => {
    let active = true;
    setSummary(null);
    setSummaryState('loading');
    apiClient
      .get('/v1/dashboard/me')
      .then(result => {
        if (active) {
          setSummary(result.data);
          setSummaryState('ready');
        }
      })
      .catch(() => {
        if (active) setSummaryState('error');
      });
    return () => {
      active = false;
    };
  }, []);

  const loadNotifications = useCallback(() => {
    let active = true;
    setNotifications([]);
    setNotificationState('loading');
    notificationService
      .getFeed({ rows: '5', sort: 'desc' })
      .then(result => {
        if (active) {
          setNotifications(result.data || []);
          setNotificationState('ready');
        }
      })
      .catch(() => {
        if (active) setNotificationState('error');
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!currentUser?.email) return undefined;
    const cancelSummary = loadSummary();
    const cancelNotifications = loadNotifications();
    return () => {
      cancelSummary();
      cancelNotifications();
    };
  }, [currentUser?.email, loadNotifications, loadSummary]);

  const employee = summary?.employee;
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', hour: 'numeric', hourCycle: 'h23' }).format(new Date()));
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const cards = [['Available annual leave', summary?.leaveBalance == null ? 'Unavailable' : `${summary.leaveBalance} days`, '/leave-management'], ['Pending requests', summary?.pendingRequests ?? 'Unavailable', '#recent-requests'], ['Active loans', summary?.activeLoans ?? 'Unavailable', '/employee-cooperative'], ['Latest payslip', formatPeriod(summary?.latestPayslip), '/my-payslips']];
  return <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
    <PageHeader title={`${greeting}${employee?.firstName ? `, ${employee.firstName}` : ''}`} description={`Your personal HR workspace · ${formatDate(new Date())}`} />
    {summaryState === 'loading' ? <Skeleton className="h-36 w-full" aria-label="Loading dashboard summary" /> : summaryState === 'error' ? <ErrorState message="Your dashboard could not be loaded." onRetry={loadSummary} /> : !employee ? <p>No employee profile is linked to your account.</p> : <>
      <Card><CardHeader><CardTitle>Employment summary</CardTitle></CardHeader><CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><div className="flex min-w-0 items-center gap-3"><Avatar className="h-9 w-9" aria-label={`${userFullName(employee)} avatar`}><AvatarFallback className="text-sm font-medium">{userInitials(employee)}</AvatarFallback></Avatar><p className="truncate text-body">{userFullName(employee)}</p></div><Detail label="Staff ID" value={employee.staffId} /><Detail label="Designation" value={employee.jobRole?.title} /><Detail label="Department" value={employee.department?.name} /><Detail label="SBU" value={employee.company?.name} /><Detail label="Reports to" value={employee.supervisor ? `${employee.supervisor.firstName} ${employee.supervisor.lastName}` : null} /><div><p className="text-label text-muted-foreground">Employment status</p><StatusBadge status={employee.status} /></div></CardContent></Card>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{cards.map(([label, value, path]) => path.startsWith('#') ? <a key={label} href={path}><StatCard label={label} value={value} /></a> : <Link key={label} to={path}><StatCard label={label} value={value} /></Link>)}</div>
      <Card><CardHeader><CardTitle>Quick actions</CardTitle></CardHeader><CardContent className="flex flex-wrap gap-3">{actions.map(([label, path]) => <Link key={path} to={path} className="inline-flex h-9 items-center rounded-md border border-input bg-background px-3 text-sm font-medium hover:bg-accent">{label}</Link>)}</CardContent></Card>
      <Card id="recent-requests"><CardHeader><CardTitle>Recent requests</CardTitle></CardHeader><CardContent>{summary.requestsIncomplete && <p role="alert" className="mb-3 text-sm text-muted-foreground">Some requests could not be loaded.</p>}{summary.recentRequests.length ? <ul className="divide-y">{summary.recentRequests.map(item => <li key={`${item.type}-${item.id}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 py-3 sm:grid-cols-[minmax(0,1fr)_9rem_13rem]"><Link className="min-w-0 truncate text-primary hover:underline" to={item.path}>{item.title}</Link><time dateTime={item.createdAt} className="col-span-2 row-start-2 text-sm text-muted-foreground sm:col-span-1 sm:col-start-2 sm:row-start-1">{formatDate(item.createdAt)}</time><span className="col-start-2 row-start-1 justify-self-end sm:col-start-3"><StatusBadge status={item.status} /></span></li>)}</ul> : <p className="text-sm text-muted-foreground">No recent requests.</p>}</CardContent></Card>
    </>}
    <Card><CardHeader className="flex flex-row items-center justify-between gap-4"><CardTitle>Recent notifications</CardTitle><Link to="/notifications" className="shrink-0 text-sm text-primary hover:underline">View notifications</Link></CardHeader><CardContent>{notificationState === 'loading' ? <Skeleton className="h-20 w-full" aria-label="Loading recent notifications" /> : notificationState === 'error' ? <ErrorState message="Notifications could not be loaded." onRetry={loadNotifications} /> : notifications.length ? <ul className="divide-y">{notifications.map(item => <li key={item.id} className={`px-2 py-3 ${item.isRead ? '' : 'bg-muted/50'}`}><Link to={notificationDestination(item, currentUser?.permissions || [])} className={`text-primary hover:underline ${item.isRead ? '' : 'font-medium'}`}>{item.title}</Link>{!item.isRead && <span className="ml-2 text-xs text-muted-foreground">Unread</span>}<p className="text-sm">{item.message}</p><p className="text-xs text-muted-foreground">{formatDateTime(item.createdAt)}</p></li>)}</ul> : <p className="text-sm text-muted-foreground">No notifications yet.</p>}</CardContent></Card>
  </div>;
}
function Detail({ label, value }) { return <div className="min-w-0"><p className="text-label text-muted-foreground">{label}</p><p className="truncate text-body">{value || '—'}</p></div>; }
function ErrorState({ message, onRetry }) { return <div role="alert" className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm">{message} Try again.</p><Button type="button" variant="secondary" onClick={onRetry}>Retry</Button></div>; }
