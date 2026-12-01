import { useEffect, useState } from 'react';
import { apiClient } from '@/api';
import { useGlobalContext } from '@/state/context';

const ROWS = 25;

export default function AuditLeaves() {
  const { currentUser, isLoadingUser } = useGlobalContext();
  const allowed = currentUser?.permissions?.includes('AUDIT_LIST_LEAVES');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isLoadingUser || !allowed) return;
    let cancelled = false;
    setLoading(true);
    setError('');
    apiClient
      .get(`/v1/leaves/audit?page=${page}&rows=${ROWS}`)
      .then((result) => {
        if (cancelled) return;
        setRequests(result.data || []);
        setPages(result.pagination?.pages || 1);
      })
      .catch((err) => {
        if (!cancelled) {
          setRequests([]);
          setError(err?.message || 'Unable to load leave requests.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [allowed, isLoadingUser, page]);

  if (isLoadingUser) return <div className="p-8">Loading user profile…</div>;
  if (!allowed) return <div className="p-8">You do not have permission to view this page.</div>;

  return (
    <main className="mx-auto max-w-7xl space-y-6 p-4 lg:p-8">
      <header>
        <h1 className="text-3xl font-bold">Audit: leave requests</h1>
        <p className="mt-1 text-gray-600">Read-only request details. Contact details, notes and attachments are excluded.</p>
      </header>
      {error && (
        <div role="alert" className="rounded border border-red-300 bg-red-50 p-3 text-red-800">
          {error}
        </div>
      )}
      {loading && <p role="status">Loading…</p>}
      <section className="rounded-lg border bg-white p-4">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b">
                <th className="p-2">Request ID</th>
                <th className="p-2">Employee</th>
                <th className="p-2">Start</th>
                <th className="p-2">End</th>
                <th className="p-2">Status</th>
                <th className="p-2">Description</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((request) => (
                <tr key={request.id} className="border-b align-top">
                  <td className="p-2">{request.id}</td>
                  <td className="p-2">{request.employee ? `${request.employee.firstName} ${request.employee.lastName}` : '—'}</td>
                  <td className="p-2">{request.startDate ? new Date(request.startDate).toLocaleDateString() : '—'}</td>
                  <td className="p-2">{request.endDate ? new Date(request.endDate).toLocaleDateString() : '—'}</td>
                  <td className="p-2">{request.status}</td>
                  <td className="whitespace-pre-wrap p-2">{request.reason || '—'}</td>
                </tr>
              ))}
              {!loading && !error && !requests.length && (
                <tr>
                  <td colSpan={6} className="p-4 text-gray-500">
                    No leave requests found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-end gap-3 pt-4 text-sm">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => setPage(page - 1)}
            className="rounded border px-3 py-1 disabled:opacity-40"
          >
            Previous
          </button>
          <span>
            Page {page} of {Math.max(pages, 1)}
          </span>
          <button
            type="button"
            disabled={page >= pages || loading}
            onClick={() => setPage(page + 1)}
            className="rounded border px-3 py-1 disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </section>
    </main>
  );
}
