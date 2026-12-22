import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { EmptyState, RowActions, StatusBadge, formatDate } from '@/components/system';

export const EmployeeBioDataTable = ({ employees, onEdit, onTerminate, onReinstate, onSuspend, canManage = false }) => (
  <div className="overflow-x-auto px-5">
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Employee</TableHead>
          <TableHead>SBU</TableHead>
          <TableHead>Department</TableHead>
          <TableHead>Job role</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Hire date</TableHead>
          <TableHead className="w-12"><span className="sr-only">Actions</span></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {employees?.map((employee) => (
          <TableRow
            key={employee.id}
            className={canManage ? 'cursor-pointer' : undefined}
            tabIndex={canManage ? 0 : undefined}
            onClick={() => canManage && onEdit(employee)}
            onKeyDown={(event) => canManage && event.key === 'Enter' && onEdit(employee)}
          >
            <TableCell>
              <p className="font-semibold text-foreground">{employee.firstName} {employee.lastName}</p>
              <p className="text-sm text-muted-foreground">{employee.email}</p>
            </TableCell>
            <TableCell>{employee.company?.name || '—'}</TableCell>
            <TableCell>{employee.department?.name || '—'}</TableCell>
            <TableCell>{employee.jobRole?.title || '—'}</TableCell>
            <TableCell><StatusBadge status={employee.status} /></TableCell>
            <TableCell>{employee.hireDate ? formatDate(employee.hireDate) : '—'}</TableCell>
            <TableCell>
              {canManage ? <RowActions
                ariaLabel={`Actions for ${employee.firstName} ${employee.lastName}`}
                label={`${employee.firstName} ${employee.lastName}`}
                items={[
                  { label: 'Edit details', onSelect: () => onEdit(employee) },
                  {
                    label: 'Reinstate',
                    onSelect: () => onReinstate(employee),
                    hidden: !['suspended', 'exited'].includes(employee.status?.toLowerCase()),
                  },
                  {
                    label: 'Suspend…',
                    onSelect: () => onSuspend(employee),
                    hidden: ['suspended', 'exited'].includes(employee.status?.toLowerCase()),
                    destructive: true,
                  },
                  {
                    label: 'Move to ex-staff archive…',
                    onSelect: () => onTerminate(employee),
                    hidden: employee.status?.toLowerCase() === 'exited',
                    destructive: true,
                  },
                ]}
              /> : <span aria-hidden="true" />}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
    {!employees?.length ? (
      <EmptyState title="No employees in this category" description="Try another employee status or adjust your filters." />
    ) : null}
  </div>
);
