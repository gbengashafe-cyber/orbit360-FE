import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { EmptyState, FormField, PageHeader, StatCard, StatusBadge } from '@/components/system';
import { performanceMockService as service } from '@/performance/mock-service';
import { employees } from '@/performance/cycles';
import { departments, people } from '@/performance/objectives';
import { definition, matchesEmployee, permits, totalWeight } from '@/performance/kpi-templates';

const control = 'rounded-md border border-input bg-card px-3 py-2 text-sm';
const employeeDetails = (id) => {
  const row = employees.find(([employeeId]) => employeeId === id);
  if (!row) return null;
  return { id, branch: row[1], department: row[2], grade: row[3], title: row[4], category: row[5], manager: row[2] === 'Operations' ? 'Nora Bello' : 'Ife Cole' };
};

function ScorecardRows({ db, rows, onChange, editable = false }) {
  return <div className="overflow-x-auto rounded-lg border">
    <table className="w-full min-w-[900px] text-left text-sm"><caption className="sr-only">Employee scorecard KPIs</caption>
      <thead><tr>{['KPI', 'Objective', 'Method', 'Unit', 'Baseline', 'Target', 'Threshold', 'Stretch', 'Weight', 'Frequency', 'Evidence', 'Action'].map((title) => <th className="p-2" key={title}>{title}</th>)}</tr></thead>
      <tbody>{rows.map((row, index) => { const k = definition(db, row); const objective = [...db.objectives, ...db.departmentalObjectives].find((item) => item.id === row.objectiveId); return <tr className="border-t" key={row.key || row.id || index}>
        <td className="p-2 font-medium">{k?.name || 'Unavailable KPI'}<span className="block text-xs text-muted-foreground">v{k?.version}</span></td><td className="p-2">{objective?.title || 'Unlinked'}</td><td className="p-2">{k?.direction}</td><td className="p-2">{k?.unit || '—'}</td><td className="p-2">{k?.baseline ?? '—'}</td>
        {['target', 'threshold', 'stretch', 'weight'].map((field) => <td className="p-2" key={field}>{editable ? <Input className="w-20" type="number" step="any" value={row[field] ?? ''} onChange={(event) => onChange(index, field, event.target.value)} /> : `${row[field] ?? '—'}${field === 'weight' ? '%' : ''}`}</td>)}
        <td className="p-2">{k?.frequency || '—'}</td><td className="p-2">{k?.evidence === 'Yes' ? 'Required' : 'Optional'}</td><td className="p-2">{editable && <Button variant="outline" onClick={() => onChange(index, 'remove')}>Remove</Button>}</td>
      </tr>; })}</tbody>
    </table><p className="border-t p-3 font-semibold" aria-live="polite">Total weight · {totalWeight(rows)}%</p>
  </div>;
}

