import { DataPanel, TablePagination } from '@/components/system';
import Payslip from '@/components/payroll/Payslip';
import { Button } from '@/components/ui/button';
import { Dialog, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { DialogPrintContent } from '@/pages/Payroll';
import { Printer } from 'lucide-react';
import { useState } from 'react';
import { PAYSLIPS_PER_PAGE } from './use-payslips';

export const PayslipHistoryList = ({ records, isLoading, error, onRetry, emptyDescription, page, total, onPageChange }) => {
  const [selectedRecord, setSelectedRecord] = useState(null);
  const employee = records?.[0]?.employee;

  const handlePrint = () => {
    window.print();
  };

  return (
    <DataPanel
      title="Payslip history"
      toolbar={employee ? <p className="text-sm text-muted-foreground">{`${employee.firstName} ${employee.lastName}`}</p> : null}
      loading={isLoading}
      error={error}
      onRetry={onRetry}
      isEmpty={!records?.length}
      empty={{ title: 'No payslips found', description: emptyDescription }}
      footer={<TablePagination page={page} pageSize={PAYSLIPS_PER_PAGE} total={total} onPageChange={onPageChange} />}
    >
      <ul className="space-y-3 p-4">
        {records?.map((record) => (
          <li
            key={record.id}
            className="flex justify-between items-center p-4 border rounded-lg hover:bg-gray-50 transition-colors"
          >
            <div>
              <p className="font-semibold text-gray-800">
                {new Date(record.payPeriod).toLocaleDateString('en-US', { year: 'numeric', month: 'long' })}
              </p>
              <p className="text-sm text-gray-500">
                Net Pay: ₦{record.netSalary.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
            </div>
            <Dialog open={selectedRecord?.id === record.id} onOpenChange={(isOpen) => !isOpen && setSelectedRecord(null)}>
              <DialogTrigger asChild>
                <Button variant="outline" onClick={() => setSelectedRecord(record)}>
                  View Payslip
                </Button>
              </DialogTrigger>
              <DialogPrintContent>
                {selectedRecord && (
                  <>
                    <DialogHeader className="sr-only">
                      <DialogTitle>Payslip</DialogTitle>
                      <DialogDescription>Salary statement for the selected pay period.</DialogDescription>
                    </DialogHeader>
                    <Payslip payrollRecord={selectedRecord} employee={selectedRecord?.employee} />
                    <div className="sticky bottom-0 py-6 px-4 bg-gray-200 flex justify-end no-print">
                      <Button onClick={handlePrint}>
                        <Printer className="w-4 h-4 mr-2" />
                        Print / Save as PDF
                      </Button>
                    </div>
                  </>
                )}
              </DialogPrintContent>
            </Dialog>
          </li>
        ))}
      </ul>
    </DataPanel>
  );
};
