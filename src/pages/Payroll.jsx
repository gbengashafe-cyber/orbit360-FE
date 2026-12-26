import { employeeService, payrollService } from '@/api';
import { PayrollUploadSheet } from '@/components/payroll/PayrollUploadSheet';
import { recentPayPeriods } from '@/components/payroll/pay-periods';
import { generatePayrollCSV } from '@/components/payroll/payroll-csv';
import { PaginationIconsOnly } from '@/components/shared/pagination';
import { FormSubmitError } from '@/components/shared/submit-error';
import {
  ConfirmDialog,
  DataPanel,
  FormField,
  PageHeader,
  RowActions,
  StatCard,
  StatusBadge,
  TablePagination,
  formatCurrency,
  formatDate,
  formatPeriod,
  rowOpenProps,
} from '@/components/system';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useCompanies } from '@/hooks/use-all-companies';
import { useLoad } from '@/hooks/use-load';
import { cn } from '@/lib/utils';
import { useGlobalContext } from '@/state/context';
import { downloadFile } from '@/utils/download-file';
import { describeLoadError } from '@/utils/load-error';
import { hasPermission } from '@/utils/permissions';
import { Loader2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import Payslip from '../components/payroll/Payslip';

const fetchEmployeeStat = () => employeeService.getActiveEmployees({ rows: 1 });

// A figure that isn't known (still loading, or failed to load) is a dash, never zero.
const UNKNOWN = '–';
const REPORTS_PER_PAGE = 10;
const RECORDS_PER_REQUEST = 250; // the most the API returns at once

// Reads every page, so a downloaded report never leaves staff out.
const fetchAllRecords = async ({ companyId, payPeriod }) => {
  const records = new Map();
  let total = 0;
  let pages = 1;
  for (let page = 1; page <= pages; page += 1) {
    const response = await payrollService.getPayrollByPeriod({ companyId, payPeriod, rows: RECORDS_PER_REQUEST, page });
    response.data.forEach((record) => records.set(record.id, record));
    total = response.pagination?.total ?? records.size;
    pages = response.pagination?.pages || 1;
  }
  if (records.size !== total) throw new Error('Payroll changed during the download');
  return [...records.values()];
};

// Net salary comes first, so it stays in view when the breakdown scrolls sideways.
const MONEY_COLUMNS = [
  ['Net salary', 'netSalary'],
  ['Gross', 'grossSalary'],
  ['Rent relief', 'rentRelief'],
  ['Pension', 'pensionDeduction'],
  ['NHF', 'nhfDeduction'],
  ['Loan', 'loanDeduction'],
  ['PAYE tax', 'payeDeduction'],
  ['Total deductions', 'totalDeductions'],
];

export default function Payroll() {
  const { currentUser } = useGlobalContext();
  const canManage = hasPermission(currentUser, 'MANAGE_PAYROLLS');

  const [periods] = useState(() => recentPayPeriods(12));
  const [currentPeriod, setCurrentPeriod] = useState(periods[0]);
  const [companyId, setCompanyId] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [rows, setRows] = useState(25);
  const [viewingPayslip, setViewingPayslip] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [confirmRegenerate, setConfirmRegenerate] = useState(false);
  const [regenerateError, setRegenerateError] = useState(null);
  const [downloading, setDownloading] = useState(false);

  const { allCompanies, loadingCompanies, companiesError, reloadCompanies } = useCompanies();
  const noCompanies = !loadingCompanies && !companiesError && !allCompanies.length;

  useEffect(() => {
    if (allCompanies.length) setCompanyId(String(allCompanies[0].id));
  }, [allCompanies]);

  // Payroll belongs to one SBU, so its records wait until the SBU list has loaded.
  const {
    data: payrollData,
    loading: loadingRecords,
    error: recordsError,
    reload: loadPeriodPayroll,
  } = useLoad(
    useCallback(
      () => payrollService.getPayrollByPeriod({ companyId, payPeriod: currentPeriod, rows, page: currentPage }),
      [companyId, currentPeriod, rows, currentPage],
    ),
    { enabled: Boolean(companyId) },
  );
  const payrollRecords = (payrollData?.data ?? []).filter((record) => record.payPeriod === currentPeriod);
  const pages = payrollData?.pagination?.pages || 1;

  const {
    data: employeeStat,
    loading: loadingEmployeeStat,
    error: employeeStatError,
    reload: loadEmployeeStat,
  } = useLoad(fetchEmployeeStat);

  const reloadPayroll = () => Promise.all([loadEmployeeStat(), loadPeriodPayroll()]);

  const generate = async () => {
    setGenerating(true);
    try {
      const existing = await payrollService.getPayrollBatchByPeriod({ companyId, payPeriod: currentPeriod });
      const status = existing.data?.status?.toUpperCase();

      if (status === 'PENDING_APPROVAL') {
        toast.warning(`Payroll for ${formatPeriod(currentPeriod)} is awaiting approval`, {
          description: 'It must be approved or rejected first.',
        });
        return;
      }
      if (status === 'APPROVED') {
        setRegenerateError(null);
        setConfirmRegenerate(true);
        return;
      }

      await payrollService.generatePayroll(companyId, currentPeriod);
      toast.success(`Payroll for ${formatPeriod(currentPeriod)} generated`, { description: 'It now needs approval.' });
      await reloadPayroll();
    } catch (error) {
      toast.error("Couldn't generate payroll", { description: error?.message || 'Try again in a moment.' });
    } finally {
      setGenerating(false);
    }
  };

  const regenerate = async () => {
    setGenerating(true);
    setRegenerateError(null);
    try {
      // Known defect, held for the payroll owner (F11 in PROJECT-TODO.md): the SBU isn't sent, so the API refuses this.
      // Correcting it would let approved payroll be replaced, which F9 must settle first.
      await payrollService.regeneratePayroll(currentPeriod);
      setConfirmRegenerate(false);
      toast.success(`Payroll for ${formatPeriod(currentPeriod)} regenerated`, { description: 'It now needs approval.' });
      await reloadPayroll();
    } catch (error) {
      setRegenerateError(`Payroll wasn't regenerated, and the approved payroll is unchanged. ${error?.message ?? ''}`);
    } finally {
      setGenerating(false);
    }
  };

  const downloadReport = async () => {
    setDownloading(true);
    try {
      const records = await fetchAllRecords({ companyId, payPeriod: currentPeriod });
      downloadFile(generatePayrollCSV(records), `Payroll_${currentPeriod}_${new Date().toISOString().slice(0, 10)}.csv`);
    } catch (error) {
      toast.error("Couldn't download the payroll report", { description: describeLoadError(error) });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8 print:hidden">
      <div className="space-y-6">
        <PageHeader
          title="Payroll & payments"
          description="Generate monthly payroll for an SBU and keep past reports."
          actions={
            <>
              <Button variant="secondary" onClick={downloadReport} disabled={downloading || !payrollRecords.length}>
                {downloading ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
                Download report (CSV)
              </Button>
              {canManage ? (
                <Button onClick={generate} disabled={generating || !companyId}>
                  {generating ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
                  {generating ? 'Generating…' : 'Generate payroll'}
                </Button>
              ) : null}
            </>
          }
        />

        <div className="grid gap-4 sm:max-w-xl sm:grid-cols-2">
          <FormField label="Pay period" htmlFor="payrollPeriod">
            <Select
              value={currentPeriod}
              onValueChange={(value) => {
                setCurrentPeriod(value);
                setCurrentPage(1);
              }}
            >
              <SelectTrigger id="payrollPeriod">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {periods.map((period) => (
                  <SelectItem key={period} value={period}>
                    {formatPeriod(period)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
          <FormField label="SBU" htmlFor="payrollSbu">
            <Select
              value={companyId}
              onValueChange={(value) => {
                setCompanyId(value);
                setCurrentPage(1);
              }}
              disabled={!allCompanies.length}
            >
              <SelectTrigger id="payrollSbu">
                <SelectValue placeholder="Select SBU" />
              </SelectTrigger>
              <SelectContent>
                {allCompanies.map((company) => (
                  <SelectItem key={company.id} value={String(company.id)}>
                    {company.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
        </div>

        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(15rem,100%),1fr))] gap-4">
          <StatCard
            label="Active employees"
            value={employeeStat ? (employeeStat.pagination?.total ?? 0) : UNKNOWN}
            hint={
              employeeStatError ? (
                <button
                  type="button"
                  className="font-medium text-primary underline"
                  onClick={() => loadEmployeeStat()}
                  disabled={loadingEmployeeStat}
                >
                  Couldn&apos;t load. Try again
                </button>
              ) : null
            }
          />
          <StatCard label="Payslips in this period" value={payrollData ? (payrollData.pagination?.total ?? 0) : UNKNOWN} />
          <StatCard
            label="Total gross pay"
            value={payrollData ? formatCurrency(payrollData.meta?.totalGrossPay ?? 0) : UNKNOWN}
          />
          <StatCard label="Total net pay" value={payrollData ? formatCurrency(payrollData.meta?.totalNetPay ?? 0) : UNKNOWN} />
        </div>

        <DataPanel
          title="Payroll records"
          loading={!companiesError && !noCompanies && loadingRecords}
          error={companiesError ?? recordsError}
          onRetry={companiesError ? reloadCompanies : loadPeriodPayroll}
          isEmpty={!payrollRecords.length}
          empty={
            noCompanies
              ? { title: 'No SBU available', description: 'Payroll records appear once an SBU is set up.' }
              : {
                  title: 'No payroll records for this period',
                  description: `Payroll for ${formatPeriod(currentPeriod)} hasn't been generated for this SBU.`,
                }
          }
          footer={
            <div className="px-4 py-6">
              <PaginationIconsOnly
                currentPage={currentPage}
                pages={pages}
                setRows={setRows}
                setCurrentPage={setCurrentPage}
                rows={rows}
              />
            </div>
          }
        >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Status</TableHead>
                {MONEY_COLUMNS.map(([label]) => (
                  <TableHead key={label} className="whitespace-nowrap text-right">
                    {label}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {payrollRecords.map((record) => (
                <TableRow key={record.id} {...rowOpenProps(() => setViewingPayslip(record))}>
                  <TableCell className="min-w-44">
                    <p className="font-medium">
                      {record.employee?.firstName} {record.employee?.lastName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {[record.employeeAtPayroll?.staffId, record.employeeAtPayroll?.jobRole].filter(Boolean).join(' · ')}
                    </p>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={record.status} />
                  </TableCell>
                  {MONEY_COLUMNS.map(([, field]) => (
                    <TableCell
                      key={field}
                      className={cn('whitespace-nowrap text-right tabular-nums', field === 'netSalary' && 'font-semibold')}
                    >
                      {formatCurrency(record[field])}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DataPanel>

        <UploadedReports canManage={canManage} />

        <ConfirmDialog
          open={confirmRegenerate}
          onOpenChange={setConfirmRegenerate}
          title={`Regenerate payroll for ${formatPeriod(currentPeriod)}?`}
          description="This payroll is already approved. Regenerating replaces its payslips, and the new payroll needs approval again."
          cancelLabel="Keep approved payroll"
          confirmLabel="Regenerate payroll"
          onConfirm={regenerate}
          loading={generating}
          destructive
        >
          {regenerateError ? <FormSubmitError>{regenerateError}</FormSubmitError> : null}
        </ConfirmDialog>
      </div>

      <Dialog open={!!viewingPayslip} onOpenChange={() => setViewingPayslip(null)}>
        <DialogPrintContent>
          <DialogHeader className="sr-only">
            <DialogTitle>Payslip</DialogTitle>
          </DialogHeader>
          {viewingPayslip && (
            <div className="print-container">
              <Payslip payrollRecord={viewingPayslip} employee={viewingPayslip.employee} />
              <div className="no-print sticky bottom-0 flex justify-end border-t bg-gray-50 px-5 py-3.5">
                <Button onClick={() => window.print()}>Print / Save as PDF</Button>
              </div>
            </div>
          )}
        </DialogPrintContent>
      </Dialog>
    </div>
  );
}

/** Reports from earlier periods, kept as files. */
function UploadedReports({ canManage }) {
  const [page, setPage] = useState(1);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [deletePending, setDeletePending] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  const { data, loading, error, reload } = useLoad(
    useCallback(() => payrollService.getUploadedPayrolls({ page, rows: REPORTS_PER_PAGE }), [page]),
  );
  const reports = data?.data ?? [];

  const download = async (report) => {
    try {
      downloadFile(await payrollService.downloadUploadedPayroll(report.id), report.fileName);
    } catch (downloadError) {
      toast.error("Couldn't download the report", { description: downloadError?.message || 'Try again in a moment.' });
    }
  };

  const confirmDelete = async () => {
    setDeletePending(true);
    setDeleteError(null);
    try {
      await payrollService.deleteUploadedPayroll(deleting.id);
      toast('Payroll report deleted', { description: deleting.name });
      setDeleting(null);
      // Deleting the last report on a page leaves that page empty.
      if (reports.length === 1 && page > 1) setPage(page - 1);
      else reload();
    } catch (failure) {
      setDeleteError(`The report wasn't deleted. ${failure?.message ?? 'Try again in a moment.'}`);
    } finally {
      setDeletePending(false);
    }
  };

  return (
    <>
      <DataPanel
        title="Uploaded reports"
        toolbar={
          canManage ? (
            <Button variant="secondary" size="sm" onClick={() => setUploading(true)}>
              Upload past report
            </Button>
          ) : null
        }
        loading={loading}
        error={error}
        onRetry={reload}
        isEmpty={!reports.length}
        empty={{ title: 'No uploaded reports yet', description: 'Past payroll reports you upload will appear here.' }}
        footer={
          <TablePagination page={page} pageSize={REPORTS_PER_PAGE} total={data?.pagination?.total} onPageChange={setPage} />
        }
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Report</TableHead>
              <TableHead>Pay period</TableHead>
              <TableHead>Uploaded by</TableHead>
              <TableHead>Uploaded</TableHead>
              <TableHead className="w-12">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {reports.map((report) => (
              <TableRow key={report.id}>
                <TableCell className="min-w-40 break-words font-medium">{report.name}</TableCell>
                <TableCell className="whitespace-nowrap">{formatPeriod(report.payPeriod)}</TableCell>
                <TableCell>{report.uploader?.email ?? '—'}</TableCell>
                <TableCell className="whitespace-nowrap">{formatDate(report.createdAt)}</TableCell>
                <TableCell>
                  <RowActions
                    ariaLabel={`Actions for ${report.name}`}
                    items={[
                      { label: 'Download', onSelect: () => download(report) },
                      {
                        label: 'Delete report…',
                        onSelect: () => {
                          setDeleteError(null);
                          setDeleting(report);
                        },
                        hidden: !canManage,
                        destructive: true,
                      },
                    ]}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </DataPanel>

      {uploading ? (
        <PayrollUploadSheet
          onClose={() => setUploading(false)}
          onUploaded={() => {
            setUploading(false);
            // The new report is listed first.
            if (page === 1) reload();
            else setPage(1);
          }}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete this payroll report?"
        description={deleting ? `${deleting.name} (${formatPeriod(deleting.payPeriod)}) and its file will be removed permanently.` : ''}
        cancelLabel="Keep report"
        confirmLabel="Delete report"
        onConfirm={confirmDelete}
        loading={deletePending}
        destructive
      >
        {deleteError ? <FormSubmitError>{deleteError}</FormSubmitError> : null}
      </ConfirmDialog>
    </>
  );
}

export const DialogPrintContent = ({ children, className }) => {
  return (
    <DialogContent
      className={cn('print-dialog max-h-[80vh] max-w-[95%] overflow-y-auto border-0 p-0 lg:max-w-4xl', className)}
    >
      {children}
    </DialogContent>
  );
};
