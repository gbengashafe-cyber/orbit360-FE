import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

const fields = [
  ['firstName', 'First name'],
  ['lastName', 'Last name'],
  ['email', 'Email'],
  ['profileImage', 'Profile image'],
  ['employeeId', 'Employee ID'],
  ['profileType', 'Profile type'],
  ['permissionSet', 'Permission set'],
  ['status', 'Account status'],
];

export function UserChangeDetails({ item }) {
  return (
    <div>
      <h3 className="mb-3 text-sm font-semibold text-gray-700">Account changes</h3>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Field</TableHead>
            <TableHead>Current</TableHead>
            <TableHead>Requested</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {fields.map(([key, label]) => (
            <TableRow key={key}>
              <TableCell className="font-medium">{label}</TableCell>
              <TableCell>{String(item.currentUserState?.[key] ?? '—')}</TableCell>
              <TableCell>{String(item[key] ?? '—')}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
