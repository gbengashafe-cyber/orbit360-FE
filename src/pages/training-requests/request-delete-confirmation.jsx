import { trainingService } from '@/api';
import { ConfirmDialog } from '@/components/system';
import { logger } from '@/utils';
import { useState } from 'react';
import { toast } from 'sonner';

export const RequestDeleteConfirmation = ({ onOpenChange, requestToDelete, loadData }) => {
  const [deleting, setDeleting] = useState(false);

  const handleDeleteRequest = async () => {
    setDeleting(true);
    try {
      await trainingService.deleteRequest(requestToDelete.id);
      toast('Training request deleted');
      loadData();
      onOpenChange(false);
    } catch (err) {
      toast.error("Couldn't delete the training request", { description: err?.message });
      logger.error({ caller: 'Error deleting request', payload: err });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <ConfirmDialog
      open={!!requestToDelete}
      onOpenChange={onOpenChange}
      title="Delete this training request?"
      description={`"${requestToDelete?.trainingTitle}" will be removed. This can't be undone.`}
      cancelLabel="Keep request"
      confirmLabel="Delete request"
      destructive
      loading={deleting}
      onConfirm={handleDeleteRequest}
    />
  );
};
