import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableHeader, TableHead, TableBody, TableRow, TableCell } from '@/components/ui/table';
import { ConfirmDialog, StatCard, StatusBadge, formatDate, formatDateTime } from '@/components/system';
import { canDecideDisciplinaryReport } from './disciplinary-action.access';
import { disciplinaryService } from '@/api/disciplinary.service';
import { ReportDocument, ReportValues } from './CommitteeReport';

const pending = (row) => ['Pending Approval', 'Resubmitted'].includes(row.task.status);

const groups = {
  'Pending Approvals': pending,
  'Resubmitted Reports': (row) => row.task.status === 'Resubmitted',
  'Approved Reports': (row) => row.task.status === 'Approved',
  'Declined Reports': (row) => row.task.status === 'Declined',
  'Returned Reports': (row) => row.task.status === 'Returned for Edit',
  'Overdue Approvals': (row) => pending(row) && row.overdue,
};
const columns = [
  'Case Reference',
  'Employee Name',
  'Employee ID',
  'Department',
  'Misconduct Category',
  'Investigation Outcome',
  'Recommended DC Decision',
  'Submitted By',
  'Submission Date',
  'Report Version',
  'Days Awaiting Approval',
  'Status',
  'Action',
];
const statusCode = {
  'Pending Approval': 'PENDING_HR_APPROVAL',
  Resubmitted: 'RESUBMITTED',
  Approved: 'APPROVED',
  Declined: 'DECLINED',
  'Returned for Edit': 'RETURNED_FOR_EDIT',
};
function fields({ c, report }) {
  return [
    c.reference,
    c.employeeName,
    c.employeeId,
    c.department,
    c.category,
    report.outcome || 'See report',
    report.decisions,
    report.submittedBy,
  ];
}

