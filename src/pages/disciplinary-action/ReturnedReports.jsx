import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { Table, TableHeader, TableHead, TableRow, TableBody, TableCell } from '@/components/ui/table';
import { DataPanel, StatusBadge, formatDateTime } from '@/components/system';
import { DISCIPLINARY_ROUTES as routes } from './disciplinary-action.routes';

export default function ReturnedReports({ cases }) {
  return (
    <DataPanel
      title="Returned for Edit"
      count={cases.length}
      isEmpty={!cases.length}
      empty={{ title: 'No reports awaiting correction', description: 'Reports returned to you by the HR Manager appear here.' }}
    >
      <Table>
        <TableHeader>
          <TableRow>
            {[
              'Case Reference',
              'Employee Name',
              'Report Version',
              'Date Returned',
              'Returned By',
              'Sections Requiring Correction',
              'Correction Instructions',
              'Current Status',
              'Action',
            ].map((label) => (
              <TableHead key={label}>{label}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {cases.map((c) => {
            const review = c.approvalHistory?.at(-1);
            return (
              <TableRow key={c.id}>
                <TableCell>{c.reference}</TableCell>
                <TableCell>{c.employeeName}</TableCell>
                <TableCell>{review?.version ?? 'Unrecorded'}</TableCell>
                <TableCell>{review ? formatDateTime(review.date) : 'Unrecorded'}</TableCell>
                <TableCell>{review?.reviewer || 'Unrecorded'}</TableCell>
                <TableCell>{review?.sections.join(', ') || 'Unrecorded'}</TableCell>
                <TableCell>{review?.reason || 'No saved return instructions.'}</TableCell>
                <TableCell>
                  <StatusBadge status={c.status} />
                </TableCell>
                <TableCell>
                  <Button variant="outline" asChild>
                    <Link to={routes.reportReview + '?case=' + encodeURIComponent(c.reference)}>Open returned report</Link>
                  </Button>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </DataPanel>
  );
}
