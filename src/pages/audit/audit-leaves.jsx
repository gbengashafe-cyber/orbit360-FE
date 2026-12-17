import { useEffect, useState } from 'react';
import { apiClient } from '@/api';
import { useGlobalContext } from '@/state/context';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { getStatusColor } from '@/pages/authorization-center/authorization-center.util';
import { ClipboardList } from 'lucide-react';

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
    if (isLoadingUser || !allowed) {return;}
    let cancelled = false;
    setLoading(true);
    setError('');
    apiClient
      .get(`/v1/leaves/audit?page=${page}&rows=${ROWS}`)
      .then((result) => {
        if (cancelled) {return;}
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
        if (!cancelled) {setLoading(false);}
      });
    return () => {
      cancelled = true;
    };
  }, [allowed, isLoadingUser, page]);

  if (isLoadingUser) {return <div className="p-8">Loading user profile…</div>;}
  if (!allowed) {return <div className="p-8">You do not have permission to view this page.</div>;}

  return (
    <main className="mx-auto max-w-7xl space-y-6 p-4 lg:p-8">
      <header className="flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-purple-700 to-purple-800 text-white">
          <ClipboardList className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-3xl font-bold">Audit: leave requests</h1>
          <p className="mt-1 text-gray-600">Read-only request details. Contact details, notes and attachments are excluded.</p>
        </div>
      </header>
      {error && (
        <div role="alert" className="rounded border border-red-300 bg-red-50 p-3 text-red-800">
          {error}
        </div>
      )}
      {loading && <p role="status">Loading…</p>}
      <Card className="border-gray-200 bg-white/90 shadow-xl shadow-gray-200/50">
        <CardHeader>
          <CardTitle>Leave requests</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Request ID</TableHead>
                  <TableHead>Employee</TableHead>
                  <TableHead>Start</TableHead>
                  <TableHead>End</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Description</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {requests.map((request) => (
                  <TableRow key={request.id} className="align-top">
                    <TableCell>{request.id}</TableCell>
                    <TableCell>{request.employee ? `${request.employee.firstName} ${request.employee.lastName}` : '—'}</TableCell>
                    <TableCell>{request.startDate ? new Date(request.startDate).toLocaleDateString() : '—'}</TableCell>
                    <TableCell>{request.endDate ? new Date(request.endDate).toLocaleDateString() : '—'}</TableCell>
                    <TableCell>
                      <Badge className={getStatusColor(request.status)}>{request.status}</Badge>
                    </TableCell>
                    <TableCell className="whitespace-pre-wrap">{request.reason || '—'}</TableCell>
                  </TableRow>
                ))}
                {!loading && !error && !requests.length && (
                  <TableRow>
                    <TableCell colSpan={6} className="p-4 text-gray-500">
                      No leave requests found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
          <div className="flex items-center justify-end gap-3 pt-4 text-sm">
            <Button
              type="button"
              variant="outline"
              disabled={page <= 1 || loading}
              onClick={() => setPage(page - 1)}
              className="rounded border px-3 py-1 disabled:opacity-40"
            >
              Previous
            </Button>
            <span>
              Page {page} of {Math.max(pages, 1)}
            </span>
            <Button
              type="button"
              variant="outline"
              disabled={page >= pages || loading}
              onClick={() => setPage(page + 1)}
              className="rounded border px-3 py-1 disabled:opacity-40"
            >
              Next
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
