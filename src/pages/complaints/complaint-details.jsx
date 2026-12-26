import { DetailList, PriorityBadge, StatusBadge, formatDate, formatDateTime } from '@/components/system';
import {
  complaintTypeLabel,
  EMPLOYEE_STATUS_LABELS,
  HR_STATUS_LABELS,
  statusLabel,
  submitterName,
} from './complaint.constants';

const personName = (person) => (person ? `${person.firstName} ${person.lastName}` : '—');

export function ComplaintStatusBadge({ status, audience = 'hr' }) {
  return (
    <StatusBadge
      className="whitespace-nowrap"
      status={status}
      label={statusLabel(status, audience === 'employee' ? EMPLOYEE_STATUS_LABELS : HR_STATUS_LABELS)}
    />
  );
}

function Section({ title, items }) {
  return (
    <section className="space-y-4 border-t pt-5 first:border-t-0 first:pt-0">
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      <DetailList items={items} />
    </section>
  );
}

/**
 * Read-only complaint details.
 * audience="employee": the submitter's view (outcomes and rejection reasons only).
 * audience="hr": reviewer view (submitter, unless anonymous, plus approval history).
 */
export function ComplaintDetails({ complaint, audience = 'hr' }) {
  if (!complaint) return null;

  const isHr = audience === 'hr';
  const rejectionReason =
    complaint.status === 'REJECTED_BY_REVIEWER'
      ? complaint.reviewerNote
      : complaint.status === 'REJECTED_BY_APPROVER'
        ? complaint.approverNote
        : null;

  return (
    <div className="space-y-6">
      <Section
        title="Complaint"
        items={[
          { label: 'Complaint ID', value: complaint.reference },
          { label: 'Status', value: <ComplaintStatusBadge status={complaint.status} audience={audience} /> },
          { label: 'Complaint type', value: complaintTypeLabel(complaint.complaintType) },
          { label: 'Urgency', value: <PriorityBadge value={complaint.severity} /> },
          { label: 'Subject', value: complaint.title, wide: true },
          { label: 'Description', value: complaint.description, wide: true },
          { label: 'Incident date', value: formatDate(complaint.incidentDate) },
          { label: 'Submitted', value: formatDate(complaint.submittedAt) },
          { label: 'Witnesses', value: complaint.witnesses, wide: true },
          !isHr && { label: 'Submitted anonymously', value: complaint.isAnonymous ? 'Yes' : 'No' },
        ]}
      />

      {isHr ? (
        <Section
          title="Submitted by"
          items={[
            { label: 'Employee', value: submitterName(complaint) },
            complaint.submittedBy && { label: 'Staff ID', value: complaint.submittedBy.staffId },
            complaint.submittedBy && { label: 'Department', value: complaint.submittedBy.department },
            !complaint.submittedBy && { label: 'Note', value: 'The employee chose to submit this complaint anonymously.' },
          ]}
        />
      ) : null}

      {isHr ? (
        <Section
          title="Approval history"
          items={[
            { label: 'HR Officer', value: personName(complaint.reviewer) },
            { label: 'HR Officer decision date', value: formatDateTime(complaint.reviewedDate) },
            { label: 'HR Officer note', value: complaint.reviewerNote, wide: true },
            { label: 'HR Manager', value: personName(complaint.approver) },
            { label: 'HR Manager decision date', value: formatDateTime(complaint.approvedDate) },
            { label: 'HR Manager note', value: complaint.approverNote, wide: true },
          ]}
        />
      ) : rejectionReason ? (
        <Section title="Decision" items={[{ label: 'Reason for rejection', value: rejectionReason, wide: true }]} />
      ) : null}
    </div>
  );
}
