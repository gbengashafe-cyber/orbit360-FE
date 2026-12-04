import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card } from '@/components/ui/card';
import { ConfirmDialog, formatDate, formatDateTime } from '@/components/system';
import { investigationStages, managementCases, persistCommitteeReport, reviewReport } from './disciplinary-action.mock';
import { attestation, approvalBranches } from './committee-report';
import { DISCIPLINARY_ROUTES as routes } from './disciplinary-action.routes';

function sourceLink(c, target) {
  const page = routes[target] || routes.investigation;
  return page + '?case=' + encodeURIComponent(c.reference) + (routes[target] ? '' : '&section=' + encodeURIComponent(target));
}

export function ReportValues({ value }) {
  if (value == null || value === '') return null;
  if (Array.isArray(value))
    return (
      <ul className="space-y-3">
        {value.map((v, i) => (
          <li className="border-l-2 pl-3" key={i}>
            <ReportValues value={v} />
          </li>
        ))}
      </ul>
    );
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return <span>{formatDate(value)}</span>;
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value) && Number.isFinite(Date.parse(value)))
    return <span>{formatDateTime(value)}</span>;
  if (typeof value !== 'object') return <span className="whitespace-pre-wrap break-words">{String(value)}</span>;
  return (
    <dl className="grid gap-2">
      {Object.entries(value)
        .filter(([k, v]) => k !== 'id' && v != null && v !== '' && (typeof v !== 'object' || Object.keys(v).length))
        .map(([k, v]) => (
          <div key={k}>
            <dt className="text-xs font-medium text-muted-foreground">{k.replace(/([a-z])([A-Z])/g, '$1 $2')}</dt>
            <dd>
              <ReportValues value={v} />
            </dd>
          </div>
        ))}
    </dl>
  );
}

export function ReportDocument({ report, flagged = [] }) {
  return (
    <article className="space-y-5 rounded-lg border bg-card p-5 text-sm sm:p-8">
      <header className="border-b pb-4">
        <h2 className="text-xl font-semibold">Disciplinary Committee Report</h2>
        <p>
          {report.reference} · Version {report.version} · {report.status || 'Draft'}
        </p>
        <p>Created {formatDateTime(report.createdAt)}</p>
      </header>
      {report.sections.map((s, i) => (
        <section
          key={s.title}
          className={
            flagged.includes(s.title)
              ? 'space-y-2 rounded-md border border-status-pending-line bg-status-pending-bg p-4'
              : 'space-y-2 border-b pb-4'
          }
        >
          <h3 className="font-semibold">
            {i + 1}. {s.title}
            {flagged.includes(s.title) && ' · Correction requested'}
          </h3>
          {s.populated ? <ReportValues value={s.data} /> : <p className="text-muted-foreground">None recorded.</p>}
        </section>
      ))}
      {report.correctionSummary && (
        <section>
          <h3 className="font-semibold">Summary of Corrections Made</h3>
          <p className="whitespace-pre-wrap">{report.correctionSummary}</p>
        </section>
      )}
      {report.submittedAt && (
        <footer>
          {report.attestation}
          <p>
            {report.submittedBy} · {formatDateTime(report.submittedAt)}
          </p>
        </footer>
      )}
    </article>
  );
}

function Comparison({ previous, revised, requested }) {
  const sections = revised.sections.filter((s) => {
    const old = previous.sections.find((item) => item.title === s.title);
    return (
      requested.includes(s.title) || (s.title !== 'Report Identification' && JSON.stringify(old?.data) !== JSON.stringify(s.data))
    );
  });
  return (
    <Card className="space-y-4 p-5">
      <h2 className="text-section-title">Version comparison</h2>
      {sections.map((s) => {
        const before = previous.sections.find((item) => item.title === s.title);
        return (
          <div key={s.title} className="space-y-2 border-t pt-3">
            <h3 className="font-semibold">
              {s.title} · {JSON.stringify(before?.data) === JSON.stringify(s.data) ? 'Unchanged' : 'Changed'}
            </h3>
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                [previous.version, before],
                [revised.version, s],
              ].map(([version, section]) => (
                <div key={version}>
                  <p className="mb-1 text-label">
                    Version {version} · {version === previous.version ? 'Submitted' : 'Working copy'}
                  </p>
                  {section?.populated ? <ReportValues value={section.data} /> : <p>None recorded.</p>}
                </div>
              ))}
            </div>
          </div>
        );
      })}
      {!sections.length && <p>No report content has changed.</p>}
    </Card>
  );
}

