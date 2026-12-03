import {
  departmentService,
  employeeService,
  exitService,
  leaveService,
  payrollService,
  recruitmentService,
  trainingService,
  userService,
} from '@/api';
import { authorizationService } from '@/api/authorization.service';
import { loanService } from '@/api/loan.service';
import { jobRoleService } from '@/api/job-role.service';
import { companyService } from '@/api/company.service';
import { PaginationIconsOnly } from '@/components/shared/pagination';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useGlobalContext } from '@/state/context';
import { logger } from '@/utils';
import { ClipboardList, RefreshCw, XCircle } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { AuthorizationViewDialog } from './authorization-center-dialog';
import { TransactionsTable } from './transaction-table';

export default function AuthorizationCenterWIP() {
  const [loading, setLoading] = useState(true);
  const [viewingItem, setViewingItem] = useState(null);
  const [activeModule, setActiveModule] = useState('loans');
  const [tabIsLoading, setTabIsLoading] = useState(true);
  const [authorizing, setAuthorizing] = useState(false);
  const [pendingStats, setPendingStats] = useState({ total: 0, breakdown: {} });
  const [pendingItems, setPendingItems] = useState({});
  const [pendingItemsPagination, setPendingItemsPagination] = useState({});
  const [rows, setRows] = useState(25);
  const [approverNote, setApprovalNote] = useState('');
  const [authorizeError, setAuthorizeError] = useState('');
  const { currentUser } = useGlobalContext();
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = () => {
    setRefreshKey((prev) => prev + 1);
  };

  const closeItem = () => {
    setAuthorizeError('');
    setViewingItem(null);
    setApprovalNote('');
  };

  const getPendingCount = useCallback(async () => {
    setLoading(true);
    try {
      const result = await authorizationService.getPendingCount();
      setPendingStats(result.data);
    } catch (error) {
      logger.error({ caller: 'List pending auth count', error });
      toast.error('Error', { description: error.message || 'Could not load pending authorization count' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    getPendingCount();
  }, [getPendingCount, refreshKey]);

  useEffect(() => {
    const modules = Object.keys(pendingStats.breakdown);
    if (modules.length && !modules.includes(activeModule)) setActiveModule(modules[0]);
  }, [activeModule, pendingStats.breakdown]);

  useEffect(() => {
    return () => {
      setAuthorizeError(null);
    };
  }, [refreshKey]);

  const currentPagination = pendingItemsPagination[activeModule]?.page || 1;

  const loadPendingModuleItems = useCallback(async () => {
    try {
      if (!pendingStats.breakdown[activeModule]) {
        return;
      }
      setTabIsLoading(true);
      const result = await authorizationService.getModulePending(activeModule, {
        rows,
        page: currentPagination,
      });
      setPendingItems((prev) => ({ ...prev, ...{ [activeModule]: result.data } }));
      setPendingItemsPagination((prev) => ({ ...prev, ...{ [activeModule]: result.pagination } }));
    } catch (error) {
      logger.error({ caller: `Load pending ${activeModule} items`, payload: error });
      toast.error('Error', { description: error.message || `Unable to load pending ${activeModule} items` });
    } finally {
      setTabIsLoading(false);
    }
  }, [activeModule, currentPagination, pendingStats.breakdown, rows]);

  useEffect(() => {
    loadPendingModuleItems();
  }, [loadPendingModuleItems, refreshKey]);

  const handleAuthorize = async (item, action, moduleName) => {
    setAuthorizing(true);
    setAuthorizeError(null);
    try {
      let responsePayload;

      if (
        action === 'reject' &&
        !approverNote &&
        !['users', 'job roles', 'departments', 'companies'].includes(moduleName)
      ) {
        setAuthorizeError('Note is required if action is `Reject`');
        return;
      }

      switch (moduleName) {
        case 'companies':
          responsePayload = await companyService.reviewChange(
            item.id,
            action === 'approve' ? 'approval' : 'rejection',
            approverNote,
          );
          break;
        case 'departments':
          responsePayload = await departmentService.reviewChange(
            item.id,
            action === 'approve' ? 'approval' : 'rejection',
            approverNote,
          );
          break;
        case 'job roles':
          responsePayload = await jobRoleService.reviewChange(
            item.id,
            action === 'approve' ? 'approval' : 'rejection',
            approverNote,
          );
          break;
        case 'users':
          responsePayload = await userService.reviewChangeRequest(
            item.id,
            action === 'approve' ? 'approval' : 'rejection',
            approverNote,
          );
          break;
        case 'loans': {
          action === 'approve'
            ? (responsePayload = await loanService.approveLoan(item.id, { approverNote }))
            : (responsePayload = await loanService.rejectLoan(item.id, { approverNote }));
          break;
        }
        case 'payrolls': {
          action === 'approve'
            ? (responsePayload = await payrollService.approvePayrollBatch(item.id, { approverNote }))
            : (responsePayload = await payrollService.rejectPayrollBatch(item.id, { approverNote }));
          break;
        }
        case 'employees':
          action === 'approve'
            ? (responsePayload = await employeeService.approveMaintenance(item.id))
            : (responsePayload = await employeeService.rejectMaintenance(item.id));
          break;
        case 'job postings':
          action === 'approve'
            ? (responsePayload = await recruitmentService.approveJobPosting(item.id))
            : (responsePayload = await recruitmentService.rejectJobPosting(item.id));
          break;
        case 'leaves':
          action === 'approve'
            ? (responsePayload = await leaveService.updateLeaveStatus(item.id, 'APPROVED'))
            : (responsePayload = await leaveService.updateLeaveStatus(item.id, 'REJECTED'));
          break;
        case 'training requests': {
          item.status === 'PENDING_HR_APPROVAL'
            ? (responsePayload = await trainingService.finalApprove(item.id, action === 'approve', approverNote))
            : (responsePayload = await trainingService.supervisorApprove(item.id, action === 'approve', approverNote));

          break;
        }
        case 'exits': {
          responsePayload = await exitService.approveExit(item.id, action === 'approve' ? 'approved' : 'rejected');
          break;
        }

        default:
          throw new Error(`Authorization is not handled for module '${moduleName}'`);
      }

      if (responsePayload?.message) {
        toast.success('Success', { description: responsePayload.message });
      } else {
        toast.success('Success', {
          description: `${moduleName} ${action === 'approve' ? 'authorized' : 'rejected'} successfully`,
        });
      }
      closeItem();
      refresh();
    } catch (error) {
      logger.error({ caller: 'Handle item authorization', payload: error });
      setAuthorizeError(error.message || 'Unable to process this request. Kindly contact the system administrator');
      toast.error('Error', {
        description: error.message || 'Unable to process this request. Kindly contact the system administrator',
      });
    } finally {
      setAuthorizing(false);
    }
  };

  const userRole = (currentUser?.role || '').toString().toLowerCase();
  const permissions = Array.isArray(currentUser?.permissions)
    ? currentUser.permissions.map((permission) => permission?.toString().toLowerCase())
    : [];

  const hasApprovalPermission =
    permissions.includes('approve_exits') ||
    permissions.includes('approve_recruitment') ||
    permissions.includes('approve_all_requests') ||
    permissions.some((permission) => permission.includes('approve'));

  const isUserAdmin = currentUser?.profileType === 'ADMIN' && currentUser?.permissionSet === 'USER_ADMIN';
  const supervisorCanAuthorize = currentUser?.isSupervisor && activeModule === 'leaves';
  const canAuthorize = ['users', 'job roles', 'departments', 'companies'].includes(activeModule)
    ? isUserAdmin && Number(viewingItem?.requestedBy) !== Number(currentUser?.id)
    : hasApprovalPermission || userRole === 'admin' || supervisorCanAuthorize;

  const openItem = async (item) => {
    if (activeModule === 'companies') {
      try {
        const response = item.companyId ? await companyService.getCompanyById(item.companyId) : null;
        setViewingItem({ ...item, currentCompanyState: response?.data || null });
      } catch (error) {
        toast.error('Error', { description: error.message || 'Unable to load the current company.' });
      }
      return;
    }
    if (activeModule === 'departments') {
      try {
        const [response, company] = await Promise.all([
          item.departmentId ? departmentService.getDepartmentById(item.departmentId) : null,
          companyService.getCompanyById(item.companyId),
        ]);
        setViewingItem({ ...item, currentDepartmentState: response?.data || null, companyName: company.data?.name });
      } catch (error) {
        toast.error('Error', { description: error.message || 'Unable to load the current department.' });
      }
      return;
    }
    if (activeModule === 'job roles') {
      try {
        const [response, department] = await Promise.all([
          item.jobRoleId ? jobRoleService.getJobRoleById(item.jobRoleId) : null,
          departmentService.getDepartmentById(item.departmentId),
        ]);
        setViewingItem({ ...item, currentRoleState: response?.data || null, departmentName: department.data?.name });
      } catch (error) {
        toast.error('Error', { description: error.message || 'Unable to load the current job role.' });
      }
      return;
    }
    if (activeModule !== 'users') return setViewingItem(item);
    try {
      const response = item.userId ? await userService.getUserById(item.userId) : null;
      setViewingItem({ ...item, currentUserState: response?.data || null });
    } catch (error) {
      toast.error('Error', { description: error.message || 'Unable to load the current account.' });
    }
  };

  return (
    <div className="p-4 lg:p-8 min-h-screen" style={{ backgroundColor: '#F5F5F5' }}>
      <div className="max-w-7xl mx-auto space-y-8">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-gradient-to-br from-purple-700 to-purple-800 rounded-2xl flex items-center justify-center shadow-lg shadow-purple-700/25">
            <ClipboardList className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Authorization Center</h1>
            <p className="text-gray-600">Central hub for all authorizations and approvals</p>
          </div>
        </div>

        <div className="grid md:grid-flow-col gap-4 md:justify-between items-end">
          <Card className=" bg-white/90 backdrop-blur-sm border-gray-200 shadow-xl shadow-gray-200/50">
            <CardContent className="p-6">
              <div className="flex gap-x-8 items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Pending Authorization</p>
                  <p className="text-2xl font-bold text-yellow-600">{loading ? 0 : pendingStats.total}</p>
                </div>
                <XCircle className="w-8 h-8 text-yellow-600" />
              </div>
            </CardContent>
          </Card>

          <Button variant="outline" size="icon" onClick={refresh} title={'Refresh'}>
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>

        <Card className="bg-white/90 backdrop-blur-sm border-gray-200 shadow-xl shadow-gray-200/50">
          <CardHeader>
            <CardTitle>All Authorizations</CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs value={activeModule} onValueChange={setActiveModule}>
              <TabsList className="flex flex-wrap justify-start h-auto gap-x-4">
                {Object.keys(pendingStats.breakdown)?.length
                  ? Object.keys(pendingStats.breakdown).map((_module, index) => (
                      <TabsTrigger value={_module} key={index} className="capitalize py-3 px-8">
                        {_module} ({pendingStats?.breakdown?.[_module]})
                      </TabsTrigger>
                    ))
                  : null}
              </TabsList>

              <TabsContent value={activeModule} className=" mt-6">
                <TransactionsTable
                  moduleName={activeModule}
                  transactions={pendingItems[activeModule]}
                  setViewingItem={openItem}
                  pagination={pendingItemsPagination[activeModule]}
                  setRows={setRows}
                  isLoading={tabIsLoading}
                />
                <div className="my-6 mt-14">
                  <PaginationIconsOnly
                    currentPage={pendingItemsPagination[activeModule]?.page}
                    pages={pendingItemsPagination[activeModule]?.pages || 1}
                    setRows={setRows}
                    setCurrentPage={(val) =>
                      setPendingItemsPagination((prev) => ({
                        ...prev,
                        [activeModule]: { ...prev[activeModule], page: val },
                      }))
                    }
                    rows={rows}
                  />
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
        {viewingItem ? (
          <AuthorizationViewDialog
            authorizeError={authorizeError}
            viewingItem={viewingItem}
            onOpenChange={(open) => {
              if (!open) closeItem();
            }}
            canAuthorize={canAuthorize}
            handleAuthorize={handleAuthorize}
            authorizing={authorizing}
            moduleName={activeModule}
            setApprovalNote={setApprovalNote}
            approverNote={approverNote}
          />
        ) : null}
      </div>
    </div>
  );
}
