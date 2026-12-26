import { trainingService } from '@/api';
import {
  DataPanel,
  DetailList,
  PageHeader,
  PriorityBadge,
  RowActions,
  StatusBadge,
  formatCurrency,
  formatDate,
  rowOpenProps,
} from '@/components/system';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useLoad } from '@/hooks/use-load';
import { useState } from 'react';
import { RequestDeleteConfirmation } from './request-delete-confirmation';
import { TrainingRequestForm } from './training-request-form';
import { DELIVERY_METHOD_LABELS, SCOPE_LABELS, TIMEFRAME_LABELS, TRAINING_TYPE_LABELS } from './training.constants';

const fetchRequests = () => trainingService.getRequestsByEmployee();
const typeLabel = (request) => TRAINING_TYPE_LABELS[request.trainingType] ?? request.trainingType;
const isRejected = (request) => String(request.status).toUpperCase().includes('REJECT');

export default function RequestTraining() {
  const { data, loading, error, reload: loadData } = useLoad(fetchRequests);
  const requests = data?.data ?? [];
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [viewing, setViewing] = useState(null);
  const [requestToDelete, setRequestToDelete] = useState(null);

  return (
    <div className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8">
      <div className="space-y-6">
        <PageHeader
          title="Training requests"
          description="Request training to enhance your skills and career development."
          actions={<Button onClick={() => setShowRequestForm(true)}>New training request</Button>}
        />

        <DataPanel
          loading={loading}
          error={error}
          onRetry={loadData}
          isEmpty={!requests.length}
          empty={{ title: 'No training requests yet', description: 'Training you request will appear here with its status.' }}
        >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Requested</TableHead>
                <TableHead className="w-12">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {requests.map((request) => (
                <TableRow key={request.id} {...rowOpenProps(() => setViewing(request))}>
                  <TableCell className="min-w-40 font-medium">{request.trainingTitle}</TableCell>
                  <TableCell>{typeLabel(request)}</TableCell>
                  <TableCell>
                    <StatusBadge status={request.status} />
                  </TableCell>
                  <TableCell>
                    <PriorityBadge value={request.priority} />
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{formatDate(request.createdAt)}</TableCell>
                  <TableCell>
                    <RowActions
                      ariaLabel={`Actions for ${request.trainingTitle}`}
                      items={[
                        { label: 'View details', onSelect: () => setViewing(request) },
                        {
                          label: 'Delete request…',
                          onSelect: () => setRequestToDelete(request),
                          hidden: String(request.status).toUpperCase() !== 'PENDING_SUPERVISOR_APPROVAL',
                          destructive: true,
                        },
                      ]}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DataPanel>
      </div>

      {showRequestForm ? (
        <TrainingRequestForm
          open
          onOpenChange={setShowRequestForm}
          onSubmitted={() => {
            setShowRequestForm(false);
            loadData();
          }}
        />
      ) : null}

      <Dialog open={Boolean(viewing)} onOpenChange={(open) => !open && setViewing(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          {viewing ? (
            <>
              <DialogHeader>
                <DialogTitle>{viewing.trainingTitle}</DialogTitle>
                <DialogDescription>Training request</DialogDescription>
              </DialogHeader>
              <DetailList
                items={[
                  { label: 'Status', value: <StatusBadge status={viewing.status} /> },
                  { label: 'Priority', value: <PriorityBadge value={viewing.priority} /> },
                  { label: 'Type', value: typeLabel(viewing) },
                  { label: 'Requested', value: formatDate(viewing.createdAt) },
                  {
                    label: 'For',
                    value:
                      viewing.requestScope === 'TEAM' && viewing.numberOfTeamMembers
                        ? `My team (${viewing.numberOfTeamMembers})`
                        : (SCOPE_LABELS[viewing.requestScope] ?? viewing.requestScope),
                  },
                  { label: 'Delivery', value: DELIVERY_METHOD_LABELS[viewing.deliveryMethod] ?? viewing.deliveryMethod },
                  {
                    label: 'Preferred timeframe',
                    value: TIMEFRAME_LABELS[viewing.preferredTimeframe] ?? viewing.preferredTimeframe,
                  },
                  { label: 'Duration', value: viewing.estimatedDuration },
                  { label: 'Estimated cost', value: formatCurrency(viewing.estimatedCost) },
                  { label: 'Provider', value: viewing.trainingProvider },
                  { label: 'Description', value: viewing.trainingDescription, wide: true },
                  { label: 'Business justification', value: viewing.businessJustification, wide: true },
                  { label: 'Skills to gain', value: viewing.skillsToGain, wide: true },
                  isRejected(viewing) && {
                    label: 'Rejection reason',
                    value: viewing.finalNote || viewing.hrReviewerNote || viewing.supervisorNote,
                    wide: true,
                  },
                ]}
              />
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      {requestToDelete ? (
        <RequestDeleteConfirmation
          onOpenChange={() => setRequestToDelete(null)}
          requestToDelete={requestToDelete}
          loadData={loadData}
        />
      ) : null}
    </div>
  );
}