function DecisionForm({ entry, action, user, onClose, onComplete }) {
  const [comment, setComment] = useState(''),
    [reason, setReason] = useState(''),
    [sections, setSections] = useState([]),
    [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function confirm() {
    try {
      if (action !== 'Approve' && !reason.trim()) throw new Error('Enter a reason to continue.');
      if (action === 'Return for Edit' && !sections.length) throw new Error('Select the sections requiring correction.');
      setBusy(true);
      await disciplinaryService.decideApproval(
        entry.c.id,
        { Approve: 'APPROVED', Decline: 'DECLINED', 'Return for Edit': 'RETURNED_FOR_EDIT' }[action],
        {
          reportVersionId: Number(entry.task.id),
          comments: comment.trim() || undefined,
          reason: reason.trim() || undefined,
          sections,
          instructions: sections.length ? reason.trim() : undefined,
        },
      );
      onComplete();
    } catch (e) {
      setError(e.response?.data?.message || e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <ConfirmDialog
      open
      onOpenChange={onClose}
      title={action + ' · ' + entry.c.reference + '?'}
      description={'Confirm your decision for report version ' + entry.report.version + '.'}
      confirmLabel={action}
      destructive={action === 'Decline'}
      loading={busy}
      onConfirm={confirm}
    >
      <div className="max-h-[55vh] space-y-4 overflow-y-auto">
        {action === 'Approve' && (
          <>
            <p>Approval Date · {formatDate(new Date())}</p>
            <p>Approver Name · {[user.firstName, user.lastName].filter(Boolean).join(' ') || user.email}</p>
            <h3 className="font-semibold">Committee decisions</h3>
            <ul>
              {entry.report.decisionRows.map((d, i) => (
                <li key={i}>
                  {d.decisionName} · {d.customDescription || d.description}
                </li>
              ))}
            </ul>
          </>
        )}
        {action === 'Return for Edit' && (
          <fieldset className="space-y-1">
            <legend>Sections Requiring Correction</legend>
            {entry.report.sections.map((s) => (
              <label key={s.title} className="flex gap-2">
                <input
                  type="checkbox"
                  checked={sections.includes(s.title)}
                  onChange={(e) => setSections(e.target.checked ? [...sections, s.title] : sections.filter((t) => t !== s.title))}
                />
                {s.title}
              </label>
            ))}
          </fieldset>
        )}
        {action !== 'Approve' && (
          <label>
            {action === 'Decline' ? 'Reason for Declining' : 'Mandatory Correction Instructions'}
            <Textarea required value={reason} onChange={(e) => setReason(e.target.value)} />
          </label>
        )}
        {action !== 'Decline' && (
          <label>
            {action === 'Approve' ? 'Approval Comments' : 'Additional Comments'} (optional)
            <Textarea value={comment} onChange={(e) => setComment(e.target.value)} />
          </label>
        )}
        {error && (
          <p role="alert" className="text-status-danger">
            {error}
          </p>
        )}
      </div>
    </ConfirmDialog>
  );
}

function Review({ entry, user, back, refresh }) {
  const [action, setAction] = useState(''),
    [message, setMessage] = useState('');
  const { c, report, task } = entry;
  const editable =
    pending(entry) &&
    ['PENDING_APPROVAL', 'RESUBMITTED'].includes(c.status) &&
    c.submittedReports.at(-1).version === task.version &&
    canDecideDisciplinaryReport(user) &&
    entry.submitterId !== user.id &&
    entry.initiatorId !== user.id;
  return (
    <div className="space-y-4">
      <Button variant="outline" onClick={back}>
        Back to approval queue
      </Button>
      <Card className="p-4">
        <details>
          <summary>Original disciplinary case · {c.reference}</summary>
          <ReportValues value={report.originalSubmission || c.form} />
        </details>
      </Card>
      <ReportDocument report={{ ...report, status: task.status }} />
      <Card className="space-y-3 p-5">
        <h2 className="text-section-title">Previous Report Versions</h2>
        {c.submittedReports
          .filter((r) => r.version < report.version)
          .map((r) => (
            <details key={r.version}>
              <summary>
                Version {r.version} · {formatDate(r.submittedAt)}
              </summary>
              <ReportDocument
                report={{ ...r, status: c.approvalTasks.find((t) => t.version === r.version)?.status || r.status }}
              />
            </details>
          ))}
        {report.version === 1 && <p>No earlier version.</p>}
        <h2 className="text-section-title">Approval comments</h2>
        {(c.approvalHistory || [])
          .filter((h) => h.version <= report.version)
          .map((h) => (
            <div className="border-l-2 pl-3" key={h.version}>
              <strong>
                Version {h.version} · {h.status}
              </strong>
              <p>
                {h.reviewer} · {formatDateTime(h.date)}
              </p>
              <p>{h.sections.join(', ')}</p>
              <p className="whitespace-pre-wrap">{[h.reason, h.comment].filter(Boolean).join('\n') || 'No comments recorded.'}</p>
            </div>
          ))}
        {!c.approvalHistory?.length && <p>No approval comments recorded.</p>}
      </Card>
      {editable ? (
        <div className="flex flex-wrap gap-2">
          {['Approve', 'Decline', 'Return for Edit'].map((a) => (
            <Button
              key={a}
              variant={a === 'Approve' ? 'default' : a === 'Decline' ? 'destructive' : 'outline'}
              onClick={() => setAction(a)}
            >
              {a}
            </Button>
          ))}
        </div>
      ) : (
        pending(entry) && <p>Review only. Approval requires a permitted HR Manager other than the submitter.</p>
      )}
      <p role="status">{message}</p>
      {action && (
        <DecisionForm
          entry={entry}
          user={user}
          action={action}
          onClose={() => setAction('')}
          onComplete={() => {
            setAction('');
            setMessage('Decision recorded.');
            refresh();
          }}
        />
      )}
    </div>
  );
}

export default function PendingApprovals({ user }) {
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState(''),
    [group, setGroup] = useState('Pending Approvals'),
    [department, setDepartment] = useState('');
  const [rows, setRows] = useState(null);
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState('');
  const [revision, reload] = useState(0);
  const taskId = params.get('task');
  useEffect(() => {
    let active = true;
    setRows(null);
    setDetail(null);
    setError('');
    async function load() {
      const records = await disciplinaryService.approvalQueue();
      const entries = records.map((record) => {
        const status =
          record.reportStatus === 'SUBMITTED'
            ? record.caseStatus === 'RESUBMITTED'
              ? 'Resubmitted'
              : 'Pending Approval'
            : { APPROVED: 'Approved', DECLINED: 'Declined', RETURNED_FOR_EDIT: 'Returned for Edit' }[record.reportStatus];
        return {
          ...record,
          c: { ...record, id: record.caseId, status: record.caseStatus },
          report: { submittedBy: record.submittedBy, decisions: record.decisions },
          task: { id: String(record.versionId), date: record.submittedAt, version: record.version, status },
          days: Math.max(
            0,
            Math.floor(
              ((record.reviewedAt ? Date.parse(record.reviewedAt) : Date.now()) - Date.parse(record.submittedAt)) / 86400000,
            ),
          ),
        };
      });
      if (!active) return;
      const entry = entries.find((item) => item.task.id === taskId);
      if (entry) {
        const workspace = await disciplinaryService.workspace(entry.caseId);
        if (!active) return;
        const versions = workspace.versions
          .filter((v) => v.report_status !== 'DRAFT')
          .map((v) => {
            const snapshot = v.snapshot_json;
            const row = entries.find((item) => item.versionId === v.id);
            return {
              reference: entry.reference,
              version: v.version,
              createdAt: row?.submittedAt,
              submittedAt: row?.submittedAt,
              status: row?.task.status,
              submittedBy: row?.submittedBy,
              originalSubmission: snapshot.allegations,
              decisionRows: snapshot.decisions || [],
              sections: Object.entries(snapshot).map(([title, data]) => ({
                title,
                data,
                populated: data != null && (!Array.isArray(data) || data.length > 0),
              })),
            };
          })
          .sort((a, b) => a.version - b.version);
        const report = versions.find((v) => v.version === entry.version);
        if (!report) throw new Error('Submitted report version unavailable.');
        setDetail({
          ...entry,
          report,
          c: {
            ...entry.c,
            submittedReports: versions,
            approvalTasks: entries.filter((r) => r.caseId === entry.caseId).map((r) => r.task),
            approvalHistory: workspace.approvals.map((a) => ({
              version: entries.find((r) => r.versionId === a.report_version_id)?.version,
              status: a.action,
              reviewer: a.approver_user_id,
              date: a.action_at,
              sections: a.correction_sections_json || [],
              reason: a.correction_instructions,
              comment: a.comments,
            })),
          },
        });
      }
      setRows(entries);
    }
    load().catch((e) => {
      if (active) setError(e.response?.data?.message || e.message);
    });
    return () => {
      active = false;
    };
  }, [taskId, revision]);
  if (error)
    return (
      <p role="alert">
        {error} <Button onClick={() => reload((n) => n + 1)}>Retry</Button>
      </p>
    );
  if (!rows) return <p role="status">Loading approval records…</p>;
  if (taskId)
    return detail?.task.id === taskId ? (
      <Review key={taskId} entry={detail} user={user} back={() => setParams({})} refresh={() => reload((n) => n + 1)} />
    ) : (
      <Button onClick={() => setParams({})}>Report unavailable · Back to queue</Button>
    );
  const visible = rows.filter(
    (row) =>
      (!group || groups[group](row)) &&
      (!department || row.c.department === department) &&
      fields(row).join(' ').toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Object.entries(groups).map(([label, test]) => (
          <StatCard
            key={label}
            label={label}
            value={rows.filter(test).length}
            hint={label === 'Overdue Approvals' ? 'Configured HR Manager Approval SLA' : undefined}
          />
        ))}
      </div>
      <Card className="space-y-4 p-4">
        <h2 className="text-section-title">Approval queue</h2>
        <div className="flex flex-wrap items-end gap-3">
          <label>
            Search reports
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Case, employee or decision" />
          </label>
          <label>
            Report filter
            <select className="block rounded-md border p-2" value={group} onChange={(e) => setGroup(e.target.value)}>
              <option value="">All reports</option>
              {Object.keys(groups).map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </label>
          <label>
            Department
            <select className="block rounded-md border p-2" value={department} onChange={(e) => setDepartment(e.target.value)}>
              <option value="">All departments</option>
              {[...new Set(rows.map((r) => r.c.department))].sort().map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              {columns.map((col) => (
                <TableHead key={col}>{col}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.map((r) => (
              <TableRow key={r.task.id}>
                {[...fields(r), formatDate(r.task.date), r.task.version, r.days].map((v, i) => (
                  <TableCell key={columns[i]}>{v}</TableCell>
                ))}
                <TableCell>
                  <StatusBadge status={statusCode[r.task.status]} label={r.task.status} />
                </TableCell>
                <TableCell>
                  <Button variant="outline" onClick={() => setParams({ task: r.task.id })}>
                    Review Report
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {!visible.length && <p role="status">No reports match these filters in your approval queue.</p>}
      </Card>
    </div>
  );
}
