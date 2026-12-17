import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { companyService } from '@/api/company.service';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { getStatusColor } from '@/pages/authorization-center/authorization-center.util';
import { useGlobalContext } from '@/state/context';
import { Building2, Pencil } from 'lucide-react';
import { UserAccessDenied } from './user-access-denied';
const ROWS = 10;
function Pagination({ page, pages, onChange }) {
  return (
    <div className="flex items-center justify-end gap-3 pt-4">
      <Button variant="outline" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        Previous
      </Button>
      <span>
        Page {page} of {Math.max(pages, 1)}
      </span>
      <Button variant="outline" disabled={page >= pages} onClick={() => onChange(page + 1)}>
        Next
      </Button>
    </div>
  );
}
export default function Companies() {
  const { currentUser, isLoadingUser } = useGlobalContext();
  const allowed = currentUser?.profileType === 'ADMIN' && currentUser?.permissionSet === 'USER_ADMIN';
  const [companies, setCompanies] = useState([]);
  const [requests, setRequests] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [requestPage, setRequestPage] = useState(1);
  const [requestPages, setRequestPages] = useState(1);
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [list, history] = await Promise.all([
        companyService.getManagedCompanies(page, ROWS),
        companyService.getChangeRequests(requestPage, ROWS),
      ]);
      setCompanies(list.data || []);
      setPages(list.pagination?.pages || 1);
      setRequests(history.data || []);
      setRequestPages(history.pagination?.pages || 1);
    } catch (err) {
      setError(err?.message || 'Unable to load companies.');
    } finally {
      setLoading(false);
    }
  }, [page, requestPage]);
  useEffect(() => {
    if (!isLoadingUser && allowed) {load();}
  }, [allowed, isLoadingUser, load]);
  const openCreate = () => {
    setError('');
    setName('');
    setDescription('');
    setIsActive(true);
    setEditing({ isNew: true });
  };
  const openEdit = (company) => {
    setError('');
    setName(company.name);
    setDescription(company.description || '');
    setIsActive(company.isActive);
    setEditing(company);
  };
  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await companyService.submitChange(editing.isNew ? null : editing.id, {
        name,
        description: description.trim() || null,
        isActive,
      });
      setEditing(null);
      setMessage('Company change submitted for another user administrator to review.');
      await load();
    } catch (err) {
      setError(err?.message || 'Unable to submit the company request.');
    } finally {
      setBusy(false);
    }
  };
  if (isLoadingUser) {return <div className="p-8">Loading user profile…</div>;}
  if (!allowed) {return <UserAccessDenied />;}
  return (
    <main className="min-h-screen bg-gray-50 p-4 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-8">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-700 to-blue-800 text-white">
              <Building2 className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Companies</h1>
              <p className="text-gray-600">Manage companies through approval requests.</p>
            </div>
          </div>
          <Button disabled={busy} onClick={openCreate}>
            Request new company
          </Button>
        </div>
        {error && (
          <div role="alert" className="rounded border border-red-300 bg-red-50 p-3 text-red-800">
            {error}
          </div>
        )}
        {message && (
          <div role="status" className="rounded border border-green-300 bg-green-50 p-3 text-green-800">
            {message}
          </div>
        )}
        {loading && <p>Loading companies…</p>}
        <Card className="border-gray-200 bg-white/90 shadow-xl shadow-gray-200/50">
          <CardHeader>
            <CardTitle>Companies</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {companies.map((company) => (
                  <TableRow key={company.id}>
                    <TableCell>{company.name}</TableCell>
                    <TableCell>{company.description || '—'}</TableCell>
                    <TableCell>
                      <Badge className={getStatusColor(company.isActive ? 'active' : 'archived')}>
                        {company.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Button variant="outline" size="sm" onClick={() => openEdit(company)}>
                        <Pencil className="mr-1 h-4 w-4" /> Edit
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {!loading && !companies.length && (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-gray-500">
                      No companies found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
            <Pagination page={page} pages={pages} onChange={setPage} />
          </CardContent>
        </Card>
        <Card className="border-gray-200 bg-white/90 shadow-xl shadow-gray-200/50">
          <CardHeader>
            <CardTitle>Company change requests</CardTitle>
            <p className="text-sm text-gray-600">
              Review pending requests in the{' '}
              <Link className="text-blue-700 underline" to="/authorization-center">
                Authorization Center
              </Link>
              .
            </p>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Request</TableHead>
                  <TableHead>Company</TableHead>
                  <TableHead>Maker ID</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {requests.map((request) => (
                  <TableRow key={request.id}>
                    <TableCell>#{request.id}</TableCell>
                    <TableCell>{request.name}</TableCell>
                    <TableCell>{request.requestedBy}</TableCell>
                    <TableCell>
                      <Badge className={getStatusColor(request.requestStatus)}>{request.requestStatus}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
                {!loading && !requests.length && (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-gray-500">
                      No company requests found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
            <Pagination page={requestPage} pages={requestPages} onChange={setRequestPage} />
          </CardContent>
        </Card>
      </div>
      <Dialog
        open={!!editing}
        onOpenChange={(open) => {
          if (!open) {setEditing(null);}
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing?.isNew ? 'Request a new company' : 'Request a company change'}</DialogTitle>
            <DialogDescription>Changes take effect after another user administrator approves them.</DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="company-name">Name</Label>
              <Input id="company-name" required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="company-description">Description</Label>
              <Input
                id="company-description"
                maxLength={100}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            {!editing?.isNew && (
              <div className="space-y-2">
                <Label htmlFor="company-status">Status</Label>
                <Select value={isActive ? 'active' : 'inactive'} onValueChange={(value) => setIsActive(value === 'active')}>
                  <SelectTrigger id="company-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-sm text-gray-600">
                  Reassign all employees and departments before deactivation. The company and its historical records are retained.
                </p>
              </div>
            )}
            {error && (
              <p role="alert" className="text-sm text-red-700">
                {error}
              </p>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button disabled={busy}>Submit for approval</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </main>
  );
}
