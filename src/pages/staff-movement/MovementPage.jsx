import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import {
  AccessDenied, BackButton,
  DataPanel,
  PageHeader,
  RowActions,
  StatusBadge,
  TablePagination,
  formatDate,
  formatDateTime,
  rowOpenProps,
} from '@/components/system';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import Combobox from '@/components/shared/combobox';
import { movements } from '@/api/staff-movement.service';
import { Comparison, Facts } from './fields';
import {
  actionCta,
  auditActionLabel,
  availableTabs,
  decisionHeading,
  formatLagosDateTime,
  label,
  statuses,
  terminalStatuses,
} from './contract';
import { useRead } from './useRead';
import Configuration from './Configuration';
import Decision from './Decision';
import RequestForm from './RequestForm';

const base = '/staff-movement';
const statusOptions = [{ id: 'ALL', name: 'All statuses' }, ...statuses.map((item) => ({ id: item, name: label(item) }))];
const successCopy = {
  SUBMIT: 'Movement request submitted',
  RESUBMIT: 'Movement request resubmitted',
  WITHDRAW: 'Movement request withdrawn',
  AUTHORIZE: 'Movement request authorized',
  RETURN: 'Movement request returned',
  ACCEPT: 'Movement accepted; resumption is still pending',
  DECLINE: 'Movement returned to the initiating supervisor',
  AUTHORIZE_RESUMPTION_DATE: 'Early resumption date authorized',
  CONFIRM_RESUMPTION: 'Resumption confirmed and employee assignment updated',
  CANCEL: 'Movement cancelled',
};

function Load({ state }) {
  return <DataPanel loading={state.loading} error={state.error} onRetry={state.reload} />;
}

function assignmentFromSnapshot(record, kind) {
  return record.snapshots?.find((snapshot) => snapshot.kind === kind)?.assignment;
}

function decisionGroups(decisions = []) {
  const groups = new Map();
  for (const decision of decisions) {
    const cycle = decision.cycle || 1;
    if (!groups.has(cycle)) groups.set(cycle, []);
    groups.get(cycle).push(decision);
  }
  return [...groups].map(([cycle, entries]) => ({ cycle, entries }));
}

function auditRole(entry) {
  const action = entry.changes?.action;
  const from = entry.changes?.from;
  if (['SUBMIT', 'RESUBMIT', 'EDIT', 'WITHDRAW'].includes(action) || entry.action === 'CREATE_DRAFT') return 'Initiating supervisor';
  if (['ACCEPT', 'DECLINE', 'CONFIRM_RESUMPTION'].includes(action)) return 'Receiving supervisor';
  if (['AUTHORIZE', 'RETURN'].includes(action) && from === 'PENDING_HR_OFFICER_AUTHORIZATION') return 'HR Officer';
  if (['AUTHORIZE', 'RETURN', 'CANCEL'].includes(action) && from === 'PENDING_HR_MANAGER_AUTHORIZATION') return 'HR Manager';
  return null;
}

