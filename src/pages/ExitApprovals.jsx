import { useState } from 'react';
import { apiClient, apiRoutes, userService } from '@/api';
import { useLoad } from '@/hooks/use-load';
import { FormSubmitError } from '@/components/shared/submit-error';
import { Button } from '@/components/ui/button';
import {
  AccessDenied,
  DataPanel,
  DetailList,
  FormField,
  PageHeader,
  StatusBadge,
  fieldAria,
  formatDate,
  rowOpenProps,
} from '@/components/system';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { logger } from '@/utils';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Checkbox } from '@/components/ui/checkbox';

const normalizeStatus = (value) => (value || '').toString().trim().toLowerCase();

const isFinalized = (value) => ['approved', 'rejected', 'completed'].includes(normalizeStatus(value));

const isPendingForHrOperations = (exit) => {
  const exitStatus = normalizeStatus(exit?.status);
  const hrApprovalStatus = normalizeStatus(exit?.hrApprovalStatus);
  return exitStatus === 'submitted' || hrApprovalStatus === 'pending' || hrApprovalStatus === '';
};

// Exit requests come back in pages, so read them all: an unread page could hold the only pending request.
const EXITS_PER_REQUEST = 100;
const fetchAllExits = async () => {
  const exits = [];
  let pages = 1;
  for (let page = 1; page <= pages; page += 1) {
    const response = await apiClient.get(`${apiRoutes.GetExits}?page=${page}&rows=${EXITS_PER_REQUEST}`);
    exits.push(...(Array.isArray(response?.data) ? response.data : []));
    pages = response?.pagination?.pages || 1;
  }
  return exits;
};

const fetchApprovals = async () => {
  const userResponse = await userService.getCurrentUser();
  const user = userResponse?.data || userResponse;

  const permissions = Array.isArray(user?.permissions)
    ? user.permissions.map((permission) => permission?.toString().toLowerCase())
    : [];
  const jobTitle = (
    user?.JobRole?.title
    || user?.['JobRole.title']
    || user?.jobRole?.title
    || user?.jobRoleTitle
    || ''
  )
    .toString()
    .toLowerCase();
  const userRole = (user?.role || '').toString().toLowerCase();

  const hasExitPermission = permissions.includes('approve_exits')
    || permissions.includes('approve_exit')
    || permissions.includes('approve_exit_requests')
    || permissions.includes('manage_exits')
    || permissions.includes('manage_exit')
    || permissions.includes('manage_employee_exit')
    || permissions.includes('approve_all_requests');

  const departmentName = (
    user?.departmentName
    || user?.department?.name
    || user?.department
    || user?.Employee?.departmentName
    || ''
  )
    .toString()
    .toLowerCase();

  const isHrDepartment = departmentName.includes('hr')
    || departmentName.includes('human resource')
    || departmentName.includes('human resources');
  const isHrLike = jobTitle.includes('hr')
    || jobTitle.includes('human resource')
    || jobTitle.includes('human resources')
    || jobTitle.includes('compensation')
    || jobTitle.includes('benefit')
    || jobTitle.includes('people operations')
    || jobTitle.includes('people ops')
    || isHrDepartment;
  const isOperationsRole = jobTitle.includes('operation') || userRole.includes('operation');
  const isHrOperations = jobTitle.includes('hr operation')
    || jobTitle.includes('hr operations')
    || userRole.includes('hr_operation')
    || userRole.includes('hr_operations')
    || (isHrDepartment && isOperationsRole);
  const isHrManager = (jobTitle.includes('hr') || jobTitle.includes('human resource') || isHrDepartment)
    && (
      jobTitle.includes('manager')
      || jobTitle.includes('head')
      || jobTitle.includes('chief')
      || userRole.includes('hr_manager')
    );
  const isAdminLike = ['admin', 'admin_officer', 'super_admin'].includes(userRole);
  const hasAccess = !isHrManager && (hasExitPermission || isHrLike || isHrOperations || isAdminLike);

  if (!hasAccess) return { hasAccess, pendingExits: [] };

  const exits = await fetchAllExits();
  return {
    hasAccess,
    pendingExits: exits.filter((exit) => isPendingForHrOperations(exit) && !isFinalized(exit?.status)),
  };
};

