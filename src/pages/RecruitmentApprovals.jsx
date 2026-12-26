import { useState, useEffect } from 'react';
import { recruitmentService, userService } from '@/api';
import { showToast } from '@/utils/toast';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { AccessDenied, EmptyState, PageHeader, StatusBadge, formatDate } from '@/components/system';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Loader2, Eye, MapPin, Briefcase as JobIcon, Calendar, DollarSign } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';

export default function RecruitmentApprovals() {
  const [pendingJobs, setPendingJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [denied, setDenied] = useState(false);
  const [approvalDialog, setApprovalDialog] = useState({
    open: false,
    jobId: null,
    action: null,
    comment: ''
  });
  const [detailsDialog, setDetailsDialog] = useState({
    open: false,
    job: null
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const userResponse = await userService.getCurrentUser();
      const user = userResponse?.data || userResponse;

      const hasPermission = user?.permissions?.includes('APPROVE_JOB_POSTINGS');

      if (!hasPermission) {
        setDenied(true);
        return;
      }

      const response = await recruitmentService.getJobPostings(1, 100);
      const allJobs = response?.data || response || [];
      const pending = Array.isArray(allJobs)
        ? allJobs.filter(job => job.status === 'PENDING_APPROVAL')
        : [];

      console.log('Pending jobs:', pending);
      setPendingJobs(pending);
    } catch (error) {
      console.error('Error loading recruitment approvals:', error);
      showToast.error('Failed to load job postings', 'Error');
    } finally {
      setLoading(false);
    }
  };

  const handleApprovalAction = (jobId, action) => {
    setApprovalDialog({
      open: true,
      jobId,
      action,
      comment: ''
    });
  };

  const handleConfirmApproval = async () => {
    const { jobId, action, comment } = approvalDialog;

    if (action === 'reject' && !comment.trim()) {
      showToast.error('A rejection reason is required', 'Validation Error');
      return;
    }

    try {
      if (action === 'approve') {
        await recruitmentService.approveJobPosting(jobId, comment);
        showToast.success('Job posting approved successfully', 'Success');
      } else {
        await recruitmentService.rejectJobPosting(jobId, comment);
        showToast.success('Job posting rejected successfully', 'Success');
      }

      setApprovalDialog({ open: false, jobId: null, action: null, comment: '' });
      await loadData();
    } catch (error) {
      console.error('Error processing approval:', error);
      showToast.error(error?.response?.data?.message || 'Failed to process approval', 'Error');
    }
  };

  if (loading) {
    return (
      <div className="p-8 flex justify-center items-center h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-blue-700" />
      </div>
    );
  }

  if (denied) return <AccessDenied description="Only HR Managers can approve job postings." />;

  return (
    <div className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8">
      <div className="space-y-6">
        <PageHeader title="Recruitment approvals" description="Review pending job postings." />

        {pendingJobs.length === 0 ? (
          <Card>
            <CardContent><EmptyState title="No pending approvals" description="There are no job postings awaiting your approval." /></CardContent>
          </Card>
        ) : (
          <div className="space-y-4 max-w-2xl">
              {pendingJobs.map((job) => (
                <Card key={job.id}>
                  <CardContent className="p-6">
                    <div className="space-y-4">
                      {/* Header Section */}
                      <div className="flex justify-between items-start gap-4">
                        <div className="flex-1">
                          <div className="flex items-start gap-3">
                            <div className="flex-1">
                              <h3 className="font-bold text-lg text-gray-900">
                                {job.title}
                              </h3>
                              <p className="text-sm text-gray-500 mt-1">{job.department}</p>
                            </div>
                          </div>
                        </div>
                        <StatusBadge status={job.status} />
                      </div>

                      {/* Details Grid */}
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="flex items-start gap-2">
                          <MapPin className="w-4 h-4 text-gray-400 mt-0.5 flex-shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-gray-500 uppercase">Location</p>
                            <p className="text-sm font-medium text-gray-900 truncate">{job.location}</p>
                          </div>
                        </div>

                        <div className="flex items-start gap-2">
                          <JobIcon className="w-4 h-4 text-gray-400 mt-0.5 flex-shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-gray-500 uppercase">Type</p>
                            <p className="text-sm font-medium text-gray-900 capitalize">{job.employment_type?.replace('_', ' ') || 'N/A'}</p>
                          </div>
                        </div>

                        <div className="flex items-start gap-2">
                          <Calendar className="w-4 h-4 text-gray-400 mt-0.5 flex-shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-gray-500 uppercase">Posted</p>
                            <p className="text-sm font-medium text-gray-900">{formatDate(job.posted_date)}</p>
                          </div>
                        </div>

                        {job.salary_range_min && job.salary_range_max && (
                          <div className="flex items-start gap-2">
                            <DollarSign className="w-4 h-4 text-gray-400 mt-0.5 flex-shrink-0" />
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-gray-500 uppercase">Salary</p>
                              <p className="text-sm font-medium text-gray-900 truncate">${(Number(job.salary_range_min) / 1000000).toFixed(1)}M - ${(Number(job.salary_range_max) / 1000000).toFixed(1)}M</p>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Actions */}
                      <div className="flex gap-2 pt-2 border-t">
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1"
                          onClick={() => setDetailsDialog({ open: true, job })}
                        >
                          <Eye className="w-4 h-4 mr-2" /> View Details
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
          </div>
        )}

        {/* Job Details Dialog */}
        <Dialog open={detailsDialog.open} onOpenChange={(open) => {
          if (!open) setDetailsDialog({ open: false, job: null });
        }}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Job Posting Details - {detailsDialog.job?.title}</DialogTitle>
            </DialogHeader>
            {detailsDialog.job && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs font-semibold text-gray-500">Job Title</p>
                    <p className="text-sm font-medium">{detailsDialog.job.title}</p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-gray-500">Department</p>
                    <p className="text-sm font-medium">{detailsDialog.job.department}</p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-gray-500">Location</p>
                    <p className="text-sm font-medium">{detailsDialog.job.location}</p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-gray-500">Employment Type</p>
                    <p className="text-sm font-medium">{detailsDialog.job.employment_type?.replace('_', ' ').toUpperCase()}</p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-gray-500">Posted Date</p>
                    <p className="text-sm font-medium">{formatDate(detailsDialog.job.posted_date)}</p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-gray-500">Status</p>
                    <StatusBadge status={detailsDialog.job.status} />
                  </div>
                </div>

                {detailsDialog.job.salary_range_min && detailsDialog.job.salary_range_max && (
                  <div>
                    <p className="text-xs font-semibold text-gray-500 mb-2">Salary Range</p>
                    <p className="text-sm font-medium">
                      ${Number(detailsDialog.job.salary_range_min).toLocaleString()} - ${Number(detailsDialog.job.salary_range_max).toLocaleString()}
                    </p>
                  </div>
                )}

                <div>
                  <p className="text-xs font-semibold text-gray-500 mb-2">Description</p>
                  <p className="text-sm whitespace-pre-wrap bg-gray-50 p-3 rounded">{detailsDialog.job.description || 'No description provided'}</p>
                </div>

                {detailsDialog.job.requirements && (
                  <div>
                    <p className="text-xs font-semibold text-gray-500 mb-2">Requirements</p>
                    <p className="text-sm whitespace-pre-wrap bg-gray-50 p-3 rounded">{detailsDialog.job.requirements}</p>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex gap-3 mt-6 pt-4 border-t">
                  <Button
                    variant="outline"
                    onClick={() => setDetailsDialog({ open: false, job: null })}
                  >
                    Close
                  </Button>
                  <div className="ml-auto flex gap-2">
                    <Button
                      variant="outline"
                      onClick={() => {
                        handleApprovalAction(detailsDialog.job.id, 'reject');
                        setDetailsDialog({ open: false, job: null });
                      }}
                    >
                      Reject
                    </Button>
                    <Button
                      onClick={() => {
                        handleApprovalAction(detailsDialog.job.id, 'approve');
                        setDetailsDialog({ open: false, job: null });
                      }}
                    >
                      Approve
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Approval Confirmation Dialog */}
        <Dialog
          open={approvalDialog.open && approvalDialog.action === 'approve'}
          onOpenChange={(open) => {
            if (!open) setApprovalDialog({ open: false, jobId: null, action: null, comment: '' });
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Approve Job Posting</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <p className="text-gray-700">
                Are you sure you want to approve this job posting? It will be published and visible to applicants.
              </p>
              <div className="flex gap-3 justify-end">
                <Button
                  variant="outline"
                  onClick={() =>
                    setApprovalDialog({ open: false, jobId: null, action: null, comment: '' })
                  }
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleConfirmApproval}
                >
                  Confirm Approval
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        <Dialog
          open={approvalDialog.open && approvalDialog.action === 'reject'}
          onOpenChange={(open) => {
            if (!open) setApprovalDialog({ open: false, jobId: null, action: null, comment: '' });
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Reject Job Posting</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <p className="text-gray-700">
                Are you sure you want to reject this job posting?
              </p>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Rejection reason (required)
                </label>
                <Textarea
                  placeholder="Provide a reason for rejection..."
                  value={approvalDialog.comment}
                  onChange={(e) =>
                    setApprovalDialog({ ...approvalDialog, comment: e.target.value })
                  }
                />
              </div>
              <div className="flex gap-3 justify-end">
                <Button
                  variant="outline"
                  onClick={() =>
                    setApprovalDialog({ open: false, jobId: null, action: null, comment: '' })
                  }
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleConfirmApproval}
                >
                  Confirm Rejection
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
