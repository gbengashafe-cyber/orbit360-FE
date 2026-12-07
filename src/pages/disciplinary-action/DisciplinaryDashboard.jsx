import { DebouncedSearch } from '@/components/shared/debounced-search';
import { FilterSelect } from '@/components/shared/filter-select';
import { PaginationIconsOnly } from '@/components/shared/pagination';
import { DataPanel, EmptyState, PageHeader, StatusBadge } from '@/components/system';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ChartContainer, ChartTooltipContent } from '@/components/ui/chart';
import { useGlobalContext } from '@/state/context';
import { disciplinaryService } from '@/api';
import { canAccessDisciplinaryCapability } from './disciplinary-action.access';

import { DISCIPLINARY_ROUTES } from './disciplinary-action.routes';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  BadgeCheck,
  Ban,
  CalendarClock,
  ClipboardCheck,
  FilePlus2,
  RotateCcw,
  Scale,
  SearchCheck,
  TriangleAlert,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const CHART_COLORS = ['#1A66E3', '#1553BD', '#14069A', '#3D8BBD', '#6B7689', '#98A3B5'];
const STATUS_OPTIONS = [
  { value: 'SUBMITTED', label: 'Newly submitted' },
  { value: 'UNDER_INVESTIGATION', label: 'Under investigation' },
  { value: 'PENDING_APPROVAL', label: 'Pending HR approval' },
  { value: 'RESUBMITTED', label: 'Resubmitted' },
  { value: 'RETURNED_FOR_EDIT', label: 'Returned for edit' },
  { value: 'PENDING_IMPLEMENTATION', label: 'Pending implementation' },
  { value: 'APPROVED_OUTCOME', label: 'All approved outcomes' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'DECLINED', label: 'Declined' },
  { value: 'CLOSED', label: 'Closed' },
];


const DATE_RANGE_OPTIONS = [
  { value: 'all', label: 'All dates' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
];

const countBy = (items, key) => items.reduce((result, item) => {
  const value = item[key];
  result[value] = (result[value] || 0) + 1;
  return result;
}, {});

const toChartData = (counts) => Object.entries(counts).map(([name, value]) => ({ name, value }));
const formatDate = (value) => !value ? '—' : new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(`${value}T00:00:00`));
const formatMonth = (value) => new Intl.DateTimeFormat('en-GB', { month: 'short' }).format(new Date(`${value}-01T00:00:00`));

const getDateCutoff = (range) => {
  if (!range || range === 'all') return null;
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - Number(range));
  return cutoff;
};

function SummaryCard({ icon: Icon, label, value, description, tone = 'neutral', onClick }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-32 flex-col justify-between rounded-lg border bg-card p-4 text-left transition-colors hover:border-primary hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <div className="flex items-start justify-between gap-3">
        <span className="text-[13px] font-medium text-gray-600">{label}</span>
        <Icon className={`h-5 w-5 ${tone === 'danger' ? 'text-status-danger' : tone === 'success' ? 'text-status-success' : tone === 'pending' ? 'text-status-pending' : 'text-primary'}`} aria-hidden="true" />
      </div>
      <div>
        <p className="text-2xl font-semibold tabular-nums text-foreground">{value}</p>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
    </button>
  );
}

function ChartCard({ title, children }) {
  return <Card><CardHeader className="pb-2"><CardTitle className="text-base">{title}</CardTitle></CardHeader><CardContent>{children}</CardContent></Card>;
}

function LoadingBlock() {
  return <div className="flex min-h-40 items-center justify-center text-sm text-muted-foreground" aria-busy="true">Loading dashboard data…</div>;
}

function ErrorBlock({ error, onRetry }) {
  const forbidden = error?.status === 403 || error?.response?.status === 403 || error?.statusCode === 403;
  return <div className="flex min-h-40 flex-col items-center justify-center gap-3 text-center" role="alert"><p className="font-semibold">{forbidden ? 'Disciplinary permission required' : 'Couldn&apos;t load dashboard data'}</p><p className="text-sm text-muted-foreground">{forbidden ? 'Your account is authenticated but is not granted access to the Disciplinary Action queue.' : 'Check your connection and try again.'}</p><Button variant="secondary" size="sm" onClick={onRetry}>Try again</Button></div>;
}

