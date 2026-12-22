import { useEffect, useMemo, useState } from 'react';
import { employeeService, onboardingService } from '@/api';
import { useGlobalContext } from '@/state/context';
import { useDebounce } from '@/api/apiClient';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import Combobox from '@/components/shared/combobox';
import {
  ConfirmDialog,
  DataPanel,
  FileField,
  FormField,
  PageHeader,
  RowActions,
  StatusBadge,
  formatDate,
} from '@/components/system';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';

const employeeName = (employee = {}) =>
  `${employee.firstName || employee.first_name || ''} ${employee.lastName || employee.last_name || ''}`.trim();

const DOCUMENT_TYPES = [
  'Offer Letter',
  'CV',
  'CBN Approval',
  'Medical Report',
  'References',
  'Guarantor',
  'Credit Bureau Report',
  'Address Verification',
  'Police Report',
  'HMO Registration Form',
];

export default function Onboarding() {
  const { currentUser, isLoadingUser } = useGlobalContext();
  const [employees, setEmployees] = useState([]);
  const [onboardingDocs, setOnboardingDocs] = useState([]);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadForm, setUploadForm] = useState({ documentType: '', file: null });
  const [uploadError, setUploadError] = useState('');
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [review, setReview] = useState(null);
  const [reviewNote, setReviewNote] = useState('');
  const [deleteDocument, setDeleteDocument] = useState(null);
  const debouncedQuery = useDebounce(query, 400);

  const canManageOnboarding = (currentUser?.permissions ?? []).some(
    (permission) => permission?.toString().toUpperCase() === 'MANAGE_ONBOARDING',
  );

  const loadData = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [onboardingData, employeeData] = await Promise.all([
        onboardingService.getOnboardings(1, 100),
        employeeService.getEmployees({ page: 1, rows: 1000 }),
      ]);
      const loadedEmployees = employeeData?.data || employeeData || [];
      setEmployees(Array.isArray(loadedEmployees) ? loadedEmployees : []);
      setOnboardingDocs(onboardingData?.data || onboardingData || []);
    } catch (error) {
      setLoadError(error?.message || 'Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isLoadingUser || !canManageOnboarding) return;
    loadData();
  }, [isLoadingUser, canManageOnboarding]);

  useEffect(() => {
    if (!debouncedQuery) {
      setSearchResults(employees);
      setSearchLoading(false);
      return;
    }
    const controller = new AbortController();
    const search = async () => {
      setSearchLoading(true);
      try {
        const response = await employeeService.getActiveEmployeesV2(
          { rows: 25, search: debouncedQuery },
          { signal: controller.signal },
        );
        setSearchResults(response.data || []);
      } catch (error) {
        if (error.name !== 'AbortError') setSearchResults([]);
      } finally {
        setSearchLoading(false);
      }
    };
    search();
    return () => controller.abort();
  }, [debouncedQuery, employees]);

  const selectedEmployee =
    employees.find((employee) => String(employee.id) === selectedEmployeeId) ??
    searchResults.find((employee) => String(employee.id) === selectedEmployeeId);

  const checklist = useMemo(() => {
    const employeeDocs = onboardingDocs.filter(
      (document) => String(document.employeeId || document.employee_id) === selectedEmployeeId,
    );
    return DOCUMENT_TYPES.map((type) => ({
      type,
      document: employeeDocs.find((item) => (item.documentType || item.document_type) === type),
    }));
  }, [onboardingDocs, selectedEmployeeId]);

  const refreshDocuments = async () => {
    const response = await onboardingService.getOnboardings(1, 100);
    setOnboardingDocs(response?.data || response || []);
  };

  const handleUpload = async () => {
    if (!uploadForm.documentType) return setUploadError('Select a document type.');
    if (!uploadForm.file) return setUploadError('Choose a file to upload.');
    setUploadError('');
    setIsProcessing(true);
    try {
      const formData = new FormData();
      formData.append('employeeId', selectedEmployeeId);
      formData.append('documentType', uploadForm.documentType);
      formData.append('documentName', uploadForm.file.name);
      formData.append('file', uploadForm.file);
      await onboardingService.createOnboarding(formData);
      await refreshDocuments();
      setUploadForm({ documentType: '', file: null });
      toast.success('Onboarding document submitted for review');
    } catch (error) {
      toast.error("Couldn't upload the onboarding document", { description: error?.message });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownload = async (document) => {
    try {
      const value = document.documentUrl || document.document_url || '';
      if (/^https?:\/\//i.test(value)) {
        window.open(value, '_blank', 'noopener,noreferrer');
        return;
      }
      const blob = await onboardingService.downloadOnboarding(document.id);
      const url = URL.createObjectURL(blob);
      const link = window.document.createElement('a');
      link.href = url;
      link.download = document.documentName || document.document_name || 'onboarding-document';
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      toast.error("Couldn't download the onboarding document", { description: error?.message });
    }
  };

  const confirmReview = async () => {
    setIsProcessing(true);
    try {
      await onboardingService.updateOnboarding(review.document.id, {
        status: review.decision,
        notes: reviewNote.trim() || null,
      });
      await refreshDocuments();
      toast.success(`Onboarding document ${review.decision}`);
      setReview(null);
      setReviewNote('');
    } catch (error) {
      toast.error("Couldn't record the onboarding decision", { description: error?.message });
    } finally {
      setIsProcessing(false);
    }
  };

  const confirmDelete = async () => {
    setIsProcessing(true);
    try {
      await onboardingService.deleteOnboarding(deleteDocument.id);
      await refreshDocuments();
      toast('Onboarding document removed');
      setDeleteDocument(null);
    } catch (error) {
      toast.error("Couldn't remove the onboarding document", { description: error?.message });
    } finally {
      setIsProcessing(false);
    }
  };

  if (!isLoadingUser && !canManageOnboarding) {
    return (
      <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
        <PageHeader title="Employee onboarding" description="Manage and track new-hire documentation." />
        <DataPanel error="Your account does not have permission to manage employee onboarding." />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
      <PageHeader title="Employee onboarding" description="Upload, review and track new-hire documentation." />

      <DataPanel loading={loading || isLoadingUser} error={loadError} onRetry={loadData}>
        <div className="p-4 sm:p-5">
          <FormField label="Employee" htmlFor="employee-search" required>
            <Combobox
              id="employee-search"
              value={selectedEmployeeId}
              items={
                selectedEmployee && !searchResults.some((employee) => String(employee.id) === selectedEmployeeId)
                  ? [selectedEmployee, ...searchResults]
                  : searchResults
              }
              getValue={(employee) => String(employee.id)}
              getLabel={employeeName}
              getDescription={(employee) =>
                `${employee.jobRole?.title || employee.job_role?.title || 'Role unavailable'} · ${employee.department?.name || 'Department unavailable'}`
              }
              placeholder="Select an employee"
              searchPlaceholder="Search by name or email"
              emptyText="No employee found."
              isLoading={searchLoading}
              onSearchChange={setQuery}
              onSelect={(employee) => {
                setSelectedEmployeeId(String(employee.id));
                setQuery('');
              }}
            />
          </FormField>
        </div>
      </DataPanel>

      {selectedEmployeeId ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(260px,0.8fr)_minmax(0,2fr)]">
          <Card className="h-fit">
            <CardHeader>
              <CardTitle>Upload document</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <FormField
                label="Document type"
                htmlFor="documentType"
                required
                error={uploadError && !uploadForm.documentType ? uploadError : undefined}
              >
                <Select
                  value={uploadForm.documentType}
                  onValueChange={(value) => {
                    setUploadForm((current) => ({ ...current, documentType: value }));
                    setUploadError('');
                  }}
                >
                  <SelectTrigger id="documentType">
                    <SelectValue placeholder="Select document type" />
                  </SelectTrigger>
                  <SelectContent>
                    {DOCUMENT_TYPES.map((type) => (
                      <SelectItem key={type} value={type}>
                        {type}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
              <FormField
                label="File"
                htmlFor="fileUpload"
                required
                error={uploadError && !uploadForm.file ? uploadError : undefined}
              >
                <FileField
                  id="fileUpload"
                  file={uploadForm.file}
                  onChange={(file) => {
                    setUploadForm((current) => ({ ...current, file }));
                    setUploadError('');
                  }}
                />
              </FormField>
              <Button onClick={handleUpload} disabled={isProcessing}>
                {isProcessing ? 'Uploading…' : 'Upload document'}
              </Button>
            </CardContent>
          </Card>

          <DataPanel title="Onboarding checklist" count={checklist.filter(({ document }) => document?.documentUrl).length}>
            <ul className="divide-y" aria-label={`Onboarding checklist for ${employeeName(selectedEmployee)}`}>
              {checklist.map(({ type, document }) => {
                const hasFile = Boolean(document?.documentUrl || document?.document_url);
                return (
                  <li key={type} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 space-y-1">
                      <p className="font-medium text-foreground">{type}</p>
                      {document ? (
                        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                          <StatusBadge status={document.status} />
                          <span>{document.documentName || document.document_name}</span>
                          <span>· {formatDate(document.createdAt || document.created_at)}</span>
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground">Not uploaded</p>
                      )}
                    </div>
                    {document ? (
                      <RowActions
                        ariaLabel={`Actions for ${type}`}
                        items={[
                          { label: 'Download', onSelect: () => handleDownload(document), hidden: !hasFile },
                          {
                            label: 'Approve',
                            onSelect: () => setReview({ document, decision: 'approved' }),
                            hidden: document.status !== 'submitted',
                          },
                          {
                            label: 'Reject…',
                            onSelect: () => setReview({ document, decision: 'rejected' }),
                            hidden: document.status !== 'submitted',
                            destructive: true,
                          },
                          {
                            label: 'Remove document…',
                            onSelect: () => setDeleteDocument(document),
                            hidden: !hasFile,
                            destructive: true,
                          },
                        ]}
                      />
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </DataPanel>
        </div>
      ) : (
        <DataPanel
          isEmpty
          empty={{ title: 'Select an employee', description: 'Choose an employee to view their onboarding checklist.' }}
        />
      )}

      <ConfirmDialog
        open={Boolean(review)}
        onOpenChange={(open) => !open && setReview(null)}
        title={review?.decision === 'approved' ? 'Approve this document?' : 'Reject this document?'}
        description="The decision will be saved immediately and the employee will be notified."
        confirmLabel={review?.decision === 'approved' ? 'Approve document' : 'Reject document'}
        destructive={review?.decision === 'rejected'}
        loading={isProcessing}
        onConfirm={confirmReview}
      >
        <FormField label="Review note" htmlFor="review-note" hint="Optional">
          <Textarea id="review-note" value={reviewNote} onChange={(event) => setReviewNote(event.target.value)} />
        </FormField>
      </ConfirmDialog>

      <ConfirmDialog
        open={Boolean(deleteDocument)}
        onOpenChange={(open) => !open && setDeleteDocument(null)}
        title="Remove this onboarding document?"
        description="The checklist item will return to pending and its uploaded file will be removed."
        confirmLabel="Remove document"
        cancelLabel="Keep document"
        destructive
        loading={isProcessing}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