function Workspace({ initial, user, role }) {
  const [c, setCase] = useState(initial),
    [createdAt] = useState(() => new Date().toISOString());
  const [confirmed, setConfirmed] = useState(false),
    [modal, setModal] = useState(false),
    [preview, setPreview] = useState(false),
    [message, setMessage] = useState('');
  const [summary, setSummary] = useState(initial.reportDraft?.correctionSummary || '');
  const returned = c.status === 'RETURNED_FOR_EDIT';
  const review = returned ? c.approvalHistory?.at(-1) : null;
  const requested = review?.sections || [];
  const locked = !investigationStages.includes(c.status);
  const latest = c.submittedReports?.at(-1);
  const report =
    locked && latest
      ? { ...latest, status: c.approvalTasks?.find((t) => t.version === latest.version)?.status || latest.status }
      : locked
        ? null
        : { ...reviewReport(c, createdAt), correctionSummary: returned ? summary : undefined };
  if (!report) return <p>No submitted version is available for this case.</p>;
  const routed = approvalBranches.includes(c.branch);
  const complete =
    c.investigation?.ready &&
    c.dcDecisions?.ready &&
    c.dcDecisions.investigationVersion === c.investigation.version &&
    (!returned || (latest && summary.trim())) &&
    report.sections.every((s) => !s.issues.length) &&
    routed &&
    ['AWAITING_REPORT', 'RETURNED_FOR_EDIT'].includes(c.status);
  function save(submit) {
    setModal(false);
    try {
      setCase(
        persistCommitteeReport(
          user,
          role,
          c.id,
          { confirmed, correctionSummary: summary, createdAt: report.createdAt, reviewedVersion: c.updatedAt },
          submit,
        ),
      );
      setMessage(
        submit
          ? (returned ? 'Revised report resubmitted.' : 'Report submitted.') + ' The submitted version is locked.'
          : 'Report draft saved.',
      );
    } catch (e) {
      setMessage(e.message);
    }
  }
  return (
    <div className="space-y-5">
      {returned && (
        <>
          <Card className="space-y-3 border-status-pending-line bg-status-pending-bg p-5">
            <h2 className="text-section-title">Manager’s correction instructions</h2>
            {review ? (
              <>
                <p>
                  {review.reviewer} · {formatDateTime(review.date)} · Returned version {review.version}
                </p>
                <p className="whitespace-pre-wrap font-semibold">{review.reason}</p>
                <p className="whitespace-pre-wrap">{review.comment}</p>
                <ul>
                  {requested.map((title) => (
                    <li key={title}>{title}</li>
                  ))}
                </ul>
              </>
            ) : (
              <p>This older case has no saved return instructions.</p>
            )}
          </Card>
          {latest ? (
            <>
              <details className="rounded-md border p-4">
                <summary>Previously submitted report · Version {latest.version} · Read only</summary>
                <ReportDocument report={latest} />
              </details>
              <Comparison previous={latest} revised={report} requested={requested} />
            </>
          ) : (
            <p>This older case has no saved submission snapshot. Resubmission requires a previous version to compare.</p>
          )}
          <label className="block font-medium">
            Summary of Corrections Made
            <Textarea
              required
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Describe how you addressed the requested corrections."
            />
          </label>
          {!summary.trim() && <p className="text-sm text-muted-foreground">A correction summary is required to resubmit.</p>}
        </>
      )}
      {!locked && (
        <Card className="space-y-3 p-5">
          <h2 className="text-lg font-semibold">Completion checklist</h2>
          <ul className="grid gap-2 text-sm sm:grid-cols-2">
            {report.sections.map((s) => (
              <li key={s.title}>
                {s.issues.length || requested.includes(s.title) ? (
                  <Link className="underline" to={sourceLink(c, s.target)}>
                    {s.title} · {s.issues.join(', ') || 'Review requested correction'}
                  </Link>
                ) : (
                  s.title + ' · ' + (s.populated ? 'Complete' : 'Optional, none recorded')
                )}
              </li>
            ))}
          </ul>
          {!routed && <p role="alert">No mock approval recipient is configured for {c.branch}.</p>}
        </Card>
      )}
      <ReportDocument report={report} flagged={requested} />
      <div className="flex flex-wrap gap-2">
        {!locked && (
          <>
            <Button asChild variant="outline">
              <Link to={sourceLink(c, 'investigation')}>Edit Investigation</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to={sourceLink(c, 'decisions')}>Edit DC Decisions</Link>
            </Button>
            <Button variant="secondary" onClick={() => save(false)}>
              {returned ? 'Save Corrections as Draft' : 'Save Report as Draft'}
            </Button>
          </>
        )}
        <Button variant="outline" onClick={() => setPreview(true)}>
          {returned ? 'Preview Revised Report' : 'Print Preview'}
        </Button>
      </div>
      {!locked && (
        <div className="space-y-4">
          <label className="flex gap-3">
            <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
            {attestation}
          </label>
          <Button disabled={!complete || !confirmed} onClick={() => setModal(true)}>
            {returned ? 'Resubmit to HR Manager' : 'Submit to HR Manager'}
          </Button>
        </div>
      )}
      <p role="status">{message}</p>
      <ConfirmDialog
        open={modal}
        onOpenChange={setModal}
        title={returned ? 'Resubmit revised report to HR Manager?' : 'Submit report to HR Manager?'}
        confirmLabel="Confirm submission"
        onConfirm={() => save(true)}
      >
        Version {report.version} will be locked and sent for approval.
      </ConfirmDialog>
      {preview &&
        createPortal(
          <dialog
            open
            aria-label="Print preview"
            className="committee-print fixed inset-0 z-50 m-0 h-full max-h-full w-full max-w-full overflow-auto bg-background p-4"
          >
            <style>
              {
                '@media print {body > :not(.committee-print){display:none!important}.committee-print{position:static!important;height:auto!important;overflow:visible!important;padding:0!important}.committee-print nav{display:none}.committee-print h3{break-after:avoid}}'
              }
            </style>
            <div className="mx-auto max-w-4xl">
              <nav className="mb-4 flex gap-2">
                <Button onClick={() => window.print()}>Print</Button>
                <Button variant="outline" onClick={() => setPreview(false)}>
                  Close preview
                </Button>
              </nav>
              <ReportDocument report={report} />
            </div>
          </dialog>,
          document.body,
        )}
    </div>
  );
}

export default function CommitteeReport({ user, role }) {
  const [params] = useSearchParams();
  const c = managementCases(user, role).find(
    (item) => item.reference === params.get('case') && item.assignedHrOfficerEmail === user.email.toLowerCase(),
  );
  if (
    role !== 'hr-officer' ||
    !c ||
    (c.status !== 'RETURNED_FOR_EDIT' &&
      (investigationStages.includes(c.status)
        ? !c.investigation?.ready || !c.dcDecisions?.ready || c.dcDecisions.investigationVersion !== c.investigation.version
        : !c.submittedReports?.length))
  )
    return <p>Complete the investigation and DC decisions for an assigned case to open its report.</p>;
  return <Workspace key={c.id} initial={c} user={user} role={role} />;
}
