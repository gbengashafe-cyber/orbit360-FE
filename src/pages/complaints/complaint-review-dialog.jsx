import { complaintService } from '@/api';
import { FormSubmitErrorV1 } from '@/components/shared/submit-error';
import { FormField, fieldAria } from '@/components/system';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { logger } from '@/utils';
import { Loader2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ComplaintDetails } from './complaint-details';

/**
 * HR view of a single complaint.
 * HR Officers (MANAGE_COMPLAINTS) make the first-stage decision here.
 * HR Managers authorize in the Authorization Center; here they see the record and its history.
 */
export function ComplaintReviewDialog({ complaint, open, onOpenChange, canReview, canAuthorize, onReviewed }) {
  const [decision, setDecision] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const submittingRef = useRef(false);

  useEffect(() => {
    if (open) {
      setDecision('');
      setNote('');
      setError(null);
      setFieldErrors({});
    }
  }, [open, complaint?.id]);

  const awaitingReview = complaint?.status === 'PENDING_REVIEW';
  const awaitingAuthorization = complaint?.status === 'PENDING_APPROVAL';
  const isOwn = !!complaint?.isOwnComplaint;
  const showReviewForm = canReview && awaitingReview && !isOwn;

  const handleSubmit = async () => {
    if (submittingRef.current) return;

    const found = {};
    if (!decision) found.decision = 'Select a decision';
    if (decision === 'REJECT' && !note.trim()) found.note = 'Enter a reason for rejecting';
    setFieldErrors(found);
    if (Object.keys(found).length) {
      document.getElementById(found.decision ? 'complaint-decision' : 'complaint-note')?.focus();
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setError(null);
    try {
      await complaintService.reviewComplaint(complaint.id, { decision, note: note.trim() });
      toast.success(decision === 'APPROVE' ? 'Complaint sent to HR Manager' : 'Complaint rejected');
      onOpenChange(false);
      onReviewed?.();
    } catch (err) {
      logger.error({ caller: 'Review complaint', payload: { id: complaint?.id, message: err?.message } });
      setError(err?.message || "Couldn't record the decision. Try again.");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(value) => !submitting && onOpenChange(value)}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden flex flex-col gap-y-0 p-0">
        <DialogHeader className="sticky top-0 p-6 border-b bg-white">
          <DialogTitle>Complaint {complaint?.reference}</DialogTitle>
          <DialogDescription>
            {showReviewForm ? 'Review the complaint and record your decision.' : 'Complaint details and approval history.'}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 p-6 overflow-y-auto space-y-6">
          <ComplaintDetails complaint={complaint} audience="hr" />

          {showReviewForm ? (
            <div className="space-y-4 border-t pt-6">
              <FormField label="Decision" htmlFor="complaint-decision" error={fieldErrors.decision} required>
                <Select
                  value={decision}
                  onValueChange={(value) => {
                    setDecision(value);
                    setFieldErrors({});
                  }}
                  disabled={submitting}
                >
                  <SelectTrigger {...fieldAria('complaint-decision', fieldErrors.decision)}>
                    <SelectValue placeholder="Select a decision" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="APPROVE">Approve: send to HR Manager</SelectItem>
                    <SelectItem value="REJECT">Reject</SelectItem>
                  </SelectContent>
                </Select>
              </FormField>
              <FormField
                label={decision === 'REJECT' ? 'Reason for rejection' : 'Note'}
                htmlFor="complaint-note"
                error={fieldErrors.note}
                required={decision === 'REJECT'}
              >
                <Textarea
                  {...fieldAria('complaint-note', fieldErrors.note)}
                  rows={3}
                  maxLength={1000}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  disabled={submitting}
                  placeholder={decision === 'REJECT' ? 'This reason will be visible to the employee' : ''}
                />
              </FormField>
            </div>
          ) : null}

          {isOwn ? (
            <p className="rounded-md border bg-gray-50 p-3 text-sm text-muted-foreground">
                You submitted this complaint, so you can&apos;t review or authorize it. Another HR Officer or HR Manager must
                act on it.
              </p>
          ) : null}

          {canAuthorize && awaitingAuthorization && !isOwn ? (
            <p className="rounded-md border bg-gray-50 p-3 text-sm text-muted-foreground">
                This complaint is awaiting your authorization. Approve or reject it from the Authorization Center.
              </p>
          ) : null}

          {error ? <FormSubmitErrorV1>{error}</FormSubmitErrorV1> : null}
        </div>

        <DialogFooter className="sticky bottom-0 bg-white z-10 border-t p-6">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
            Close
          </Button>
          {showReviewForm ? (
            <Button
              onClick={handleSubmit}
              disabled={submitting}
            >
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Submit decision
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
