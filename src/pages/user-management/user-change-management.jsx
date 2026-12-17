import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { userService } from '@/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { getStatusColor } from '@/pages/authorization-center/authorization-center.util';
import { RequestDetailsView } from '@/pages/authorization-center/request-details-view';
import { useGlobalContext } from '@/state/context';
import { Users } from 'lucide-react';
import { UserAccessDenied } from './user-access-denied';

const ROWS = 10;
const statusLabels = { ACTIVE: 'Active', INACTIVE: 'Disabled', LOCKED: 'Locked', PENDING_APPROVAL: 'Pending approval' };

function Pagination({ page, pages, onChange }) {
  return (
    <div className="flex items-center justify-end gap-3 pt-4 text-sm">
      <Button type="button" variant="outline" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        Previous
      </Button>
      <span>
        Page {page} of {Math.max(pages, 1)}
      </span>
      <Button type="button" variant="outline" disabled={page >= pages} onClick={() => onChange(page + 1)}>
        Next
      </Button>
    </div>
  );
}

export default function UserManagement() {
  const { currentUser, isLoadingUser } = useGlobalContext();
  const allowed = currentUser?.profileType === 'ADMIN' && currentUser?.permissionSet === 'USER_ADMIN';
  const [users, setUsers] = useState([]);
  const [requests, setRequests] = useState([]);
  const [userPage, setUserPage] = useState(1);
  const [requestPage, setRequestPage] = useState(1);
  const [userPages, setUserPages] = useState(1);
  const [requestPages, setRequestPages] = useState(1);
  const [editing, setEditing] = useState(null);
  const [creating, setCreating] = useState(false);
  const [newAccount, setNewAccount] = useState({
    firstName: '',
    lastName: '',
    email: '',
    profileType: 'EMPLOYEE',
    permissionSet: null,
  });
  const [profileType, setProfileType] = useState('EMPLOYEE');
  const [permissionSet, setPermissionSet] = useState('');
  const [accountStatus, setAccountStatus] = useState('ACTIVE');
  const [review, setReview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [userResult, requestResult] = await Promise.all([
        userService.getUsers(userPage, ROWS),
        userService.getChangeRequests(requestPage, ROWS),
      ]);
      setUsers(userResult.data || []);
      setRequests(requestResult.data || []);
      setUserPages(userResult.pagination?.pages || 1);
      setRequestPages(requestResult.pagination?.pages || 1);
    } catch (err) {
      setError(err?.message || 'Unable to load user management.');
    } finally {
      setLoading(false);
    }
  }, [userPage, requestPage]);

  useEffect(() => {
    if (!isLoadingUser && allowed) {load();}
  }, [allowed, isLoadingUser, load]);

  const openEdit = (user) => {
    setEditing(user);
    setProfileType(user.profileType);
    setPermissionSet(user.permissionSet || '');
    setAccountStatus(user.status);
    setError('');
    setMessage('');
  };

  const submit = async (event) => {
    event.preventDefault();
    const changes = {};
    if (profileType !== editing.profileType) {changes.profileType = profileType;}
    const selectedSet = profileType === 'ADMIN' ? permissionSet : null;
    if (profileType === 'ADMIN' && !selectedSet) {return setError('Select a permission set.');}
    if (selectedSet !== (editing.permissionSet || null)) {changes.permissionSet = selectedSet;}
    if (accountStatus !== editing.status) {changes.status = accountStatus;}
    if (!Object.keys(changes).length) {return setError('Choose a change to submit.');}
    setBusy(true);
    setError('');
    try {
      await userService.submitChangeRequest(editing.id, changes);
      setEditing(null);
      setMessage('Change submitted for another user administrator to review.');
      await load();
    } catch (err) {
      setError(err?.message || 'Unable to submit the change.');
    } finally {
      setBusy(false);
    }
  };

  const openReview = async (request) => {
    setBusy(true);
    setError('');
    try {
      const result = request.userId ? await userService.getUserById(request.userId) : null;
      setReview({ ...request, currentUserState: result?.data || null });
    } catch (err) {
      setError(err?.message || 'Unable to load the current account.');
    } finally {
      setBusy(false);
    }
  };

  const submitCreation = async (event) => {
    event.preventDefault();
    if (newAccount.profileType === 'ADMIN' && !newAccount.permissionSet) {return setError('Select a permission set.');}
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await userService.submitCreationRequest(newAccount);
      setCreating(false);
      setNewAccount({ firstName: '', lastName: '', email: '', profileType: 'EMPLOYEE', permissionSet: null });
      setMessage('Account creation submitted for another user administrator to review.');
      await load();
    } catch (err) {
      setError(err?.message || 'Unable to submit the account request.');
    } finally {
      setBusy(false);
    }
  };

  if (isLoadingUser) {return <div className="p-8">Loading user profile…</div>;}
  if (!allowed) {return <UserAccessDenied />;}

  return (
    <main className="min-h-screen bg-gray-50 p-4 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-8">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-700 to-blue-800 text-white">
            <Users className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">User Management</h1>
            <p className="text-gray-600">Manage account access through approval requests.</p>
          </div>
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
        {loading && <p role="status">Loading…</p>}
        <Card className="border-gray-200 bg-white/90 shadow-xl shadow-gray-200/50">
          <CardHeader>
            <CardTitle>Users</CardTitle>
            <p className="text-sm text-gray-600">
              Employee accounts are created through approved onboarding. Non-staff accounts require approval here.
            </p>
            <div>
              <Button
                type="button"
                onClick={() => {
                  setError('');
                  setCreating(true);
                }}
              >
                Request non-staff account
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Profile</TableHead>
                  <TableHead>Permission set</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell>
                      {user.firstName} {user.lastName}
                      <br />
                      <span className="text-gray-500">{user.email}</span>
                    </TableCell>
                    <TableCell>{user.profileType}</TableCell>
                    <TableCell>{user.permissionSet || '—'}</TableCell>
                    <TableCell>
                      <Badge className={getStatusColor(user.status)}>{statusLabels[user.status] || user.status}</Badge>
                    </TableCell>
                    <TableCell>
                      <Button type="button" variant="outline" size="sm" onClick={() => openEdit(user)}>
                        Request change
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {!loading && !users.length && (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-gray-500">
                      No users found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
            <Pagination page={userPage} pages={userPages} onChange={setUserPage} />
          </CardContent>
        </Card>
        <Card className="border-gray-200 bg-white/90 shadow-xl shadow-gray-200/50">
          <CardHeader>
            <CardTitle>Change requests</CardTitle>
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
                  <TableHead>User</TableHead>
                  <TableHead>Maker ID</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {requests.map((request) => (
                  <TableRow key={request.id}>
                    <TableCell>#{request.id}</TableCell>
                    <TableCell>
                      {request.firstName} {request.lastName}
                      <br />
                      <span className="text-gray-500">{request.email}</span>
                    </TableCell>
                    <TableCell>{request.requestedBy}</TableCell>
                    <TableCell>
                      <Badge className={getStatusColor(request.requestStatus)}>{request.requestStatus}</Badge>
                    </TableCell>
                    <TableCell>
                      <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => openReview(request)}>
                        View
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {!loading && !requests.length && (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-gray-500">
                      No requests found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
            <Pagination page={requestPage} pages={requestPages} onChange={setRequestPage} />
          </CardContent>
        </Card>
      </div>
      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request non-staff account</DialogTitle>
            <DialogDescription>Another user administrator must approve this account before it is created.</DialogDescription>
          </DialogHeader>
          <form onSubmit={submitCreation} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-first-name">First name</Label>
              <Input
                id="new-first-name"
                required
                maxLength={50}
                value={newAccount.firstName}
                onChange={(e) => setNewAccount({ ...newAccount, firstName: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-last-name">Last name</Label>
              <Input
                id="new-last-name"
                required
                maxLength={50}
                value={newAccount.lastName}
                onChange={(e) => setNewAccount({ ...newAccount, lastName: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-email">Email</Label>
              <Input
                id="new-email"
                type="email"
                required
                maxLength={100}
                value={newAccount.email}
                onChange={(e) => setNewAccount({ ...newAccount, email: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Profile type</Label>
              <Select
                value={newAccount.profileType}
                onValueChange={(value) => setNewAccount({ ...newAccount, profileType: value, permissionSet: null })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="EMPLOYEE">Basic access</SelectItem>
                  <SelectItem value="ADMIN">Elevated access</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {newAccount.profileType === 'EMPLOYEE' && (
              <p className="text-sm text-gray-600">
                Basic access has no job-role permissions when the account is not linked to an employee.
              </p>
            )}
            {newAccount.profileType === 'ADMIN' && (
              <div className="space-y-2">
                <Label>Permission set</Label>
                <Select
                  value={newAccount.permissionSet || ''}
                  onValueChange={(value) => setNewAccount({ ...newAccount, permissionSet: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select a permission set" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="USER_ADMIN">User administration</SelectItem>
                    <SelectItem value="AUDIT">Audit</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
            {error && (
              <p role="alert" className="text-sm text-red-700">
                {error}
              </p>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreating(false)}>
                Cancel
              </Button>
              <Button disabled={busy}>Submit for approval</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!editing}
        onOpenChange={(open) => {
          if (!open) {setEditing(null);}
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request access change</DialogTitle>
            <DialogDescription>
              {editing?.firstName} {editing?.lastName}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="profile-type">Profile type</Label>
              <Select
                value={profileType}
                onValueChange={(value) => {
                  setProfileType(value);
                  setPermissionSet('');
                }}
              >
                <SelectTrigger id="profile-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="EMPLOYEE">Employee</SelectItem>
                  <SelectItem value="ADMIN">Elevated access</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {profileType === 'ADMIN' && (
              <div className="space-y-2">
                <Label htmlFor="permission-set">Permission set</Label>
                <Select value={permissionSet} onValueChange={setPermissionSet}>
                  <SelectTrigger id="permission-set">
                    <SelectValue placeholder="Select a permission set" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="USER_ADMIN">User administration</SelectItem>
                    <SelectItem value="AUDIT">Audit</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
            {profileType === 'ADMIN' && permissionSet === 'AUDIT' && (
              <p className="text-sm text-gray-600">
                Audit access currently covers the basic employee directory, audit event metadata and restricted leave requests.
                Other audit views are not yet available.
              </p>
            )}
            <div className="space-y-2">
              <Label htmlFor="account-status">Account status</Label>
              <Select value={accountStatus} onValueChange={setAccountStatus}>
                <SelectTrigger id="account-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">Active</SelectItem>
                  <SelectItem value="INACTIVE">Disabled</SelectItem>
                  {editing && !['ACTIVE', 'INACTIVE'].includes(editing.status) && (
                    <SelectItem value={editing.status}>{statusLabels[editing.status] || editing.status}</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>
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
      <Dialog
        open={!!review}
        onOpenChange={(open) => {
          if (!open) {setReview(null);}
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Request #{review?.id}</DialogTitle>
            <DialogDescription>Compare the current account with the requested state.</DialogDescription>
          </DialogHeader>
          {review && <RequestDetailsView item={review} moduleName="users" />}
          {review?.requestStatus === 'PENDING_APPROVAL' && (
            <p className="text-sm text-gray-600">
              Another user administrator must review this request in the Authorization Center.
            </p>
          )}
          {review?.requestStatus !== 'PENDING_APPROVAL' && review && (
            <p className="text-sm text-gray-600">
              Reviewed by user {review.reviewedBy || '—'}
              {review.reviewerComment ? `: ${review.reviewerComment}` : ''}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setReview(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}
