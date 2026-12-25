import {notificationDestination} from '@/notifications/destination';
import { notificationService } from '@/api/notification.service';
import { useNotificationCenter } from '@/context/NotificationCenterContext';
import { FilterSelect } from '@/components/shared/filter-select';
import { DebouncedSearch } from '@/components/shared/debounced-search';
import { BackButton, PageHeader } from '@/components/system';
import { Button } from '@/components/ui/button';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useGlobalContext } from '@/state/context';

const STATUS_OPTIONS = [
  { value: 'unread', label: 'Unread' },
  { value: 'read', label: 'Read' },
];

const CATEGORY_LABELS = { LEAVE: 'Leave', LOAN: 'Loans', TRAINING: 'Training', RELIEVER: 'Reliever', COMPLAINT: 'Complaints', GENERAL: 'General', EXIT: 'Exit Management', EMPLOYEE_MANAGEMENT: 'Employee Management', RECRUITMENT: 'Recruitment', PAYROLL: 'Payroll', DOCUMENTS: 'Documents', ONBOARDING: 'Onboarding', STAFF_MOVEMENT: 'Staff Movement' };
const displayDate = (value) => new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' }).format(new Date(value));

export default function NotificationCenter() {
  const { unread, refreshUnread } = useNotificationCenter();
  const { currentUser } = useGlobalContext();
  const [preferences, setPreferences] = useState([]);
  const [category, setCategory] = useState('');
  const [items, setItems] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [status, setStatus] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');

  const fetchPage = useCallback(async ({ next = false } = {}) => {
    next ? setLoadingMore(true) : setLoading(true);
    setError('');
    try {
      const response = await notificationService.getFeed({ rows: '20', sort: 'desc', status, category: category || undefined, search: search || undefined, cursor: next ? cursor || undefined : undefined });
      const page = response?.data ?? [];
      setItems((existing) => next ? [...existing, ...page] : page);
      setCursor(response?.pagination?.nextCursor ?? null);
      setHasMore(Boolean(response?.pagination?.hasMore));
    } catch {
      setError('Notifications could not be loaded. Please try again.');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [category, cursor, search, status]);

  useEffect(() => {
    notificationService.getPreferences().then((response) => setPreferences(response?.data ?? [])).catch(() => {});
  }, []);
  useEffect(() => { setCursor(null); fetchPage(); }, [category, search, status]); // eslint-disable-line react-hooks/exhaustive-deps
  const applySearch = useCallback((value) => setSearch(value), []);

  const categoryOptions = useMemo(
    () => preferences.map(({ category: item }) => ({ value: item, label: CATEGORY_LABELS[item] ?? item })),
    [preferences],
  );
  const markRead = async (item) => {
    if (item.isRead) return;
    try {
      await notificationService.markRead(item.id);
      setItems((rows) => rows.map((row) => row.id === item.id ? { ...row, isRead: true } : row));
      await refreshUnread();
    } catch { setError('Could not update the read state. Please retry.'); }
  };
  const markUnread = async (item) => {
    if (!item.isRead) return;
    try {
      await notificationService.markUnread(item.id);
      setItems((rows) => rows.map((row) => row.id === item.id ? { ...row, isRead: false } : row));
      await refreshUnread();
    } catch { setError('Could not update the read state. Please retry.'); }
  };
  const markAll = async () => {
    try {
      await notificationService.markAllRead(category || undefined);
      setItems((rows) => rows.map((row) => ({ ...row, isRead: true })));
      await refreshUnread();
    } catch { setError('Could not mark notifications as read. Please retry.'); }
  };
  // Inner page: opened from the top-bar bell ("View all"), not from the sidebar, so it has a back control.
  return <section className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
    <div className="flex items-start gap-2">
      <BackButton fallback="/dashboard" />
      <PageHeader
        className="flex-1"
        title="Notifications"
        description={`${unread.total} unread notifications`}
        actions={<>
          <Button asChild variant="secondary"><Link to="/notifications/preferences">Preferences</Link></Button>
          <Button onClick={markAll} disabled={!unread.total}>Mark all read</Button>
        </>}
      />
    </div>
    <div className="flex flex-wrap items-center gap-2">
      <div className="min-w-64 flex-1">
        <DebouncedSearch value={searchInput} onChange={setSearchInput} onSearch={applySearch} loading={loading} placeholder="Search notifications" />
      </div>
      <FilterSelect
        id="notification-category-filter"
        label="Category"
        value={category}
        onChange={setCategory}
        options={categoryOptions}
        allLabel="All categories"
      />
      <FilterSelect
        id="notification-status-filter"
        label="Show"
        value={status === 'all' ? '' : status}
        onChange={(value) => setStatus(value || 'all')}
        options={STATUS_OPTIONS}
        allLabel="All"
      />
    </div>
    {error && <div role="alert" className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}<button className="underline" onClick={() => fetchPage()}>Retry</button></div>}
    <div className="overflow-hidden rounded-xl border bg-white">
      {loading ? <p className="p-10 text-center text-sm text-slate-500">Loading notifications…</p> : !items.length ? <div className="p-12 text-center"><h2 className="font-semibold text-slate-800">You’re all caught up</h2><p className="mt-1 text-sm text-slate-500">New notifications will appear here.</p></div> : items.map((item) => { const destination = notificationDestination(item, currentUser?.permissions); return <article key={item.id} className={`border-b p-4 last:border-b-0 sm:p-5 ${item.isRead ? '' : 'bg-blue-50/60'}`}><div className="flex items-start gap-3"><span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${item.isRead ? 'bg-slate-300' : 'bg-blue-600'}`} /><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold text-slate-900">{destination !== '/notifications' ? <Link className="text-primary hover:underline" to={destination} onClick={()=>markRead(item)}>{item.title}</Link> : item.title}</h2><span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{CATEGORY_LABELS[item.category] ?? item.category}</span></div><p className="mt-1 text-sm leading-6 text-slate-700">{item.message}</p><time className="mt-2 block text-xs text-slate-500">{displayDate(item.createdAt)}</time></div><button onClick={() => item.isRead ? markUnread(item) : markRead(item)} className="shrink-0 text-xs font-medium text-blue-700 hover:underline">Mark {item.isRead ? 'unread' : 'read'}</button></div></article>; })}
    </div>
    {hasMore && <div className="text-center"><button disabled={loadingMore} onClick={() => fetchPage({ next: true })} className="rounded-lg border bg-white px-5 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-50">{loadingMore ? 'Loading…' : 'Load more'}</button></div>}
    <p className="text-xs text-slate-500">Real-time alerts are delivered while this application is open and polling. They are separate from Notification Center history.</p>
  </section>;
}

export function NotificationPreferences() {
  const [preferences, setPreferences] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState({});
  const load = () => { setLoading(true); setError(''); notificationService.getPreferences().then((response) => setPreferences(response?.data ?? [])).catch(() => setError('Preferences could not be loaded.')).finally(() => setLoading(false)); };
  useEffect(load, []);
  const update = async (item, field, checked) => {
    const key = `${item.category}:${field}`;
    setSaving((values) => ({ ...values, [key]: true })); setError('');
    try { const response = await notificationService.updatePreference(item.category, { [field]: checked }); if (response?.data) setPreferences((rows) => rows.map((row) => row.category === item.category ? response.data : row)); }
    catch { setError('The preference was not saved. Your previous setting is still active. Please retry.'); }
    finally { setSaving((values) => ({ ...values, [key]: false })); }
  };
  return <section className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6 lg:px-8"><div className="flex items-start gap-2"><BackButton fallback="/notifications" /><PageHeader className="flex-1" title="Notification preferences" description="Manage in-app history and real-time alerts independently for each available category." /></div>{error && <div role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error} <button className="underline" onClick={load}>Retry</button></div>}{loading ? <p className="rounded-xl border bg-white p-8 text-center text-slate-500">Loading preferences…</p> : !preferences.length ? <p className="rounded-xl border bg-white p-8 text-center text-slate-600">No notification categories are available for this account.</p> : <div className="overflow-x-auto rounded-xl border bg-white"><table className="w-full text-left"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th scope="col" className="p-3 sm:p-4">Category</th><th scope="col" className="p-3 sm:p-4">In-app history</th><th scope="col" className="p-3 sm:p-4">Real-time alerts</th></tr></thead><tbody>{preferences.map((item) => <tr key={item.category} className="border-t"><th scope="row" className="p-3 font-medium sm:p-4">{CATEGORY_LABELS[item.category] ?? item.category}</th>{['inAppEnabled', 'realtimeEnabled'].map((field) => { const key = `${item.category}:${field}`; return <td className="p-3 sm:p-4" key={field}><label className="relative inline-flex items-center gap-2"><input type="checkbox" checked={item[field]} disabled={Boolean(saving[key])} onChange={(e) => update(item, field, e.target.checked)} className="h-4 w-4 accent-blue-700" /><span className="text-sm">{saving[key] ? 'Saving…' : item[field] ? 'On' : 'Off'}</span><span className="sr-only">{field === 'inAppEnabled' ? 'In-app history' : 'Real-time alerts'} for {CATEGORY_LABELS[item.category] ?? item.category}</span></label></td>; })}</tr>)}</tbody></table></div>}<p className="text-xs text-slate-500">Real-time alerts require the application to remain open and polling; background push alerts are not available.</p></section>;
}
