import { loanService } from '@/api/loan.service';
import { LoanUtil } from '@/components/cooperative/loan.utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader, StatusBadge, formatDate } from '@/components/system';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Banknote, MoreHorizontal, RefreshCw, TrendingUp, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { LoanForm } from './loan-form';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { useGlobalContext } from '@/state/context';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

export default function Cooperative() {
  const { currentUser } = useGlobalContext();
  const canManageLoans = (currentUser?.permissions ?? []).some((permission) => String(permission).toUpperCase() === 'MANAGE_LOANS');
  const [eventLoan, setEventLoan] = useState(null);
  const [eventDate, setEventDate] = useState('');
  const [submittingEvent, setSubmittingEvent] = useState(false);
  const [loans, setLoans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showLoanForm, setShowLoanForm] = useState(false);
  const [editingLoan, setEditingLoan] = useState({ principalAmount: 0 });
  const [totalLoaned, setTotalLoaned] = useState(0);
  const [paidOff, setPaidOff] = useState(0);
  const [activeLoans, setActiveLoaned] = useState(0);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [loanDashboard, loansData] = await Promise.all([loanService.getLoanDashboard(), loanService.getLoans()]);

      setTotalLoaned(loanDashboard.data.activeLoanSum || 0);
      setPaidOff(loanDashboard.data.paidOffLoans || 0);
      setActiveLoaned(loanDashboard.data.activeLoans || 0);

      const enrichedLoans = loansData.data.map((loan) => {
        const { monthlyDeduction, totalRepayment } = LoanUtil.calculations(loan);
        return {
          ...loan,
          employeeName: loan.employee ? `${loan.employee.firstName} ${loan.employee.lastName}` : 'Unknown',
          employeeEmail: loan.employee ? loan.employee.email : null,
          monthlyDeduction,
          totalRepayment,
        };
      });

      setLoans(enrichedLoans);
    } catch (error) {
      console.error('Error loading cooperative data:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const downloadRepaymentSchedule = (loan) => {
    const monthNumber = (date) => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1;
    const first = Math.max(monthNumber(loan.startDate), monthNumber(loan.disbursementDate) + 1);
    const payoffMonth = loan.payoffDate ? monthNumber(loan.payoffDate) : Infinity;
    const rows = [['Period', 'Scheduled instalment']];
    for (let offset = 0; offset < loan.tenureMonths; offset++) {
      const month = first + offset;
      if (month >= payoffMonth) {break;}
      const period = `${Math.floor(month / 12)}-${String(month % 12 + 1).padStart(2, '0')}`;
      rows.push([period, Number(loan.monthlyDeduction).toFixed(2)]);
    }
    const blob = new Blob([rows.map((row) => row.join(',')).join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `loan-repayment-schedule-${loan.id}.csv`;
    link.click();
    window.URL.revokeObjectURL(url);
  };

  const handleEdit = (loan) => {
    setEditingLoan(loan);
    setShowLoanForm(true);
  };

  const submitEvent = async (event) => {
    event.preventDefault();
    setSubmittingEvent(true);
    try {
      await loanService.requestEvent(eventLoan.id, eventLoan.status === 'ACTIVE' ? 'PAYOFF' : 'DISBURSEMENT', eventDate);
      toast.success('Loan event submitted for approval');
      setEventLoan(null);
      setEventDate('');
      await loadData();
    } catch (error) {
      toast.error('Unable to submit loan event', { description: error.message });
    } finally {
      setSubmittingEvent(false);
    }
  };

  const getEmployeeName = (employee) => {
    return employee ? `${employee.firstName} ${employee.lastName}` : 'Unknown';
  };

  if (loading) {
    return <div className="p-8 text-center text-muted-foreground">Loading loans…</div>;
  }

  return (
    <div className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8">
      <div className="space-y-6">
        <Dialog open={!!eventLoan} onOpenChange={(open) => { if (!open) { setEventLoan(null); setEventDate(''); } }}>
          <DialogContent>
            <DialogHeader><DialogTitle>Request loan {eventLoan?.status === 'ACTIVE' ? 'payoff' : 'disbursement'}</DialogTitle><DialogDescription>Another authorised user must approve this request.</DialogDescription></DialogHeader>
            <form onSubmit={submitEvent} className="space-y-4">
              <div><Label htmlFor="loan-event-date">Effective date</Label><Input id="loan-event-date" type="date" required value={eventDate} onChange={(event) => setEventDate(event.target.value)} /></div>
              <Button type="submit" disabled={submittingEvent}>{submittingEvent ? 'Submitting…' : 'Submit for approval'}</Button>
            </form>
          </DialogContent>
        </Dialog>
        <PageHeader title="Cooperative / thrift and loans" description="Manage employee loans." actions={<div className="flex gap-2">
            <Button variant="outline" size="icon" onClick={loadData}>
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </Button>
          </div>} />
        {showLoanForm ? (
          <LoanForm
            key={editingLoan?.id ?? 'new'}
            loan={editingLoan}
            showForm={showLoanForm}
            setShowForm={setShowLoanForm}
            onCancel={() => setShowLoanForm(false)}
            loadData={loadData}
          />
        ) : null}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Disbursed (Active)</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">₦{totalLoaned.toLocaleString()}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Loans</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{activeLoans}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Paid Off Loans</CardTitle>
              <Banknote className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{paidOff}</div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardContent className="pt-6">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Principal</TableHead>
                  <TableHead>Monthly Deduction</TableHead>
                  <TableHead>Start Date</TableHead>
                  <TableHead>End Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loans.map((loan) => (
                  <TableRow key={loan.id}>
                    <TableCell>{getEmployeeName(loan?.employee)}</TableCell>
                    <TableCell className="capitalize">{loan.loanType?.name?.toUpperCase()}</TableCell>
                    <TableCell>₦{loan.principalAmount?.toLocaleString()}</TableCell>
                    <TableCell>₦{loan.monthlyDeduction?.toLocaleString()}</TableCell>
                    <TableCell>{formatDate(loan.startDate)}</TableCell>
                    <TableCell>{formatDate(loan.endDate)}</TableCell>
                    <TableCell><StatusBadge status={loan.status} /></TableCell>
                    <TableCell>
                      <DropdownMenu modal={false}>
                        <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label="Loan actions"><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => handleEdit(loan)}>View</DropdownMenuItem>
                          <DropdownMenuItem disabled={!loan.disbursementDate} onSelect={() => downloadRepaymentSchedule(loan)}>Schedule</DropdownMenuItem>
                          {canManageLoans && ['PENDING_DISBURSEMENT', 'ACTIVE'].includes(loan.status) && <DropdownMenuItem onSelect={() => setEventLoan(loan)}>{loan.status === 'ACTIVE' ? 'Request payoff' : 'Request disbursement'}</DropdownMenuItem>}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
                {loans.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center h-24">
                      No loans found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
