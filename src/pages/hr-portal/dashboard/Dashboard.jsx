import { dashboardService } from '@/api/dashboard-service';
import { ProfileLoadError } from '@/components/shared/profile-load-error';
import { AccessDenied, DateRangePicker, EmptyState, PageHeader, StatCard, formatDate } from '@/components/system';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { isAccessDenied } from '@/utils/load-error';
import { useGlobalContext } from '@/state/context';
import { logger } from '@/utils';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const CHART_COLORS = ['hsl(var(--chart-1))', 'hsl(var(--chart-2))', 'hsl(var(--chart-3))'];

const lagosToday = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos', year: 'numeric', month: '2-digit', day: '2-digit' }).format(
    new Date(),
  );

const startOfSixMonthWindow = (today) => {
  const [year, month] = today.split('-').map(Number);
  return new Date(Date.UTC(year, month - 6, 1)).toISOString().slice(0, 10);
};

const initialFilters = () => {
  const today = lagosToday();
  return { companyId: 'all', departmentId: 'all', dateRange: { from: startOfSixMonthWindow(today), to: today } };
};

const canViewAnalytics = (user) =>
  (user?.permissions ?? []).some((permission) => permission?.toString().toUpperCase() === 'VIEW_HR_ANALYTICS');

const isForbidden = (error) =>
  isAccessDenied(error) ||
  [error?.status, error?.statusCode, error?.code, error?.response?.status].map(Number).includes(403) ||
  /organizational assignment|outside your HR organizational assignment|not authorized/i.test(error?.message ?? '');

const monthLabel = (month) =>
  new Intl.DateTimeFormat('en-GB', { month: 'short', year: '2-digit', timeZone: 'Africa/Lagos' }).format(
    new Date(`${month}-01T00:00:00Z`),
  );

const monthTickLabel = (month) =>
  new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'Africa/Lagos' }).format(
    new Date(`${month}-01T00:00:00Z`),
  );

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border bg-popover p-3 text-sm text-popover-foreground shadow-overlay">
      {label ? <p className="mb-1 font-medium text-foreground">{label}</p> : null}
      {payload.map((entry) => (
        <p key={entry.dataKey ?? entry.name} className="tabular-nums">
          {entry.name}: {Number(entry.value).toLocaleString()}
        </p>
      ))}
    </div>
  );
}

