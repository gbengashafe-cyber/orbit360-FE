import { useState } from 'react';
import { toast } from 'sonner';
import { documentService } from '@/api';
import { ConfirmDialog, DataPanel, RowActions, TablePagination, formatDate } from '@/components/system';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ReasonDialog } from './DocumentDialogs';

const itemType = (request) => (request.deletionType === 'FOLDER' ? 'Folder' : 'Document');
const requesterName = ({ requester, requestedBy }) =>
  requester ? `${requester.firstName ?? ''} ${requester.lastName ?? ''}`.trim() : `User ${requestedBy}`;

/** Deletion queue for reviewers. Requesters see their own requests here but cannot decide them. */
export function DeletionRequests({ queue, currentUserId, onPageChange, onRetry, onDecided }) {
  const [approving, setApproving] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [saving, setSaving] = useState(false);

  const approve = async () => {
    setSaving(true);
    try {
      await documentService.approveDeletion(approving.id);
      toast.success(`${itemType(approving)} deleted`, { description: approving.itemName });
    } catch (error) {
      toast.error("Couldn't approve the deletion", { description: error?.message });
    } finally {
      setSaving(false);
      setApproving(null);
      onDecided();
    }
  };

  const reject = async (reason) => {
    try {
      await documentService.rejectDeletion(rejecting.id, reason);
      toast.success('Deletion request rejected', { description: rejecting.itemName });
      setRejecting(null);
      onDecided();
    } catch (error) {
      return error?.message || "Couldn't reject the request. Try again.";
    }
  };

  return (
    <>
      <DataPanel
        loading={queue.loading}
        error={queue.error}
        onRetry={onRetry}
        isEmpty={!queue.requests.length}
        empty={{ title: 'No deletion requests', description: 'Requests waiting for a decision will appear here.' }}
        footer={<TablePagination page={queue.page} pageSize={queue.pageSize} total={queue.total} onPageChange={onPageChange} />}
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Item</TableHead>
              <TableHead className="hidden sm:table-cell">Type</TableHead>
              <TableHead className="hidden sm:table-cell">Requested by</TableHead>
              <TableHead className="hidden md:table-cell">Requested on</TableHead>
              <TableHead className="w-12">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {queue.requests.map((request) => {
              const isOwn = Number(request.requestedBy) === Number(currentUserId);
              return (
                <TableRow key={request.id}>
                  <TableCell>
                    <div className="min-w-0 space-y-1">
                      <p className="break-all font-medium text-foreground">{request.itemName}</p>
                      {request.requesterComment ? (
                        <p className="break-words text-xs text-muted-foreground">Reason: {request.requesterComment}</p>
                      ) : null}
                      <p className="text-xs text-muted-foreground sm:hidden">
                        {itemType(request)} · {requesterName(request)} · {formatDate(request.createdAt)}
                      </p>
                      {isOwn ? (
                        <p className="text-xs text-muted-foreground">You requested this, so another reviewer must decide.</p>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">{itemType(request)}</TableCell>
                  <TableCell className="hidden sm:table-cell">{requesterName(request)}</TableCell>
                  <TableCell className="hidden tabular-nums md:table-cell">{formatDate(request.createdAt)}</TableCell>
                  <TableCell className="text-right">
                    <RowActions
                      ariaLabel={`Actions for ${request.itemName}`}
                      items={[
                        { label: 'Reject…', onSelect: () => setRejecting(request), hidden: isOwn },
                        { label: 'Approve deletion…', onSelect: () => setApproving(request), destructive: true, hidden: isOwn },
                      ]}
                    />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </DataPanel>

      <ConfirmDialog
        open={Boolean(approving)}
        onOpenChange={(open) => !open && setApproving(null)}
        title={`Delete "${approving?.itemName ?? ''}"?`}
        description={
          approving?.deletionType === 'FOLDER'
            ? 'The folder, its subfolders and every document inside them will be permanently deleted.'
            : 'The document and its file will be permanently deleted.'
        }
        confirmLabel="Approve deletion"
        cancelLabel="Keep item"
        destructive
        loading={saving}
        onConfirm={approve}
      />
      <ReasonDialog
        open={Boolean(rejecting)}
        onOpenChange={(open) => !open && setRejecting(null)}
        title="Reject this deletion request?"
        description={`"${rejecting?.itemName ?? ''}" will be kept and the requester will be notified.`}
        confirmLabel="Reject request"
        cancelLabel="Keep reviewing"
        reasonLabel="Reason for rejection"
        reasonRequired
        destructive
        onSubmit={reject}
      />
    </>
  );
}
