import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export function DepartmentChangeDetails({ item }) {
  const current = item.currentDepartmentState;
  const fields = [
    ['Name', current?.name, item.name],
    ['Description', current?.description, item.description],
    ['Company', current?.company?.name, item.companyName],
    ['Status', current ? (current.isActive ? 'Active' : 'Inactive') : null, item.isActive ? 'Active' : 'Inactive'],
  ];
  return (
    <div>
      <h3 className="mb-3 text-sm font-semibold text-gray-700">Department changes</h3>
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
              <TableCell>{String(before ?? '—')}</TableCell>
              <TableCell>{String(after ?? '—')}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
