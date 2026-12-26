import { LoanUtil } from '@/components/cooperative/loan.utils';
import { FormSubmitError } from '@/components/shared/submit-error';
import { DetailList, FormField, fieldAria, formatDateTime } from '@/components/system';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { PENDING_STATES } from '@/constants/pendingState';
import { useRef, useState } from 'react';
import { getTransactionProps } from './authorization-center.util';
import { getRequestStatus, moduleLabel } from './authorization-constants';
import { RequestDetailsView } from './request-details-view';

const DEFAULT_ERROR = "The request couldn't be processed. Try again in a moment.";

export const AuthorizationViewDialog = ({ moduleName, onOpenChange, viewingItem, canAuthorize, authorizing, onAuthorize }) => {
  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState('');
  const [error, setError] = useState('');
  const noteRef = useRef(null);
  const { initiator } = getTransactionProps(viewingItem, moduleName);
  const status = getRequestStatus(viewingItem, moduleName);
  const canDecide = canAuthorize && PENDING_STATES.includes(status?.toLowerCase());

  const submit = async (action) => {
    setError('');
    if (action === 'reject' && !note.trim()) {
      setNoteError('Add a note explaining why you are rejecting this request');
      noteRef.current?.focus();
      return;
    }
    setNoteError('');
    try {
      await onAuthorize(viewingItem, action, note.trim());
    } catch (submitError) {
      setError(submitError?.message || DEFAULT_ERROR);
    }
  };

  return (
    <Dialog open={!!viewingItem} onOpenChange={authorizing ? undefined : onOpenChange}>
      <DialogContent className="flex max-h-[90vh] max-w-3xl flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="border-b px-5 py-4 pr-14">
          <DialogTitle>{moduleLabel(moduleName)}: request details</DialogTitle>
          <DialogDescription>
            {canDecide ? 'Check the details, then authorize or reject the request.' : 'You can view this request but not decide it.'}
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5">
          <RequestDetailsView
            item={moduleName === 'loans' ? { ...viewingItem, _calculations: LoanUtil.calculations(viewingItem) } : viewingItem}
            moduleName={moduleName}
          />
          <DetailList
            className="border-t pt-5"
            items={[
              { label: 'Created', value: formatDateTime(viewingItem.createdAt) },
              { label: moduleName === 'loans' ? 'Reviewed by' : 'Created by', value: initiator },
              viewingItem.approvedBy && { label: 'Approved by', value: viewingItem.approvedBy },
              viewingItem.approvedBy && { label: 'Approval date', value: formatDateTime(viewingItem.approvedDate) },
            ]}
          />
          {canDecide ? (
            <FormField label="Note" htmlFor="approverNote" error={noteError} hint="Required if you reject the request">
              <Textarea
                ref={noteRef}
                {...fieldAria('approverNote', noteError, true)}
                value={note}
                onChange={(event) => {
                  setNote(event.target.value);
                  if (event.target.value.trim()) setNoteError('');
                }}
              />
            </FormField>
          ) : null}
        </div>
        {canDecide ? (
          <div className="flex flex-col gap-3 border-t bg-gray-50 px-5 py-3.5">
            {error ? <FormSubmitError>{error}</FormSubmitError> : null}
            <div className="flex justify-end gap-2">
              <Button onClick={() => submit('reject')} disabled={authorizing} variant="secondary">
                Reject
              </Button>
              <Button onClick={() => submit('approve')} disabled={authorizing}>
                {authorizing ? 'Processing…' : 'Authorize'}
              </Button>
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
};
