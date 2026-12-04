import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { EmptyState, FormField, FormSection, PageHeader, StatCard, StatusBadge, formatDate } from '@/components/system';
import { performanceMockService as service } from '@/performance/mock-service';
import {
  allowed,
  blankCycle,
  choices,
  dimensions,
  eligible,
  employees,
  labels,
  milestones,
  permitted,
  schedule,
} from '@/performance/cycles';

const control = 'min-w-0 rounded-md border border-input bg-card px-3 py-2 text-sm';
const panel = 'space-y-5 rounded-lg border bg-card p-4 sm:p-6';
const actions = {
  save: 'Save draft',
  submit: 'Submit for approval',
  approve: 'Approve',
  return: 'Return for correction',
  activate: 'Activate',
  amend: 'Submit amendment',
  close: 'Close cycle',
  archive: 'Archive',
};
const statuses = ['DRAFT', 'RETURNED', 'PENDING_APPROVAL', 'APPROVED', 'ACTIVE', 'CLOSED', 'ARCHIVED'];
const statusText = (s) => s.toLowerCase().replaceAll('_', ' ');
const displayDate = (d) => (d ? formatDate(d) : '—');

export default function PerformanceCycles({ user }) {
  const [records, refresh] = useState(() => service.snapshot());
  const [draft, setDraft] = useState(null);
  const [mode, setMode] = useState('list');
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [reason, setReason] = useState('');
  const [override, setOverride] = useState(false);
  const [query, search] = useState('');
  const [status, filter] = useState('');
  const [type, filterType] = useState('');
  const cycles = records.cycles;
  const current = cycles.find((c) => c.id === draft?.id);
  const editing = mode === 'edit';
  const change = (key, value) => setDraft({ ...draft, [key]: value });
  function open(cycle, next) {
    setDraft(structuredClone(cycle));
    setMode(next);
    setErrors({});
    setMessage('');
    setReason('');
    setOverride(false);
  }
  function run(action) {
    try {
      const saved = service.changeCycle(user, action, draft, reason, override);
      refresh(service.snapshot());
      open(saved, 'detail');
      setMessage(actions[action] + ' completed.');
    } catch (err) {
      setErrors(err.errors || {});
      setMessage(err.message);
      if (err.errors && editing) setMode('edit');
    }
  }
  function field(key, inputType = 'text') {
    const options = choices[key];
    return (
      <FormField key={key} label={labels[key]} htmlFor={key} error={errors[key]}>
        {options ? (
          <select id={key} className={control} value={draft[key]} onChange={(e) => change(key, e.target.value)}>
            <option value="">Select an option</option>
            {options.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        ) : key === 'description' ? (
          <textarea id={key} className={control} value={draft[key]} onChange={(e) => change(key, e.target.value)} />
        ) : (
          <Input id={key} type={inputType} value={draft[key]} onChange={(e) => change(key, e.target.value)} />
        )}
      </FormField>
    );
  }
  function timeline(c) {
    return (
      <section>
        <h2 className="mb-3 font-semibold">Cycle timeline</h2>
        {schedule(c).length ? (
          <ol className="grid gap-2 sm:grid-cols-2">
            {schedule(c).map(([label, date]) => (
              <li key={label} className="border-l-2 border-primary pl-3 text-sm">
                {label} · {displayDate(date)}
              </li>
            ))}
          </ol>
        ) : (
          <p>Enter schedule dates to preview the timeline.</p>
        )}
      </section>
    );
  }
  const list = mode === 'list';
  const filtered = cycles.filter(
    (c) =>
      (!status || c.status === status) &&
      (!type || c.type === type) &&
      [c.name, c.code, c.officer].join(' ').toLowerCase().includes(query.trim().toLowerCase()),
  );
  const button = (action) => (
    <Button key={action} variant="outline" onClick={() => run(action)}>
      {actions[action]}
    </Button>
  );
  return (
    <section className="min-w-0 space-y-5 p-4 sm:p-6">
      <PageHeader
        title={
          list ? 'Performance Cycles' : editing ? (draft.id ? 'Edit performance cycle' : 'Create performance cycle') : draft.name
        }
        description="Plan KPI, performance and appraisal periods using fictional data saved in this browser."
        actions={
          list && allowed(user, null, 'save') ? (
            <Button onClick={() => open(blankCycle(), 'edit')}>Create cycle</Button>
          ) : (
            !list && (
              <Button
                variant="outline"
                onClick={() => {
                  setMode('list');
                  setMessage('');
                }}
              >
                Back to cycles
              </Button>
            )
          )
        }
      />
      {message && (
        <p role="status" className="rounded-md border bg-card p-3">
          {message}
        </p>
      )}
      {list ? (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            {Object.entries({
              'Total cycles': cycles.length,
              'Active cycles': cycles.filter((c) => c.status === 'ACTIVE').length,
              'Upcoming cycles': cycles.filter(
                (c) => c.status === 'APPROVED' && c.startDate > new Date().toISOString().slice(0, 10),
              ).length,
              'Closed cycles': cycles.filter((c) => c.status === 'CLOSED').length,
              'Awaiting approval': cycles.filter((c) => c.status === 'PENDING_APPROVAL' || c.amendment).length,
            }).map(([label, value]) => (
              <StatCard key={label} label={label} value={value} />
            ))}
          </div>
          <div className={panel}>
            <div className="flex flex-wrap gap-3">
              <Input
                aria-label="Search cycles"
                className="sm:max-w-xs"
                placeholder="Search name, code or officer"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              <select aria-label="Filter by status" className={control} value={status} onChange={(e) => filter(e.target.value)}>
                <option value="">All statuses</option>
                {statuses.map((s) => (
                  <option key={s} value={s}>
                    {statusText(s)}
                  </option>
                ))}
              </select>
              <select aria-label="Filter by type" className={control} value={type} onChange={(e) => filterType(e.target.value)}>
                <option value="">All cycle types</option>
                {choices.type.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </div>
            {filtered.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">Performance cycles</caption>
                  <thead>
                    <tr>
                      {[
                        'Cycle name',
                        'Type',
                        'Start date',
                        'End date',
                        'Applicable employees',
                        'Assigned employees',
                        'Completion',
                        'Status',
                        'Actions',
                      ].map((h) => (
                        <th className="p-2" key={h}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((c) => {
                      const population = eligible(c);
                      const assigned = new Set(
                        records.assignments
                          .filter((a) => a.cycleId === c.id && population.includes(a.employeeId))
                          .map((a) => a.employeeId),
                      );
                      const completed = new Set(
                        records.appraisals
                          .filter((a) => a.cycleId === c.id && a.status === 'FINALISED' && population.includes(a.employeeId))
                          .map((a) => a.employeeId),
                      );
                      return (
                        <tr key={c.id} className="border-t">
                          {[
                            c.name,
                            c.type,
                            displayDate(c.startDate),
                            displayDate(c.endDate),
                            population.length,
                            assigned.size,
                            Math.round((100 * completed.size) / (population.length || 1)) + '%',
                          ].map((v, i) => (
                            <td className="p-2" key={i}>
                              {v}
                            </td>
                          ))}
                          <td>
                            <StatusBadge status={c.status} />
                            {c.amendment && ' Amendment pending'}
                          </td>
                          <td>
                            <Button variant="outline" onClick={() => open(c, 'detail')}>
                              View cycle
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="No matching cycles" description="Try a different name, status or cycle type." />
            )}
            <p className="text-xs text-muted-foreground">
              Completion measures eligible employees with a finalised appraisal. Upcoming cycles are approved periods with a
              future start date.
            </p>
          </div>
        </>
      ) : editing ? (
        <div className={panel}>
          <FormSection title="Cycle details">
            {['name', 'code', 'description', 'type', 'purpose', 'startDate', 'endDate'].map((k) =>
              field(k, k.endsWith('Date') ? 'date' : 'text'),
            )}
          </FormSection>
          <FormSection title="Schedule">
            {milestones.map((k) => field(k, 'date'))}
            {field('frequency')}
          </FormSection>
          <FormSection title="Reporting deadlines">
            {draft.periods.map((p, i) => (
              <div key={i} className="space-y-2 rounded-md border p-3">
                {['updates', 'validations'].map((k) => (
                  <FormField key={k} label={labels[k] + ' ' + (i + 1)} htmlFor={k + i} error={errors[k + i]}>
                    <Input
                      type="date"
                      id={k + i}
                      value={p[k]}
                      onChange={(e) =>
                        change(
                          'periods',
                          draft.periods.map((row, j) => (j === i ? { ...row, [k]: e.target.value } : row)),
                        )
                      }
                    />
                  </FormField>
                ))}
                {draft.periods.length > 1 && (
                  <Button
                    variant="outline"
                    onClick={() =>
                      change(
                        'periods',
                        draft.periods.filter((_, j) => j !== i),
                      )
                    }
                  >
                    Remove period
                  </Button>
                )}
              </div>
            ))}
            <Button variant="outline" onClick={() => change('periods', [...draft.periods, { updates: '', validations: '' }])}>
              Add reporting period
            </Button>
          </FormSection>
          <FormSection title="Eligible employees">
            <FormField label="Coverage" htmlFor="scope" error={errors.scope}>
              <select id="scope" className={control} value={draft.scope} onChange={(e) => change('scope', e.target.value)}>
                <option>All employees</option>
                <option>Specific groups</option>
              </select>
            </FormField>
            {draft.scope === 'Specific groups' &&
              dimensions.map((key, i) => (
                <fieldset key={key}>
                  <legend>{key}</legend>
                  {[...new Set(employees.map((emp) => emp[i + 1]))].map((v) => {
                    const selected = draft.groups[key] || [];
                    return (
                      <label className="mr-3 inline-flex items-center gap-1 text-sm" key={v}>
                        <input
                          type="checkbox"
                          checked={selected.includes(v)}
                          onChange={(e) =>
                            change('groups', {
                              ...draft.groups,
                              [key]: e.target.checked ? [...selected, v] : selected.filter((x) => x !== v),
                            })
                          }
                        />
                        {v}
                      </label>
                    );
                  })}
                </fieldset>
              ))}
            <p>{eligible(draft).length} eligible employees</p>
          </FormSection>
          <FormSection title="Governance and reminders">
            {['officer', 'workflow', 'scale', 'scoring', 'reminder'].map((k) => field(k))}
          </FormSection>
          {permitted(user, 'override') && (
            <label className="flex gap-2">
              <input type="checkbox" checked={override} onChange={(e) => setOverride(e.target.checked)} />
              Authorise overlapping eligibility
            </label>
          )}
          {(override || current?.status === 'ACTIVE') && (
            <label className="grid gap-1">
              Authorisation reason
              <textarea className={control} value={reason} onChange={(e) => setReason(e.target.value)} />
            </label>
          )}
          {timeline(draft)}
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setMode('preview')}>
              Preview cycle
            </Button>
            {['save', 'submit', 'amend'].filter((a) => allowed(user, current, a)).map(button)}
          </div>
        </div>
      ) : (
        <div className={panel}>
          <StatusBadge status={draft.status || 'DRAFT'} />
          <dl className="grid gap-3 sm:grid-cols-3">
            {['code', 'description', ...Object.keys(choices)].map((k) => (
              <div key={k}>
                <dt className="text-xs text-muted-foreground">{labels[k]}</dt>
                <dd>{draft[k] || '—'}</dd>
              </div>
            ))}
          </dl>
          <p>
            {draft.scope} · {eligible(draft).length} eligible
            {draft.scope === 'Specific groups' && ' · ' + Object.values(draft.groups).flat().join(', ')}
          </p>
          {timeline(draft)}
          {draft.amendment && (
            <section className="rounded-md border p-3">
              <h2 className="font-semibold">Proposed amendment</h2>
              <dl>
                {Object.keys(labels)
                  .filter((k) => draft.amendment[k] !== draft[k])
                  .map((k) => (
                    <div key={k}>
                      <dt>{labels[k]}</dt>
                      <dd>{draft.amendment[k]}</dd>
                    </div>
                  ))}
              </dl>
              <p>
                Coverage: {draft.amendment.scope} · {Object.values(draft.amendment.groups).flat().join(', ')}
              </p>
              {timeline(draft.amendment)}
            </section>
          )}
          {mode === 'preview' ? (
            <Button onClick={() => setMode('edit')}>Continue editing</Button>
          ) : (
            <>
              <section>
                <h2 className="font-semibold">Cycle history</h2>
                {records.auditHistory
                  .filter((e) => e.recordId === draft.id)
                  .map((e) => (
                    <p key={e.recordVersion} className="text-sm">
                      Version {e.recordVersion} · {actions[e.action]} · {e.actorUserId} · {displayDate(e.createdAt)} {e.reason}
                    </p>
                  ))}
              </section>
              {allowed(user, current, 'return') && (
                <label className="grid gap-1">
                  Review comments (required for return)
                  <textarea className={control} value={reason} onChange={(e) => setReason(e.target.value)} />
                </label>
              )}
              <div className="flex flex-wrap gap-2">
                {(allowed(user, current, 'save') || allowed(user, current, 'amend')) && (
                  <Button onClick={() => open(current, 'edit')}>Edit cycle</Button>
                )}
                {allowed(user, null, 'save') && (
                  <Button
                    variant="outline"
                    onClick={() =>
                      open(
                        {
                          ...blankCycle(),
                          ...Object.fromEntries(Object.keys(blankCycle()).map((k) => [k, draft[k]])),
                          name: draft.name + ' (copy)',
                          code: '',
                        },
                        'edit',
                      )
                    }
                  >
                    Duplicate
                  </Button>
                )}
                {['submit', 'approve', 'return', 'activate', 'close', 'archive']
                  .filter((a) => allowed(user, current, a))
                  .map(button)}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
