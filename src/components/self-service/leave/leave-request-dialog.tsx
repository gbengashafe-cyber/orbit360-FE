import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { AlertCircle, Info, Loader2, User } from 'lucide-react';
import { LEAVE_PERIODS, LEAVE_TYPES, MAX_FILE_SIZE_MB } from './constants';
import { LeaveBalanceBar } from './leave-balance-bar';
import { FileUploader } from './leave-file-uploader';

const SectionHeading = ({ children }) => <h3 className="font-semibold text-lg border-b pb-2">{children}</h3>;

export function LeaveRequestDialog({ form, employee, supervisorName, people, balances, isBalancesError }) {
  const {
    formData,
    updateField,
    daysRequested,
    supportingFiles,
    setSupportingFiles,
    handoverFiles,
    setHandoverFiles,
    formError,
    handleSubmit,
    isSubmitting,
  } = form;

  // An employee shouldn't be able to pick themselves as approver or cover
  const candidates = people.filter((person) => String(person.id) !== String(employee.id));

  return (
    <Dialog open={form.isOpen} onOpenChange={(open) => (open ? form.open() : form.close())}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Submit Leave Request</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6 pt-4">
          <Alert variant="info" className="bg-orange-50 border-orange-200">
            <AlertCircle className="h-4 w-4 text-orange-600" />
            <AlertDescription className="text-orange-800">
              Please fill out all relevant fields. While not mandatory, complete information helps expedite the approval process.
            </AlertDescription>
          </Alert>

          <Card>
            <CardHeader className="bg-gray-50 rounded-t-lg p-4">
              <CardTitle className="text-base flex items-center gap-2">
                <User className="w-4 h-4" /> Employee Information
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <span className="font-medium">Full Name:</span>
                <p>{employee.fullName}</p>
              </div>
              <div>
                <span className="font-medium">Employee ID:</span>
                <p>{employee.id}</p>
              </div>
              <div>
                <span className="font-medium">Department:</span>
                <p className="capitalize">{employee.departmentName || 'N/A'}</p>
              </div>
              <div>
                <span className="font-medium">Supervisor:</span>
                <p>{supervisorName}</p>
              </div>
            </CardContent>
          </Card>

          {balances.length > 0 ? (
            <div className="space-y-3">
              <SectionHeading>Leave Balance by Type</SectionHeading>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {balances.map((balance) => (
                  <LeaveBalanceBar key={balance.id} balance={balance} />
                ))}
              </div>
            </div>
          ) : (
            <Alert variant="info" className="bg-blue-50 border-blue-200">
              <Info className="h-4 w-4 text-blue-600" />
              <AlertDescription className="text-blue-800">
                {isBalancesError ? 'Unable to load leave data.' : 'No leave balance available.'}
              </AlertDescription>
            </Alert>
          )}

          <SectionHeading>Leave Details</SectionHeading>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="leave_type">Type of Leave</Label>
              <Select value={formData.leave_type} onValueChange={(value) => updateField('leave_type', value)}>
                <SelectTrigger id="leave_type">
                  <SelectValue placeholder="Select leave type" />
                </SelectTrigger>
                <SelectContent>
                  {LEAVE_TYPES.map(({ value, label }) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="leave_period">Leave Period</Label>
              <Select value={formData.leave_period} onValueChange={(value) => updateField('leave_period', value)}>
                <SelectTrigger id="leave_period">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LEAVE_PERIODS.map(({ value, label }) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="start_date">Start Date</Label>
              <Input
                id="start_date"
                type="date"
                required
                max={`${new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos', year: 'numeric' }).format(new Date())}-12-31`}
                value={formData.start_date}
                onChange={(e) => updateField('start_date', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="end_date">End Date</Label>
              <Input
                id="end_date"
                type="date"
                required
                min={formData.start_date || undefined}
                value={formData.end_date}
                onChange={(e) => updateField('end_date', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="total_days">Total Days</Label>
              <Input id="total_days" value={daysRequested} readOnly className="bg-gray-100 font-bold" />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="reason">Reason for Leave</Label>
            <Textarea
              id="reason"
              value={formData.reason}
              onChange={(e) => updateField('reason', e.target.value)}
              placeholder="Provide a brief reason for your leave request..."
              rows={3}
            />
          </div>

          <FileUploader
            files={supportingFiles}
            setFiles={setSupportingFiles}
            title="Supporting Document(s)"
            description={`e.g., medical certificate for sick leave, travel itinerary, etc. (Max ${MAX_FILE_SIZE_MB}MB per file)`}
            id="supporting_document"
          />

          <SectionHeading>Handover & Backup</SectionHeading>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="selected_supervisor_id">Approving Supervisor</Label>
              <Select
                value={formData.selected_supervisor_id}
                onValueChange={(value) => updateField('selected_supervisor_id', value)}
              >
                <SelectTrigger id="selected_supervisor_id">
                  <SelectValue placeholder="Select your direct supervisor" />
                </SelectTrigger>
                <SelectContent>
                  {candidates.map((person) => (
                    <SelectItem key={person.id} value={String(person.id)}>
                      {person.fullName} - {person.role || person.departmentName || 'N/A'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="emergency_contact">Contact Number (during leave)</Label>
              <Input
                id="emergency_contact"
                value={formData.emergency_contact}
                onChange={(e) => updateField('emergency_contact', e.target.value)}
                placeholder="Your phone number while on leave"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="alternative_email">Alternative Email</Label>
              <Input
                id="alternative_email"
                type="email"
                value={formData.alternative_email}
                onChange={(e) => updateField('alternative_email', e.target.value)}
                placeholder="Alternative email if applicable"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="covering_employee_id">Backup/Reliever Name</Label>
            <Select value={formData.covering_employee_id} onValueChange={(value) => updateField('covering_employee_id', value)}>
              <SelectTrigger id="covering_employee_id">
                <SelectValue placeholder="Select employee to cover your duties" />
              </SelectTrigger>
              <SelectContent>
                {candidates.map((person) => (
                  <SelectItem key={person.id} value={String(person.id)}>
                    {person.fullName} - {person.departmentName || 'N/A'}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="handover_notes">Handover Notes</Label>
            <Textarea
              id="handover_notes"
              value={formData.handover_notes}
              onChange={(e) => updateField('handover_notes', e.target.value)}
              placeholder="Provide detailed instructions for the person covering your duties..."
              rows={4}
            />
          </div>

          <FileUploader
            files={handoverFiles}
            setFiles={setHandoverFiles}
            title="Handover Document(s)"
            description={`Attach any files relevant to your handover. (Max ${MAX_FILE_SIZE_MB}MB per file)`}
            id="handover_document"
          />

          {formError ? (
            <div role="alert" className="px-4 py-3 bg-red-100 text-red-900 rounded-lg">
              {formError}
            </div>
          ) : null}

          <div className="flex justify-end gap-3 pt-4 border-t">
            <Button type="button" variant="outline" onClick={form.close}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Submitting...
                </>
              ) : (
                'Submit Request'
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
