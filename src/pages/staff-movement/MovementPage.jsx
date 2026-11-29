import { useRead } from './useRead';
import { useState } from 'react';
import { useNavigate, useParams, useLocation, Link } from 'react-router';
import { toast } from 'sonner';
import {
  PageHeader,
  DataPanel,
  RowActions,
  TablePagination,
  StatusBadge,
  StatCard,
  formatDate,
  formatDateTime,
} from '@/components/system';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useGlobalContext } from '@/state/context';
import { movements } from '@/api/staff-movement.service';
import { Comparison, Facts, Field } from './fields';
import { tabs, tabNames, label, display, statuses } from './contract';
import RequestForm from './RequestForm';
import Decision from './Decision';
import Configuration from './Configuration';
const base = '/staff-movement';
function Load({ state }) {
  return <DataPanel loading={state.loading} error={state.error} onRetry={state.reload} />;
}
function Detail({ id, o }) {
  const state = useRead(() => movements.get(id), [id]);
  const nav = useNavigate(),
    location = useLocation();
  const [action, setAction] = useState(location.state?.action),
    [notice, setNotice] = useState('');
  if (!state.data) return <Load state={state} />;
  const r = state.data;
  const active = r.permittedActions.includes(action) ? action : null;
  const refresh = () => {
    setAction(null);
    setNotice('This request has changed. Review its current details before taking another action.');
    state.reload();
  };
  if (active === 'EDIT')
    return (
      <RequestForm
        o={o}
        record={r}
        onClose={() => setAction(null)}
        onConflict={refresh}
        onSaved={(_, next) => {
          if (!next && r.status === 'DRAFT') {
            toast.success('Draft saved');
            nav(base + '?view=drafts');
            return;
          }
          setAction(next);
          state.reload();
          toast.success('Changes saved');
        }}
      />
    );
  const source = r.snapshots?.find((x) => x.kind === 'CURRENT')?.assignment || o.employees.find((e) => e.id === r.employeeId);
  const target = r.snapshots?.find((x) => x.kind === 'PROPOSED')?.assignment;
  return (
    <div className="space-y-5">
      <PageHeader
        title={r.reference || 'Movement draft #' + r.id}
        description={r.status === 'APPROVED' ? 'Approved. Implementation is pending.' : display('employeeId', r.employeeId, o)}
        actions={
          <Button variant="secondary" onClick={() => nav(base)}>
            Back to requests
          </Button>
        }
      />
      <StatusBadge status={r.status} />
      {notice && <p role="status">{notice}</p>}
      {active ? (
        <Decision
          key={active + r.revision}
          record={r}
          action={active}
          o={o}
          onClose={() => setAction(null)}
          onConflict={refresh}
          onDone={() => {
            if (['WITHDRAW', 'SUBMIT'].includes(active)) {
              toast.success(active === 'WITHDRAW' ? 'Draft discarded' : 'Request submitted');
              nav(base + '?view=' + (active === 'WITHDRAW' ? 'drafts' : 'initiated'));
              return;
            }
            setAction(null);
            setNotice('');
            state.reload();
            toast.success('Movement request updated');
          }}
        />
      ) : (
        <div className="flex flex-wrap gap-2">
          {r.permittedActions.map((v, i) => (
            <Button key={v} variant={i ? 'secondary' : 'default'} onClick={() => setAction(v)}>
              {label(v)}
            </Button>
          ))}
        </div>
      )}
      <Facts
        o={o}
        values={{
          categoryId: r.categoryId,
          path: label(r.path),
          stage: r.stage ? label(r.stage) : undefined,
          effectiveDate: r.effectiveDate,
          workflowVersion: r.workflowVersionId,
        }}
      />
      {r.form && (
        <>
          <h2 className="text-lg font-semibold">Assignment comparison</h2>
          <Comparison source={source} target={r.form} o={o} />
          {target && (
            <details>
              <summary>Original proposed assignment</summary>
              <Facts values={target} o={o} />
            </details>
          )}
          <h2 className="text-lg font-semibold">Request information</h2>
          <Facts values={r.form} o={o} />
          <p className="text-sm text-muted-foreground">
            Unavailable assignment data and headcount require documented HR verification.
          </p>
        </>
      )}
      {r.correction && <p>Requested correction: {r.correction.notes}</p>}
      {r.decisions && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Approval timeline</h2>
          {!r.decisions.length && <p>No decisions recorded.</p>}
          {r.decisions.map((d, i) => (
            <article key={d.id || i} className="rounded-md border p-3">
              <strong>{label(d.decision)}</strong>
              <p className="text-sm text-muted-foreground">
                {formatDateTime(d.createdAt)} / Revision {d.requestRevision}
                {d.actorUserId ? ' / User #' + d.actorUserId : ''}
              </p>
              {d.notes && <p>{d.notes}</p>}
              <Facts o={o} values={d.evidence} />
            </article>
          ))}
        </section>
      )}
      {r.history && (
        <details>
          <summary>Audit history</summary>
          {r.history.map((h) => (
            <p key={h.id} className="border-b py-2 text-sm">
              {formatDateTime(h.createdAt)} / {label(h.changes?.action || h.action)} / User #{h.actorUserId} / Revision{' '}
              {h.changes?.revision}
            </p>
          ))}
        </details>
      )}
      {r.submissions?.length > 0 && (
        <details>
          <summary>Previous submissions</summary>
          {r.submissions.map((s) => (
            <div key={s.id} className="border-t py-3">
              <strong>{s.kind}</strong>
              <Facts values={s.assignment?.form} o={o} />
            </div>
          ))}
        </details>
      )}
    </div>
  );
}
function Dashboard({ o, hr }) {
  const nav = useNavigate();
  const location = useLocation();
  const [view, setView] = useState(new URLSearchParams(location.search).get('view') || (hr ? 'accessible' : 'initiated')),
    [page, setPage] = useState(1),
    [search, setSearch] = useState(''),
    [status, setStatus] = useState('');
  const counts = useRead(async () => {
    const views = hr ? ['accessible', 'assigned', 'initiated', 'drafts'] : ['initiated', 'incoming', 'assigned', 'drafts'];
    return Object.fromEntries(
      await Promise.all(views.map(async (key) => [key, (await movements.list({ view: key, rows: 1 })).total])),
    );
  }, [hr]);
  const allowed = tabs(o, hr, counts.data?.assigned),
    selected = allowed.includes(view) ? view : allowed[0];
  const list = useRead(
    () =>
      selected === 'configuration'
        ? null
        : movements.list({ view: selected, page, rows: 15, search: search || undefined, status: status || undefined }),
    [selected, page, status, search],
  );
  const rows = list.data?.rows || [];
  return (
    <div className="space-y-5">
      <PageHeader
        title="Staff movement"
        description="Request a change of assignment and track its reviews."
        actions={<Button onClick={() => nav(base + '/new')}>New request</Button>}
      />
      {counts.data && (
        <div className="grid gap-3 sm:grid-cols-3">
          {Object.entries(counts.data)
            .filter(([v]) => allowed.includes(v))
            .map(([v, n]) => (
              <StatCard key={v} label={tabNames[v]} value={n} />
            ))}
        </div>
      )}
      <Tabs
        value={selected}
        onValueChange={(v) => {
          setView(v);
          setPage(1);
          setSearch('');
          setStatus('');
        }}
      >
        <TabsList className="h-auto max-w-full flex-wrap justify-start">
          {allowed.map((v) => (
            <TabsTrigger key={v} value={v}>
              {tabNames[v]}
              {v === 'drafts' && counts.data ? ' (' + counts.data.drafts + ')' : ''}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      {selected === 'configuration' ? (
        <Configuration o={o} />
      ) : (
        <DataPanel
          loading={list.loading}
          error={list.error}
          onRetry={list.reload}
          isEmpty={!rows.length}
          empty={{ title: 'No matching requests', description: 'Requests in this view will appear here.' }}
          toolbar={
            <div className="flex flex-wrap gap-2">
              <Input
                aria-label="Search by reference or request ID"
                placeholder="Search reference or ID"
                className="w-56"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
              {selected !== 'drafts' && (
                <Field
                  name="statusFilter"
                  title="Status"
                  value={status || 'ALL'}
                  options={[
                    { id: 'ALL', name: 'All statuses' },
                    ...statuses.filter((v) => v !== 'DRAFT').map((v) => ({ id: v, name: label(v) })),
                  ]}
                  onChange={(v) => {
                    setStatus(v === 'ALL' ? '' : v);
                    setPage(1);
                  }}
                />
              )}
            </div>
          }
          footer={list.data && <TablePagination page={page} pageSize={15} total={list.data.total} onPageChange={setPage} />}
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr>
                  {[
                    'Reference',
                    'Employee',
                    'Category',
                    'Current department',
                    'Proposed department',
                    selected === 'drafts' ? 'Last updated' : 'Effective date',
                    'Stage',
                    'Status',
                    'Actions',
                  ].map((k) => (
                    <th key={k} className="whitespace-nowrap p-2 font-medium">
                      {k}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-t">
                    <td className="p-2">
                      <Link className="text-primary" to={base + '/' + r.id}>
                        {r.reference || 'Draft #' + r.id}
                      </Link>
                    </td>
                    {[
                      ['employeeId', r.employeeId],
                      ['categoryId', r.categoryId],
                      ['departmentId', r.currentDepartmentId],
                      ['departmentId', r.proposedDepartmentId],
                    ].map(([k, v], i) => (
                      <td key={i} className="p-2">
                        {display(k, v, o)}
                      </td>
                    ))}
                    <td>{selected === 'drafts' ? formatDateTime(r.updatedAt) : formatDate(r.effectiveDate)}</td>
                    <td>{label(r.stage) || 'None'}</td>
                    <td>
                      <StatusBadge status={r.status} />
                    </td>
                    <td>
                      <RowActions
                        items={[
                          { label: 'View details', onSelect: () => nav(base + '/' + r.id) },
                          ...r.permittedActions.map((action) => ({
                            label:
                              r.status === 'DRAFT' && action === 'EDIT'
                                ? 'Continue Editing'
                                : r.status === 'DRAFT' && action === 'WITHDRAW'
                                  ? 'Discard Draft'
                                  : label(action),
                            onSelect: () => nav(base + '/' + r.id, { state: { action } }),
                          })),
                        ]}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DataPanel>
      )}
    </div>
  );
}
export default function MovementPage() {
  const { currentUser } = useGlobalContext();
  const { id } = useParams(),
    nav = useNavigate();
  const state = useRead(() => movements.options(), [currentUser?.id, id]);
  return (
    <main className="mx-auto w-full max-w-7xl space-y-5 p-4 sm:p-6">
      {!state.data ? (
        <Load state={state} />
      ) : id === 'new' ? (
        <RequestForm
          o={state.data}
          onClose={() => nav(base)}
          onSaved={(r, action) => {
            toast.success('Draft saved');
            nav(action ? base + '/' + r.id : base + '?view=drafts', { replace: true, state: { action } });
          }}
        />
      ) : id ? (
        <Detail key={id} id={id} o={state.data} />
      ) : (
        <Dashboard o={state.data} hr={!!currentUser?.isHR} />
      )}
    </main>
  );
}