export default function KpiAssignment({ user }) {
  const [db, refresh] = useState(() => service.snapshot());
  const [mode, setMode] = useState('dashboard');
  const [step, setStep] = useState(1);
  const [cycleId, setCycleId] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [templateId, setTemplateId] = useState('');
  const [rows, setRows] = useState([]);
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('');
  const [bulk, setBulk] = useState([]);
  const [bulkDone, setBulkDone] = useState([]);
  const employee = employeeDetails(employeeId);
  const templates = db.kpiTemplates.filter((item) => item.status === 'ACTIVE');
  const start = () => { setMode('wizard'); setStep(1); setMessage(''); setCycleId(''); setEmployeeId(''); setTemplateId(''); setRows([]); };
  const selectEmployee = (id) => { setEmployeeId(id); setTemplateId(''); setRows([]); };
  const loadTemplate = (id) => { const template = templates.find((item) => item.id === id); setTemplateId(id); setRows(template ? structuredClone(template.rows) : []); };
  const updateRow = (index, field, value) => setRows((current) => field === 'remove' ? current.filter((_, rowIndex) => rowIndex !== index) : current.map((row, rowIndex) => rowIndex === index ? { ...row, [field]: value } : row));
  const submit = () => {
    try { service.assignTemplate(user, { id: templateId, version: templates.find((item) => item.id === templateId)?.version, employeeId, cycleId, selected: rows }); refresh(service.snapshot()); setMessage(`Scorecard assigned to ${people[employeeId]}.`); setMode('dashboard'); }
    catch (error) { setMessage(error.message); }
  };
  const prepareBulk = () => {
    const eligible = employees.filter((row) => !department || row[2] === department).filter((row) => !db.scorecards.some((card) => card.employeeId === row[0] && card.cycleId === cycleId));
    setBulk(eligible);
    setBulkDone([]);
  };
  const runBulk = () => { const results = bulk.map(([id]) => { try { service.assignTemplate(user, { id: templateId, version: templates.find((item) => item.id === templateId)?.version, employeeId: id, cycleId, selected: templates.find((item) => item.id === templateId)?.rows || [] }); return { id, ok: true }; } catch (error) { return { id, ok: false, error: error.message }; } }); setBulkDone(results); refresh(service.snapshot()); };
  const history = db.scorecards.filter((card) => card.employeeId === employeeId);
  const searchable = db.scorecards.filter((card) => (people[card.employeeId] || '').toLowerCase().includes(search.toLowerCase()) && (!department || employeeDetails(card.employeeId)?.department === department));
  if (!permits(user, 'assign')) return <EmptyState title="Assignment permission required" description="Your current role cannot assign employee KPIs." />;
  return <section className="min-w-0 space-y-5 p-4 sm:p-6">
    <PageHeader title={mode === 'wizard' ? 'Assign Employee KPIs' : mode === 'bulk' ? 'Bulk Assignment Preview' : 'KPI Assignment'} description="Create employee scorecards from approved KPI templates and library versions." actions={mode === 'dashboard' && <div className="flex gap-2"><Button onClick={start}>Start assignment</Button><Button variant="outline" onClick={() => { setMode('bulk'); setBulk([]); setBulkDone([]); }}>Bulk assignment</Button></div>} />
    {message && <p role="status" className="rounded-md border bg-card p-3">{message}</p>}
    {mode === 'dashboard' && <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">{Object.entries({ 'Eligible employees': employees.length, 'Employees with KPIs': new Set(db.scorecards.map((card) => card.employeeId)).size, 'Employees without KPIs': Math.max(0, employees.length - new Set(db.scorecards.map((card) => card.employeeId)).size), 'Draft scorecards': db.scorecards.filter((card) => card.status === 'DRAFT').length, 'Approved scorecards': db.scorecards.filter((card) => card.status === 'APPROVED' || card.status === 'ACTIVE').length }).map(([label, value]) => <StatCard key={label} label={label} value={value} />)}</div>
      <div className="flex flex-wrap gap-3"><Input aria-label="Search scorecards" placeholder="Search employee scorecards" value={search} onChange={(event) => setSearch(event.target.value)} /><select aria-label="Department filter" className={control} value={department} onChange={(event) => setDepartment(event.target.value)}><option value="">All departments</option>{Object.entries(departments).map(([id, name]) => <option key={id} value={name}>{name}</option>)}</select></div>
      {searchable.length ? <div className="overflow-x-auto rounded-lg border"><table className="w-full text-left text-sm"><caption className="sr-only">Employee scorecards</caption><thead><tr>{['Employee', 'Department', 'Cycle', 'Template', 'KPIs', 'Status', 'Actions'].map((title) => <th className="p-2" key={title}>{title}</th>)}</tr></thead><tbody>{searchable.map((card) => <tr className="border-t" key={card.id}><td className="p-2">{people[card.employeeId]}</td><td className="p-2">{employeeDetails(card.employeeId)?.department}</td><td className="p-2">{db.cycles.find((item) => item.id === card.cycleId)?.name}</td><td className="p-2">{card.templateName || 'Custom scorecard'}</td><td className="p-2">{card.assignmentIds.length}</td><td className="p-2"><StatusBadge status={card.status} /></td><td className="p-2"><Button variant="outline" onClick={() => { setEmployeeId(card.employeeId); setCycleId(card.cycleId); setMode('history'); }}>View scorecard</Button></td></tr>)}</tbody></table></div> : <EmptyState title="No assigned scorecards" description="Create an assignment to see it here." />}
    </>}
    {mode === 'wizard' && <div className="space-y-4 rounded-lg border bg-card p-4 sm:p-6"><p className="text-sm font-semibold">Step {step} of 6</p>
      {step === 1 && <FormField label="Performance cycle" htmlFor="assignment-cycle"><select id="assignment-cycle" className={control} value={cycleId} onChange={(event) => setCycleId(event.target.value)}><option value="">Select a cycle</option>{db.cycles.filter((item) => ['APPROVED', 'ACTIVE'].includes(item.status)).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></FormField>}
      {step === 2 && <><FormField label="Eligible employee" htmlFor="assignment-employee"><select id="assignment-employee" className={control} value={employeeId} onChange={(event) => selectEmployee(event.target.value)}><option value="">Select an employee</option>{employees.filter((row) => !db.scorecards.some((card) => card.employeeId === row[0] && card.cycleId === cycleId)).map((row) => <option key={row[0]} value={row[0]}>{people[row[0]]} · {row[2]}</option>)}</select></FormField>{employee && <dl className="grid gap-3 sm:grid-cols-3">{Object.entries({ Name: people[employee.id], 'Employee ID': employee.id, Department: employee.department, Branch: employee.branch, 'Grade level': employee.grade, 'Job title': employee.title, 'Reporting manager': employee.manager }).map(([label, value]) => <div key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd>{value}</dd></div>)}</dl>}</>}
      {step === 3 && <FormField label="Approved KPI template" htmlFor="assignment-template"><select id="assignment-template" className={control} value={templateId} onChange={(event) => loadTemplate(event.target.value)}><option value="">Select a template</option>{templates.filter((item) => matchesEmployee(item, employees.find((row) => row[0] === employeeId))).map((item) => <option key={item.id} value={item.id}>{item.name} · v{item.version}</option>)}</select></FormField>}
      {step === 4 && <ScorecardRows db={db} rows={rows} editable onChange={updateRow} />}
      {step === 5 && <><ScorecardRows db={db} rows={rows} /><p className="text-sm">Targets and weights are pinned to this assignment after submission.</p></>}
      {step === 6 && <><ScorecardRows db={db} rows={rows} /><p>Review the scorecard before confirming assignment for {people[employeeId]}.</p></>}
      <div className="flex flex-wrap gap-2">{step > 1 && <Button variant="outline" onClick={() => setStep(step - 1)}>Back</Button>}{step < 6 && <Button disabled={(step === 1 && !cycleId) || (step === 2 && !employeeId) || (step === 3 && !templateId) || (step === 4 && totalWeight(rows) !== 100)} onClick={() => setStep(step + 1)}>Continue</Button>}{step === 6 && <Button onClick={submit} disabled={totalWeight(rows) !== 100}>Save and submit</Button>}<Button variant="outline" onClick={() => { setCycleId(''); setMode('dashboard'); }}>Cancel</Button></div>
    </div>}
    {mode === 'bulk' && <div className="space-y-4 rounded-lg border bg-card p-4 sm:p-6"><div className="grid gap-3 sm:grid-cols-3"><FormField label="Performance cycle" htmlFor="bulk-cycle"><select id="bulk-cycle" className={control} value={cycleId} onChange={(event) => setCycleId(event.target.value)}><option value="">Select a cycle</option>{db.cycles.filter((item) => ['APPROVED', 'ACTIVE'].includes(item.status)).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></FormField><FormField label="Approved template" htmlFor="bulk-template"><select id="bulk-template" className={control} value={templateId} onChange={(event) => setTemplateId(event.target.value)}><option value="">Select a template</option>{templates.map((item) => <option key={item.id} value={item.id}>{item.name} · v{item.version}</option>)}</select></FormField><FormField label="Department" htmlFor="bulk-department"><select id="bulk-department" className={control} value={department} onChange={(event) => setDepartment(event.target.value)}><option value="">All departments</option>{Object.values(departments).map((item) => <option key={item}>{item}</option>)}</select></FormField></div><Button variant="outline" disabled={!cycleId || !templateId} onClick={prepareBulk}>Preview eligible employees</Button><p>{bulk.length} employees are eligible for this bulk assignment.</p><ul>{bulk.map(([id]) => <li key={id}>{people[id]} · {employeeDetails(id)?.department}</li>)}</ul>{bulkDone.length > 0 && <ul>{bulkDone.map((result) => <li key={result.id}>{people[result.id]} · {result.ok ? 'Assigned successfully' : `Failed · ${result.error}`}</li>)}</ul>}<div className="flex gap-2"><Button onClick={runBulk} disabled={!bulk.length || bulkDone.length > 0}>Confirm bulk assignment</Button><Button variant="outline" onClick={() => setMode('dashboard')}>Cancel</Button></div></div>}
    {mode === 'history' && <div className="space-y-4"><PageHeader title={`${people[employeeId]}'s scorecard history`} description="Previously assigned scorecards remain pinned to their original template and KPI versions." actions={<Button variant="outline" onClick={() => setMode('dashboard')}>Back</Button>} />{history.map((card) => <ScorecardRows key={card.id} db={db} rows={card.assignmentIds.map((id) => db.assignments.find((assignment) => assignment.id === id))} />)}<Button variant="outline" onClick={() => window.print()}>Print scorecard</Button></div>}
  </section>;
}