function ChartCard({ title, children }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function ChartDataSummary({ label, items, labelFormatter = (value) => value, valueLabel = 'employees', className = '' }) {
  return (
    <dl
      aria-label={label}
      className={`mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t pt-4 sm:grid-cols-4 ${className}`}
    >
      {items.map((item) => (
        <div key={item.id ?? item.name ?? item.month} className="min-w-0">
          <dt className="truncate text-caption text-muted-foreground">{labelFormatter(item.name ?? item.month)}</dt>
          <dd className="tabular-nums font-medium text-foreground" aria-label={`${Number(item.value).toLocaleString()} ${valueLabel}`}>
            {Number(item.value).toLocaleString()}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function DistributionList({ items, emptyText }) {
  const max = Math.max(...items.map((item) => Number(item.value)), 1);
  if (!items.length) return <EmptyState title="No workforce data" description={emptyText} />;
  return (
    <ul className="space-y-3" aria-label="Distribution values">
      {items.map((item) => (
        <li key={item.id ?? item.name} className="space-y-1.5">
          <div className="flex items-center justify-between gap-4 text-sm">
            <span className="truncate text-foreground">{item.name}</span>
            <span className="shrink-0 tabular-nums font-medium">{Number(item.value).toLocaleString()}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
            <div className="h-full rounded-full bg-primary" style={{ width: `${(Number(item.value) / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-label="Loading HR analytics">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 5 }, (_, index) => <Skeleton key={index} className="h-28" />)}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Skeleton className="h-80" />
        <Skeleton className="h-80" />
      </div>
    </div>
  );
}

export function HRDashboard() {
  const { currentUser, isLoadingUser } = useGlobalContext();
  const [filters, setFilters] = useState(initialFilters);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [accessDenied, setAccessDenied] = useState(false);

  const permitted = canViewAnalytics(currentUser);
  const requestFilters = useMemo(
    () => ({
      from: filters.dateRange.from,
      to: filters.dateRange.to,
      ...(filters.companyId !== 'all' ? { companyId: Number(filters.companyId) } : {}),
      ...(filters.departmentId !== 'all' ? { departmentId: Number(filters.departmentId) } : {}),
    }),
    [filters],
  );

  const loadData = useCallback(async () => {
    if (isLoadingUser || !permitted) return;
    setLoading(true);
    setError(null);
    setAccessDenied(false);
    try {
      const response = await dashboardService.getHRDashboard(requestFilters);
      setData(response.data);
    } catch (loadError) {
      logger.error({ caller: 'Loading HR analytics dashboard', payload: loadError });
      if (isForbidden(loadError)) setAccessDenied(true);
      else setError(loadError?.message ?? 'The dashboard could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [isLoadingUser, permitted, requestFilters]);

  useEffect(() => {
    setData(null);
    if (!isLoadingUser && permitted) loadData();
  }, [currentUser?.id, loadData, isLoadingUser, permitted]);

  const resetFilters = () => setFilters(initialFilters());
  const groupWide = Boolean(data?.access?.groupWide);
  const officerCompanyId = data?.effectiveFilters?.companyId ? String(data.effectiveFilters.companyId) : 'all';
  const selectedCompany = !groupWide || filters.companyId !== 'all';
  const hiringTrendHasValues = Boolean(
    data?.hiringTrend?.state === 'available' && data.hiringTrend.data.some((item) => Number(item.value) > 0),
  );
  const unknownGenderCount = Number(
    data?.distributions?.gender.find((item) => item.name?.toLowerCase() === 'unknown')?.value ?? 0,
  );
  const genderTotal = (data?.distributions?.gender ?? []).reduce((total, item) => total + Number(item.value), 0);

  if (!isLoadingUser && !currentUser) return <ProfileLoadError />;

  if (!isLoadingUser && !permitted) {
    return <AccessDenied description="Your account is not authorized to view corporate HR analytics." />;
  }

  if (accessDenied) {
    return (
      <AccessDenied
        title="Organizational access required"
        description="Your account has analytics permission but no active HR organizational assignment for this request."
      />
    );
  }

  return (
    <main className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8">
      <div className="space-y-6">
        <PageHeader title="HR analytics" description="Monitor current workforce composition and the HR work requiring attention." />

        <section className="rounded-lg border bg-card p-4" aria-label="Dashboard filters">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(16rem,1.5fr)_auto] lg:items-end">
            <div className="space-y-1.5">
              <label htmlFor="analytics-sbu" className="text-label text-foreground">SBU</label>
              <Select
                value={groupWide ? filters.companyId : officerCompanyId}
                onValueChange={(companyId) => setFilters((current) => ({ ...current, companyId, departmentId: 'all' }))}
                disabled={!groupWide || (loading && !data)}
              >
                <SelectTrigger id="analytics-sbu"><SelectValue placeholder="All authorized SBUs" /></SelectTrigger>
                <SelectContent>
                  {groupWide ? <SelectItem value="all">All authorized SBUs</SelectItem> : null}
                  {(data?.filterOptions?.companies ?? []).map((company) => (
                    <SelectItem key={company.id} value={String(company.id)}>{company.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="analytics-department" className="text-label text-foreground">Department</label>
              <Select
                value={filters.departmentId}
                onValueChange={(departmentId) => setFilters((current) => ({ ...current, departmentId }))}
                disabled={!selectedCompany || (loading && !data)}
              >
                <SelectTrigger
                  id="analytics-department"
                  aria-describedby={!selectedCompany ? 'analytics-department-help' : undefined}
                >
                  <SelectValue placeholder="All departments" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All departments</SelectItem>
                  {(data?.filterOptions?.departments ?? []).map((department) => (
                    <SelectItem key={department.id} value={String(department.id)}>{department.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="analytics-period" className="text-label text-foreground">Reporting period</label>
              <DateRangePicker
                id="analytics-period"
                value={filters.dateRange}
                onChange={(dateRange) => setFilters((current) => ({ ...current, dateRange }))}
                maxDate={lagosToday()}
                clearable={false}
              />
            </div>
            <Button type="button" variant="secondary" onClick={resetFilters}>Reset filters</Button>
          </div>
          {!selectedCompany ? (
            <p id="analytics-department-help" className="mt-3 text-caption text-muted-foreground">
              Select a specific SBU to filter departments because each department belongs to one SBU.
            </p>
          ) : null}
          <p className="mt-3 text-caption text-muted-foreground">
            Workforce cards are current snapshots. The reporting period applies only to supported hiring metrics.
          </p>
        </section>

        {error ? (
          <Card>
            <EmptyState
              title="HR analytics could not be loaded"
              description={`${error} Check your connection and try again.`}
              action={<Button onClick={loadData}>Retry</Button>}
            />
          </Card>
        ) : null}

        {loading && !data ? <DashboardSkeleton /> : null}

        {data ? (
          <>
            <section className="space-y-3" aria-labelledby="workforce-summary-title">
              <div>
                <h2 id="workforce-summary-title" className="text-section-title text-foreground">Workforce summary</h2>
                <p className="text-body text-muted-foreground">As of {formatDate(data.effectiveFilters.asOf)} in the selected organizational scope.</p>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard className="min-h-24" label="Total workforce" value={data.snapshot.totalWorkforce} />
                <StatCard className="min-h-24" label="Active employees" value={data.snapshot.activeEmployees} />
                <StatCard className="min-h-24" label="Suspended employees" value={data.snapshot.suspendedEmployees} tone={data.snapshot.suspendedEmployees ? 'pending' : 'neutral'} />
                <StatCard className="min-h-24" label="On leave today" value={data.snapshot.employeesOnLeaveToday} />
                <StatCard
                  className="min-h-24"
                  label="New hires"
                  value={data.period.newHires.state === 'available' ? data.period.newHires.value : '—'}
                />
              </div>
            </section>

            <section className="space-y-3" aria-labelledby="operations-title">
              <div>
                <h2 id="operations-title" className="text-section-title text-foreground">Operational backlogs</h2>
                <p className="text-body text-muted-foreground">Requests currently eligible for your review or authorization.</p>
              </div>
              {data.operations.length ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {data.operations.map((item) => (
                    <Link key={item.key} to={item.href} className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
                      <Card className="h-full transition-colors hover:bg-accent/50">
                        <CardContent className="flex h-full items-center justify-between gap-4 p-4">
                          <p className="text-label font-medium text-foreground">{item.label}</p>
                          <span className="text-2xl font-semibold tabular-nums text-status-pending">{item.count}</span>
                        </CardContent>
                      </Card>
                    </Link>
                  ))}
                </div>
              ) : (
                <Card><EmptyState title="No operational queues" description="Your current capabilities do not include an HR review or authorization queue." /></Card>
              )}
            </section>

            {data.hiringTrend.state === 'available' ? (
              <ChartCard title="Hiring trend">
                {hiringTrendHasValues ? (
                  <>
                    <div className="h-64 sm:h-72" aria-hidden="true" data-chart-visual>
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart accessibilityLayer={false} tabIndex={-1} data={data.hiringTrend.data} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                          <XAxis dataKey="month" tickFormatter={monthTickLabel} minTickGap={16} tickMargin={8} fontSize={12} tickLine={false} axisLine={false} />
                          <YAxis allowDecimals={false} fontSize={12} tickLine={false} axisLine={false} />
                          <Tooltip content={<ChartTooltip />} labelFormatter={monthLabel} />
                          <Line type="monotone" dataKey="value" name="New hires" stroke="hsl(var(--chart-1))" strokeWidth={2} activeDot={{ r: 5 }} isAnimationActive={false} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                    <ChartDataSummary
                      label="Monthly new hire values"
                      items={data.hiringTrend.data}
                      labelFormatter={monthLabel}
                      valueLabel="new hires"
                      className="lg:grid-cols-6"
                    />
                  </>
                ) : (
                  <EmptyState title="No hiring activity" description="No new hires were recorded in the selected reporting period." />
                )}
              </ChartCard>
            ) : (
              <Card>
                <EmptyState title="Hiring trend unavailable" description={data.hiringTrend.reason} />
              </Card>
            )}

            <section className="space-y-3" aria-labelledby="distribution-title">
              <div>
                <h2 id="distribution-title" className="text-section-title text-foreground">Workforce distribution</h2>
                <p className="text-body text-muted-foreground">Current employed workforce, including employment suspension.</p>
              </div>
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <ChartCard title="Gender">
                  {data.distributions.gender.length ? (
                    <div className="grid items-center gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
                      <div className="h-64" aria-hidden="true" data-chart-visual>
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart accessibilityLayer={false} tabIndex={-1}>
                            <Pie data={data.distributions.gender} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={2} rootTabIndex={-1} isAnimationActive={false}>
                              {data.distributions.gender.map((entry, index) => <Cell key={entry.name} fill={CHART_COLORS[index % CHART_COLORS.length]} />)}
                            </Pie>
                            <Tooltip content={<ChartTooltip />} />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                      <ul className="space-y-2 text-sm" aria-label="Gender distribution values">
                        {data.distributions.gender.map((entry, index) => (
                          <li key={entry.name} className="flex items-center justify-between gap-6">
                            <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }} aria-hidden="true" />{entry.name}</span>
                            <span className="tabular-nums font-medium">{entry.value}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : <EmptyState title="No gender data" description="No current employees match the selected scope." />}
                  {unknownGenderCount > 0 ? (
                    <p className="mt-4 border-t pt-3 text-caption text-muted-foreground" role="note">
                      Data completeness: Gender is not recorded for {unknownGenderCount.toLocaleString()} of {genderTotal.toLocaleString()} employees.
                    </p>
                  ) : null}
                </ChartCard>
                {data.access.groupWide ? (
                  <ChartCard title="By SBU">
                    <DistributionList items={data.distributions.companies} emptyText="No current employees match the selected SBU scope." />
                  </ChartCard>
                ) : null}
                <ChartCard title="By department">
                  <DistributionList items={data.distributions.departments} emptyText="No current employees match the selected department scope." />
                </ChartCard>
                <ChartCard title="Employee tenure">
                  {data.distributions.tenure.length ? (
                    <>
                    <div className="h-64" aria-hidden="true" data-chart-visual>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart accessibilityLayer={false} tabIndex={-1} data={data.distributions.tenure} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                          <XAxis dataKey="name" fontSize={12} tickLine={false} axisLine={false} />
                          <YAxis allowDecimals={false} fontSize={12} tickLine={false} axisLine={false} />
                          <Tooltip content={<ChartTooltip />} />
                          <Bar dataKey="value" name="Employees" fill="hsl(var(--chart-1))" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    <ChartDataSummary label="Employee tenure values" items={data.distributions.tenure} />
                    </>
                  ) : <EmptyState title="No tenure data" description="No tenure data is available for the selected scope." />}
                </ChartCard>
              </div>
            </section>
          </>
        ) : null}
      </div>
    </main>
  );
}
