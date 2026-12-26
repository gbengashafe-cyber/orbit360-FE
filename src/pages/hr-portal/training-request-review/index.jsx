import { trainingService } from '@/api';
import { Button } from '@/components/ui/button';
import { DataPanel, PageHeader, PriorityBadge, StatusBadge, formatDate, rowOpenProps } from '@/components/system';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useLoad } from '@/hooks/use-load';
import { RefreshCw } from 'lucide-react';
import { useCallback, useState } from 'react';
import {
  REVIEW_SCOPE_LABELS,
  TIMEFRAME_LABELS,
  TRAINING_TYPE_LABELS,
} from '@/pages/training-requests/training.constants';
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
                <TableHead>Submitted</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {trainingRequests.map((_request) => (
                <TableRow key={_request.id} {...rowOpenProps(() => handleEdit(_request))}>
                  <TableCell>{getEmployeeName(_request?.employee)}</TableCell>
                  <TableCell>{TRAINING_TYPE_LABELS[_request.trainingType] ?? _request.trainingType}</TableCell>
                  <TableCell>
                    <PriorityBadge value={_request.priority} />
                  </TableCell>
                  <TableCell>{REVIEW_SCOPE_LABELS[_request.requestScope] ?? _request.requestScope}</TableCell>
                  <TableCell>{TIMEFRAME_LABELS[_request.preferredTimeframe] ?? _request.preferredTimeframe}</TableCell>
                  <TableCell className="whitespace-nowrap">{formatDate(_request.createdAt)}</TableCell>
                  <TableCell>
                    <StatusBadge status={_request.status} />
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
