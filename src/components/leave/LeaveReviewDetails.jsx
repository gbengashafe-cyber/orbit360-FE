import { useState } from 'react';
import { leaveService } from '@/api';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

const getDocuments = (value) => {
  try {
    const documents = typeof value === 'string' ? JSON.parse(value) : value;
    return Array.isArray(documents) ? documents.filter((document) => document && document.name) : [];
  } catch {
    return [];
  }
};

export default function LeaveReviewDetails({ request }) {
  const [open, setOpen] = useState(false);
  const [balances, setBalances] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const openDetails = async () => {
    setOpen(true);
    setLoading(true);
    setError('');
    try {
      const response = await leaveService.getLeaveBalance(request.employeeId);
      setBalances(response.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load leave balances.');
    } finally {
      setLoading(false);
    }
  };

  const supportingDocuments = getDocuments(request.supporting_documents);
  const handoverDocuments = getDocuments(request.handover_documents);

  const download = async (document) => {
    try {
      const file = await leaveService.downloadDocument(request.id, document.id);
      const url = URL.createObjectURL(file);
      const link = window.document.createElement('a');
      link.href = url;
      link.download = document.name;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      setError('Unable to download the document.');
    }
  };

  const renderDocuments = (documents) =>
    documents.length
      ? documents.map((document, index) =>
          document.id ? (
            <button key={document.id} type="button" className="block text-blue-700 underline" onClick={() => download(document)}>
              {document.name}
            </button>
          ) : (
            <span key={`${document.name}-${index}`} className="block">
              {document.name} (file unavailable)
            </span>
          ),
        )
      : '—';

  return (
    <>
      <Button size="sm" variant="outline" onClick={openDetails}>
        View details
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Leave request details</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <p>
              <strong>Employee:</strong> {request.employee_name}
            </p>
            <p>
              <strong>Description:</strong> {request.reason || '—'}
            </p>
            <p>
              <strong>Handover notes:</strong> {request.handover_notes || '—'}
            </p>
            <p>
              <strong>Supporting documents:</strong> {renderDocuments(supportingDocuments)}
            </p>
            <p>
              <strong>Handover documents:</strong> {renderDocuments(handoverDocuments)}
            </p>
            <div>
              <strong>Leave balances</strong>
              {loading && <p>Loading balances…</p>}
              {error && (
                <p role="alert" className="text-red-700">
                  {error}
                </p>
              )}
              {!loading && !error && !balances.length && <p>No leave balances found.</p>}
              {balances.map((balance) => (
                <p key={balance.id}>
                  {balance.leaveType}: {balance.remainingDays} days remaining
                </p>
              ))}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
