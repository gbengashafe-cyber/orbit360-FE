import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PageHeader, EmptyState, FormField, FormSection, StatusBadge, DataPanel } from '@/components/system';
import { performanceMockService as service } from '@/performance/mock-service';
import { employees, eligible } from '@/performance/cycles';
import { people } from '@/performance/objectives';
import {
  allowed,
  blankTemplate,
  definition,
  equalWeights,
  matchesEmployee,
  permits,
  rowFromKpi,
  templateLabels,
  templateScope,
  totalWeight,
  workflow,
} from '@/performance/kpi-templates';

const panel = 'space-y-4 rounded-lg border bg-card p-4 sm:p-6';
const control = 'min-w-0 rounded-md border border-input bg-card px-3 py-2 text-sm';
const actions = {
  save: 'Save draft',
  submit: 'Submit for approval',
  approve: 'Approve',
  activate: 'Activate',
  archive: 'Archive',
  version: 'Create new version',
};
const headings = [
  'KPI',
  'Unit',
  'Target',
  'Minimum threshold',
  'Stretch target',
  'Weight',
  'Frequency',
  'Evidence',
  'Requirement',
  'Customisable',
];
function Choices({ label, value, onChange, entries, empty }) {
  return (
    <label className="grid gap-1 text-sm">
      {label}
      <select aria-label={label} className={control} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{empty || 'Select an option'}</option>
        {entries.map(([id, name]) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}
function Scorecard({ db, rows, title, subtitle }) {
  return (
    <DataPanel
      title={title}
      isEmpty={!rows.length}
      empty={{ title: 'No KPIs selected', description: 'Select a library KPI to preview this scorecard.' }}
    >
      {subtitle && <p className="px-4 py-2 text-sm">{subtitle}</p>}
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{title}</caption>
        <thead>
          <tr>
            {headings.map((h) => (
              <th key={h} className="p-2">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const k = definition(db, r);
            return (
              <tr className="border-t" key={r.key}>
                {[
                  k.name + ' · v' + r.kpiVersion,
                  k.unit,
                  r.target,
                  r.threshold,
                  r.stretch,
                  r.weight + '%',
                  k.frequency,
                  k.evidence,
                  r.mandatory ? 'Mandatory' : 'Optional',
                  [r.customTarget && 'Target', r.customWeight && 'Weight'].filter(Boolean).join(', ') || 'Locked',
                ].map((v, i) => (
                  <td className="p-2" key={i}>
                    {v}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="px-4 py-2 text-sm font-semibold">Total weight · {totalWeight(rows)}%</p>
    </DataPanel>
  );
}
export function MyTemplateScorecards({ user }) {
  const db = service.snapshot();
  const employeeId = user?.employeeData?.id;
  const cards = db.scorecards.filter((c) => employeeId && c.employeeId === employeeId && c.templateId);
  return (
    <section className="min-w-0 space-y-5 p-4 sm:p-6">
      <PageHeader title="My Performance" description="Review the targets and weights on your assigned scorecards." />
      {cards.length ? (
        cards.map((c) => (
          <Scorecard
            key={c.id}
            db={db}
            rows={c.assignmentIds.map((id) => db.assignments.find((a) => a.id === id))}
            title={c.templateName}
            subtitle={db.cycles.find((cycle) => cycle.id === c.cycleId)?.name + ' · Template v' + c.templateVersion}
          />
        ))
      ) : (
        <EmptyState
          title="No assigned template scorecards"
          description="Your scorecard will appear here when a template is assigned to you."
        />
      )}
    </section>
  );
}
export default function KpiTemplates({ user }) {
  const [db, refresh] = useState(() => service.snapshot()),
    [mode, setMode] = useState('list'),
    [t, setT] = useState(null),
    [msg, report] = useState('');
  const [search, setSearch] = useState(''),
    [department, setDepartment] = useState(''),
    [status, setStatus] = useState(''),
    [library, setLibrary] = useState(''),
    [distribution, distribute] = useState(null);
  const [employee, chooseEmployee] = useState(''),
    [cycle, chooseCycle] = useState(''),
    [selected, select] = useState([]),
    [reason, setReason] = useState('');
  function open(next, view) {
    setT(structuredClone(next));
    setMode(view);
    report('');
    setLibrary('');
    distribute(null);
  }
  function change(key, value) {
    setT({ ...t, [key]: value });
    distribute(null);
  }
  function patch(index, key, value) {
    change(
      'rows',
      t.rows.map((r, i) => (i === index ? { ...r, [key]: value } : r)),
    );
  }
  function move(index, offset) {
    const rows = [...t.rows];
    [rows[index], rows[index + offset]] = [rows[index + offset], rows[index]];
    change('rows', rows);
  }
  function act(action) {
    try {
      const result = service.changeTemplate(user, action, t);
      refresh(service.snapshot());
      open(result, action === 'version' ? 'edit' : 'detail');
      report('Saved ' + result.name + ' · version ' + result.version);
    } catch (e) {
      report(e.message);
    }
  }
  function assign() {
    try {
      service.assignTemplate(user, { ...t, employeeId: employee, cycleId: cycle, selected, reason });
      refresh(service.snapshot());
      open(t, 'detail');
      report('Scorecard assigned to ' + people[employee] + '.');
    } catch (e) {
      report(e.message);
    }
  }
  const filtered = db.kpiTemplates.filter(
    (v) =>
      (!department || !v.departments.length || v.departments.includes(department)) &&
      (!status || v.status === status) &&
      [v.name, v.code, ...v.roles, ...v.grades].join(' ').toLowerCase().includes(search.trim().toLowerCase()),
  );
  const pairs = (values) => values.map((v) => [v, v]);
  const list = mode === 'list',
    edit = mode === 'edit',
    assigning = mode === 'assign';
  return (
    <section className="min-w-0 space-y-5 p-4 sm:p-6">
      <PageHeader
        title={
          list
            ? 'KPI Templates'
            : assigning
              ? 'Assign template'
              : mode === 'preview'
                ? 'Employee scorecard preview'
                : edit
                  ? t.id
                    ? 'Edit template'
                    : 'Create template'
                  : t.name
        }
        description={list ? 'Reusable employee scorecards built from approved KPI definitions.' : t.code || undefined}
        actions={
          list ? (
            permits(user, 'manage') && <Button onClick={() => open(blankTemplate(), 'edit')}>Create template</Button>
          ) : (
            <Button variant="outline" onClick={() => open(null, 'list')}>
              Back to templates
            </Button>
          )
        }
      />
      {msg && (
        <p role="status" className="rounded-md border bg-card p-3">
          {msg}
        </p>
      )}
      {list ? (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <Input
              aria-label="Search templates"
              className="sm:max-w-xs"
              placeholder="Search template name, code or role"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <Choices
              label="Department"
              empty="All departments"
              value={department}
              onChange={setDepartment}
              entries={pairs(templateScope.departments)}
            />
            <Choices
              label="Status"
              empty="All statuses"
              value={status}
              onChange={setStatus}
              entries={pairs(['DRAFT', 'SUBMITTED', 'APPROVED', 'ACTIVE', 'ARCHIVED'])}
            />
          </div>
          <DataPanel
            title="Scorecard templates"
            count={filtered.length}
            isEmpty={!filtered.length}
            empty={{ title: 'No matching templates', description: 'Try another search or filter.' }}
          >
            <table className="w-full text-left text-sm">
              <thead>
                <tr>
                  {[
                    'Template name',
                    'Code',
                    'Department',
                    'Job roles',
                    'Grades',
                    'KPIs',
                    'Total weight',
                    'Version',
                    'Status',
                    'Actions',
                  ].map((h) => (
                    <th key={h} className="p-2">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((v) => (
                  <tr className="border-t" key={v.id + v.version}>
                    {[
                      v.name,
                      v.code,
                      ...[v.departments, v.roles, v.grades].map((x) => x.join(', ') || 'All'),
                      v.rows.length,
                      totalWeight(v.rows) + '%',
                      v.version,
                    ].map((value, i) => (
                      <td key={i} className="p-2">
                        {value}
                      </td>
                    ))}
                    <td>
                      <StatusBadge status={v.status} />
                    </td>
                    <td>
                      <Button variant="outline" onClick={() => open(v, 'detail')}>
                        View template
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataPanel>
        </>
      ) : (
        <>
          <div className="flex gap-3">
            <StatusBadge status={t.status} />
            <span>Version {t.version}</span>
          </div>
          {edit ? (
            <>
              <div className={panel}>
                <FormSection title="Template details">
                  {Object.entries(templateLabels).map(([k, label]) => {
                    if (templateScope[k])
                      return (
                        <fieldset key={k}>
                          <legend className="text-sm font-medium">{label}</legend>
                          <p className="text-xs text-muted-foreground">Leave empty for all.</p>
                          <div className="flex flex-wrap gap-2">
                            {templateScope[k].map((v) => (
                              <label className="flex items-center gap-1 text-sm" key={v}>
                                <input
                                  type="checkbox"
                                  checked={t[k].includes(v)}
                                  onChange={(e) => change(k, e.target.checked ? [...t[k], v] : t[k].filter((x) => x !== v))}
                                />
                                {v}
                              </label>
                            ))}
                          </div>
                        </fieldset>
                      );
                    if (k === 'owner' || k === 'workflow')
                      return (
                        <Choices
                          key={k}
                          label={label}
                          value={t[k]}
                          entries={k === 'owner' ? Object.entries(people) : [[workflow, workflow]]}
                          onChange={(v) => change(k, v)}
                        />
                      );
                    return (
                      <FormField key={k} htmlFor={'template-' + k} label={label}>
                        {k === 'description' ? (
                          <textarea
                            id={'template-' + k}
                            className={control}
                            value={t[k]}
                            onChange={(e) => change(k, e.target.value)}
                          />
                        ) : (
                          <Input
                            id={'template-' + k}
                            type={k === 'effectiveDate' ? 'date' : 'text'}
                            value={t[k]}
                            onChange={(e) => change(k, e.target.value)}
                          />
                        )}
                      </FormField>
                    );
                  })}
                </FormSection>
              </div>
              <div className={panel}>
                <h2 className="font-semibold">KPI builder</h2>
                <Input
                  aria-label="Search approved KPIs"
                  placeholder="Search approved KPI name or code"
                  value={library}
                  onChange={(e) => setLibrary(e.target.value)}
                />
                <div className="flex flex-wrap gap-2">
                  {db.kpis
                    .filter((k) => k.status === 'ACTIVE' && (k.name + ' ' + k.code).toLowerCase().includes(library.toLowerCase()))
                    .map((k) => (
                      <Button
                        variant="outline"
                        key={k.id}
                        disabled={!permits(user, 'duplicate') && t.rows.some((r) => r.kpiDefinitionId === k.id)}
                        onClick={() => change('rows', [...t.rows, rowFromKpi(k)])}
                      >
                        Add {k.name}
                      </Button>
                    ))}
                </div>
                {t.rows.map((r, i) => {
                  const k = definition(db, r);
                  return (
                    <fieldset key={r.key} className="space-y-3 rounded-md border p-3">
                      <legend className="px-1 font-semibold">
                        {i + 1}. {k.name}
                      </legend>
                      <p className="text-sm">
                        {k.unit} · {k.frequency} · Evidence {k.evidence === 'Yes' ? 'required' : 'optional'} · Library v
                        {k.version}
                      </p>
                      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                        {[
                          ['target', 'Target'],
                          ['threshold', 'Minimum threshold'],
                          ['stretch', 'Stretch target'],
                          ['weight', 'Weight (%)'],
                        ].map(([key, label]) => (
                          <FormField label={label} htmlFor={r.key + key} key={key}>
                            <Input
                              type="number"
                              step="any"
                              id={r.key + key}
                              disabled={key === 'target' && k.customTarget !== 'Yes'}
                              value={r[key]}
                              onChange={(e) => patch(i, key, e.target.value)}
                            />
                          </FormField>
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-3">
                        {[
                          ['mandatory', 'Mandatory KPI'],
                          ['customTarget', 'Customisable target'],
                          ['customWeight', 'Customisable weight'],
                        ].map(([key, label]) => (
                          <label key={key}>
                            <input
                              type="checkbox"
                              checked={r[key]}
                              disabled={key === 'customTarget' && k.customTarget !== 'Yes'}
                              onChange={(e) => patch(i, key, e.target.checked)}
                            />{' '}
                            {label}
                          </label>
                        ))}
                      </div>
                      <div className="flex gap-2">
                        <Button variant="outline" disabled={!i} onClick={() => move(i, -1)}>
                          Move up
                        </Button>
                        <Button variant="outline" disabled={i === t.rows.length - 1} onClick={() => move(i, 1)}>
                          Move down
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() =>
                            change(
                              'rows',
                              t.rows.filter((x) => x.key !== r.key),
                            )
                          }
                        >
                          Remove
                        </Button>
                      </div>
                    </fieldset>
                  );
                })}
                {t.rows.length !== new Set(t.rows.map((r) => r.kpiDefinitionId)).size && (
                  <FormField label="Duplicate KPI exception reason" htmlFor="duplicate-reason">
                    <Input
                      id="duplicate-reason"
                      value={t.duplicateReason}
                      onChange={(e) => change('duplicateReason', e.target.value)}
                    />
                  </FormField>
                )}
                <p aria-live="polite">Total KPI weight · {totalWeight(t.rows)}%</p>
                <Button disabled={!t.rows.length} variant="outline" onClick={() => distribute(equalWeights(t.rows))}>
                  Preview equal weights
                </Button>
                {distribution && (
                  <div className="space-y-2">
                    <ul>
                      {distribution.map((r, i) => (
                        <li key={r.key}>
                          {definition(db, r).name} · {t.rows[i].weight}% → {r.weight}%
                        </li>
                      ))}
                    </ul>
                    <Button onClick={() => change('rows', distribution)}>Apply equal weights</Button>
                  </div>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => setMode('preview')}>
                  Preview scorecard
                </Button>
                <Button variant="outline" onClick={() => act('save')}>
                  Save draft
                </Button>
                <Button onClick={() => act('submit')}>Submit for approval</Button>
              </div>
            </>
          ) : assigning ? (
            <div className={panel}>
              <FormSection title="Assignment scope">
                <Choices
                  label="Employee"
                  value={employee}
                  onChange={(v) => {
                    chooseEmployee(v);
                    chooseCycle('');
                  }}
                  entries={employees.filter((e) => matchesEmployee(t, e)).map(([id]) => [id, people[id]])}
                />
                <Choices
                  label="Performance cycle"
                  value={cycle}
                  onChange={chooseCycle}
                  entries={db.cycles
                    .filter(
                      (c) =>
                        ['ACTIVE', 'APPROVED'].includes(c.status) &&
                        (!t.cycleTypes.length || t.cycleTypes.includes(c.type)) &&
                        eligible(c).includes(employee),
                    )
                    .map((c) => [c.id, c.name])}
                />
              </FormSection>
              {t.rows.map((r) => {
                const entry = selected.find((v) => v.key === r.key);
                return (
                  <fieldset key={r.key} className="space-y-2 border-t py-2">
                    <legend>{definition(db, r).name}</legend>
                    <label>
                      <input
                        type="checkbox"
                        checked={!!entry}
                        disabled={r.mandatory && !permits(user, 'exception')}
                        onChange={(e) =>
                          select(
                            e.target.checked
                              ? t.rows
                                  .filter((x) => x.key === r.key || selected.some((v) => v.key === x.key))
                                  .map((x) => selected.find((v) => v.key === x.key) || x)
                              : selected.filter((x) => x.key !== r.key),
                          )
                        }
                      />{' '}
                      Include {r.mandatory ? 'mandatory' : 'optional'} KPI
                    </label>
                    {entry && (
                      <div className="grid gap-2 sm:grid-cols-2">
                        {[
                          ['target', 'Target', r.customTarget],
                          ['weight', 'Weight (%)', r.customWeight],
                        ].map(([k, label, enabled]) => (
                          <FormField key={k} label={label} htmlFor={r.key + k}>
                            <Input
                              id={r.key + k}
                              type="number"
                              step="any"
                              disabled={!enabled}
                              value={entry[k]}
                              onChange={(e) =>
                                select(selected.map((x) => (x.key === entry.key ? { ...x, [k]: e.target.value } : x)))
                              }
                            />
                          </FormField>
                        ))}
                      </div>
                    )}
                  </fieldset>
                );
              })}
              {t.rows.some((r) => r.mandatory && !selected.some((x) => x.key === r.key)) && (
                <FormField label="Mandatory KPI exception reason" htmlFor="waiver">
                  <Input id="waiver" value={reason} onChange={(e) => setReason(e.target.value)} />
                </FormField>
              )}
              <Scorecard db={db} rows={selected} title="Employee scorecard preview" subtitle={people[employee]} />
              <Button disabled={!employee || !cycle} onClick={assign}>
                Confirm assignment
              </Button>
            </div>
          ) : (
            <>
              {mode === 'detail' && (
                <dl className="grid gap-3 rounded-lg border bg-card p-4 sm:grid-cols-3">
                  {Object.entries(templateLabels).map(([k, label]) => (
                    <div key={k}>
                      <dt className="text-xs text-muted-foreground">{label}</dt>
                      <dd>{Array.isArray(t[k]) ? t[k].join(', ') || 'All' : k === 'owner' ? people[t.owner] : t[k] || '—'}</dd>
                    </div>
                  ))}
                </dl>
              )}
              <Scorecard db={db} rows={t.rows} title="Employee scorecard preview" subtitle={t.name} />
              {mode === 'preview' ? (
                <Button onClick={() => setMode('edit')}>Continue editing</Button>
              ) : (
                <>
                  <div className="flex flex-wrap gap-2">
                    {allowed(user, t, 'save') && <Button onClick={() => setMode('edit')}>Edit draft</Button>}
                    {permits(user, 'manage') && (
                      <Button
                        variant="outline"
                        onClick={() =>
                          open(
                            { ...t, id: null, version: 1, revision: 0, status: 'DRAFT', name: t.name + ' (copy)', code: '' },
                            'edit',
                          )
                        }
                      >
                        Duplicate
                      </Button>
                    )}
                    {Object.keys(actions)
                      .filter((a) => a !== 'save' && allowed(user, t, a))
                      .map((a) => (
                        <Button key={a} variant="outline" onClick={() => act(a)}>
                          {actions[a]}
                        </Button>
                      ))}
                    {permits(user, 'assign') && t.status === 'ACTIVE' && (
                      <Button
                        onClick={() => {
                          select(structuredClone(t.rows));
                          chooseEmployee('');
                          chooseCycle('');
                          setReason('');
                          open(t, 'assign');
                        }}
                      >
                        Assign template
                      </Button>
                    )}
                  </div>
                  {permits(user, 'assign') &&
                    db.scorecards
                      .filter((c) => c.templateId === t.id && c.templateVersion === t.version)
                      .map((c) => (
                        <Scorecard
                          key={c.id}
                          db={db}
                          rows={c.assignmentIds.map((id) => db.assignments.find((a) => a.id === id))}
                          title={people[c.employeeId] + ' · assigned scorecard'}
                          subtitle={db.cycles.find((v) => v.id === c.cycleId)?.name}
                        />
                      ))}
                </>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
