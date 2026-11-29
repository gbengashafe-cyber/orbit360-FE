import { Link } from 'react-router';
import { useRead } from './useRead';
import { useState, useRef } from 'react';
import { toast } from 'sonner';
import { DataPanel, FormSection, RowActions, StatusBadge, ConfirmDialog } from '@/components/system';
import { Button } from '@/components/ui/button';
import { movements } from '@/api/staff-movement.service';
import { label, lookup, flags, message } from './contract';
import { Field, Facts } from './fields';
const master = ['branches', 'locations', 'grades', 'costCentres', 'legalEntities'];
const resources = {
  categories: [],
  workflows: ['categoryId', 'name'],
  ...Object.fromEntries(master.map((k) => [k, ['code', 'name']])),
  positions: ['departmentId', 'jobRoleId', 'code', 'name'],
  headcounts: ['departmentId', 'positionId', 'approvedCount', 'effectiveFrom', 'effectiveTo'],
  hodAssignments: ['departmentId', 'employeeId', 'startsOn', 'endsOn', 'acting'],
  approverAssignments: ['userId', 'authority', 'departmentId', 'startsOn', 'endsOn'],
  delegations: ['principalUserId', 'delegateUserId', 'departmentId', 'scope', 'startsOn', 'endsOn'],
};
const approvers = ['HR_OFFICER', 'HEAD_OF_HR', 'EXECUTIVE', 'FINANCIAL'];
const stages = ['HR_PRELIMINARY', 'CURRENT_HOD', 'RECEIVING_HOD', 'HR_RECOMMENDATION', 'HEAD_OF_HR', 'EXECUTIVE', 'FINANCIAL'];
function Versions({ row, run, busy }) {
  const list = useRead(() => movements.config('GET', 'workflows/' + row.id + '/versions'), [row.id]);
  const [editing, setEditing] = useState(false),
    [rules, setRules] = useState({}),
    [reverse, swap] = useState(false);
  const ordered = reverse ? [...stages.slice(0, 5), 'FINANCIAL', 'EXECUTIVE'] : stages;
  const set = (k, change) => setRules((prev) => ({ ...prev, [k]: { ...prev[k], ...change } }));
  const prefix = 'workflows/' + row.id + '/versions';
  return (
    <div className="space-y-3 rounded-lg border p-4">
      <h3 className="font-semibold">Workflow versions for {row.name}</h3>
      <DataPanel
        loading={list.loading}
        error={list.error}
        onRetry={list.reload}
        isEmpty={!list.data?.length}
        empty={{ title: 'No workflow versions' }}
      >
        {list.data?.map((v) => (
          <section className="space-y-2 border-b p-3" key={v.id}>
            <strong>Version {v.version}</strong>{' '}
            <StatusBadge status={v.status} label={v.status === 'ACTIVE' ? 'Published' : label(v.status)} />
            <ol className="list-inside list-decimal text-sm">
              {v.stages.map((s) => (
                <li key={s.id}>
                  {label(s.stageCode)} / {label(s.scope)} /{' '}
                  {s.mandatory ? 'Required' : (s.settings?.whenAny || []).map(label).join(' or ') || 'Conditions missing'}
                </li>
              ))}
            </ol>
            {['DRAFT', 'ACTIVE'].includes(v.status) && (
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() =>
                  run(
                    v.status === 'DRAFT' ? 'Publish version' : 'Retire version',
                    () => movements.config('POST', prefix + '/' + v.id + '/' + (v.status === 'DRAFT' ? 'activate' : 'retire')),
                    list.reload,
                  )
                }
              >
                {v.status === 'DRAFT' ? 'Publish version' : 'Retire version'}
              </Button>
            )}
          </section>
        ))}
      </DataPanel>
      {!editing ? (
        <Button variant="secondary" onClick={() => setEditing(true)}>
          New workflow version
        </Button>
      ) : (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const matrix = ordered
              .filter((k, i) => i < 5 || (rules[k]?.mode && rules[k].mode !== 'OMIT'))
              .map((k) => ({
                stageCode: k,
                authority: ['HR_PRELIMINARY', 'HR_RECOMMENDATION'].includes(k) ? 'HR_OFFICER' : k,
                scope: k.endsWith('HOD') ? 'DEPARTMENT' : rules[k]?.scope || 'ORGANIZATION',
                mandatory: rules[k]?.mode !== 'CONDITIONAL',
                settings: rules[k]?.mode === 'CONDITIONAL' ? { whenAny: rules[k]?.flags || [] } : {},
              }));
            run(
              'Create draft version',
              () => movements.config('POST', prefix, { stages: matrix, settings: {} }),
              () => {
                setEditing(false);
                list.reload();
              },
            );
          }}
        >
          {ordered.map((k) => (
            <FormSection key={k} title={label(k)}>
              {!k.endsWith('HOD') && (
                <Field
                  name={k + 'Scope'}
                  title="Authority scope"
                  value={rules[k]?.scope || 'ORGANIZATION'}
                  options={['ORGANIZATION', 'DEPARTMENT']}
                  onChange={(scope) => set(k, { scope })}
                />
              )}
              {['EXECUTIVE', 'FINANCIAL'].includes(k) && (
                <>
                  <Field
                    name={k + 'Mode'}
                    title="Approval requirement"
                    value={rules[k]?.mode || 'OMIT'}
                    options={['OMIT', 'MANDATORY', 'CONDITIONAL']}
                    onChange={(mode) => set(k, { mode })}
                  />
                  {rules[k]?.mode === 'CONDITIONAL' && (
                    <fieldset>
                      <legend>Require approval when any selected condition is true</legend>
                      {flags.map((flag) => (
                        <label className="block text-sm" key={flag}>
                          <input
                            type="checkbox"
                            checked={!!rules[k]?.flags?.includes(flag)}
                            onChange={(e) =>
                              set(k, {
                                flags: e.target.checked
                                  ? [...(rules[k]?.flags || []), flag]
                                  : (rules[k]?.flags || []).filter((v) => v !== flag),
                              })
                            }
                          />{' '}
                          {label(flag)}
                        </label>
                      ))}
                    </fieldset>
                  )}
                </>
              )}
            </FormSection>
          ))}
          <label className="block text-sm">
            <input type="checkbox" checked={reverse} onChange={(e) => swap(e.target.checked)} /> Review financial approval before
            executive approval
          </label>
          <Button type="button" variant="ghost" onClick={() => setEditing(false)}>
            Cancel
          </Button>
          <Button disabled={busy || Object.values(rules).some((v) => v.mode === 'CONDITIONAL' && !v.flags?.length)}>
            Save draft version
          </Button>
        </form>
      )}
    </div>
  );
}
function HeadcountCheck({ position, o }) {
  const [on, setOn] = useState('');
  const check = useRead(
    () =>
      on
        ? movements.config(
            'GET',
            'positions/' +
              position.id +
              '/headcount-validation?departmentId=' +
              position.departmentId +
              '&on=' +
              encodeURIComponent(on),
          )
        : null,
    [position.id, on],
  );
  return (
    <FormSection title={'Headcount verification for ' + position.name}>
      <Field name="headcountDate" title="Verification date" type="date" value={on} onChange={setOn} />
      {on &&
        (check.data ? (
          <div>
            <Facts values={{ departmentId: position.departmentId, approvedCount: check.data.approvedCount }} o={o} />
            <p>HR must manually verify actual headcount availability.</p>
          </div>
        ) : (
          <DataPanel loading={check.loading} error={check.error} onRetry={check.reload} />
        ))}
    </FormSection>
  );
}
function Resource({ kind, o, refreshOptions }) {
  const list = useRead(() => movements.config('GET', kind), [kind]);
  const [edit, setEditing] = useState(null),
    [values, setValues] = useState({}),
    [selected, setSelected] = useState(null),
    [confirm, setConfirm] = useState(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const assign = ['approverAssignments', 'hodAssignments', 'delegations'].includes(kind);
  const editable = kind !== 'categories' || o.globalManager;
  const keys = edit?.id
    ? kind === 'headcounts'
      ? ['approvedCount', 'effectiveTo']
      : ['name', 'active', ...(kind === 'categories' ? ['settings'] : [])]
    : resources[kind];
  function run(title, call, done) {
    setError('');
    setConfirm({ title, call, done });
  }
  async function execute() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await confirm.call();
      confirm.done?.();
      list.reload();
      refreshOptions();
      toast.success('Configuration saved');
    } catch (e) {
      setError(message(e));
    } finally {
      setConfirm(null);
      setBusy(false);
      lock.current = false;
    }
  }
  function save(e) {
    e.preventDefault();
    const body = {};
    for (const k of keys) {
      const v = values[k];
      if (k === 'settings') {
        try {
          body.settings = JSON.parse(v || '{}');
        } catch {
          setError('Category settings must be a JSON object.');
          return;
        }
      } else if (v === '' || v == null) {
        if (edit.id && k === 'effectiveTo') body[k] = null;
        else if (!['endsOn', 'effectiveTo'].includes(k) && !(kind === 'approverAssignments' && k === 'departmentId')) {
          setError('Complete ' + label(k) + '.');
          return;
        } else if (k === 'endsOn' && kind === 'delegations') {
          setError('A delegation end date is required.');
          return;
        }
      } else
        body[k] =
          k.endsWith('Id') || k === 'approvedCount' ? Number(v) : ['active', 'acting'].includes(k) ? String(v) === 'true' : v;
    }
    if (!edit.id && master.includes(kind)) body.companyId = o.companyId;
    run(
      edit.id ? 'Save changes' : 'Create record',
      () => movements.config(edit.id ? 'PATCH' : 'POST', kind + (edit.id ? '/' + edit.id : ''), body),
      () => setEditing(null),
    );
  }
  function start(r) {
    setEditing(r);
    setError('');
    setValues({ ...r, acting: r.acting ?? false, settings: JSON.stringify(r.settings || {}) });
  }
  return (
    <div className="space-y-4">
      {error && <p role="alert">{error}</p>}
      {kind !== 'categories' && !edit && (
        <Button variant="secondary" onClick={() => start({})}>
          Add record
        </Button>
      )}
      {edit && (
        <form className="space-y-3 rounded-lg border p-4" onSubmit={save}>
          <FormSection title={edit.id ? 'Edit record' : 'New record'}>
            {keys.map((k) => {
              const options =
                k === 'scope'
                  ? ['CURRENT_HOD', 'RECEIVING_HOD', ...approvers]
                  : k === 'authority'
                    ? approvers
                    : ['active', 'acting'].includes(k)
                      ? [
                          { id: 'true', name: 'Yes' },
                          { id: 'false', name: 'No' },
                        ]
                      : k === 'jobRoleId'
                        ? o.designations
                        : o[lookup[k]];
              return (
                <Field
                  key={k}
                  name={k}
                  options={
                    Array.isArray(options)
                      ? options.filter(
                          (v) =>
                            !(
                              values.departmentId &&
                              ['jobRoleId', 'positionId'].includes(k) &&
                              v.departmentId !== Number(values.departmentId)
                            ),
                        )
                      : undefined
                  }
                  value={values[k]}
                  type={
                    ['startsOn', 'endsOn', 'effectiveFrom', 'effectiveTo'].includes(k)
                      ? 'date'
                      : k === 'approvedCount'
                        ? 'number'
                        : k === 'settings'
                          ? 'textarea'
                          : 'text'
                  }
                  onChange={(v) => setValues({ ...values, [k]: v })}
                />
              );
            })}
          </FormSection>
          <Button type="button" variant="ghost" onClick={() => setEditing(null)}>
            Cancel
          </Button>
          <Button>Review changes</Button>
        </form>
      )}
      <DataPanel
        loading={list.loading}
        error={list.error}
        onRetry={list.reload}
        isEmpty={!list.data?.length}
        empty={{ title: 'No records configured' }}
      >
        {list.data?.map((row) => (
          <div className="flex items-start justify-between gap-3 border-b p-3" key={row.id}>
            <div>
              <strong>{row.name || label(kind) + ' #' + row.id}</strong>
              <Facts
                values={Object.fromEntries(Object.entries(row).filter(([k]) => !['name', 'createdAt', 'updatedAt'].includes(k)))}
                o={o}
              />
            </div>
            <RowActions
              items={[
                ...(!assign && editable ? [{ label: 'Edit', onSelect: () => start(row) }] : []),
                ...(assign && row.active
                  ? [
                      {
                        label: 'Revoke assignment',
                        destructive: true,
                        onSelect: () => run('Revoke assignment', () => movements.config('POST', kind + '/' + row.id + '/revoke')),
                      },
                    ]
                  : []),
                ...(kind === 'positions' && row.active ? [{ label: 'Check headcount', onSelect: () => setSelected(row) }] : []),
                ...(kind === 'workflows' ? [{ label: 'Manage versions', onSelect: () => setSelected(row) }] : []),
              ]}
            />
          </div>
        ))}
      </DataPanel>
      {kind === 'positions' && selected && <HeadcountCheck position={selected} o={o} />}{' '}
      {kind === 'workflows' && selected && <Versions key={selected.id} row={selected} run={run} busy={busy} />}
      <ConfirmDialog
        open={!!confirm}
        onOpenChange={() => setConfirm(null)}
        title={confirm?.title + '?'}
        description="This change will be recorded in configuration history."
        confirmLabel={confirm?.title}
        onConfirm={execute}
        loading={busy}
      />
    </div>
  );
}
export default function Configuration({ o }) {
  const options = useRead(() => movements.options(), []);
  const [kind, setKind] = useState('workflows');
  const [page, setPage] = useState(1);
  const appointments = useRead(() => movements.list({ view: 'accessible', status: 'DRAFT', page, rows: 10 }), [page]);
  if (!o.configure) return null;
  return (
    <div className="space-y-4">
      <Field
        name="resource"
        title="Configuration area"
        options={Object.keys(resources)}
        value={kind}
        onChange={(v) => v && setKind(v)}
      />
      <Resource key={kind} kind={kind} o={options.data || o} refreshOptions={options.reload} />
      <details>
        <summary>Draft HR reviewer appointments</summary>
        <DataPanel
          loading={appointments.loading}
          error={appointments.error}
          onRetry={appointments.reload}
          isEmpty={!appointments.data?.rows?.some((r) => r.permittedActions.includes('ASSIGN_HR'))}
          empty={{ title: 'No appointments on this page' }}
        >
          {appointments.data?.rows
            .filter((r) => r.permittedActions.includes('ASSIGN_HR'))
            .map((r) => (
              <p className="p-2" key={r.id}>
                <Link className="text-primary" to={'/staff-movement/' + r.id} state={{ action: 'ASSIGN_HR' }}>
                  Assign HR reviewer for draft #{r.id}
                </Link>
              </p>
            ))}
        </DataPanel>
        {appointments.data?.total > 10 && (
          <div>
            <Button disabled={page === 1} onClick={() => setPage(page - 1)}>
              Previous
            </Button>
            <Button disabled={page * 10 >= appointments.data.total} onClick={() => setPage(page + 1)}>
              Next
            </Button>
          </div>
        )}
      </details>
    </div>
  );
}
