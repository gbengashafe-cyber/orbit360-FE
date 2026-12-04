import { eligibleKpi } from '@/performance/kpi-library';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { EmptyState, PageHeader, FormField, FormSection, StatCard, StatusBadge, formatDate } from '@/components/system';
import { performanceMockService as service } from '@/performance/mock-service';
import {
  approved,
  blankObjective,
  canAct,
  categories,
  collection,
  departmentOf,
  departments,
  heads,
  health,
  people,
  priorities,
  progress,
  transitions,
  has,
} from '@/performance/objectives';
import { employees } from '@/performance/cycles';

const panel = 'space-y-4 rounded-lg border bg-card p-4 sm:p-6';
const selectStyle = 'min-w-0 rounded-md border border-input bg-card px-3 py-2 text-sm';
const names = {
  code: 'Objective code',
  title: 'Objective title',
  description: 'Detailed description',
  cycleId: 'Performance cycle',
  priority: 'Strategic priority',
  category: 'Balanced Scorecard category',
  customCategory: 'Custom category',
  ownerEmployeeId: 'Objective owner',
  executiveId: 'Responsible executive',
  outcome: 'Target outcome',
  unit: 'Measurement unit',
  baseline: 'Baseline',
  target: 'Target value',
  weight: 'Weight (%)',
  startDate: 'Start date',
  endDate: 'Deadline',
  departmentId: 'Department',
  parentId: 'Parent corporate objective',
  justification: 'Operational justification',
  method: 'Measurement method',
};
const actions = {
  save: 'Save draft',
  submit: 'Submit for review',
  review: 'Begin review',
  approve: 'Approve',
  decline: 'Decline',
  return: 'Return for correction',
  activate: 'Activate',
  complete: 'Mark completed',
  archive: 'Archive',
};
const percent = (n) => (n == null ? 'Unmeasured' : n + '%');
function Select({ label, value, onChange, options, placeholder, id }) {
  return (
    <select id={id} aria-label={label} className={selectStyle} value={value || ''} onChange={(e) => onChange(e.target.value)}>
      <option value="">{placeholder || 'Select an option'}</option>
      {Object.entries(options).map(([k, v]) => (
        <option key={k} value={k}>
          {v}
        </option>
      ))}
    </select>
  );
}
const options = (a) => Object.fromEntries(a.map((v) => [v, v]));
function assignmentLine(records, a) {
  const k = records.kpiPublications.find((k) => k.id === a.kpiDefinitionId && k.version === (a.kpiVersion || 1));
  const achieved = records.achievements.filter((x) => x.assignmentId === a.id && x.validationStatus === 'VALIDATED').at(-1);
  return (
    <li key={a.id} className="py-1">
      {k?.name} · {people[a.employeeId]} · Target {a.targetValue ?? 'pending'} {k?.unit} ·{' '}
      {achieved ? 'Validated ' + achieved.achievedValue + ' ' + k?.unit : 'Awaiting validation'} ·{' '}
      <StatusBadge status={a.status} />
    </li>
  );
}
function Branch({ records, objective, children, open }) {
  const linked = records.assignments.filter((a) => a.objectiveId === objective.id);
  return (
    <details open={open || undefined} className="rounded-md border bg-card p-3">
      <summary className="cursor-pointer font-medium">
        {objective.title} · {people[objective.ownerEmployeeId]} · Target {objective.target} {objective.unit} ·{' '}
        {percent(progress(objective))} · <StatusBadge status={objective.status} />
      </summary>
      <div className="ml-3 mt-2 space-y-2 border-l pl-3">
        {children}
        {linked.length > 0 && <ul>{linked.map((a) => assignmentLine(records, a))}</ul>}
        {!children?.length && !linked.length && (
          <p className="text-sm text-muted-foreground">No linked objectives or employee KPIs.</p>
        )}
      </div>
    </details>
  );
}
function Attachments({ docs }) {
  return (
    <ul>
      {docs.map((d, i) => (
        <li key={i}>
          {d.data ? (
            <a className="text-primary underline" download={d.name} href={d.data}>
              {d.name}
            </a>
          ) : (
            d.name
          )}{' '}
          · {Math.ceil(d.size / 1024)} KB
        </li>
      ))}
    </ul>
  );
}
export function ObjectiveManagement({ user, kind }) {
  const corp = kind === 'corporate';
  const [records, refresh] = useState(() => service.snapshot());
  const [item, setItem] = useState(null),
    [editing, edit] = useState(false),
    [comment, setComment] = useState(''),
    [errors, setErrors] = useState({}),
    [notice, message] = useState(''),
    [busy, setBusy] = useState(false);
  const [query, search] = useState(''),
    [cycle, filterCycle] = useState(''),
    [status, filterStatus] = useState(''),
    [dept, filterDept] = useState(''),
    [tree, setTree] = useState(false),
    [history, setHistory] = useState('');
  const fresh = {
    ...blankObjective(),
    departmentId: corp ? '' : departmentOf(user) || '',
    ownerEmployeeId: corp ? '' : heads[departmentOf(user)] || '',
  };
  const rows = records[collection(kind)];
  const selected = rows.filter(
    (o) =>
      (!cycle || o.cycleId === cycle) &&
      (!status || o.status === status) &&
      (!dept || o.departmentId === dept) &&
      [o.title, o.code, o.description, people[o.ownerEmployeeId]].join(' ').toLowerCase().includes(query.trim().toLowerCase()),
  );
  function open(o, form = false) {
    setItem(o);
    edit(form);
    setErrors({});
    message('');
    setComment('');
    setHistory('');
  }
  function run(action) {
    try {
      const result = service.changeObjective(user, kind, action, item, comment);
      refresh(service.snapshot());
      open(result);
      message('Objective saved · ' + result.status.toLowerCase().replaceAll('_', ' '));
    } catch (e) {
      setErrors(e.errors || {});
      message(e.message);
    }
  }
  const update = (k, v) => setItem((prev) => ({ ...prev, [k]: v, ...(k === 'cycleId' ? { parentId: '' } : {}) }));
  const parents = records.objectives.filter((o) => approved(o) && o.cycleId === item?.cycleId);
  const selectOptions = {
    cycleId: Object.fromEntries(records.cycles.filter(approved).map((c) => [c.id, c.name])),
    category: options(categories),
    priority: options(priorities),
    ownerEmployeeId: corp ? people : { [heads[item?.departmentId]]: people[heads[item?.departmentId]] },
    executiveId: people,
    departmentId: { [departmentOf(user)]: departments[departmentOf(user)] },
    parentId: Object.fromEntries(parents.map((o) => [o.id, o.title])),
  };
  function field(k) {
    const label =
      k === 'ownerEmployeeId' && !corp ? 'Responsible departmental head' : k === 'endDate' && corp ? 'End date' : names[k];
    return (
      <FormField key={k} label={label} htmlFor={k} error={errors[k]}>
        {selectOptions[k] ? (
          <Select
            id={k}
            label={label}
            value={item[k]}
            options={selectOptions[k]}
            onChange={(v) => update(k, v)}
            placeholder={k === 'parentId' ? 'Select parent or leave unlinked' : undefined}
          />
        ) : ['description', 'outcome', 'justification', 'method'].includes(k) ? (
          <textarea className={selectStyle} id={k} value={item[k]} onChange={(e) => update(k, e.target.value)} />
        ) : (
          <Input
            id={k}
            type={['baseline', 'target', 'weight'].includes(k) ? 'number' : k.endsWith('Date') ? 'date' : 'text'}
            value={item[k]}
            onChange={(e) => update(k, e.target.value)}
          />
        )}
      </FormField>
    );
  }
  async function attach(files) {
    if (!files.length) return;
    setBusy(true);
    try {
      if (files.some((f) => !f.size) || [...item.documents, ...files].reduce((n, f) => n + f.size, 0) > 512 * 1024)
        throw Error('Choose non-empty documents totalling up to 512 KB.');
      const docs = await Promise.all(
        files.map(
          (f) =>
            new Promise((resolve, reject) => {
              const r = new FileReader();
              r.onload = () =>
                resolve({
                  name: f.name,
                  size: f.size,
                  data: 'data:application/octet-stream;base64,' + String(r.result).split(',')[1],
                });
              r.onerror = () => reject(Error('Could not read the document.'));
              r.readAsDataURL(f);
            }),
        ),
      );
      update('documents', [...item.documents, ...docs]);
      setErrors({ ...errors, documents: '' });
    } catch (e) {
      setErrors({ ...errors, documents: e.message });
    } finally {
      setBusy(false);
    }
  }
  const measured = selected.filter((o) => progress(o) !== null);
  const weight = (o) => Number(o.weight) || 1;
  const overall = measured.length
    ? Math.round(measured.reduce((v, o) => v + progress(o) * weight(o), 0) / measured.reduce((v, o) => v + weight(o), 0))
    : null;
  const cycleOptions = Object.fromEntries(records.cycles.map((c) => [c.id, c.name]));
  const versions = item ? records.objectiveHistory.filter((h) => h.record.id === item.id) : [];
  const shown = versions.find((h) => String(h.record.version) === history)?.record || item;
  const keys = corp
    ? [
        'code',
        'title',
        'description',
        'cycleId',
        'priority',
        'category',
        ...(item?.category === 'Custom' ? ['customCategory'] : []),
        'ownerEmployeeId',
        'executiveId',
        'outcome',
        'unit',
        'baseline',
        'target',
        'startDate',
        'endDate',
        'weight',
      ]
    : [
        'code',
        'departmentId',
        'cycleId',
        'parentId',
        ...(!item?.parentId && has(user, 'CREATE_OPERATIONAL_OBJECTIVES') ? ['justification'] : []),
        'title',
        'description',
        'ownerEmployeeId',
        'method',
        'baseline',
        'target',
        'weight',
        'endDate',
      ];
  const title = corp ? 'Corporate Objectives' : 'Departmental Objectives';
  return (
    <section className="min-w-0 space-y-5 p-4 sm:p-6">
      <PageHeader
        title={item ? (editing ? (item.id ? 'Edit objective' : 'Create objective') : item.title) : title}
        description={
          corp
            ? 'Align corporate priorities with measurable departmental targets.'
            : 'Translate strategic priorities into departmental delivery targets.'
        }
        actions={
          item ? (
            <Button disabled={busy} variant="outline" onClick={() => open(null)}>
              Back to objectives
            </Button>
          ) : (
            canAct(user, kind, fresh, 'save') && <Button onClick={() => open(fresh, true)}>Create objective</Button>
          )
        }
      />
      {notice && <p role="status">{notice}</p>}
      {!item ? (
        <>
          {corp && (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
              {Object.entries({
                'Total strategic objectives': selected.length,
                'Active objectives': selected.filter((o) => o.status === 'ACTIVE').length,
                ...Object.fromEntries(
                  ['On track', 'At risk', 'Behind target'].map((h) => [h, selected.filter((o) => health(o) === h).length]),
                ),
                'Overall strategic achievement': percent(overall),
              }).map(([label, value]) => (
                <StatCard key={label} label={label} value={value} />
              ))}
            </div>
          )}
          <div className={panel}>
            <div className="flex flex-wrap gap-2">
              <Input
                className="sm:max-w-xs"
                aria-label="Search objectives"
                placeholder="Search title, code or owner"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              <Select label="Cycle filter" value={cycle} options={cycleOptions} placeholder="All cycles" onChange={filterCycle} />
              <Select
                label="Status filter"
                value={status}
                options={options(Object.values(transitions).map((t) => t[1]))}
                placeholder="All statuses"
                onChange={filterStatus}
              />
              {!corp && (
                <Select
                  label="Department filter"
                  value={dept}
                  options={departments}
                  placeholder="All departments"
                  onChange={filterDept}
                />
              )}
              <Button variant="outline" onClick={() => setTree(!tree)}>
                {tree ? 'Table view' : 'Hierarchy view'}
              </Button>
            </div>
            {!selected.length ? (
              <EmptyState title="No objectives match" description="Adjust the search or filters to see more objectives." />
            ) : tree ? (
              selected.map((o) => (
                <Branch key={o.id} records={records} objective={o}>
                  {corp &&
                    records.departmentalObjectives
                      .filter((d) => d.parentId === o.id)
                      .map((d) => <Branch key={d.id} records={records} objective={d} />)}
                </Branch>
              ))
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">{title}</caption>
                  <thead>
                    <tr>
                      {['Code', 'Objective', 'Cycle', 'Owner', 'Target', 'Achievement', 'Health', 'Status', 'Action'].map((h) => (
                        <th className="p-2" key={h}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {selected.map((o) => (
                      <tr className="border-t" key={o.id}>
                        {[
                          o.code,
                          o.title,
                          cycleOptions[o.cycleId],
                          people[o.ownerEmployeeId],
                          o.target + ' ' + o.unit,
                          percent(progress(o)),
                          health(o),
                        ].map((v, i) => (
                          <td className="p-2" key={i}>
                            {v || '—'}
                          </td>
                        ))}
                        <td>
                          <StatusBadge status={o.status} />
                        </td>
                        <td>
                          <Button variant="outline" onClick={() => open(o)}>
                            View
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : editing ? (
        <div className={panel}>
          <FormSection title="Objective details">
            {keys.map(field)}
            <FormField
              label="Supporting documents"
              htmlFor="documents"
              hint="Fictional files only. Combined limit 512 KB."
              error={errors.documents}
            >
              <Input
                type="file"
                id="documents"
                multiple
                disabled={busy}
                onChange={(e) => {
                  attach(Array.from(e.target.files));
                  e.target.value = '';
                }}
              />
              {item.documents.map((d, i) => (
                <Button
                  key={i}
                  variant="outline"
                  onClick={() =>
                    update(
                      'documents',
                      item.documents.filter((_, j) => j !== i),
                    )
                  }
                >
                  Remove {d.name}
                </Button>
              ))}
            </FormField>
          </FormSection>
          <StatusBadge status={item.status} />
          <div className="flex gap-2">
            {['save', 'submit'].map((a) => (
              <Button disabled={busy} key={a} onClick={() => run(a)}>
                {actions[a]}
              </Button>
            ))}
          </div>
        </div>
      ) : (
        <div className={panel}>
          <Select
            label="Historical version"
            value={history}
            onChange={setHistory}
            placeholder="Current version"
            options={Object.fromEntries(
              versions.map((h) => [h.record.version, 'Version ' + h.record.version + ' · ' + h.action]),
            )}
          />
          <StatusBadge status={shown.status} />
          <dl className="grid gap-4 sm:grid-cols-3">
            {Object.entries(names)
              .filter(([k]) => shown[k] !== '' && shown[k] != null)
              .map(([k, label]) => (
                <div key={k}>
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                  <dd>
                    {cycleOptions[shown[k]] ||
                      people[shown[k]] ||
                      departments[shown[k]] ||
                      (k === 'parentId'
                        ? records.objectiveHistory.find(
                            (h) => h.record.id === shown.parentId && h.record.version === shown.parentVersion,
                          )?.record.title || shown.parentId
                        : k.endsWith('Date')
                          ? formatDate(shown[k])
                          : shown[k])}
                  </dd>
                </div>
              ))}
          </dl>
          <Attachments docs={shown.documents} />
          <h2 className="font-semibold">Review history</h2>
          <ol>
            {versions.map((h) => (
              <li key={h.record.version}>
                Version {h.record.version} · {h.action} · {formatDate(h.date)} {h.comment}
              </li>
            ))}
          </ol>
          {!history && (
            <>
              {canAct(user, kind, item, 'approve') && (
                <FormField label="Review comments" htmlFor="review">
                  <textarea id="review" className={selectStyle} value={comment} onChange={(e) => setComment(e.target.value)} />
                </FormField>
              )}
              <div className="flex flex-wrap gap-2">
                {canAct(user, kind, item, 'save') && <Button onClick={() => open(item, true)}>Edit objective</Button>}
                {Object.keys(actions)
                  .filter((a) => a !== 'save' && canAct(user, kind, item, a))
                  .map((a) => (
                    <Button key={a} variant="outline" onClick={() => run(a)}>
                      {actions[a]}
                    </Button>
                  ))}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}

export function AlignedKpiAssignment({ user }) {
  const [records, refresh] = useState(() => service.snapshot()),
    [cycle, setCycle] = useState(''),
    [employee, setEmployee] = useState(''),
    [objective, setObjective] = useState(''),
    [kpi, setKpi] = useState(''),
    [message, report] = useState('');
  const departmentId = 'department-' + employees.find(([id]) => id === employee)?.[2]?.toLowerCase();
  const choices = service.objectivesForAssignment(cycle, departmentId);
  function save() {
    try {
      service.draftAlignedKpi(user, { employeeId: employee, cycleId: cycle, kpiDefinitionId: kpi, objectiveId: objective });
      refresh(service.snapshot());
      report('Employee KPI draft created.');
    } catch (e) {
      report(e.message);
    }
  }
  return (
    <section className="space-y-5 p-4 sm:p-6">
      <PageHeader title="KPI Assignment" description="Align employee KPIs with approved corporate or departmental objectives." />
      {has(user, 'MANAGE_KPI_ASSIGNMENTS') && (
        <div className={panel}>
          <FormSection title="Create aligned KPI draft">
            {[
              [
                'Performance cycle',
                cycle,
                Object.fromEntries(records.cycles.filter(approved).map((c) => [c.id, c.name])),
                (v) => {
                  setCycle(v);
                  setObjective('');
                },
              ],
              [
                'Employee',
                employee,
                people,
                (v) => {
                  setEmployee(v);
                  setKpi('');
                  setObjective('');
                },
              ],
              ['Approved objective', objective, Object.fromEntries(choices.map((o) => [o.id, o.title])), setObjective],
              ['KPI definition', kpi, Object.fromEntries(records.kpis.filter(k=>eligibleKpi(k,employees.find(([id])=>id===employee))).map((k) => [k.id, k.name])), setKpi],
            ].map(([label, value, opts, onChange]) => (
              <FormField key={label} htmlFor={label} label={label}>
                <Select id={label} label={label} value={value} options={opts} onChange={onChange} />
              </FormField>
            ))}
          </FormSection>
          <Button disabled={!employee || !cycle || !objective || !kpi} onClick={save}>
            Create KPI draft
          </Button>
          {message && <p role="status">{message}</p>}
        </div>
      )}
      <div className={panel}>
        <h2 className="font-semibold">Aligned employee KPIs</h2>
        <ul>{records.assignments.filter((a) => a.objectiveId).map((a) => assignmentLine(records, a))}</ul>
      </div>
    </section>
  );
}