function Detail({ id, options }) {
  const state = useRead(() => movements.get(id), [id]);
  const navigate = useNavigate();
  const location = useLocation();
  const [action, setAction] = useState(location.state?.action || null);
  const [notice, setNotice] = useState('');
  if (!state.data) return <Load state={state} />;
  const record = state.data;
  const selectedAction = record.permittedActions.includes(action) ? action : null;
  const edit = selectedAction === 'EDIT' || selectedAction === 'RESUBMIT';
  const current = assignmentFromSnapshot(record, 'CURRENT') || record.current;
  const proposedSnapshot = assignmentFromSnapshot(record, 'PROPOSED');
  const proposed = proposedSnapshot || {
    ...record.proposed,
    companyName: record.proposed?.companyName,
    departmentName: record.proposed?.departmentName,
    supervisorName: record.proposed?.receivingSupervisorName,
  };
  const groupedDecisions = decisionGroups(record.decisions);
  const multipleDecisionCycles = groupedDecisions.length > 1;

  const conflict = () => {
    setAction(null);
    setNotice('This request changed while you were working. Review the latest revision before trying again.');
    state.reload();
  };

  if (edit && !record.legacy) {
    return (
      <RequestForm
        o={options}
        record={record}
        onClose={() => setAction(null)}
        onConflict={conflict}
        onSaved={(result, completedAction) => {
          if (!completedAction) {
            toast.success('Draft saved');
            navigate(base + '?view=drafts');
            return;
          }
          toast.success(successCopy[completedAction]);
          setAction(null);
          state.reload();
        }}
      />
    );
  }

  const visibleActions = record.permittedActions.filter((item) => !(record.status === 'RETURNED' && item === 'RESUBMIT'));
  return (
    <div className="space-y-6">
      <div className="flex items-start gap-2">
        <BackButton fallback={base} />
        <PageHeader
          className="flex-1"
          title={record.reference || (record.legacy ? 'Legacy movement #' + record.id : 'Movement draft #' + record.id)}
          description={record.employee ? record.employee.name + ' · ' + record.employee.staffId : 'Read-only legacy movement'}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <StatusBadge status={record.status} />
        {!selectedAction && visibleActions.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {visibleActions.map((item, index) => (
              <Button key={item} variant={index === 0 ? 'default' : 'secondary'} onClick={() => setAction(item)}>
                {record.status === 'RETURNED' && item === 'EDIT' ? 'Correct and resubmit' : actionCta(item, record)}
              </Button>
            ))}
          </div>
        )}
      </div>
      {notice && <p role="status" className="rounded-md border bg-muted/30 p-3 text-sm">{notice}</p>}
      {selectedAction && !edit && (
        <Decision
          key={selectedAction + record.revision}
          record={record}
          action={selectedAction}
          onClose={() => setAction(null)}
          onConflict={conflict}
          onDone={() => {
            toast.success(successCopy[selectedAction] || 'Movement request updated');
            setAction(null);
            setNotice('');
            state.reload();
          }}
        />
      )}

      <section className="space-y-4 rounded-lg border bg-card p-4">
        <h2 className="text-section-title font-semibold">Assignment</h2>
        <Comparison current={current} proposed={proposed} />
        <Facts
          values={{
            expectedResumptionDate: record.expectedResumptionDate,
            actualResumptionDate: record.resumption?.actualDate,
            confirmedAt: record.resumption?.confirmedAt ? formatDateTime(record.resumption.confirmedAt) : undefined,
          }}
          labels={{ confirmedAt: 'Resumption confirmed at' }}
        />
      </section>

      {record.form && (
        <section className="space-y-4 rounded-lg border bg-card p-4">
          <h2 className="text-section-title font-semibold">Movement information</h2>
          <Facts values={{ reason: record.form.reason, additionalInformation: record.form.additionalInformation }} />
          {record.returnReason && <div className="rounded-md border bg-muted/30 p-3 text-sm"><strong>Returned for correction</strong><p>{record.returnReason.reason}</p><p className="text-muted-foreground">{formatDateTime(record.returnReason.at)}</p></div>}
        </section>
      )}

      {record.crossSbu && (
        <section className="space-y-3 rounded-lg border bg-card p-4">
          <h2 className="text-section-title font-semibold">Payroll readiness</h2>
          {record.payrollReadiness ? (
            <Facts values={{ confirmed: record.payrollReadiness.confirmed ? 'Confirmed' : 'Not confirmed', firstDestinationPayrollMonth: record.payrollReadiness.payrollPeriod }} />
          ) : (
            <p className="text-sm text-muted-foreground">Destination payroll readiness has not been confirmed for the current authorization cycle.</p>
          )}
          <p className="text-sm text-muted-foreground">The originating SBU is responsible through the preceding payroll month. Historical payroll remains with the SBU that generated it.</p>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-section-title font-semibold">Decision timeline</h2>
        {!record.decisions?.length && <p className="text-sm text-muted-foreground">No decisions have been recorded.</p>}
        {groupedDecisions.map((group) => (
          <div key={group.cycle} className="space-y-3">
            {multipleDecisionCycles ? (
              <h3 className="text-sm font-semibold text-muted-foreground">Authorization cycle {group.cycle}</h3>
            ) : null}
            {group.entries.map((decision, index) => (
              <article key={decision.id || `${group.cycle}-${index}`} className="rounded-lg border bg-card p-4">
                <strong>{decisionHeading(decision)}</strong>
                <p className="mt-1 text-sm font-medium">{decision.actorName || 'Actor unavailable'}</p>
                <p className="text-sm text-muted-foreground">{formatLagosDateTime(decision.createdAt)}</p>
                {decision.notes && <p className="mt-2 whitespace-pre-wrap text-sm">{decision.notes}</p>}
              </article>
            ))}
          </div>
        ))}
        {record.resumption?.confirmedAt && (
          <article className="rounded-lg border bg-card p-4">
            <strong>Resumption confirmed by Receiving Supervisor</strong>
            <p className="mt-1 text-sm font-medium">{record.proposed?.receivingSupervisorName || 'Actor unavailable'}</p>
            <p className="text-sm text-muted-foreground">{formatLagosDateTime(record.resumption.confirmedAt)}</p>
            <p className="mt-2 text-sm">Movement completed</p>
          </article>
        )}
      </section>

      {record.history && (
        <details className="rounded-lg border bg-card p-4">
          <summary className="cursor-pointer font-semibold">Audit history</summary>
          <div className="mt-3 space-y-3">
            {record.history.map((entry, index) => {
              const role = auditRole(entry);
              return (
                <article key={entry.id || index} className="border-t pt-3 text-sm">
                  <p className="font-medium">{auditActionLabel(entry)}</p>
                  <p>{entry.actorName || 'Actor unavailable'}{role ? ` · ${role}` : ''}</p>
                  <p className="text-muted-foreground">{formatLagosDateTime(entry.createdAt)}</p>
                </article>
              );
            })}
          </div>
        </details>
      )}
    </div>
  );
}

function filterRows(rows, filter) {
  if (filter === 'inProgress') return rows.filter((row) => !terminalStatuses.includes(row.status) && row.status !== 'DRAFT');
  if (filter === 'closed') return rows.filter((row) => row.status !== 'COMPLETED' && (terminalStatuses.includes(row.status) || (row.legacy && row.status === 'DRAFT')));
  return rows;
}

function Dashboard({ options }) {
  const navigate = useNavigate();
  const location = useLocation();
  const tabList = availableTabs(options);
  const requested = new URLSearchParams(location.search).get('view');
  const initial = tabList.some((tab) => tab.key === requested) ? requested : tabList[0]?.key;
  const [selected, setSelected] = useState(initial);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const tab = tabList.find((item) => item.key === selected) || tabList[0];
  const semanticFilter = tab?.filter;
  const list = useRead(
    () => tab?.key === 'configuration' ? null : movements.list({
      view: tab?.view,
      page: semanticFilter ? 1 : page,
      rows: semanticFilter ? 100 : 15,
      search: search || undefined,
      status: tab?.status || status || undefined,
    }),
    [tab?.key, page, search, status],
  );
  const rows = filterRows(list.data?.rows || [], semanticFilter);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Staff movement"
        description="Initiate, authorize and track employee movements through confirmed resumption."
        actions={options.capabilities.initiate ? <Button onClick={() => navigate(base + '/new')}>New movement</Button> : null}
      />
      <Tabs value={tab?.key} onValueChange={(key) => { setSelected(key); setPage(1); setSearch(''); setStatus(''); navigate(base + '?view=' + key, { replace: true }); }}>
        <TabsList>
          {tabList.map((item) => <TabsTrigger key={item.key} value={item.key}>{item.label}</TabsTrigger>)}
        </TabsList>
      </Tabs>
      {tab?.key === 'configuration' ? <Configuration o={options} /> : (
        <DataPanel
          loading={list.loading}
          error={list.error}
          onRetry={list.reload}
          isEmpty={!rows.length}
          empty={{ title: 'No matching movements', description: 'Requests available in this view will appear here.' }}
          toolbar={
            <>
              <Input
                aria-label="Search movements"
                placeholder="Search reference or employee"
                className="w-full sm:w-64"
                value={search}
                onChange={(event) => { setSearch(event.target.value); setPage(1); }}
              />
              {!semanticFilter && !tab?.status && tab?.view !== 'drafts' && (
                <div className="w-full sm:w-64">
                  <Combobox
                    ariaLabel="Status"
                    localSearch
                    items={statusOptions}
                    value={status || 'ALL'}
                    getValue={(item) => item.id}
                    getLabel={(item) => item.name}
                    onSelect={(item) => { setStatus(item.id === 'ALL' ? '' : item.id); setPage(1); }}
                    searchPlaceholder="Search status"
                    emptyText="No matching status."
                  />
                </div>
              )}
            </>
          }
          footer={!semanticFilter && list.data && <TablePagination page={page} pageSize={15} total={list.data.total} onPageChange={setPage} />}
        >
          <Table>
            <TableHeader>
              <TableRow className="[&>th]:whitespace-nowrap">
                <TableHead>Reference</TableHead>
                <TableHead>Employee</TableHead>
                <TableHead>Current assignment</TableHead>
                <TableHead>Proposed assignment</TableHead>
                <TableHead>Expected resumption</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-12"><span className="sr-only">Actions</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((record) => {
                const open = () => navigate(base + '/' + record.id);
                const { className, ...rowProps } = rowOpenProps(open);
                const reference = record.reference || (record.legacy ? 'Legacy #' : 'Draft #') + record.id;
                return (
                  // Baseline alignment keeps the first line of every cell level when a cell has two lines.
                  <TableRow key={record.id} {...rowProps} className={className + ' [&>td]:align-baseline'}>
                    <TableCell className="whitespace-nowrap"><Link className="text-primary" to={base + '/' + record.id} onClick={(event) => event.stopPropagation()}>{reference}</Link></TableCell>
                    <TableCell className="whitespace-nowrap font-medium">{record.employee?.name || 'Restricted'}</TableCell>
                    <TableCell>{record.current?.departmentName || '—'}<span className="block text-xs text-muted-foreground">{record.current?.companyName}</span></TableCell>
                    <TableCell>{record.proposed?.departmentName || 'Incomplete draft'}<span className="block text-xs text-muted-foreground">{record.proposed?.companyName}</span></TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums">{formatDate(record.expectedResumptionDate)}</TableCell>
                    <TableCell className="whitespace-nowrap"><StatusBadge status={record.status} /></TableCell>
                    <TableCell className="!align-top !py-1">
                      <RowActions
                        ariaLabel={'Actions for ' + reference}
                        items={[
                          { label: 'View details', onSelect: open },
                          ...record.permittedActions.filter((item) => item !== 'RESUBMIT').map((item) => ({
                            label: record.status === 'RETURNED' && item === 'EDIT' ? 'Correct and resubmit' : actionCta(item, record),
                            destructive: ['WITHDRAW', 'CANCEL'].includes(item),
                            onSelect: () => navigate(base + '/' + record.id, { state: { action: item } }),
                          })),
                        ]}
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </DataPanel>
      )}
    </div>
  );
}

export default function MovementPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const state = useRead(() => movements.options(), [id]);
  if (state.error && /access|required|identity|forbidden/i.test(state.error)) {
    return <AccessDenied description="You do not have an authorized Staff Movement role or organizational scope." />;
  }
  return (
    <main className="mx-auto w-full max-w-7xl space-y-5 p-4 sm:p-6">
      {!state.data ? <Load state={state} /> : id === 'new' ? (
        state.data.capabilities.initiate ? (
          <RequestForm
            o={state.data}
            onClose={() => navigate(base)}
            onSaved={(result, action) => {
              toast.success(action ? successCopy[action] : 'Draft saved');
              navigate(action ? base + '/' + result.id : base + '?view=drafts', { replace: true });
            }}
          />
        ) : <PageHeader title="Access denied" description="Only a current supervisor can initiate a Staff Movement request." />
      ) : id ? <Detail key={id} id={id} options={state.data} /> : <Dashboard options={state.data} />}
    </main>
  );
}