function EmptyBlock({ message = 'No cases match the current filters.' }) {
  return <EmptyState title="No disciplinary cases" description={message} />;
}

function ChartFallback({ data, label = 'No chart data available.' }) {
  if (!data.length) return <div className="flex h-56 items-center justify-center text-sm text-muted-foreground">{label}</div>;
  return null;
}

export default function DisciplinaryDashboard({ children }) {
  const { currentUser } = useGlobalContext();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [cases, setCases] = useState([]);
  const [dateRange, setDateRange] = useState('');
  const [department, setDepartment] = useState('');
  const [branch, setBranch] = useState('');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [sort, setSort] = useState({ key: 'dateSubmitted', direction: 'desc' });
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState(5);

  const loadData = useCallback(() => {
    let active = true;
    setLoading(true); setLoadError(null);
    disciplinaryService.list({ page: 1, rows: 100 })
      .then((result) => {
        if (!active) return;
        setCases((result?.data || []).map((item) => ({
          ...item,
          reference: item.reference || item.case_reference,
          employeeName: item.employeeName || [item.employee_snapshot?.first_name, item.employee_snapshot?.last_name].filter(Boolean).join(' '),
          employeeId: item.employeeId || item.employee_id,
          department: item.employee_snapshot?.department?.name || (item.department_id ? String(item.department_id) : null),
          branch: item.branch_snapshot,
          category: item.category || item.misconduct_category,
          dateSubmitted: item.dateSubmitted || item.submitted_at?.slice(0, 10),
          assignedHrOfficer: item.assignedHrOfficer || item.assigned_hr_officer_user_id,
        })));
      })
      .catch((error) => active && setLoadError(error))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);

  useEffect(() => loadData(), [loadData]);

  const filteredCases = useMemo(() => {
    const cutoff = getDateCutoff(dateRange);
    const normalizedSearch = search.toLowerCase();
    return cases.filter((item) => {
      const submitted = new Date(`${item.dateSubmitted}T00:00:00`);
      const matchesDate = !cutoff || submitted >= cutoff;
      const matchesDepartment = !department || item.department === department;
      const matchesBranch = !branch || item.branch === branch;
      const matchesStatus = !status || item.status === status || (status==='PENDING_HR_APPROVAL' && item.status==='RESUBMITTED') || (status==='APPROVED_OUTCOME' && ['APPROVED','PENDING_IMPLEMENTATION'].includes(item.status)) || (status === 'OVERDUE' && item.overdue);
      const matchesSearch = !normalizedSearch || [item.reference, item.employeeName, item.employeeId, item.category, item.initiatedBy, item.assignedHrOfficer].some((value) => String(value ?? '').toLowerCase().includes(normalizedSearch));
      return matchesDate && matchesDepartment && matchesBranch && matchesStatus && matchesSearch;
    });
  }, [branch, cases, dateRange, department, search, status]);

  const sortedCases = useMemo(() => [...filteredCases].sort((left, right) => {
    const a = left[sort.key] ?? '';
    const b = right[sort.key] ?? '';
    const comparison = String(a).localeCompare(String(b), undefined, { numeric: true });
    return sort.direction === 'asc' ? comparison : -comparison;
  }), [filteredCases, sort]);

  const pageCount = Math.max(1, Math.ceil(sortedCases.length / rows));
  const pagedCases = sortedCases.slice((page - 1) * rows, page * rows);
  const hearingCases = filteredCases.filter((item) => item.hearingDate && ['Scheduled','Rescheduled'].includes(item.hearingStatus)).sort((a, b) => a.hearingDate.localeCompare(b.hearingDate));
  const viewerEmail = currentUser?.email;
  const optionsFor = key => [...new Set(cases.map(item => item[key]).filter(Boolean))].sort().map(value => ({ value, label: value }));
  const DEPARTMENTS = optionsFor('department');
  const BRANCHES = optionsFor('branch');

  const summaryCards = useMemo(() => [
    { label: 'Total Disciplinary Cases', value: filteredCases.length, description: 'Visible in current scope', icon: Scale, filter: '' },
    { label: 'Newly Submitted Cases', value: filteredCases.filter((item) => item.status === 'SUBMITTED').length, description: 'Awaiting initial review', icon: FilePlus2, filter: 'SUBMITTED', tone: 'pending' },
    { label: 'Cases Under Investigation', value: filteredCases.filter((item) => item.status === 'UNDER_INVESTIGATION').length, description: 'Active investigations', icon: SearchCheck, filter: 'UNDER_INVESTIGATION', tone: 'info' },
    { label: 'Scheduled DC Hearings', value: hearingCases.length, description: 'Upcoming committee hearings', icon: CalendarClock, filter: null, action: () => document.getElementById('upcoming-hearings')?.scrollIntoView({ behavior: 'smooth' }), tone: 'info' },
    { label: 'Pending HR Manager Approvals', value: filteredCases.filter((item) => ['PENDING_HR_APPROVAL','RESUBMITTED'].includes(item.status)).length, description: 'Awaiting manager decision', icon: ClipboardCheck, filter: 'PENDING_HR_APPROVAL', tone: 'pending' },
    { label: 'Returned for Edit', value: filteredCases.filter((item) => item.status === 'RETURNED_FOR_EDIT').length, description: 'Reports needing revision', icon: RotateCcw, filter: 'RETURNED_FOR_EDIT', tone: 'pending' },
    { label: 'Approved Cases', value: filteredCases.filter((item) => ['APPROVED','PENDING_IMPLEMENTATION'].includes(item.status)).length, description: 'Approved committee outcomes', icon: BadgeCheck, filter: 'APPROVED_OUTCOME', tone: 'success' },
    { label: 'Declined Cases', value: filteredCases.filter((item) => item.status === 'DECLINED').length, description: 'Cases declined by committee', icon: Ban, filter: 'DECLINED', tone: 'danger' },
    { label: 'Closed Cases', value: filteredCases.filter((item) => item.status === 'CLOSED').length, description: 'Completed case records', icon: Archive, filter: 'CLOSED' },
    { label: 'Overdue Cases', value: filteredCases.filter((item) => item.overdue).length, description: 'Requiring follow-up', icon: TriangleAlert, filter: 'OVERDUE', tone: 'danger' },
  ], [filteredCases, hearingCases]);

  const chartData = useMemo(() => {
    const departmentData = toChartData(countBy(filteredCases, 'department'));
    const categoryData = toChartData(countBy(filteredCases, 'category'));
    const statusData = toChartData(countBy(filteredCases, 'status'));
    const outcomeData = toChartData(countBy(filteredCases.filter((item) => item.outcome && ['APPROVED','PENDING_IMPLEMENTATION','CLOSED'].includes(item.status)), 'outcome'));
    const monthlyCounts = countBy(filteredCases.filter(item => item.dateSubmitted).map((item) => ({ month: item.dateSubmitted.slice(0, 7) })), 'month');
    const monthlyData = Object.entries(monthlyCounts).sort(([a], [b]) => a.localeCompare(b)).map(([month, value]) => ({ month: formatMonth(month), value }));
    return { departmentData, categoryData, statusData, outcomeData, monthlyData };
  }, [filteredCases]);

  const changeSort = (key) => {
    setSort((previous) => ({ key, direction: previous.key === key && previous.direction === 'asc' ? 'desc' : 'asc' }));
  };

  const applyCardFilter = (card) => {
    if (card.action) card.action();
    if (card.filter !== null) {
      setStatus(card.filter);
      setPage(1);
      window.setTimeout(() => document.getElementById('recent-cases')?.scrollIntoView({ behavior: 'smooth' }), 0);
    }
  };

  const clearFilters = () => {
    setDateRange('');
    setDepartment('');
    setBranch('');
    setStatus('');
    setSearchInput('');
    setSearch('');
    setPage(1);
  };

  return (
    <div className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8">
      <div className="space-y-6">
        <PageHeader title="Disciplinary Dashboard" description="Monitor disciplinary cases, investigations, committee decisions and approvals." actions={canAccessDisciplinaryCapability(currentUser, 'initiate') ? <Button onClick={() => navigate(DISCIPLINARY_ROUTES.initiate)}><FilePlus2 aria-hidden="true" />Initiate New Case</Button> : null}>
          <p className="pt-2 text-xs text-muted-foreground">Showing cases available to {viewerEmail || 'your account'}.</p>
        </PageHeader>
        {children}

        <div className="flex flex-col gap-3 rounded-lg border bg-card p-4 sm:flex-row sm:flex-wrap sm:items-center">
          <FilterSelect label="Date range" value={dateRange} onChange={(value) => { setDateRange(value || 'all'); setPage(1); }} options={DATE_RANGE_OPTIONS.filter((option) => option.value !== 'all')} allLabel="All dates" />
          <FilterSelect label="Department" value={department} onChange={(value) => { setDepartment(value); setPage(1); }} options={DEPARTMENTS} />
          <FilterSelect label="Branch" value={branch} onChange={(value) => { setBranch(value); setPage(1); }} options={BRANCHES} />
          <Button variant="ghost" size="sm" onClick={clearFilters}>Clear filters</Button>
        </div>

        {loading ? <LoadingBlock /> : loadError ? <ErrorBlock error={loadError} onRetry={loadData} /> : (
          <>
            <section aria-label="Disciplinary case summary" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {summaryCards.map((card) => <SummaryCard key={card.label} {...card} onClick={() => applyCardFilter(card)} />)}
            </section>

            <section aria-label="Disciplinary charts" className="grid gap-4 xl:grid-cols-2">
              <ChartCard title="Disciplinary cases by department">
                <ChartFallback data={chartData.departmentData} />
                {chartData.departmentData.length ? <ChartContainer config={{ value: { label: 'Cases', color: '#1A66E3' } }} className="h-64 w-full"><BarChart data={chartData.departmentData} layout="vertical" margin={{ left: 20, right: 12 }}><CartesianGrid horizontal={false} /><XAxis type="number" allowDecimals={false} /><YAxis dataKey="name" type="category" width={110} tickLine={false} axisLine={false} /><Tooltip content={<ChartTooltipContent />} /><Bar dataKey="value" fill="var(--color-value)" radius={4} /></BarChart></ChartContainer> : null}
              </ChartCard>
              <ChartCard title="Cases by misconduct category">
                <ChartFallback data={chartData.categoryData} />
                {chartData.categoryData.length ? <ChartContainer config={{ value: { label: 'Cases', color: '#1553BD' } }} className="h-64 w-full"><BarChart data={chartData.categoryData} margin={{ left: 8, right: 12, bottom: 38 }}><CartesianGrid vertical={false} /><XAxis dataKey="name" angle={-25} textAnchor="end" height={60} interval={0} tickLine={false} axisLine={false} /><YAxis allowDecimals={false} /><Tooltip content={<ChartTooltipContent />} /><Bar dataKey="value" fill="var(--color-value)" radius={4} /></BarChart></ChartContainer> : null}
              </ChartCard>
              <ChartCard title="Monthly disciplinary case trends">
                <ChartFallback data={chartData.monthlyData} />
                {chartData.monthlyData.length ? <ChartContainer config={{ value: { label: 'Cases', color: '#14069A' } }} className="h-64 w-full"><LineChart data={chartData.monthlyData} margin={{ left: 8, right: 12 }}><CartesianGrid vertical={false} /><XAxis dataKey="month" tickLine={false} axisLine={false} /><YAxis allowDecimals={false} /><Tooltip content={<ChartTooltipContent />} /><Line type="monotone" dataKey="value" stroke="var(--color-value)" strokeWidth={2} dot={{ r: 3 }} /></LineChart></ChartContainer> : null}
              </ChartCard>
              <ChartCard title="Cases by workflow status">
                <ChartFallback data={chartData.statusData} />
                {chartData.statusData.length ? <ChartContainer config={{ value: { label: 'Cases', color: '#3D8BBD' } }} className="h-64 w-full"><PieChart><Pie data={chartData.statusData} dataKey="value" nameKey="name" innerRadius={52} outerRadius={82} paddingAngle={3}>{chartData.statusData.map((entry, index) => <Cell key={entry.name} fill={CHART_COLORS[index % CHART_COLORS.length]} />)}</Pie><Tooltip content={<ChartTooltipContent />} /></PieChart></ChartContainer> : null}
              </ChartCard>
              <ChartCard title="Approved disciplinary outcomes">
                <ChartFallback data={chartData.outcomeData} />
                {chartData.outcomeData.length ? <ChartContainer config={{ value: { label: 'Approved cases', color: '#157347' } }} className="h-64 w-full"><BarChart data={chartData.outcomeData} layout="vertical" margin={{ left: 20, right: 12 }}><CartesianGrid horizontal={false} /><XAxis type="number" allowDecimals={false} /><YAxis dataKey="name" type="category" width={150} tickLine={false} axisLine={false} /><Tooltip content={<ChartTooltipContent />} /><Bar dataKey="value" fill="#157347" radius={4} /></BarChart></ChartContainer> : null}
              </ChartCard>
            </section>

            <DataPanel title="Recent disciplinary cases" count={sortedCases.length} className="scroll-mt-4" footer={<PaginationIconsOnly currentPage={page} pages={pageCount} rows={rows} setRows={(value) => { setRows(Number(value)); setPage(1); }} setCurrentPage={setPage} />}>
              <div id="recent-cases" className="space-y-3 border-b p-4">
                <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
                  <DebouncedSearch value={searchInput} onChange={setSearchInput} onSearch={(value) => { setSearch(value); setPage(1); }} placeholder="Search case, employee or category" />
                  <FilterSelect label="Status" value={status} onChange={(value) => { setStatus(value); setPage(1); }} options={STATUS_OPTIONS} />
                </div>
              </div>
              {sortedCases.length ? <Table><TableHeader><TableRow>{[
                ['reference', 'Case Reference'], ['employeeName', 'Employee Name'], ['employeeId', 'Employee ID'], ['department', 'Department'], ['category', 'Misconduct Category'], ['initiatedBy', 'Initiated By'], ['dateSubmitted', 'Date Submitted'], ['status', 'Current Status'], ['assignedHrOfficer', 'Assigned HR Officer'],
              ].map(([key, label]) => <TableHead key={key}><button type="button" className="inline-flex items-center gap-1 text-left hover:text-foreground" onClick={() => changeSort(key)}>{label}{sort.key === key ? (sort.direction === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />) : null}</button></TableHead>)}<TableHead>Action</TableHead></TableRow></TableHeader><TableBody>{pagedCases.map((item) => <TableRow key={item.id}><TableCell className="font-medium whitespace-nowrap">{item.reference}</TableCell><TableCell>{item.employeeName}</TableCell><TableCell>{item.employeeId}</TableCell><TableCell>{item.department}</TableCell><TableCell>{item.category}</TableCell><TableCell>{item.initiatedBy}</TableCell><TableCell className="whitespace-nowrap">{formatDate(item.dateSubmitted)}</TableCell><TableCell><StatusBadge status={item.status} /></TableCell><TableCell>{item.assignedHrOfficer}</TableCell><TableCell><Button asChild variant="link" size="sm"><Link to={`${DISCIPLINARY_ROUTES.manage}?case=${item.reference}`}>View Case</Link></Button></TableCell></TableRow>)}</TableBody></Table> : <EmptyBlock />}
            </DataPanel>

            <Card id="upcoming-hearings" className="scroll-mt-4"><CardHeader><CardTitle className="text-base">Upcoming DC hearings</CardTitle></CardHeader><CardContent className="p-0">{hearingCases.length ? <div className="overflow-x-auto"><Table><TableHeader><TableRow><TableHead>Case Reference</TableHead><TableHead>Employee Name</TableHead><TableHead>Hearing Date</TableHead><TableHead>Hearing Time</TableHead><TableHead>Venue</TableHead><TableHead>Hearing Status</TableHead></TableRow></TableHeader><TableBody>{hearingCases.map((item) => <TableRow key={item.id}><TableCell className="font-medium">{item.reference}</TableCell><TableCell>{item.employeeName}</TableCell><TableCell>{formatDate(item.hearingDate)}</TableCell><TableCell>{item.hearingTime}</TableCell><TableCell>{item.venue}</TableCell><TableCell><StatusBadge status={item.hearingStatus === 'Scheduled' ? 'PENDING' : 'COMPLETED'} label={item.hearingStatus} /></TableCell></TableRow>)}</TableBody></Table></div> : <EmptyBlock message="There are no upcoming hearings in the current scope." />}</CardContent></Card>
          </>
        )}
      </div>
    </div>
  );
}

