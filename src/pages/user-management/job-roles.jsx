import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { departmentService } from '@/api';
import { jobRoleService } from '@/api/job-role.service';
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
import { Pencil, UserCheck } from 'lucide-react';
import { UserAccessDenied } from './user-access-denied';

const ROWS = 10;
const reserved = new Set(['MANAGE_USERS', 'LIST_EMPLOYEE_DIRECTORY', 'VIEW_AUDIT_LOGS', 'AUDIT_LIST_LEAVES']);

export default function JobRoles() {
  const { currentUser, isLoadingUser } = useGlobalContext();
  const allowed = currentUser?.profileType === 'ADMIN' && currentUser?.permissionSet === 'USER_ADMIN';
  const [roles, setRoles] = useState([]);
  const [requests, setRequests] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [requestPage, setRequestPage] = useState(1);
  const [requestPages, setRequestPages] = useState(1);
  const [editing, setEditing] = useState(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [permissions, setPermissions] = useState([]);
  const [originalPermissions, setOriginalPermissions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [roleResult, permissionResult, requestResult] = await Promise.all([
        jobRoleService.getManagedJobRoles(page, ROWS),
        jobRoleService.getPermissionCatalog(),
        jobRoleService.getChangeRequests(requestPage, ROWS),
      ]);
      setRoles(roleResult.data || []);
      setPages(Math.max(roleResult.pagination?.pages || 1, 1));
      setCatalog(permissionResult.data || []);
      setRequests(requestResult.data || []);
      setRequestPages(Math.max(requestResult.pagination?.pages || 1, 1));
    } catch (err) {
      setError(err?.message || 'Unable to load job roles and permissions.');
    } finally {
      setLoading(false);
    }
  }, [page, requestPage]);

  useEffect(() => {
    if (!isLoadingUser && allowed) {load();}
  }, [allowed, isLoadingUser, load]);

  const loadDepartments = async () => {
    const all = [];
    let current = 1;
    let totalPages = 1;
    do {
      const result = await departmentService.getDepartments({ page: current, rows: 100 });
      all.push(...(result.data || []));
      totalPages = result.pagination?.pages || 1;
      current += 1;
    } while (current <= totalPages);
    setDepartments(all);
  };

  const openCreate = async () => {
    setBusy(true);
    setError('');
    try {
      await loadDepartments();
      setTitle('');
      setDescription('');
      setDepartmentId('');
      setIsActive(true);
      setPermissions([]);
      setOriginalPermissions([]);
      setEditing({ isNew: true });
    } catch (err) {
      setError(err?.message || 'Unable to load departments.');
    } finally {
      setBusy(false);
    }
  };

  const openRole = async (role) => {
    setBusy(true);
    setError('');
    try {
      await loadDepartments();
      const result = await jobRoleService.getJobRoleById(role.id);
      const item = result.data;
      const grants = (item.permissions || []).map((grant) => grant.permission);
      setTitle(item.title);
      setDescription(item.description || '');
      setDepartmentId(String(item.departmentId));
      setIsActive(item.isActive);
      setPermissions(grants);
      setOriginalPermissions(grants);
      setEditing(item);
    } catch (err) {
      setError(err?.message || 'Unable to load this job role.');
    } finally {
      setBusy(false);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await jobRoleService.submitChange(editing.isNew ? null : editing.id, {
        title,
        description: description.trim() || null,
        departmentId: Number(departmentId),
        isActive,
        permissions,
      });
      setEditing(null);
      setMessage('Job role change submitted for another user administrator to review.');
      await load();
    } catch (err) {
      setError(err?.message || 'Unable to submit this job role request.');
    } finally {
      setBusy(false);
    }
  };

  if (isLoadingUser) {return <div className="p-8">Loading user profile…</div>;}
  if (!allowed) {return <UserAccessDenied />;}
  const unknownGrants = originalPermissions.filter((code) => !catalog.some((permission) => permission.code === code));

  return (
    <main className="min-h-screen bg-gray-50 p-4 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-8">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-700 to-blue-800 text-white">
              <UserCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Job Roles</h1>
              <p className="text-gray-600">Manage job roles and their permission bundles through approval requests.</p>
            </div>
          </div>
          <Button disabled={busy} onClick={openCreate}>
            Request new role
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
        {loading && <p role="status">Loading job roles…</p>}
        <Card className="border-gray-200 bg-white/90 shadow-xl shadow-gray-200/50">
          <CardHeader>
            <CardTitle>Job roles</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Role</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Company</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {roles.map((role) => (
                  <TableRow key={role.id}>
                    <TableCell className="font-medium">{role.title}</TableCell>
                    <TableCell>{role.description || '—'}</TableCell>
                    <TableCell>{role.jobRoleDepartment?.company?.name || '—'}</TableCell>
                    <TableCell>{role.jobRoleDepartment?.name || '—'}</TableCell>
                    <TableCell>
                      <Badge className={getStatusColor(role.isActive ? 'active' : 'archived')}>
                        {role.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => openRole(role)}>
                        <Pencil className="mr-1 h-4 w-4" /> Edit
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {!loading && !error && !roles.length && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-gray-500">
                      No job roles found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
            <div className="flex items-center justify-end gap-3 pt-4">
              <Button type="button" variant="outline" disabled={page <= 1 || loading} onClick={() => setPage(page - 1)}>
                Previous
              </Button>
              <span>
                Page {page} of {pages}
              </span>
              <Button type="button" variant="outline" disabled={page >= pages || loading} onClick={() => setPage(page + 1)}>
                Next
              </Button>
            </div>
          </CardContent>
        </Card>
        <Card className="border-gray-200 bg-white/90 shadow-xl shadow-gray-200/50">
          <CardHeader>
            <CardTitle>Role change requests</CardTitle>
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
                  <TableHead>Role</TableHead>
                  <TableHead>Maker ID</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {requests.map((request) => (
                  <TableRow key={request.id}>
                    <TableCell>#{request.id}</TableCell>
                    <TableCell>{request.title}</TableCell>
                    <TableCell>{request.requestedBy}</TableCell>
                    <TableCell>
                      <Badge className={getStatusColor(request.requestStatus)}>{request.requestStatus}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
                {!loading && !requests.length && (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-gray-500">
                      No role requests found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
            <div className="flex items-center justify-end gap-3 pt-4">
              <Button
                type="button"
                variant="outline"
                disabled={requestPage <= 1 || loading}
                onClick={() => setRequestPage(requestPage - 1)}
              >
                Previous
              </Button>
              <span>
                Page {requestPage} of {requestPages}
              </span>
              <Button
                type="button"
                variant="outline"
                disabled={requestPage >= requestPages || loading}
                onClick={() => setRequestPage(requestPage + 1)}
              >
                Next
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
      <Dialog
        open={!!editing}
        onOpenChange={(open) => {
          if (!open) {setEditing(null);}
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing?.isNew ? 'Request a new job role' : 'Request a job role change'}</DialogTitle>
            <DialogDescription>Changes take effect after another user administrator approves them.</DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="role-title">Title</Label>
              <Input id="role-title" required maxLength={100} value={title} onChange={(event) => setTitle(event.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="role-description">Description</Label>
              <Input
                id="role-description"
                maxLength={100}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
            </div>
            {
              <div className="space-y-2">
                <Label htmlFor="role-department">Department</Label>
                <Select value={departmentId} onValueChange={setDepartmentId}>
                  <SelectTrigger id="role-department">
                    <SelectValue placeholder="Select a department" />
                  </SelectTrigger>
                  <SelectContent>
                    {departments.map((department) => (
                      <SelectItem key={department.id} value={String(department.id)}>
                        {department.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            }
            {!editing?.isNew && (
              <div className="space-y-2">
                <Label htmlFor="role-status">Status</Label>
                <Select value={isActive ? 'active' : 'inactive'} onValueChange={(value) => setIsActive(value === 'active')}>
                  <SelectTrigger id="role-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-sm text-gray-600">Existing employees retain an inactive role until reassigned.</p>
              </div>
            )}
            <div>
              <h3 className="font-semibold">Permissions</h3>
              <p className="text-sm text-gray-600">Permissions reserved for elevated bundles cannot be added to job roles.</p>
            </div>
            {!catalog.length && <p className="text-sm text-gray-600">The permission catalog is empty.</p>}
            <div className="space-y-2">
              {catalog.map((permission) => {
                const checked = permissions.includes(permission.code);
                const disabled = reserved.has(permission.code) && !originalPermissions.includes(permission.code);
                return (
                  <label key={permission.code} className="flex items-start gap-3 rounded border p-3 text-sm">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={disabled}
                      onChange={(event) =>
                        setPermissions((previous) =>
                          event.target.checked
                            ? [...previous, permission.code]
                            : previous.filter((code) => code !== permission.code),
                        )
                      }
                    />
                    <span>
                      <strong>{permission.code}</strong>
                      <br />
                      {permission.description}
                      {reserved.has(permission.code) && (
                        <span className="block text-gray-500">Reserved for an elevated bundle</span>
                      )}
                    </span>
                  </label>
                );
              })}
            </div>
            {unknownGrants.map((code) => (
              <label key={code} className="flex items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={permissions.includes(code)}
                  onChange={(event) =>
                    setPermissions((previous) =>
                      event.target.checked ? [...previous, code] : previous.filter((item) => item !== code),
                    )
                  }
                />
                {code} (not in the current catalog)
              </label>
            ))}
            {error && (
              <p role="alert" className="text-sm text-red-700">
                {error}
              </p>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button disabled={busy || !departmentId}>Submit for approval</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </main>
  );
}
