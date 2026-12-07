import {names,fieldsFor} from './configuration';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandInput, CommandList, CommandEmpty, CommandItem } from '@/components/ui/command';
import { Table, TableHeader, TableHead, TableBody, TableRow, TableCell } from '@/components/ui/table';
import { FormSection, formatDate } from '@/components/system';
import { managementCases, investigationStages, saveDecisions } from './disciplinary-action.mock';
import {
  blankDecision,
  selectDecision,

  decisionDescriptions,
  effectiveDate,
  suspensionDays,
  putDecision,
  removeDecision,
} from './decision-config';
import { DISCIPLINARY_ROUTES as routes } from './disciplinary-action.routes';
import { disciplinaryService } from '@/api/disciplinary.service';

export function DecisionsTable({ rows = [], edit, remove }) {
  if (!rows.length) return <p>No committee decisions recorded.</p>;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          {[
            'Decision',
            'Description',
            'Related Allegation or Overall Case',
            'Additional Information',
            'Proposed Effective Date',
            ...(edit ? ['Action'] : []),
          ].map((k) => (
            <TableHead key={k}>{k}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.id}>
            <TableCell>
              {row.type}
              {row.type === 'Further Investigation' && <p>Unresolved matter</p>}
            </TableCell>
            <TableCell>
              {row.type === 'Others' ? row.custom : row.description}
              {Object.keys(row.fields).length > 0 && (
                <details>
                  <summary>Implementation details</summary>
                  <dl>
                    {Object.entries(row.fields).map(([k, v]) => (
                      <div key={k}>
                        <dt>{k}</dt>
                        <dd>{String(v) || '—'}</dd>
                      </div>
                    ))}
                  </dl>
                </details>
              )}
            </TableCell>
            <TableCell>{row.scope}</TableCell>
            <TableCell>{row.additional || '—'}</TableCell>
            <TableCell>{effectiveDate(row)}</TableCell>
            {edit && (
              <TableCell>
                <Button variant="link" onClick={() => edit(row)}>
                  Edit
                </Button>
                <Button variant="ghost" onClick={() => remove(row.id)}>
                  Remove
                </Button>
              </TableCell>
            )}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
function Editor({ c, user, role }) {
  const navigate = useNavigate();
  const [base, setBase] = useState(c),
    [rows, setRows] = useState(c.dcDecisions?.rows || []),
    [row, setRow] = useState(c.dcDecisions?.editor || blankDecision);
  const [open, setOpen] = useState(false),
    [preview, setPreview] = useState(false),
    [error, setError] = useState(''),
    [msg, setMsg] = useState('');
  const report = base.investigation;
  const dirtyEditor = Boolean(row.type || row.additional || row.scope !== 'Overall Case');
  const editing = rows.some((r) => r.id === row.id);
  function change(patch) {
    setRow({ ...row, ...patch });
    setError('');
    setMsg('');
  }
  function detail(k, v) {
    const fields = { ...row.fields, [k]: v };
    if (row.type === 'Suspension')
      fields['Duration in Days'] = suspensionDays(fields['Suspension Start Date'], fields['Suspension End Date']);
    change({ fields });
  }
  function add() {
    try {
      setRows(putDecision(rows, row, report));
      setRow(blankDecision());
      setError('');
      setMsg(editing ? 'Decision updated.' : 'Decision added.');
    } catch (e) {
      setError(e.message);
    }
  }
  function persist(ready) {
    try {
      const updated = saveDecisions(user, role, base, rows, dirtyEditor ? row : null, ready);
      setBase(updated);
      setError('');
      setMsg('Decision draft saved.');
      if (ready) navigate(routes.reportReview + '?case=' + encodeURIComponent(c.reference));
    } catch (e) {
      setError(e.message);
    }
  }
  const summary = {
    'Case Reference': c.reference,
    'Employee Name': c.employeeName,
    'Employee ID': c.employeeId,
    Department: c.department,
    'Misconduct Category': c.category,
    'Investigation Outcome': report['Overall Finding Outcome'],
    'Committee Conclusion': report['Committee Conclusion'],
    'DC Hearing Date': formatDate(c.hearingDate),
  };
  return (
    <Card className="space-y-5 p-5">
      <FormSection title="Case summary">
        {Object.entries(summary).map(([k, v]) => (
          <div key={k}>
            <p className="text-label text-muted-foreground">{k}</p>
            {v || '—'}
          </div>
        ))}
      </FormSection>
      {!preview && (
        <FormSection title={editing ? 'Edit committee decision' : 'Record committee decision'}>
          <div>
            <label id="decision-label">DC Decision *</label>
            <Popover open={open} onOpenChange={setOpen}>
              <PopoverTrigger asChild>
                <Button
                  role="combobox"
                  aria-expanded={open}
                  aria-labelledby="decision-label"
                  variant="secondary"
                  className="w-full justify-start"
                >
                  {row.type || 'Select a decision'}
                </Button>
              </PopoverTrigger>
              <PopoverContent>
                <Command>
                  <CommandInput placeholder="Search decisions" />
                  <CommandList>
                    <CommandEmpty>No matching decision</CommandEmpty>
                    {names('DC Decisions').map((t) => (
                      <CommandItem
                        key={t}
                        value={t}
                        onSelect={() => {
                          if (t !== row.type) setRow(selectDecision(row, t));
                          setOpen(false);
                          setError('');
                        }}
                      >
                        {t}
                      </CommandItem>
                    ))}
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>
          {row.type === 'Others' ? (
            <label>
              Custom Decision Description *<Textarea value={row.custom} onChange={(e) => change({ custom: e.target.value })} />
            </label>
          ) : (
            <label>
              Decision Description *
              <select
                className="block w-full rounded-md border p-2"
                disabled={!row.type}
                value={row.description}
                onChange={(e) =>
                  change({
                    description: e.target.value,
                    ...(row.type === 'Suspension'
                      ? {
                          fields: {
                            ...row.fields,
                            'Pay Status': e.target.value === decisionDescriptions.Suspension[0] ? 'With pay' : 'Without pay',
                          },
                        }
                      : {}),
                  })
                }
              >
                <option value="">Select description</option>
                {names('Decision Descriptions',row.type).map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          )}
          <label>
            Related allegation or overall case
            <select
              className="block w-full rounded-md border p-2"
              value={row.scope}
              onChange={(e) => change({ scope: e.target.value })}
            >
              <option>Overall Case</option>
              {report.allegations.map((a) => (
                <option key={a.reference} value={a.reference}>
                  {a.reference} · {a['Allegation Description']} · {a['Finding Outcome']}
                </option>
              ))}
            </select>
          </label>
          <label>
            Additional Information
            <Textarea value={row.additional} onChange={(e) => change({ additional: e.target.value })} />
          </label>
          {fieldsFor(row.type).map((k) => (
            <label key={k}>
              {k}
              {k === 'Warning Expiry Date' ? ' (optional)' : ' *'}
              <Input
                value={row.fields[k] ?? ''}
                readOnly={row.type==='Suspension' && ['Pay Status', 'Duration in Days'].includes(k)}
                type={/Date|Deadline/.test(k) ? 'date' : /Amount|Days/.test(k) ? 'number' : 'text'}
                min={/Amount/.test(k) ? 0 : undefined}
                onChange={(e) => detail(k, e.target.value)}
              />
            </label>
          ))}
          <Button onClick={add}>{editing ? 'Update Decision' : 'Add Decision'}</Button>
          {dirtyEditor && (
            <Button
              variant="ghost"
              onClick={() => {
                setRow(blankDecision());
                setError('');
              }}
            >
              Clear entry
            </Button>
          )}
        </FormSection>
      )}
      <h2 className="text-section-title">{preview ? 'DC decision preview' : 'Recorded decisions'}</h2>
      <DecisionsTable
        rows={rows}
        edit={
          preview
            ? null
            : (r) => {
                setRow(r);
                setError('');
              }
        }
        remove={(id) => {
          setRows(removeDecision(rows, id));
          if (row.id === id) setRow(blankDecision());
        }}
      />
      {error && (
        <p role="alert" className="text-status-danger">
          {error}
        </p>
      )}
      {msg && <p role="status">{msg}</p>}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => persist(false)}>
          Save as Draft
        </Button>
        <Button variant="secondary" onClick={() => setPreview(!preview)}>
          {preview ? 'Back to editing' : 'Preview DC Decisions'}
        </Button>
        <Button onClick={() => persist(true)}>Continue to Report Review</Button>
        <Button variant="ghost" onClick={() => navigate(routes.manage + '?case=' + encodeURIComponent(c.reference))}>
          Cancel
        </Button>
      </div>
    </Card>
  );
}
// eslint-disable-next-line no-unused-vars
function LegacyCommitteeDecisions({ user, role }) {
  const [params, setParams] = useSearchParams();
  const cases = managementCases(user, role).filter(
    (c) =>
      role === 'hr-officer' &&
      c.assignedHrOfficerEmail === user.email.toLowerCase() &&
      investigationStages.includes(c.status) &&
      c.investigation?.ready,
  );
  const selected = cases.find((c) => c.reference === params.get('case'));
  return (
    <section className="space-y-4">
      <label>
        Disciplinary case
        <select
          className="block rounded-md border p-2"
          value={selected?.reference || ''}
          onChange={(e) => setParams({ case: e.target.value })}
        >
          <option value="">Select case</option>
          {cases.map((c) => (
            <option key={c.id} value={c.reference}>
              {c.reference} · {c.employeeName}
            </option>
          ))}
        </select>
      </label>
      {selected ? (
        <Editor key={selected.id} c={selected} user={user} role={role} />
      ) : (
        <p>
          {cases.length
            ? 'Select a case to record committee decisions.'
            : 'Complete an investigation for an assigned case to record committee decisions.'}
        </p>
      )}
    </section>
  );
}

function parseConfigValue(value) {
  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch {
      return {};
    }
  }
  return value || {};
}

function LiveCommitteeDecisions() {
  const [params, setParams] = useSearchParams();
  const [cases, setCases] = useState([]), [workspace, setWorkspace] = useState(null), [options, setOptions] = useState([]);
  const [error, setError] = useState(''), [busy, setBusy] = useState(false), [message, setMessage] = useState('');
  const selectedId = params.get('case') || '';
  const selected = cases.find((item) => String(item.id) === selectedId);
  useEffect(() => {
    Promise.all([disciplinaryService.list({}), disciplinaryService.configurationOptions()])
      .then(([caseResponse, optionResponse]) => {
        setCases((caseResponse?.data || []).filter((item) => ['DC_HEARING_COMPLETED', 'REPORT_IN_DRAFT', 'RETURNED_FOR_EDIT'].includes(item.status)));
        setOptions((optionResponse || []).filter((item) => item.config_group === 'DC Decisions').map((item) => ({ code: item.config_key, ...parseConfigValue(item.config_value_json) })));
      })
      .catch((reason) => setError(reason?.message || 'Unable to load committee decision options.'));
  }, []);
  useEffect(() => {
    setWorkspace(null);
    if (selectedId) disciplinaryService.workspace(Number(selectedId)).then(setWorkspace).catch((reason) => setError(reason?.message || 'Unable to load the decision workspace.'));
  }, [selectedId]);
  const draft = workspace?.versions?.find((item) => item.report_status === 'DRAFT');
  const latestInvestigation = workspace?.investigations?.[0];
  const findings = (workspace?.findings || []).filter((item) => item.report_id === latestInvestigation?.id);
  const [decisions, setDecisions] = useState([]);
  useEffect(() => {
    const stored = parseConfigValue(draft?.snapshot_json)?.decisions || [];
    setDecisions((workspace?.allegations || []).map((allegation) => stored.find((item) => item.allegationId === allegation.id) || {
      allegationId: allegation.id, code: '', description: '', customDescription: '', additionalInformation: '', fields: {},
    }));
  }, [workspace, draft?.id, draft?.snapshot_json]);
  function update(index, patch) {
    setDecisions((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item));
    setMessage('');
  }
  async function save(andContinue = false) {
    setBusy(true); setError(''); setMessage('');
    try {
      const result = await disciplinaryService.saveDecisions(Number(selectedId), {
        recordVersion: Number(draft?.record_version || 0),
        decisions: decisions.map(({ allegationId, code, description, customDescription, additionalInformation, fields }) => ({
          allegationId, code, description: description || undefined, customDescription: customDescription || undefined,
          additionalInformation: additionalInformation || undefined, fields: fields || {},
        })),
      });
      setMessage('Committee decisions saved.');
      const refreshed = await disciplinaryService.workspace(Number(selectedId));
      setWorkspace(refreshed);
      if (andContinue) setParams({ case: selectedId });
      return result;
    } catch (reason) { setError(reason?.message || 'Unable to save committee decisions.'); }
    finally { setBusy(false); }
  }
  return <section className="space-y-4">
    {error && <p role="alert" className="text-status-danger">{error}</p>}
    <label>Disciplinary case<select className="block w-full rounded-md border bg-card p-2" value={selectedId} onChange={(event) => setParams(event.target.value ? { case: event.target.value } : {})}>
      <option value="">Select case</option>{cases.map((item) => <option key={item.id} value={item.id}>{item.case_reference} · {item.employee_name || item.employee_snapshot?.first_name}</option>)}
    </select></label>
    {selected && workspace && <Card className="space-y-5 p-5"><FormSection title="Case and investigation summary"><p>{selected.case_reference}</p><p>{findings.length} allegation finding(s) recorded.</p></FormSection>
      {!options.length ? <p role="alert">No active committee decision configuration is available for this company.</p> : decisions.map((decision, index) => {
        const finding = findings.find((item) => item.allegation_id === decision.allegationId), rule = options.find((item) => item.code === decision.code);
        return <div className="space-y-3 rounded-md border p-4" key={decision.allegationId}><p className="font-medium">{workspace.allegations?.find((item) => item.id === decision.allegationId)?.description || `Allegation ${index + 1}`}</p><p className="text-sm text-muted-foreground">Finding: {finding?.outcome || 'Not recorded'}</p>
          <label>Committee decision<select className="block w-full rounded-md border p-2" value={decision.code} onChange={(event) => update(index, { code: event.target.value, description: '' })}><option value="">Select decision</option>{options.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}</select></label>
          <label>Description<select className="block w-full rounded-md border p-2" value={decision.description} onChange={(event) => update(index, { description: event.target.value })} disabled={!rule}><option value="">Select description</option>{(rule?.descriptions || []).map((item) => <option key={item}>{item}</option>)}</select></label>
        </div>;
      })}
      {message && <p role="status">{message}</p>}<div className="flex flex-wrap gap-2"><Button disabled={busy || !options.length || decisions.some((item) => !item.code || !item.description)} onClick={() => save(false)}>{busy ? 'Saving…' : 'Save decisions'}</Button><Button variant="outline" disabled={busy || !options.length || decisions.some((item) => !item.code || !item.description)} onClick={() => save(true)}>Save and continue to report</Button></div>
    </Card>}
    {!selected && <p>Select a completed hearing case to record committee decisions.</p>}
  </section>;
}

export default LiveCommitteeDecisions;
