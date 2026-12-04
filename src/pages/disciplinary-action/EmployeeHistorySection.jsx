import { useGlobalContext } from '@/state/context';
import { formatDate } from '@/components/system';
import { Table, TableHeader, TableHead, TableBody, TableRow, TableCell } from '@/components/ui/table';
import { useEffect, useState } from 'react';
import { disciplinaryService } from '@/api/disciplinary.service';

export default function EmployeeHistorySection({ employeeId }) {
  const { currentUser } = useGlobalContext();
  if (!employeeId || !currentUser?.permissions?.some(p => ['MANAGE_DISCIPLINARY','APPROVE_DISCIPLINARY'].includes(p))) return null;
  return <History key={currentUser.id + '-' + employeeId} employeeId={employeeId}/>;
}

function History({ employeeId }) {
  const [rows, setRows] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setFailed(false);
    disciplinaryService.history(employeeId, controller.signal).then(data => {
      if (!Array.isArray(data)) throw new Error('Invalid history response');
      if (!controller.signal.aborted) setRows(data);
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [employeeId, attempt]);
  if (failed) return <p role="alert">Unable to load disciplinary history. <button onClick={() => retry(n => n+1)}>Retry</button></p>;
  if (!rows) return <p role="status">Loading disciplinary history…</p>;
  return (
    <section className="space-y-3 rounded-lg border bg-card p-4">
      <h3 className="text-section-title">Disciplinary History</h3>
      {rows.length ? (
        <Table>
          <TableHeader>
            <TableRow>
              {[
                'Case Reference',
                'Approved Decision',
                'Decision Description',
                'Effective Date',
                'Approval Date',
                'Implementation Status',
              ].map((h) => (
                <TableHead key={h}>{h}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r, i) => (
              <TableRow key={r.approved_report_reference + i}>
                {[
                  r.case_reference,
                  r.outcome_type === 'EXONERATED' ? 'Exonerated' : r.decision_name,
                  r.custom_others_description || r.decision_description,
                  r.effective_date ? formatDate(r.effective_date) : '—',
                  r.approval_date ? formatDate(r.approval_date) : '—',
                  r.implementation_status,
                ].map((v, k) => (
                  <TableCell key={k}>{v || '—'}</TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <p>No approved outcomes within your authorised scope.</p>
      )}
    </section>
  );
}
