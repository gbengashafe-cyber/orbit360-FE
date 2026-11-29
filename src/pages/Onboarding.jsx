import React, { useState, useEffect } from 'react';
import { employeeService, onboardingService, departmentService } from '@/api';
import { useGlobalContext } from '@/state/context';
import { useDebounce } from '@/api/apiClient';
import { showToast } from '@/utils/toast';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import Combobox from '@/components/shared/combobox';
import { FileField, FormField, PageHeader } from '@/components/system';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Upload, Loader2, FileText, CheckCircle2, Circle, Trash2 } from 'lucide-react';

const employeeName = (emp) => `${emp.firstName || emp.first_name || ''} ${emp.lastName || emp.last_name || ''}`.trim();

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
  const [employees, setEmployees] = useState([]);
  const [onboardingDocs, setOnboardingDocs] = useState([]);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');
  const [loading, setLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadForm, setUploadForm] = useState({ documentType: '', file: null });
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [docToDelete, setDocToDelete] = useState(null);
  const [accessDenied, setAccessDenied] = useState(false);
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);

  const debouncedQuery = useDebounce(query, 600);

  const { currentUser, isLoadingUser } = useGlobalContext();
  // Mirrors the backend: every onboarding endpoint requires MANAGE_ONBOARDING.
  const canManageOnboarding = (currentUser?.permissions ?? []).some(
    (permission) => permission?.toString().toUpperCase() === 'MANAGE_ONBOARDING',
  );

  useEffect(() => {
    if (isLoadingUser) return;
    if (!canManageOnboarding) {
      setAccessDenied(true);
      setLoading(false);
      return;
    }
    loadData();
    // loadData is redefined each render; run once the user's permissions are known.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoadingUser, canManageOnboarding]);

  // With no search text, the dropdown lists the loaded employees. This must re-run when the employee list
  // arrives; previously it only ran once on mount (before loading finished), so the dropdown stayed empty.
  useEffect(() => {
    if (debouncedQuery.length === 0) {
      setSearchResults(employees);
      setSearchLoading(false);
    }
  }, [debouncedQuery, employees]);

  useEffect(() => {
    const searchEmployees = async () => {
      if (debouncedQuery.length === 0) return;

      setSearchLoading(true);
      try {
        const controller = new AbortController();
        const response = await employeeService.getActiveEmployeesV1(
          {
            rows: 25,
            search: debouncedQuery,
          },
          { signal: controller.signal },
        );
        setSearchResults(response.data || []);
      } catch (error) {
        console.error('Error searching employees:', error);
        setSearchResults([]);
      } finally {
        setSearchLoading(false);
      }
    };

    searchEmployees();
  }, [debouncedQuery]);


  const loadData = async () => {
    setLoading(true);
    setAccessDenied(false);
    try {
      const onboardingData = await onboardingService.getOnboardings(1, 100);

      // Fetch all employees
      let empData = [];
      try {
        const allEmps = await employeeService.getEmployees(1, 1000);
        empData = allEmps?.data || allEmps || [];
      } catch (empError) {
        console.warn('Could not fetch employees:', empError);
        // Fallback: try department employees
        const deptId = currentUser?.employeeData?.departmentId;
        if (deptId) {
          try {
            const deptEmps = await departmentService.getDepartmentEmployees(
              {
                id: deptId,
                page: 1,
                rows: 100,
              },
              { signal: null },
            );
            empData = deptEmps?.data?.employees || deptEmps?.employees || [];
          } catch (deptError) {
            console.warn('Could not fetch department employees:', deptError);
          }
        }
      }

      const employees = Array.isArray(empData) ? empData : [];
      const onboardingDocs = onboardingData?.data || onboardingData || [];

      setEmployees(employees);
      setOnboardingDocs(onboardingDocs);
    } catch (error) {
      console.error('Error loading data:', error);
      if (error?.response?.status === 403 || error?.code === 403) {
        setAccessDenied(true);
      } else {
        showToast.error('Failed to load onboarding data', 'Error');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleUpload = async () => {
    if (!selectedEmployeeId || !uploadForm.documentType) {
      showToast.error('Please select an employee and document type', 'Validation Error');
      return;
    }
    setIsUploading(true);
    try {
      const documentUrl = uploadForm.file
        ? URL.createObjectURL(uploadForm.file)
        : 'https://example.com/documents/placeholder.pdf';

      await onboardingService.createOnboarding({
        employeeId: parseInt(selectedEmployeeId),
        documentType: uploadForm.documentType,
        documentName: uploadForm.file?.name || `${uploadForm.documentType}_Document`,
        documentUrl: documentUrl,
      });

      showToast.success('Document created successfully!', 'Success');
      setUploadForm({ documentType: '', file: null });

      // Refresh documents
      const onboardingData = await onboardingService.getOnboardings(1, 100);
      const onboardingDocs = onboardingData?.data || onboardingData || [];
      setOnboardingDocs(onboardingDocs);
    } catch (error) {
      console.error('Error uploading document:', error);
      showToast.error(error.message || 'Failed to upload document', 'Error');
    } finally {
      setIsUploading(false);
    }
  };

  const selectedEmployee =
    employees.find((emp) => String(emp.id) === selectedEmployeeId) ??
    searchResults.find((emp) => String(emp.id) === selectedEmployeeId);

  const selectedEmployeeDocs = onboardingDocs.filter(
    (doc) => String(doc.employeeId || doc.employee_id) === String(selectedEmployeeId),
  );

  const openDeleteModal = (docId) => {
    setDocToDelete(docId);
    setDeleteModalOpen(true);
  };

  const handleDelete = async () => {
    if (!docToDelete) return;

    setIsUploading(true);
    try {
      await onboardingService.deleteOnboarding(docToDelete);
      showToast.success('Document deleted successfully', 'Success');
      setDeleteModalOpen(false);
      setDocToDelete(null);

      // Refresh documents
      const onboardingData = await onboardingService.getOnboardings(1, 100);
      const onboardingDocs = onboardingData?.data || onboardingData || [];
      setOnboardingDocs(onboardingDocs);
    } catch (error) {
      console.error('Error deleting document:', error);
      showToast.error('Failed to delete document', 'Error');
    } finally {
      setIsUploading(false);
    }
  };

  const getEmployeeChecklist = () => {
    return DOCUMENT_TYPES.map((type) => {
      const doc = selectedEmployeeDocs.find((d) => (d.documentType || d.document_type) === type);
      return {
        id: doc?.id,
        type,
        uploaded: doc?.status === 'submitted' || doc?.status === 'approved',
        documentUrl: doc?.documentUrl || doc?.document_url,
        documentName: doc?.documentName || doc?.document_name,
        uploadedDate: doc?.createdAt || doc?.created_at,
        status: doc?.status,
      };
    });
  };

  if (accessDenied) {
    return (
      <div className="p-4 lg:p-8 min-h-screen" style={{ backgroundColor: '#F5F5F5' }}>
        <div className="max-w-7xl mx-auto">
          <Card className="bg-red-50 border-red-200 shadow-xl">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
                  <FileText className="w-6 h-6 text-red-600" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-red-900">Access Denied</h2>
                  <p className="text-red-700 mt-2">Your account doesn&apos;t have access to employee onboarding.</p>
                  <p className="text-red-600 text-sm mt-2">
                    If you believe you should have access, please contact your HR administrator.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8">
      <div className="space-y-6">
        <PageHeader title="Employee onboarding" description="Manage and track new hire documentation." />

        <Card>
          <CardHeader>
            <CardTitle>Select Employee to Onboard</CardTitle>
          </CardHeader>
          <CardContent>
            <FormField label="Employee" htmlFor="employee-search" className="md:w-1/2">
              <Combobox
                id="employee-search"
                value={selectedEmployeeId}
                // Keep the selected employee available even when the current search doesn't include them.
                items={
                  selectedEmployee && !searchResults.some((emp) => String(emp.id) === selectedEmployeeId)
                    ? [selectedEmployee, ...searchResults]
                    : searchResults
                }
                getValue={(emp) => String(emp.id)}
                getLabel={employeeName}
                getDescription={(emp) =>
                  `${emp.jobRole?.title || emp.job_role?.title || 'N/A'} • ${emp.department?.name || 'N/A'}`
                }
                placeholder="Select an employee"
                searchPlaceholder="Search by name or email"
                emptyText="No employee found."
                isLoading={searchLoading}
                onSearchChange={setQuery}
                onSelect={(emp) => {
                  setSelectedEmployeeId(String(emp.id));
                  setQuery('');
                }}
              />
            </FormField>
          </CardContent>
        </Card>

        {selectedEmployeeId && (
          <div className="grid lg:grid-cols-3 gap-8">
            <div className="lg:col-span-1 space-y-8">
              <Card className="bg-white/90 backdrop-blur-sm border-gray-200 shadow-xl">
                <CardHeader>
                  <CardTitle>Upload Document</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                  <FormField label="Document type" htmlFor="documentType">
                    <Select
                      onValueChange={(value) => setUploadForm({ ...uploadForm, documentType: value })}
                      value={uploadForm.documentType}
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
                  <FormField label="File" htmlFor="fileUpload">
                    <FileField
                      id="fileUpload"
                      file={uploadForm.file}
                      onChange={(file) => setUploadForm({ ...uploadForm, file })}
                    />
                  </FormField>
                  <Button onClick={handleUpload} disabled={isUploading} className="w-full">
                    {isUploading ? <Loader2 className="animate-spin w-4 h-4 mr-2" /> : <Upload className="w-4 h-4 mr-2" />}
                    Upload Document
                  </Button>
                </CardContent>
              </Card>
            </div>

            <div className="lg:col-span-2">
              <Card className="bg-white/90 backdrop-blur-sm border-gray-200 shadow-xl">
                <CardHeader>
                  <CardTitle>Onboarding Checklist</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-4">
                    {getEmployeeChecklist().map((item) => (
                      <li key={item.type} className="flex items-center justify-between p-4 rounded-lg border bg-gray-50/50">
                        <div className="flex items-center gap-3">
                          {item.uploaded ? (
                            <CheckCircle2 className="w-6 h-6 text-green-500" />
                          ) : (
                            <Circle className="w-6 h-6 text-gray-300" />
                          )}
                          <span className="font-medium text-gray-800">{item.type}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          {item.uploaded ? (
                            <>
                              <a href={item.documentUrl} target="_blank" rel="noopener noreferrer">
                                <Button variant="outline" size="sm">
                                  <FileText className="w-4 h-4 mr-2" />
                                  View Document
                                </Button>
                              </a>
                              <Button
                                variant="destructive"
                                size="sm"
                                onClick={() => item.id && openDeleteModal(item.id)}
                                disabled={isUploading}
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </>
                          ) : (
                            <Badge variant="secondary">Pending</Badge>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {/* Delete Confirmation Modal */}
        <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete Document</DialogTitle>
              <DialogDescription>Are you sure you want to delete this document? This action cannot be undone.</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDeleteModalOpen(false)} disabled={isUploading}>
                Cancel
              </Button>
              <Button variant="destructive" onClick={handleDelete} disabled={isUploading}>
                {isUploading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Trash2 className="w-4 h-4 mr-2" />}
                Delete
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
