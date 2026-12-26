import { StatusBadge, formatDate, rowOpenProps } from '@/components/system';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { getRequestStatus } from './authorization-constants';
import { getTransactionProps } from './authorization-center.util';

const sentenceCase = (value) => {
  const words = String(value ?? '—').replace(/_/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** Opening the request is the only action, so the whole row opens it (DESIGN.md §6 Dropdown menu). */
export function TransactionsTable({ moduleName, transactions, setViewingItem }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Type</TableHead>
          <TableHead>Description</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Created</TableHead>
          <TableHead>{moduleName === 'loans' ? 'Reviewed by' : 'Created by'}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {transactions.map((transaction) => {
          const { type, description, initiator, createdAt } = getTransactionProps(transaction, moduleName);
          return (
            <TableRow key={`${type}-${transaction.id}`} {...rowOpenProps(() => setViewingItem(transaction))}>
              <TableCell className="font-medium">{sentenceCase(type)}</TableCell>
              <TableCell className="max-w-72 truncate" title={description}>
                {description}
              </TableCell>
              <TableCell>
                <StatusBadge status={getRequestStatus(transaction, moduleName)} />
              </TableCell>
              <TableCell className="whitespace-nowrap">{createdAt}</TableCell>
              <TableCell>{initiator || '—'}</TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

/** Staff Movement requests open on their own page. */
export function StaffMovementTable({ movements, onOpen }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Reference</TableHead>
          <TableHead>Employee</TableHead>
          <TableHead>Proposed assignment</TableHead>
          <TableHead>Expected resumption</TableHead>
          <TableHead>Status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {movements.map((movement) => (
          <TableRow key={movement.id} {...rowOpenProps(() => onOpen(movement))}>
            <TableCell className="font-medium">{movement.reference || 'Movement #' + movement.id}</TableCell>
            <TableCell>{movement.employee?.name || 'Restricted'}</TableCell>
            <TableCell>
              {movement.proposed?.departmentName || '—'}
              <span className="block text-xs text-muted-foreground">{movement.proposed?.companyName}</span>
            </TableCell>
            <TableCell className="whitespace-nowrap">{formatDate(movement.expectedResumptionDate)}</TableCell>
            <TableCell>
              <StatusBadge status={movement.status} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
