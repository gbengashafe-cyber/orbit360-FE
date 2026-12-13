import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  PageHeader,
  StatCard,
  FormField,
  FormSection,
  StatusBadge,
  DataPanel,
  TablePagination,
  formatDate,
} from '@/components/system';
import { performanceMockService as service } from '@/performance/mock-service';
import { appraisalService } from '@/api/appraisal.service';
import { people, approved } from '@/performance/objectives';
import {
  blankKpi,
  fields,
  sections,
  options,
  multi,
  numbers,
  relevant,
  formulas,
  formulaText,
  score,
  allowedKpi,
  departments,
} from '@/performance/kpi-library';

const selectClass = 'min-w-0 rounded-md border border-input bg-card px-3 py-2 text-sm';
const labels = {
  save: 'Save draft',
  submit: 'Submit for approval',
  approve: 'Approve',
  return: 'Return for correction',
  version: 'Create new version',
  deactivate: 'Deactivate',
  archive: 'Archive',
};
const columns = [
  'code',
  'name',
  'category',
  'departments',
  'roles',
  'unit',
  'direction',
  'frequency',
  'defaultWeight',
  'version',
  'status',
];
const statuses = ['ACTIVE', 'DRAFT', 'PENDING_APPROVAL', 'RETURNED', 'INACTIVE', 'ARCHIVED', 'SUPERSEDED', 'SCHEDULED'];
const normalizeKpiPayload = (draft, revision) => {
  const payload = { ...draft, expectedRecordVersion: revision };
  Object.keys(options).forEach((key) => {
    if (payload[key] === 'Select an option' || payload[key] === '') payload[key] = null;
  });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(payload.effectiveDate || '')) payload.effectiveDate = null;
  return payload;
};
function Sample({ definition }) {
  const [sample, setSample] = useState('');
  const result = score(definition, sample);
  return (
    <section className="space-y-3 rounded-lg border bg-card p-4">
      <h2 className="font-semibold">Scoring preview</h2>
      <p className="text-sm">{formulaText(definition)}</p>
      <FormField label="Sample actual result" htmlFor="sample">
        <Input id="sample" type="number" step="any" value={sample} onChange={(e) => setSample(e.target.value)} />
      </FormField>
      <p aria-live="polite">
        {result.value != null
          ? 'Expected score: ' + result.value.toFixed(Math.min(4, Math.max(0, Number(definition.precision) || 0))) + '%'
          : result.message}
      </p>
    </section>
  );
}
function Filter({ label, items, value, onChange }) {
  return (
    <select className={selectClass} aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{label}</option>
      {items.map((v) => (
        <option key={v} value={v}>
          {v.replaceAll('_', ' ')}
        </option>
      ))}
    </select>
  );
}
export default function KpiLibrary({ user }) {
  const context = service.snapshot();
  const [records, refresh] = useState(() => ({ ...context, kpis: [], kpiPublications: [] }));
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [draft, setDraft] = useState(null),
    [mode, setMode] = useState('list'),
    [errors, setErrors] = useState({}),
    [notice, message] = useState(''),
    [comment, setComment] = useState('');
  const [query, search] = useState(''),
    [dept, setDept] = useState(''),
    [status, setStatus] = useState(''),
    [category, setCategory] = useState(''),
    [page, setPage] = useState(1),
    [sort, setSort] = useState({ key: 'name', desc: false });
  async function load() {
    setLoading(true);
    setLoadError('');
    try {
      const response = await appraisalService.listKpiLibrary();
      const data = response.data || [];
      refresh((previous) => ({
        ...previous,
        kpis: data,
        kpiPublications: data.filter((item) => ['ACTIVE', 'SCHEDULED', 'INACTIVE', 'SUPERSEDED'].includes(item.status)),
      }));
    } catch (error) {
      setLoadError(error?.message || 'Could not load the KPI Library.');
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, []);
  const objectives = [...records.objectives, ...records.departmentalObjectives].filter(approved);
  const objectiveNames = Object.fromEntries(
    [...records.objectives, ...records.departmentalObjectives].map((o) => [o.id, o.title]),
  );
  function open(d, m) {
    setDraft(d);
    setMode(m);
    setErrors({});
    message('');
    setComment('');
  }
  async function run(action) {
    try {
      let response;
      if (action === 'version') response = await appraisalService.createKpiLibraryVersion(draft.id);
      else if (action === 'approve')
        response = await appraisalService.publishKpiLibraryVersion(draft.id, draft.versionId, draft.revision);
      else if (action === 'return')
        response = await appraisalService.returnKpiLibraryVersion(draft.id, draft.versionId, draft.revision, comment);
      else if (action === 'deactivate')
        response = await appraisalService.deactivateKpiLibraryVersion(draft.id, draft.versionId, draft.revision);
      else if (action === 'archive')
        response = await appraisalService.archiveKpiLibraryVersion(draft.id, draft.versionId, draft.revision);
      else {
        const payload = normalizeKpiPayload(draft, draft.revision);
        response = draft.id
          ? await appraisalService.updateKpiLibraryVersion(draft.id, draft.versionId, payload)
          : await appraisalService.createKpiLibraryDraft(payload);
        if (action === 'submit')
          response = await appraisalService.submitKpiLibraryVersion(
            response.data.id,
            response.data.versionId,
            response.data.revision,
          );
      }
      const next = response.data;
      await load();
      open(next, action === 'version' ? 'edit' : 'detail');
      message(`${action === 'approve' ? 'Published' : 'Saved'} ${next.name} · version ${next.version}`);
    } catch (e) {
      setErrors(e.errors || {});
      message(e.message);
      if (e.errors) setMode('edit');
    }
  }
  function display(k, v) {
    if (k === 'formula') return formulaText(draft);
    if (Array.isArray(v)) return v.join(', ') || 'All';
    if (['owner', 'validator', 'dataOwner'].includes(k)) return people[v] || '—';
    if (k === 'objectiveId') return objectiveNames[v] || 'Unlinked';
    if (k === 'effectiveDate') return v ? formatDate(v) : '—';
    return v === '' || v == null ? '—' : String(v);
  }
  function update(k, v) {
    setDraft((prev) => ({ ...prev, [k]: v, ...(k === 'direction' ? { formula: '' } : {}) }));
  }
  function field(k) {
    const value = draft[k];
    const label = fields[k];
    if (multi.includes(k))
      return (
        <fieldset key={k} className="space-y-1">
          <legend className="text-sm font-medium">{label}</legend>
          {k !== 'evidenceTypes' && <p className="text-xs text-muted-foreground">Leave empty to include all.</p>}
          <div className="flex flex-wrap gap-3">
            {options[k].map((v) => (
              <label key={v} className="inline-flex items-center gap-1 text-sm">
                <input
                  type="checkbox"
                  checked={value.includes(v)}
                  onChange={(e) => update(k, e.target.checked ? [...value, v] : value.filter((x) => x !== v))}
                />
                {v}
              </label>
            ))}
          </div>
          {errors[k] && <p role="alert">{errors[k]}</p>}
        </fieldset>
      );
    let choices = options[k]?.map((v) => [v, v]);
    if (['owner', 'validator', 'dataOwner'].includes(k)) choices = Object.entries(people);
    if (k === 'objectiveId') choices = objectives.map((o) => [o.id, o.title]);
    if (k === 'formula' && draft.direction === 'Approved custom formula') choices = formulas.map((v) => [v, v]);
    return (
      <FormField key={k} label={label} htmlFor={'kpi-' + k} error={errors[k]}>
        {choices ? (
          <select className={selectClass} id={'kpi-' + k} value={value} onChange={(e) => update(k, e.target.value)}>
            <option value="">{k === 'objectiveId' ? 'Unlinked' : 'Select an option'}</option>
            {choices.map(([id, v]) => (
              <option key={id} value={id}>
                {v}
              </option>
            ))}
          </select>
        ) : k === 'formula' ? (
          <Input id="kpi-formula" readOnly value={formulaText(draft)} />
        ) : ['description', 'purpose', 'instructions'].includes(k) ? (
          <textarea id={'kpi-' + k} className={selectClass} value={value} onChange={(e) => update(k, e.target.value)} />
        ) : (
          <Input
            id={'kpi-' + k}
            type={numbers.includes(k) ? 'number' : k === 'effectiveDate' ? 'date' : 'text'}
            step="any"
            value={value}
            onChange={(e) => update(k, e.target.value)}
          />
        )}
      </FormField>
    );
  }
  const rows = records.kpis
    .filter(
      (k) =>
        (!dept || !k.departments.length || k.departments.includes(dept)) &&
        (!category || k.category === category) &&
        (!status || k.status === status) &&
        [k.code, k.name, k.category, ...k.departments, ...k.roles].join(' ').toLowerCase().includes(query.trim().toLowerCase()),
    )
    .sort((a, b) => String(a[sort.key]).localeCompare(String(b[sort.key]), undefined, { numeric: true }) * (sort.desc ? -1 : 1));
  const pageSize = 5,
    shownPage = Math.min(page, Math.max(1, Math.ceil(rows.length / pageSize)));
  const total = (states) => new Set(records.kpis.filter((k) => !states || states.includes(k.status)).map((k) => k.id)).size;
  const cards = {
    'Total KPIs': total(),
    'Active KPIs': total(['ACTIVE']),
    'Draft KPIs': total(['DRAFT', 'RETURNED']),
    'Awaiting approval': total(['PENDING_APPROVAL']),
    'Archived KPIs': total(['ARCHIVED']),
  };
  const list = mode === 'list';
  const editable = mode === 'edit';
  const published = records.kpiPublications.filter((k) => k.id === draft?.id);
  return (
    <section className="min-w-0 space-y-5 p-4 sm:p-6">
      <PageHeader
        title={
          list
            ? 'KPI Library'
            : editable
              ? draft.id
                ? 'Edit KPI draft'
                : 'Create KPI'
              : mode === 'preview'
                ? 'Preview KPI'
                : draft.name
        }
        description={list ? 'Reusable KPI definitions, measurement standards and approved versions.' : draft.code || undefined}
        actions={
          list ? (
            allowedKpi(user, blankKpi(), 'save') && <Button onClick={() => open(blankKpi(), 'edit')}>Create KPI</Button>
          ) : (
            <Button variant="outline" onClick={() => open(null, 'list')}>
              Back to library
            </Button>
          )
        }
      />
      {notice && (
        <p role="status" className="rounded-md border bg-card p-3">
          {notice}
        </p>
      )}
      {loadError && (
        <p role="alert" className="rounded-md border border-status-danger bg-status-danger-bg p-3">
          {loadError}
        </p>
      )}
      {list ? (
        <>
          {loading ? (
            <DataPanel title="KPI definitions" isEmpty={false}>
              <p className="p-4 text-sm text-muted-foreground">Loading KPI definitions…</p>
            </DataPanel>
          ) : null}
          {!loading && (
            <>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
                {Object.entries(cards).map(([label, value]) => (
                  <StatCard key={label} label={label} value={value} />
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <Input
                  aria-label="Search KPIs"
                  placeholder="Search code, name or role"
                  className="sm:max-w-xs"
                  value={query}
                  onChange={(e) => {
                    search(e.target.value);
                    setPage(1);
                  }}
                />
                {[
                  [dept, setDept, departments, 'All departments'],
                  [category, setCategory, options.category, 'All categories'],
                  [status, setStatus, statuses, 'All statuses'],
                ].map(([v, set, items, label]) => (
                  <Filter
                    key={label}
                    label={label}
                    items={items}
                    value={v}
                    onChange={(x) => {
                      set(x);
                      setPage(1);
                    }}
                  />
                ))}
              </div>
              <DataPanel
                title="KPI definitions"
                count={rows.length}
                isEmpty={!rows.length}
                empty={{ title: 'No matching definitions', description: 'Try a different search or filter.' }}
                footer={<TablePagination page={shownPage} pageSize={pageSize} total={rows.length} onPageChange={setPage} />}
              >
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">KPI definitions by version</caption>
                  <thead>
                    <tr>
                      {columns.map((k) => (
                        <th
                          key={k}
                          aria-sort={sort.key === k ? (sort.desc ? 'descending' : 'ascending') : undefined}
                          className="p-2"
                        >
                          <button
                            onClick={() => {
                              setSort({ key: k, desc: k === sort.key && !sort.desc });
                              setPage(1);
                            }}
                          >
                            {fields[k] || k}
                            {sort.key === k ? (sort.desc ? ' ↓' : ' ↑') : ''}
                          </button>
                        </th>
                      ))}
                      <th className="p-2">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.slice((shownPage - 1) * pageSize, shownPage * pageSize).map((d) => (
                      <tr className="border-t" key={d.id + d.version}>
                        {columns.map((k) => (
                          <td className="p-2" key={k}>
                            {k === 'status' ? <StatusBadge status={d.status} /> : display(k, d[k])}
                          </td>
                        ))}
                        <td>
                          <Button variant="outline" onClick={() => open(d, 'detail')}>
                            View
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </DataPanel>
            </>
          )}
        </>
      ) : (
        <>
          <div className="flex items-center gap-3">
            <StatusBadge status={draft.status} />
            <span>Version {draft.version}</span>
          </div>
          {draft.reviewComment && <p className="rounded-md border p-3">Review comments · {draft.reviewComment}</p>}
          {Object.entries(sections).map(([title, keys]) => (
            <div className="rounded-lg border bg-card p-4 sm:p-6" key={title}>
              <FormSection title={title}>
                {keys
                  .filter((k) => relevant(k, draft))
                  .map((k) =>
                    editable ? (
                      field(k)
                    ) : (
                      <div key={k}>
                        <p className="text-xs text-muted-foreground">{fields[k]}</p>
                        <p>{display(k, draft[k])}</p>
                      </div>
                    ),
                  )}
              </FormSection>
            </div>
          ))}
          <Sample definition={draft} />
          {mode === 'preview' ? (
            <Button onClick={() => setMode('edit')}>Continue editing</Button>
          ) : editable ? (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setMode('preview')}>
                Preview KPI
              </Button>
              <Button variant="outline" onClick={() => run('save')}>
                Save draft
              </Button>
              <Button onClick={() => run('submit')}>Submit for approval</Button>
            </div>
          ) : (
            <>
              {published.length > 0 && (
                <p className="text-sm">Published versions · {published.map((k) => 'v' + k.version).join(', ')}</p>
              )}
              {allowedKpi(user, draft, 'return') && (
                <FormField label="Correction instructions" htmlFor="review-comment">
                  <textarea
                    className={selectClass}
                    id="review-comment"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                  />
                </FormField>
              )}
              <div className="flex flex-wrap gap-2">
                {allowedKpi(user, draft, 'save') && <Button onClick={() => setMode('edit')}>Edit draft</Button>}
                {allowedKpi(user, blankKpi(), 'save') && (
                  <Button
                    variant="outline"
                    onClick={() =>
                      open(
                        {
                          ...blankKpi(),
                          ...Object.fromEntries(Object.keys(fields).map((k) => [k, draft[k]])),
                          code: '',
                          name: draft.name + ' (copy)',
                        },
                        'edit',
                      )
                    }
                  >
                    Duplicate
                  </Button>
                )}
                {Object.keys(labels)
                  .filter((a) => a !== 'save' && allowedKpi(user, draft, a))
                  .map((a) => (
                    <Button variant="outline" key={a} onClick={() => run(a)}>
                      {labels[a]}
                    </Button>
                  ))}
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
