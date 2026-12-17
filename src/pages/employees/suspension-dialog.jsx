import { useEffect, useState } from 'react';
import { employeeService } from '@/api';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';

export function SuspensionDialog({ employee, onClose }) {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [payPercentage, setPayPercentage] = useState('');
  const [ending, setEnding] = useState(null);
  const [endingDate, setEndingDate] = useState('');
  const [requestType, setRequestType] = useState('CREATE');

  useEffect(() => {
    let active = true;
    employeeService.getSuspensions(employee.id)
      .then((response) => { if (active) {setHistory(response.data);} })
      .catch((error) => { if (active) {toast.error('Unable to load suspensions', { description: error.message });} })
      .finally(() => { if (active) {setLoading(false);} });
    return () => { active = false; };
  }, [employee.id]);

  const submit = async (event) => {
    event.preventDefault();
    const suspension = requestType === 'CANCEL' ? { requestType, suspensionId: ending.id }
      : requestType === 'LIFT' ? { requestType, suspensionId: ending.id, endDate: endingDate }
      : { requestType, ...(ending ? { suspensionId: ending.id } : {}), startDate, endDate: endDate || null, payPercentage: Number(payPercentage) };
    setSaving(true);
    try {
      await employeeService.submitModificationRequest(employee.id, { suspension });
      toast.success('Suspension request submitted for approval');
      onClose();
    } catch (error) {
      toast.error('Unable to submit suspension request', { description: error.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open) {onClose();} }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Suspension terms</DialogTitle>
          <DialogDescription>{employee.firstName} {employee.lastName}</DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <h3 className="font-medium">Approved suspensions</h3>
          {loading ? <p>Loading…</p> : history.length === 0 ? <p>No approved suspensions.</p> : history.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-2 rounded border p-2 text-sm">
              <span>{item.startDate} – {item.endDate || 'Ongoing'} · {item.payPercentage}% pay · {item.status === 'CANCELLED' ? 'Cancelled' : item.status === 'CLOSED' ? 'Closed' : 'Approved'}</span>
              {item.status === 'ACTIVE' && <div className="flex flex-wrap gap-1">
                <Button type="button" variant="outline" size="sm" onClick={() => { setEnding(item); setRequestType('AMEND'); setStartDate(item.startDate); setEndDate(item.endDate || ''); setPayPercentage(String(item.payPercentage)); }}>Amend</Button>
                <Button type="button" variant="outline" size="sm" onClick={() => { setEnding(item); setRequestType('LIFT'); setEndingDate(''); }}>Recall</Button>
                <Button type="button" variant="outline" size="sm" onClick={() => { setEnding(item); setRequestType('CANCEL'); }}>Cancel</Button>
              </div>}
            </div>
          ))}
        </div>
        <form onSubmit={submit} className="space-y-4">
          <h3 className="font-medium">{requestType === 'CANCEL' ? 'Request cancellation' : requestType === 'LIFT' ? 'Request recall' : requestType === 'AMEND' ? 'Request an amendment' : 'Request a suspension'}</h3>
          {requestType === 'LIFT' ? (
            <div><Label htmlFor="suspension-ending">End date</Label><Input id="suspension-ending" type="date" required min={ending.startDate} value={endingDate} onChange={(event) => setEndingDate(event.target.value)} /></div>
          ) : requestType !== 'CANCEL' ? (
            <>
              <div><Label htmlFor="suspension-start">Start date</Label><Input id="suspension-start" type="date" required value={startDate} onChange={(event) => setStartDate(event.target.value)} /></div>
              <div><Label htmlFor="suspension-end">End date (optional)</Label><Input id="suspension-end" type="date" min={startDate} value={endDate} onChange={(event) => setEndDate(event.target.value)} /></div>
              <div><Label htmlFor="suspension-pay">Pay percentage</Label><Input id="suspension-pay" type="number" min="0" max="100" step="1" required value={payPercentage} onChange={(event) => setPayPercentage(event.target.value)} /></div>
            </>
          ) : <p>The suspension can only be cancelled before it starts.</p>}
          <div className="flex gap-2">
            <Button type="submit" disabled={loading || saving}>{saving ? 'Submitting…' : 'Submit for approval'}</Button>
            {ending && <Button type="button" variant="outline" onClick={() => { setEnding(null); setRequestType('CREATE'); setStartDate(''); setEndDate(''); setPayPercentage(''); }}>New suspension</Button>}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
