import { trainingService } from '@/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DataPanel, PageHeader } from '@/components/system';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useLoad } from '@/hooks/use-load';
import { RefreshCw, ViewIcon } from 'lucide-react';
import { useCallback, useState } from 'react';
import { getStatusColor } from '../../authorization-center/authorization-center.util';
import { format } from 'date-fns';
import { TrainingRequestReviewForm } from './training-request-review-form';
import { PaginationIconsOnly } from '@/components/shared/pagination';

export function TrainingRequestReview() {
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [editingTraining, setEditingTraining] = useState({});
  const [rows, setRows] = useState(25);
  const [currentPage, setCurrentPage] = useState(1);
  const {
    data,
    loading,
    error,
    reload: loadData,
  } = useLoad(useCallback(() => trainingService.getRequests({ rows, page: currentPage }), [currentPage, rows]));
  const trainingRequests = data?.data ?? [];
  const pages = data?.pagination?.pages || 1;

  const handleEdit = (training) => {
    setEditingTraining(training);
    setShowRequestForm(true);
  };

  const getEmployeeName = (employee) => {
    return employee ? `${employee.firstName} ${employee.lastName}` : 'Unknown';
  };

  return (
    <div className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8">
      <div className="space-y-6">
        <PageHeader
          title="Training request review"
          description="Manage employee training requests."
          actions={
            <Button
              variant="outline"
              size="icon"
              onClick={() => loadData()}
              aria-label="Refresh training requests"
              title="Refresh training requests"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </Button>
          }
        />

        {showRequestForm ? (
          <TrainingRequestReviewForm
            key={editingTraining?.id ?? 'new'}
            trainingRequest={editingTraining}
            showForm={showRequestForm}
            setShowForm={setShowRequestForm}
            onCancel={() => {
              setShowRequestForm(false);
            }}
            onSubmit={loadData}
          />
        ) : null}

        <DataPanel
          loading={loading}
          error={error}
          onRetry={loadData}
          isEmpty={!trainingRequests.length}
          empty={{ title: 'No training requests', description: 'Requests awaiting review will appear here.' }}
          footer={
            <div className="px-4 py-6">
              <PaginationIconsOnly
                setCurrentPage={setCurrentPage}
                setRows={setRows}
                rows={rows}
                pages={pages}
                currentPage={currentPage}
              />
            </div>
          }
        >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Scope</TableHead>
                <TableHead>Timeframe</TableHead>
                <TableHead>Date Submitted</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {trainingRequests.map((_request) => (
                <TableRow key={_request.id}>
                  <TableCell>{getEmployeeName(_request?.employee)}</TableCell>
                  <TableCell className="capitalize">{_request.trainingType}</TableCell>
                  <TableCell>{_request.priority}</TableCell>
                  <TableCell>{_request.requestScope}</TableCell>
                  <TableCell>{_request.preferredTimeframe}</TableCell>
                  <TableCell>{format(_request.createdAt, 'dd-MMM-yyyy')}</TableCell>
                  <TableCell>
                    <Badge className={getStatusColor(_request.status?.toLowerCase())}>
                      {_request.status.replace('_', ' ')}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={() => handleEdit(_request)}>
                        <ViewIcon />
                        View
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DataPanel>
      </div>
    </div>
  );
}
