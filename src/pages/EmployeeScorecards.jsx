import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { EmptyState, PageHeader, StatCard, StatusBadge, formatDate } from '@/components/system';
import { performanceMockService as service } from '@/performance/mock-service';
import { employees } from '@/performance/cycles';
import { people } from '@/performance/objectives';
import { score } from '@/performance/kpi-library';

const control = 'rounded-md border border-input bg-card px-3 py-2 text-sm';
const employeeInfo = (id) => {
  const row = employees.find(([employeeId]) => employeeId === id);
  return row
    ? {
        branch: row[1],
        department: row[2],
        grade: row[3],
        title: row[4],
        manager: row[2] === 'Operations' ? 'Nora Bello' : 'Ife Cole',
      }
    : {};
};
const scoreFor = (kpi, actual) => (actual == null ? null : (score(kpi, actual).value ?? null));

function ScorecardTable({ db, card, onSelect }) {
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full min-w-[1200px] text-left text-sm">
        <caption className="sr-only">Employee KPI scorecard</caption>
        <thead>
          <tr>
            {[
              'KPI',
              'Objective',
              'Unit',
              'Direction',
              'Weight',
              'Baseline',
              'Target',
              'Actual',
              'Validated',
              'Achievement %',
              'Weighted score',
              'Status',
              'Evidence',
              'Validation',
              'Last update',
              'Action',
            ].map((heading) => (
              <th className="p-2" key={heading}>
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {card.assignmentIds.map((id) => {
            const assignment = db.assignments.find((item) => item.id === id);
            const kpi = db.kpiPublications.find(
              (item) => item.id === assignment?.kpiDefinitionId && item.version === assignment?.kpiVersion,
            );
            const objective = [...db.objectives, ...db.departmentalObjectives].find(
              (item) => item.id === assignment?.objectiveId,
            );
            const achievements = db.achievements.filter((item) => item.assignmentId === id);
            const latest = achievements.at(-1);
            const validated = achievements.filter((item) => item.validationStatus === 'VALIDATED').at(-1);
            const validatedScore = scoreFor(kpi, validated?.achievedValue);
            return (
              <tr className="border-t" key={id}>
                <td className="p-2 font-medium">
                  {kpi?.name}
                  <span className="block text-xs text-muted-foreground">v{kpi?.version}</span>
                </td>
                <td className="p-2">{objective?.title || 'Unlinked'}</td>
                <td className="p-2">{kpi?.unit}</td>
                <td className="p-2">{kpi?.direction}</td>
                <td className="p-2">{assignment?.weight}%</td>
                <td className="p-2">{kpi?.baseline ?? '—'}</td>
                <td className="p-2">{assignment?.targetValue}</td>
                <td className="p-2">{latest?.achievedValue ?? 'Pending'}</td>
                <td className="p-2">{validated?.achievedValue ?? 'Pending'}</td>
                <td className="p-2">{validatedScore == null ? 'Provisional' : `${validatedScore}%`}</td>
                <td className="p-2">
                  {validatedScore == null ? '—' : `${((validatedScore * Number(assignment.weight || 0)) / 100).toFixed(2)}%`}
                </td>
                <td className="p-2">
                  <StatusBadge status={validated ? (validatedScore >= 100 ? 'ACHIEVED' : 'BELOW_TARGET') : 'PROVISIONAL'} />
                </td>
                <td className="p-2">{kpi?.evidence === 'Yes' ? 'Required' : 'Optional'}</td>
                <td className="p-2">{validated ? 'Validated' : latest ? 'Awaiting validation' : 'No submission'}</td>
                <td className="p-2">{latest?.achievementDate ? formatDate(latest.achievementDate) : '—'}</td>
                <td className="p-2">
                  <Button variant="outline" onClick={() => onSelect({ assignment, kpi, objective, achievements })}>
                    View KPI
                  </Button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function EmployeeScorecards({ user }) {
  const [db] = useState(() => service.snapshot());
  const employeeId = user?.employeeData?.id;
  const [selectedEmployee, setSelectedEmployee] = useState(employeeId || '');
  const [cycleId, setCycleId] = useState('');
  const [kpi, setKpi] = useState(null);
  const visibleCards = db.scorecards.filter(
    (card) =>
      (!selectedEmployee || card.employeeId === selectedEmployee) &&
      (!cycleId || card.cycleId === cycleId) &&
      card.status !== 'SUPERSEDED',
  );
  const card = visibleCards[0];
  const employee = card ? employeeInfo(card.employeeId) : employeeInfo(selectedEmployee);
  const assignments =
    card?.assignmentIds.map((id) => db.assignments.find((assignment) => assignment.id === id)).filter(Boolean) || [];
  const validated = assignments
    .map((assignment) =>
      db.achievements
        .filter((achievement) => achievement.assignmentId === assignment.id && achievement.validationStatus === 'VALIDATED')
        .at(-1),
    )
    .filter(Boolean);
  const latest = assignments
    .map((assignment) => db.achievements.filter((achievement) => achievement.assignmentId === assignment.id).at(-1))
    .filter(Boolean);
  const official = assignments.length
    ? assignments.reduce((sum, assignment) => {
        const result = db.achievements
          .filter((achievement) => achievement.assignmentId === assignment.id && achievement.validationStatus === 'VALIDATED')
          .at(-1);
        const kpiDefinition = db.kpiPublications.find(
          (item) => item.id === assignment.kpiDefinitionId && item.version === assignment.kpiVersion,
        );
        return sum + (result ? ((scoreFor(kpiDefinition, result.achievedValue) || 0) * Number(assignment.weight || 0)) / 100 : 0);
      }, 0)
    : 0;
  const provisional = assignments.length
    ? assignments.reduce((sum, assignment) => {
        const result = db.achievements.filter((achievement) => achievement.assignmentId === assignment.id).at(-1);
        const kpiDefinition = db.kpiPublications.find(
          (item) => item.id === assignment.kpiDefinitionId && item.version === assignment.kpiVersion,
        );
        return sum + (result ? ((scoreFor(kpiDefinition, result.achievedValue) || 0) * Number(assignment.weight || 0)) / 100 : 0);
      }, 0)
    : 0;
  if (!card)
    return (
      <section className="space-y-5 p-4 sm:p-6">
        <PageHeader
          title="Employee Performance Scorecard"
          description="Approved KPI assignments and validated achievements will appear here."
        />
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Employee"
            className={control}
            value={selectedEmployee}
            onChange={(event) => setSelectedEmployee(event.target.value)}
          >
            <option value="">Select employee</option>
            {employees.map(([id]) => (
              <option key={id} value={id}>
                {people[id]}
              </option>
            ))}
          </select>
          <select
            aria-label="Performance cycle"
            className={control}
            value={cycleId}
            onChange={(event) => setCycleId(event.target.value)}
          >
            <option value="">All cycles</option>
            {db.cycles.map((cycle) => (
              <option key={cycle.id} value={cycle.id}>
                {cycle.name}
              </option>
            ))}
          </select>
        </div>
        <EmptyState
          title="No approved scorecard found"
          description="Choose an employee and reporting cycle with an approved assignment."
        />
      </section>
    );
  return (
    <section className="min-w-0 space-y-5 p-4 sm:p-6">
      <PageHeader
        title={`${people[card.employeeId]}'s Performance Scorecard`}
        description="Official scores use validated achievements. Unvalidated submissions remain provisional."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => window.print()}>
              Print preview
            </Button>
            <Button variant="outline" title="Pending backend integration">
              Export · Pending
            </Button>
          </div>
        }
      />
      <div className="flex flex-wrap gap-2">
        <select
          aria-label="Reporting period"
          className={control}
          value={cycleId || card.cycleId}
          onChange={(event) => setCycleId(event.target.value)}
        >
          {db.cycles.map((cycle) => (
            <option key={cycle.id} value={cycle.id}>
              {cycle.reportingPeriod || cycle.name}
            </option>
          ))}
        </select>
        <StatusBadge status={card.approvalStatus || card.status} />
      </div>
      <section className="rounded-lg border bg-card p-4">
        <div className="flex flex-wrap gap-5">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-50 text-primary text-xl font-semibold">
            {people[card.employeeId]?.slice(0, 1)}
          </div>
          <dl className="grid flex-1 gap-3 sm:grid-cols-4">
            {Object.entries({
              Name: people[card.employeeId],
              'Employee ID': card.employeeId,
              'Job title': employee.title,
              Department: employee.department,
              Branch: employee.branch,
              Grade: employee.grade,
              'Reporting manager': employee.manager,
              Cycle: db.cycles.find((item) => item.id === card.cycleId)?.reportingPeriod,
              'Scorecard version': card.scorecardVersion || 1,
            }).map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd>{value || '—'}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {Object.entries({
          'Validated score': `${official.toFixed(1)}%`,
          'Provisional score': `${provisional.toFixed(1)}%`,
          'Assigned KPIs': assignments.length,
          'Achieved KPIs': validated.filter((result) => result && result.achievedValue != null).length,
          'Awaiting validation': latest.length - validated.length,
          'Data completeness': `${assignments.length ? Math.round((latest.length / assignments.length) * 100) : 0}%`,
        }).map(([label, value]) => (
          <StatCard key={label} label={label} value={value} />
        ))}
      </div>
      <ScorecardTable db={db} card={card} onSelect={setKpi} />
      {kpi && (
        <section className="space-y-4 rounded-lg border bg-card p-4">
          <PageHeader
            title={kpi.kpi.name}
            description="Approved KPI definition and reporting-period history."
            actions={
              <Button variant="outline" onClick={() => setKpi(null)}>
                Close detail
              </Button>
            }
          />
          <dl className="grid gap-3 sm:grid-cols-4">
            {Object.entries({
              Definition: kpi.kpi.description,
              Purpose: kpi.kpi.purpose,
              Target: kpi.assignment.targetValue,
              Direction: kpi.kpi.direction,
              Unit: kpi.kpi.unit,
              Frequency: kpi.kpi.frequency,
              'Evidence requirement': kpi.kpi.evidence,
              'Linked objective': kpi.objective?.title || 'Unlinked',
            }).map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd>{value || '—'}</dd>
              </div>
            ))}
          </dl>
          <h2 className="font-semibold">Reporting-period history</h2>
          <ul>
            {kpi.achievements.length ? (
              kpi.achievements.map((achievement) => (
                <li key={achievement.id}>
                  {formatDate(achievement.achievementDate)} · Submitted {achievement.achievedValue} ·{' '}
                  {achievement.validationStatus}
                </li>
              ))
            ) : (
              <li>No submissions yet.</li>
            )}
          </ul>
          <p className="text-sm">
            Manager comments and evidence are shown when attached to the shared achievement record. KPI target editing is
            unavailable from this scorecard.
          </p>
        </section>
      )}
    </section>
  );
}
