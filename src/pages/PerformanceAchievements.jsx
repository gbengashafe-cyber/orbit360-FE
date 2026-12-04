import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { EmptyState, FormField, PageHeader, StatCard, StatusBadge, formatDate } from '@/components/system';
import { performanceMockService as service } from '@/performance/mock-service';
import { employees } from '@/performance/cycles';
import { people } from '@/performance/objectives';
import { score } from '@/performance/kpi-library';
import { achievementStatus, blankAchievement, hasAchievementGrant } from '@/performance/achievement-submissions';

const control = 'rounded-md border border-input bg-card px-3 py-2 text-sm';
const info = (id) => {
  const row = employees.find(([employeeId]) => employeeId === id);
  return row ? { branch: row[1], department: row[2], grade: row[3], title: row[4] } : {};
};
export default function PerformanceAchievements({ user }) {
  const [db, refresh] = useState(() => service.snapshot());
  const employeeId = user?.employeeData?.id || 'employee-demo-1';
  const [selected, setSelected] = useState(null);
  const [draft, setDraft] = useState(null);
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState({});
  const [cycleId, setCycleId] = useState('');
  const assignments = db.assignments.filter(
    (assignment) => assignment.employeeId === employeeId && assignment.status === 'APPROVED',
  );
  const cycles = db.cycles.filter((cycle) => assignments.some((assignment) => assignment.cycleId === cycle.id));
  const activeCycle = cycleId || cycles[0]?.id;
  const cycle = db.cycles.find((item) => item.id === activeCycle);
  const start = (assignment) => {
    const kpi = db.kpiPublications.find(
      (item) => item.id === assignment.kpiDefinitionId && item.version === assignment.kpiVersion,
    );
    setDraft({
      ...blankAchievement(assignment, activeCycle),
      employeeId,
      reportingPeriod: cycle?.reportingPeriod || 'Current period',
      direction: kpi?.direction,
      unit: kpi?.unit,
      target: assignment.targetValue,
    });
    setSelected(assignment);
    setMessage('');
    setErrors({});
  };
  const update = (key, value) => setDraft((current) => ({ ...current, [key]: value }));
  const save = (action) => {
    try {
      service.changeAchievement(user, action, draft);
      refresh(service.snapshot());
      setMessage(action === 'save' ? 'Draft saved.' : 'Achievement submitted for manager validation.');
      setDraft(null);
      setSelected(null);
    } catch (error) {
      setErrors(error.errors || {});
      setMessage(error.message);
    }
  };
  const attach = (files) =>
    update('evidence', [
      ...(draft.evidence || []),
      ...files.map((file) => ({ name: file.name, size: file.size, uploadedAt: new Date().toISOString(), description: '' })),
    ]);
  if (!hasAchievementGrant(user, 'view') && !hasAchievementGrant(user, 'submit'))
    return (
      <EmptyState
        title="Performance submission access required"
        description="Your role cannot submit performance achievements."
      />
    );
  if (draft) {
    const kpi = db.kpiPublications.find((item) => item.id === selected.kpiDefinitionId && item.version === selected.kpiVersion);
    const result = score(kpi, draft.actualValue);
    return (
      <section className="space-y-5 p-4 sm:p-6">
        <PageHeader
          title="Submit Performance Achievement"
          description={`${kpi?.name} · Approved target ${selected.targetValue} ${kpi?.unit}`}
          actions={
            <Button variant="outline" onClick={() => setDraft(null)}>
              Back to submissions
            </Button>
          }
        />
        <section className="rounded-lg border bg-card p-4">
          <dl className="grid gap-3 sm:grid-cols-4">
            {Object.entries({
              Employee: people[employeeId],
              'Employee ID': employeeId,
              Department: info(employeeId).department,
              Branch: info(employeeId).branch,
              'Performance cycle': cycle?.name,
              'Reporting period': draft.reportingPeriod,
              Target: `${selected.targetValue} ${kpi?.unit}`,
              'Measurement unit': kpi?.unit,
            }).map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd>{value || '—'}</dd>
              </div>
            ))}
          </dl>
        </section>
        <div className="grid gap-4 rounded-lg border bg-card p-4 sm:grid-cols-2">
          <FormField label="Actual achievement" htmlFor="actual" error={errors.actualValue}>
            <Input
              id="actual"
              type="number"
              step="any"
              value={draft.actualValue}
              onChange={(event) => update('actualValue', event.target.value)}
            />
          </FormField>
          <FormField label="Achievement date or period" htmlFor="achievement-date" error={errors.achievementDate}>
            <Input
              id="achievement-date"
              type="date"
              value={draft.achievementDate}
              onChange={(event) => update('achievementDate', event.target.value)}
            />
          </FormField>
          <FormField label="Data source" htmlFor="data-source">
            <Input id="data-source" value={draft.dataSource} onChange={(event) => update('dataSource', event.target.value)} />
          </FormField>
          {[
            ['employeeExplanation', 'Employee explanation'],
            ['accomplishments', 'Achievements and accomplishments'],
            ['challenges', 'Challenges encountered'],
            ['correctiveActions', 'Corrective actions taken'],
            ['additionalComments', 'Additional comments'],
          ].map(([key, label]) => (
            <FormField key={key} label={label} htmlFor={key}>
              <textarea id={key} className={control} value={draft[key]} onChange={(event) => update(key, event.target.value)} />
            </FormField>
          ))}
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={draft.late} onChange={(event) => update('late', event.target.checked)} />
            Late submission
          </label>
          {draft.late && (
            <FormField label="Late submission explanation" htmlFor="late-explanation" error={errors.lateExplanation}>
              <Input
                id="late-explanation"
                value={draft.lateExplanation}
                onChange={(event) => update('lateExplanation', event.target.value)}
              />
            </FormField>
          )}
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={draft.exceptional}
              onChange={(event) => update('exceptional', event.target.checked)}
            />
            Exceptional result
          </label>
          {draft.exceptional && (
            <FormField label="Exceptional result explanation" htmlFor="exception-explanation" error={errors.exceptionExplanation}>
              <Input
                id="exception-explanation"
                value={draft.exceptionExplanation}
                onChange={(event) => update('exceptionExplanation', event.target.value)}
              />
            </FormField>
          )}
          <FormField
            label="Supporting evidence"
            htmlFor="evidence"
            hint="Simulated local evidence handling. File restrictions will be enforced by the backend."
          >
            <Input
              id="evidence"
              type="file"
              multiple
              onChange={(event) => {
                attach(Array.from(event.target.files));
                event.target.value = '';
              }}
            />
            {draft.evidence.map((file) => (
              <p key={file.name} className="text-sm">
                {file.name} · {Math.ceil(file.size / 1024)} KB · {formatDate(file.uploadedAt)}
              </p>
            ))}
            {errors.evidence && <p role="alert">{errors.evidence}</p>}
          </FormField>
          <FormField label="Approved evidence link" htmlFor="evidence-link">
            <Input
              id="evidence-link"
              placeholder="https://approved-source.example/document"
              value={draft.approvedLinks?.[0] || ''}
              onChange={(event) => update('approvedLinks', [event.target.value])}
            />
          </FormField>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p aria-live="polite">
            Provisional achievement score · {result.value == null ? result.message : `${result.value}%`} · Weighted contribution ·{' '}
            {result.value == null ? '—' : `${((result.value * Number(selected.weight || 0)) / 100).toFixed(2)}%`}
          </p>
          <div className="mt-3 flex gap-2">
            <Button variant="outline" onClick={() => save('save')}>
              Save draft
            </Button>
            <Button onClick={() => save('submit')}>Submit for validation</Button>
          </div>
        </div>
      </section>
    );
  }
  return (
    <section className="min-w-0 space-y-5 p-4 sm:p-6">
      <PageHeader title="Performance Achievements" description="Record actual results against your approved KPI assignments." />
      <div className="flex flex-wrap gap-2">
        <select
          aria-label="Performance cycle"
          className={control}
          value={activeCycle || ''}
          onChange={(event) => setCycleId(event.target.value)}
        >
          <option value="">Select cycle</option>
          {cycles.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
        {message && (
          <p role="status" className="rounded-md border bg-card p-2">
            {message}
          </p>
        )}
      </div>
      <section className="rounded-lg border bg-card p-4">
        <h2 className="mb-3 font-semibold">{people[employeeId]} · assigned KPIs</h2>
        {assignments.length ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {assignments.map((assignment) => {
              const kpi = db.kpiPublications.find(
                (item) => item.id === assignment.kpiDefinitionId && item.version === assignment.kpiVersion,
              );
              const submission = db.achievements.filter((item) => item.assignmentId === assignment.id).at(-1);
              return (
                <article className="rounded-md border p-3" key={assignment.id}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-semibold">{kpi?.name}</h3>
                      <p className="text-sm">
                        Target {assignment.targetValue} {kpi?.unit} · {kpi?.frequency}
                      </p>
                      <p className="text-sm">Previous achievement · {submission?.achievedValue ?? 'None'}</p>
                    </div>
                    <StatusBadge status={achievementStatus(submission || {})} />
                  </div>
                  <p className="mt-2 text-sm">
                    Reporting deadline · {cycle?.endDate ? formatDate(cycle.endDate) : '—'} · Evidence{' '}
                    {kpi?.evidence === 'Yes' ? 'required' : 'optional'}
                  </p>
                  <Button className="mt-3" variant="outline" disabled={submission?.submissionStatus === 'SUBMITTED' || submission?.validationStatus === 'VALIDATED'} onClick={() => start(assignment)}>
                    {submission?.submissionStatus === 'RETURNED' ? 'Resubmit' : submission?.submissionStatus === 'SUBMITTED' ? 'Awaiting review' : submission ? 'Edit draft' : 'Submit achievement'}
                  </Button>
                </article>
              );
            })}
          </div>
        ) : (
          <EmptyState title="No active KPI assignments" description="Approved KPI assignments will appear here." />
        )}
      </section>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Object.entries({
          'Assigned KPIs': assignments.length,
          Submitted: db.achievements.filter((item) => item.employeeId === employeeId && item.submissionStatus === 'SUBMITTED')
            .length,
          Validated: db.achievements.filter((item) => item.employeeId === employeeId && item.validationStatus === 'VALIDATED')
            .length,
          'Awaiting validation': db.achievements.filter(
            (item) => item.employeeId === employeeId && item.validationStatus === 'PENDING',
          ).length,
        }).map(([label, value]) => (
          <StatCard key={label} label={label} value={value} />
        ))}
      </div>
    </section>
  );
}
