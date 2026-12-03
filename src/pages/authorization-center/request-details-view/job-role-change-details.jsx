import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export function JobRoleChangeDetails({ item }) {
  const current = item.currentRoleState;
  const currentPermissions = (current?.permissions || []).map((grant) => grant.permission).sort();
  const requestedPermissions = Array.isArray(item.permissions) ? item.permissions : JSON.parse(item.permissions || '[]');
  const fields = [
    ['Title', current?.title, item.title],
    ['Description', current?.description, item.description],
    ['Department', current?.jobRoleDepartment?.name, item.departmentName],
    ['Status', current ? (current.isActive ? 'Active' : 'Inactive') : null, item.isActive ? 'Active' : 'Inactive'],
    ['Permissions', currentPermissions.join(', '), [...requestedPermissions].sort().join(', ')],
  ];
  return (
    <div>
      <h3 className="mb-3 text-sm font-semibold text-gray-700">Job role changes</h3>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Field</TableHead>
            <TableHead>Current</TableHead>
            <TableHead>Requested</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {fields.map(([label, before, after]) => (
            <TableRow key={label}>
              <TableCell className="font-medium">{label}</TableCell>
              <TableCell>{String(before || '—')}</TableCell>
              <TableCell>{String(after || '—')}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
