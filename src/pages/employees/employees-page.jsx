import { employeeService } from '@/api';
import { DebouncedSearch } from '@/components/shared/debounced-search';
import { PaginationIconsOnly } from '@/components/shared/pagination';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { ConfirmDialog, PageHeader } from '@/components/system';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useCompanies } from '@/hooks/use-all-companies';
import { useGlobalContext } from '@/state/context';
import { EmployeeBioDataTable } from '@/pages/employees/employee-bio-data-table';
import { logger } from '@/utils';
import { FilterIcon, RefreshCw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { EmployeeForm } from './employee-form';

export function Employees() {
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [error, setError] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [rows, setRows] = useState(25);
  const [pages, setPages] = useState(1);
  const [currentTab, setCurrentTab] = useState('active');
  const [companyId, setCompanyId] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const abortRef = useRef(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [pendingAction, setPendingAction] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const { allCompanies } = useCompanies();
  const { currentUser } = useGlobalContext();
  const canManageEmployees = (currentUser?.permissions ?? []).some(
    (permission) => permission?.toString().toUpperCase() === 'MANAGE_EMPLOYEES',
  );

  const refresh = () => {
    setRefreshKey((prev) => prev + 1);
  };

  useEffect(() => {
    const controller = new AbortController();
    abortRef.current = controller;

    const loadEmployees = async () => {
      setLoading(true);
      setIsSearching(!!searchQuery);

      try {
        const params = {
          page: currentPage,
          rows,
          search: searchQuery,
          companyId: companyId === 'all' ? '' : companyId,
        };

        let response;

        if (currentTab === 'active') {
          response = await employeeService.getActiveEmployeesV2(params, { signal: controller.signal });
        } else {
          response = await employeeService.getEmployeesV1(
            {
              ...params,
              status: currentTab,
            },
            { signal: controller.signal },
          );
        }

        setEmployees(response.data);
        setPages(response?.pagination?.pages || 1);
      } catch (error) {
        if (controller.signal.aborted) return;

        logger.error({ caller: 'Fetching employees', payload: error });
        toast.error('Error', {
          description: error.message || 'Unable to load employees data.',
        });
      } finally {
        // A cancelled request has been replaced by a newer one, which is still loading.
        if (!controller.signal.aborted) {
          setLoading(false);
          setIsSearching(false);
        }
      }
    };

    loadEmployees();
    return () => {
      controller.abort();
    };
  }, [companyId, currentPage, currentTab, rows, searchQuery, refreshKey]);

  const handleFormSubmit = async (formData) => {
    const { employeeData } = formData;
    setError('');
    try {
      if (editingEmployee) {
        const response = await employeeService.submitModificationRequest(editingEmployee.id, employeeData);
        toast.success('Success', { description: response.message ?? 'Employee details updated successfully' });
      } else {
        const response = await employeeService.createEmployee(employeeData);
        toast.success('Success', { description: response.message ?? 'Employee request submitted for authorization.' });
      }
      setShowForm(false);
      setEditingEmployee(null);
      refresh();
    } catch (error) {
      logger.error({ caller: 'Employee page - handleSubmit', payload: error });
      setError(error?.message || 'Unable to complete request. Kindly contact the administrator');
    }
  };

  const handleEdit = async (employee) => {
    setError('');
    try {
      const response = await employeeService.getEmployeeById(employee.id);
      setEditingEmployee(response.data);
      setShowForm(true);
    } catch (error) {
      logger.error({ caller: 'Employee page - load employee details', payload: error });
      toast.error('Error', { description: error.message || 'Unable to load employee details.' });
    }
  };

  const requestStatusChange = (employee, action) => setPendingAction({ employee, action });

  const confirmStatusChange = async () => {
    const status = { terminate: 'EXITED', suspend: 'SUSPENDED', reinstate: 'ACTIVE' }[pendingAction.action];
    setActionLoading(true);
    setError('');
    try {
      const response = await employeeService.submitModificationRequest(pendingAction.employee.id, { status });
      refresh();
      toast.success('Employee change submitted for authorization', { description: response.message });
      setPendingAction(null);
    } catch (error) {
      const message = error?.message || "Couldn't submit the employee change request.";
      setError(message);
      toast.error('Employee change was not submitted', { description: message });
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8">
      <div className="space-y-6">
        <PageHeader title="Employee directory" description="Add, manage and archive company employees." actions={<div className="flex flex-wrap gap-2">
            <Button variant="outline" size="icon" onClick={refresh} aria-label="Refresh employees" title="Refresh employees">
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            </Button>
            {canManageEmployees ? <Button onClick={() => {
                setEditingEmployee(null);
                setShowForm(true);
                setError('');
              }}>Add employee</Button> : null}
          </div>} />

        <Card>
          <div className="grid gap-4 md:grid-flow-col px-7 pt-5">
            <div className="relative flex items-center">
              <FilterIcon className="absolute left-3 w-4 text-muted-foreground" />
              <Select
                value={companyId}
                onValueChange={(val) => {
                  setCompanyId(val);
                  setCurrentPage(1);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select SBU" />
                </SelectTrigger>

                <SelectContent className="">
                  <SelectItem value="all" className="cursor-pointer">
                    <span className="ps-6 inline-block p-2 w-full">All SBUs</span>
                  </SelectItem>

                  {allCompanies?.map((company) => (
                    <SelectItem key={company.id} value={String(company.id)} className="cursor-pointer">
                      <span className="ps-6 inline-block p-2  w-full">{company.name}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <DebouncedSearch
              value={searchInput}
              placeholder="Search employees"
              onChange={setSearchInput}
              onSearch={(val) => {
                setCurrentPage(1);
                setSearchQuery(val);
              }}
              loading={isSearching}
            />
          </div>
          <Tabs
            className="w-full"
            onValueChange={(val) => {
              setCurrentTab(val);
              setCurrentPage(1);
            }}
            value={currentTab}
          >
            <CardHeader>
              <TabsList className="grid w-full grid-flow-col justify-start">
                <TabsTrigger value="active">Active employees</TabsTrigger>
                <TabsTrigger value="pending_approval">Pending approval</TabsTrigger>
                <TabsTrigger value="on_leave">On leave</TabsTrigger>
                <TabsTrigger value="suspended">Suspended</TabsTrigger>
                <TabsTrigger value="exited">Ex-staff archive</TabsTrigger>
              </TabsList>
            </CardHeader>
            <CardContent className="p-0 min-h-[400px] relative">
              {loading ? (
                <div className="absolute inset-0 bg-white/50 backdrop-blur-[1px] z-10 flex items-center justify-center">
                  <div className="flex items-center gap-2 font-medium text-primary">
                    <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                    Loading
                  </div>
                </div>
              ) : (
                <TabsContent value={currentTab}>
                  <EmployeeBioDataTable
                    employees={employees}
                    onEdit={handleEdit}
                    onTerminate={(employee) => requestStatusChange(employee, 'terminate')}
                    onSuspend={(employee) => requestStatusChange(employee, 'suspend')}
                    onReinstate={(employee) => requestStatusChange(employee, 'reinstate')}
                    canManage={canManageEmployees}
                    currentTab={currentTab}
                  />
                </TabsContent>
              )}
            </CardContent>
            <CardFooter className="my-8 grid gap-y-4 text-center justify-center items-center">
              <p className="text-sm">
                Showing Page {currentPage} of {pages}
              </p>
              <PaginationIconsOnly
                currentPage={currentPage}
                pages={pages}
                setRows={setRows}
                setCurrentPage={setCurrentPage}
                rows={rows}
              />
            </CardFooter>
          </Tabs>
        </Card>
      </div>
      {showForm && canManageEmployees ? (
        <EmployeeForm
          showForm={showForm}
          employee={editingEmployee}
          onSubmit={handleFormSubmit}
          error={error}
          onCancel={() => {
            setShowForm(false);
            setEditingEmployee(null);
          }}
          allCompanies={allCompanies}
        />
      ) : null}
      <ConfirmDialog
        open={Boolean(pendingAction)}
        onOpenChange={(open) => !open && setPendingAction(null)}
        title={`${pendingAction?.action === 'reinstate' ? 'Reinstate' : pendingAction?.action === 'suspend' ? 'Suspend' : 'Move'} this employee${pendingAction?.action === 'terminate' ? ' to the ex-staff archive' : ''}?`}
        description={`A separate authorized reviewer must approve this change before it takes effect for ${pendingAction?.employee?.firstName || 'the employee'}.`}
        confirmLabel={`Submit ${pendingAction?.action || 'change'} request`}
        cancelLabel="Keep current status"
        destructive={pendingAction?.action !== 'reinstate'}
        loading={actionLoading}
        onConfirm={confirmStatusChange}
      />
    </div>
  );
}