const CLEARANCES = [
  ['itAdmin', 'IT/Admin', 'Returns hardware, software and access cards.'],
  ['supervisor', 'Supervisor', 'Confirms project handover and work completion.'],
  ['finance', 'Finance', 'Clears final salary, reimbursements and dues.'],
  ['hr', 'HR', 'Processes final documents, exit interviews and relieving letters.'],
];

export default function ExitApprovals() {
  const { data, loading, error, reload: loadData } = useLoad(fetchApprovals);
  const pendingExits = data?.pendingExits ?? [];
  const [detailsDialog, setDetailsDialog] = useState({
    open: false,
    exit: null
  });
  const [rejectionReason, setRejectionReason] = useState('');
  const [activeTab, setActiveTab] = useState('personal');
  const [fieldError, setFieldError] = useState({}); // { clearance } or { reason }
  const [apiError, setApiError] = useState(null);
  const [saving, setSaving] = useState(false);

  // A problem on another tab is shown by opening that tab.
  const showFieldError = (tab, error) => {
    setFieldError(error);
    setActiveTab(tab);
    requestAnimationFrame(() => document.querySelector('[role=dialog] [aria-invalid=true]')?.focus());
  };
  const startSaving = () => {
    setFieldError({});
    setApiError(null);
    setSaving(true);
  };
  const failSaving = (error, message) => {
    logger.error({ caller: 'Exit review', payload: error });
    setApiError(`${message} ${error?.message ?? 'Try again in a moment.'}`);
  };
  const [clearanceChecks, setClearanceChecks] = useState({
    itAdmin: false,
    supervisor: false,
    finance: false,
    hr: false
  });

  const toBooleanStatus = (value) => ['approved', 'cleared', 'completed', 'yes', true].includes(value);

  const initializeClearanceChecks = (exit) => {
    setClearanceChecks({
      itAdmin: toBooleanStatus(exit?.itClearanceStatus) || toBooleanStatus(exit?.itAdminClearance),
      supervisor: toBooleanStatus(exit?.supervisorApprovalStatus) || toBooleanStatus(exit?.supervisorClearance),
      finance: toBooleanStatus(exit?.financeClearance),
      hr: toBooleanStatus(exit?.hrClearance)
    });
  };

  const handleOpenDetails = (exit) => {
    initializeClearanceChecks(exit);
    setRejectionReason(exit?.reviewerComment || '');
    setActiveTab('personal');
    setFieldError({});
    setApiError(null);
    setDetailsDialog({ open: true, exit });
  };

  const handleUpdateClearance = async () => {
    if (!detailsDialog.exit?.id) return;

    const payload = {
      itAdminClearance: clearanceChecks.itAdmin,
      supervisorClearance: clearanceChecks.supervisor,
      financeClearance: clearanceChecks.finance,
      hrClearance: clearanceChecks.hr,
      itClearanceStatus: clearanceChecks.itAdmin ? 'cleared' : 'pending',
      supervisorApprovalStatus: clearanceChecks.supervisor ? 'approved' : 'pending'
    };

    startSaving();
    try {
      await apiClient.put(apiRoutes.UpdateExit(detailsDialog.exit.id), payload);
      toast.success('Clearance updated');
      setDetailsDialog({
        open: true,
        exit: { ...detailsDialog.exit, ...payload }
      });
      await loadData();
    } catch (error) {
      failSaving(error, "Clearance wasn't updated.");
    } finally {
      setSaving(false);
    }
  };

  const handleApproveFromDetails = async () => {
    if (!detailsDialog.exit?.id) return;
    const allClear = clearanceChecks.itAdmin && clearanceChecks.supervisor && clearanceChecks.finance && clearanceChecks.hr;
    if (!allClear) {
      showFieldError('clearance', { clearance: 'All four departments must be cleared before you approve' });
      return;
    }

    startSaving();
    try {
      await apiClient.put(apiRoutes.UpdateExit(detailsDialog.exit.id), {
        itAdminClearance: clearanceChecks.itAdmin,
        supervisorClearance: clearanceChecks.supervisor,
        financeClearance: clearanceChecks.finance,
        hrClearance: clearanceChecks.hr,
      });

      await apiClient.post(apiRoutes.ApproveExitReview(detailsDialog.exit.id), { comment: rejectionReason.trim() || null });

      toast.success('Exit review submitted');
      setDetailsDialog({ open: false, exit: null });
      await loadData();
    } catch (error) {
      failSaving(error, "The review wasn't submitted.");
    } finally {
      setSaving(false);
    }
  };

  const handleRejectFromDetails = async () => {
    if (!detailsDialog.exit?.id) return;
    if (!rejectionReason.trim()) {
      showFieldError('feedback', { reason: 'Enter the reason for rejecting this request' });
      return;
    }

    startSaving();
    try {
      await apiClient.post(apiRoutes.RejectExitReview(detailsDialog.exit.id), { comment: rejectionReason.trim() });
      toast.success('Exit request rejected');
      setDetailsDialog({ open: false, exit: null });
      await loadData();
    } catch (error) {
      failSaving(error, "The request wasn't rejected.");
    } finally {
      setSaving(false);
    }
  };

  if (data && !data.hasAccess) {
    return <AccessDenied description="You don't have permission to view exit approvals." />;
  }

  return (
    <div className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8">
      <div className="space-y-6">
        <PageHeader title="Exit request approvals" description="Review employee exit requests." />

        <DataPanel
          loading={loading}
          error={error}
          onRetry={loadData}
          isEmpty={!pendingExits.length}
          empty={{ title: 'No pending approvals', description: 'There are no exit requests awaiting your approval.' }}
        >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Last working day</TableHead>
                <TableHead>Submitted</TableHead>
                <TableHead>Supervisor</TableHead>
                <TableHead>HR Officer</TableHead>
                <TableHead>HR Manager</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pendingExits.map((exit) => (
                <TableRow key={exit.id} {...rowOpenProps(() => handleOpenDetails(exit))}>
                  <TableCell>
                    <p className="font-medium">{exit.employeeName || `Employee #${exit.employeeId}`}</p>
                    <p className="text-xs text-muted-foreground">{exit.position}</p>
                  </TableCell>
                  <TableCell>{exit.employeeDepartment || '—'}</TableCell>
                  <TableCell className="whitespace-nowrap">{formatDate(exit.lastWorkingDate)}</TableCell>
                  <TableCell className="whitespace-nowrap">{formatDate(exit.createdAt)}</TableCell>
                  <TableCell><StatusBadge status={exit.supervisorApprovalStatus || 'pending'} /></TableCell>
                  <TableCell><StatusBadge status={exit.hrApprovalStatus || 'pending'} /></TableCell>
                  <TableCell><StatusBadge status={exit.finalApprovalStatus || 'pending'} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DataPanel>

        <Dialog
          open={detailsDialog.open}
          onOpenChange={(open) => {
            if (!open && !saving) setDetailsDialog({ open: false, exit: null });
          }}
        >
          <DialogContent className="flex max-h-[90vh] max-w-2xl flex-col gap-0 overflow-hidden p-0">
            <DialogHeader className="border-b px-5 py-4 pr-14">
              <DialogTitle>Exit request details</DialogTitle>
              <DialogDescription>{detailsDialog.exit?.employeeName}</DialogDescription>
            </DialogHeader>
            {detailsDialog.exit ? (
              <>
                <Tabs value={activeTab} onValueChange={setActiveTab} className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
                  <TabsList>
                    <TabsTrigger value="personal">Personal info</TabsTrigger>
                    <TabsTrigger value="clearance">Clearance</TabsTrigger>
                    <TabsTrigger value="feedback">Feedback</TabsTrigger>
                  </TabsList>

                  <TabsContent value="personal" className="mt-4">
                    <DetailList
                      items={[
                        { label: 'Employee', value: detailsDialog.exit.employeeName },
                        { label: 'Email', value: detailsDialog.exit.employeeEmail },
                        { label: 'Department', value: detailsDialog.exit.employeeDepartment },
                        { label: 'Position', value: detailsDialog.exit.position },
                        { label: 'Resignation date', value: formatDate(detailsDialog.exit.resignationDate) },
                        { label: 'Last working day', value: formatDate(detailsDialog.exit.lastWorkingDate) },
                        {
                          label: 'Notice period',
                          value: detailsDialog.exit.noticePeriod == null ? null : `${detailsDialog.exit.noticePeriod} days`,
                        },
                      ]}
                    />
                  </TabsContent>

                  <TabsContent value="clearance" className="mt-4 space-y-5">
                    <fieldset className="space-y-3">
                      <legend className="text-[13px] font-medium text-gray-700">
                        Clearance checklist ({Object.values(clearanceChecks).filter(Boolean).length} of 4 cleared)
                      </legend>
                      {CLEARANCES.map(([key, label, description]) => (
                        <div key={key} className="flex items-start gap-3">
                          <Checkbox
                            id={`clearance-${key}`}
                            checked={clearanceChecks[key]}
                            aria-invalid={fieldError.clearance && !clearanceChecks[key] ? true : undefined}
                            aria-describedby={fieldError.clearance ? 'clearance-message' : undefined}
                            onCheckedChange={(checked) => setClearanceChecks((previous) => ({ ...previous, [key]: Boolean(checked) }))}
                          />
                          <label htmlFor={`clearance-${key}`} className="text-sm">
                            <span className="font-medium">{label}</span>
                            <span className="block text-muted-foreground">{description}</span>
                          </label>
                        </div>
                      ))}
                      {fieldError.clearance ? (
                        <p id="clearance-message" role="alert" className="text-xs text-status-danger">
                          {fieldError.clearance}
                        </p>
                      ) : null}
                    </fieldset>
                    <DetailList
                      className="border-t pt-5"
                      items={[
                        { label: 'Assets to return', value: detailsDialog.exit.assetsToReturn, wide: true },
                        {
                          label: 'Handover status',
                          value: detailsDialog.exit.handoverStatus ? <StatusBadge status={detailsDialog.exit.handoverStatus} /> : null,
                        },
                        {
                          label: 'Handover recipient',
                          value: [detailsDialog.exit.handoverRecipientName, detailsDialog.exit.handoverRecipientContact]
                            .filter(Boolean)
                            .join('\n'),
                        },
                        { label: 'Handover details', value: detailsDialog.exit.handoverDetails, wide: true },
                        { label: 'Outstanding tasks', value: detailsDialog.exit.outstandingTasks, wide: true },
                      ]}
                    />
                  </TabsContent>

                  <TabsContent value="feedback" className="mt-4 space-y-5">
                    <DetailList
                      items={[
                        {
                          label: 'Experience rating',
                          value: detailsDialog.exit.overallExperienceRating ? `${detailsDialog.exit.overallExperienceRating} of 5` : null,
                        },
                        { label: 'Would recommend the organization', value: detailsDialog.exit.wouldRecommendOrg ? 'Yes' : 'No' },
                        { label: 'Positive experience', value: detailsDialog.exit.positiveExperience, wide: true },
                        { label: 'Areas for improvement', value: detailsDialog.exit.areasForImprovementOrg, wide: true },
                      ]}
                    />
                    <FormField
                      label="Review comment"
                      htmlFor="rejectionReason"
                      error={fieldError.reason}
                      hint="Required if you reject the request"
                    >
                      <Textarea
                        {...fieldAria('rejectionReason', fieldError.reason, true)}
                        value={rejectionReason}
                        onChange={(event) => {
                          setRejectionReason(event.target.value);
                          if (event.target.value.trim()) setFieldError({});
                        }}
                      />
                    </FormField>
                  </TabsContent>
                </Tabs>

                <div className="flex flex-col gap-3 border-t bg-gray-50 px-5 py-3.5">
                  {apiError ? <FormSubmitError>{apiError}</FormSubmitError> : null}
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button variant="secondary" onClick={handleUpdateClearance} disabled={saving}>
                      Update clearance
                    </Button>
                    <Button variant="secondary" onClick={handleRejectFromDetails} disabled={saving}>
                      Reject
                    </Button>
                    <Button onClick={handleApproveFromDetails} disabled={saving}>
                      Submit
                    </Button>
                  </div>
                </div>
              </>
            ) : null}
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
