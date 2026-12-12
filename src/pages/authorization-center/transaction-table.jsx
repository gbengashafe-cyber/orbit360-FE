import { StatusBadge } from '@/components/system';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Loader2 } from 'lucide-react';
import { getRequestStatus } from './authorization-constants';
import { getTransactionProps } from './authorization-center.util';

export function TransactionsTable({ moduleName, transactions, setViewingItem, isLoading }) {
  if (isLoading) {
    return <Loader2 className="w-8 h-8 animate-spin text-blue-700" />;
  }

  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow className="bg-gray-50">
            <TableHead>Type</TableHead>
            <TableHead>Title/Description</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Created Date</TableHead>
            <TableHead>{moduleName === 'loans' ? 'Reviewed By' : 'Created By'}</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {transactions?.length > 0 ? (
            transactions.map((transaction) => {
              const { type, description, initiator, createdAt } = getTransactionProps(transaction, moduleName);
              const status = getRequestStatus(transaction, moduleName);
              return (
                <TableRow key={`${type}-${transaction.id}`}>
                  <TableCell className="font-medium capitalize">{type}</TableCell>
                  <TableCell className="text-ellipsis text-nowrap overflow-hidden max-w-36">{description}</TableCell>
                  <TableCell>
                    <StatusBadge status={status} />
                  </TableCell>
                  <TableCell>{createdAt}</TableCell>
                  <TableCell>{initiator || 'N/A'}</TableCell>
                  <TableCell>
                    <Button size="sm" variant="outline" onClick={() => setViewingItem(transaction)}>
                      View
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })
          ) : (
            <TableRow>
              <TableCell colSpan={6} className="text-center py-8 text-gray-500">
                No transactions found
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}
