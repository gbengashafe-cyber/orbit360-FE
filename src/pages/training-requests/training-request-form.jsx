import { trainingService } from '@/api';
import { FormField, FormSection, FormSheet, fieldAria } from '@/components/system';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useNotificationCenter } from '@/context/NotificationCenterContext';
import { useState } from 'react';
import { toast } from 'sonner';
import {
  DELIVERY_METHOD_LABELS,
  PRIORITY_LABELS,
  SCOPE_LABELS,
  TIMEFRAME_LABELS,
  TRAINING_TYPE_LABELS,
} from './training.constants';

const INITIAL_VALUES = {
  trainingType: '',
  trainingTitle: '',
  trainingDescription: '',
  businessJustification: '',
  skillsToGain: '',
  deliveryMethod: '',
  preferredTimeframe: '',
  estimatedDuration: '',
  estimatedCost: '',
  trainingProvider: '',
  priority: 'MEDIUM',
  requestScope: 'SELF',
};

// Matches what the API requires, so each problem is shown under its field before anything is sent.
const validate = (values) => {
  const errors = {};
  if (!values.trainingType) errors.trainingType = 'Select a training type';
  if (values.requestScope === 'TEAM' && !(Number(values.numberOfTeamMembers) >= 1)) {
    errors.numberOfTeamMembers = 'Enter the number of team members';
  }
  if (!values.trainingTitle.trim()) errors.trainingTitle = 'Enter the training title';
  if (!values.trainingDescription.trim()) errors.trainingDescription = 'Describe the training';
  if (!values.deliveryMethod) errors.deliveryMethod = 'Select a delivery method';
  if (!(Number(values.estimatedCost) > 0)) errors.estimatedCost = 'Enter a cost greater than 0';
  return errors;
};

export const TrainingRequestForm = ({ open, onOpenChange, onSubmitted }) => {
  const { suppressRealtimeAlert } = useNotificationCenter();
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});
  const [formData, setFormData] = useState(INITIAL_VALUES);

  const change = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const save = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const response = await trainingService.submitRequest(formData);
      const requestId = response?.data?.id;
      if (requestId) {
        suppressRealtimeAlert({ eventType: 'TRAINING_APPLIED', entityType: 'training_request', entityId: requestId });
      }
      toast.success('Training request submitted');
      onSubmitted();
    } catch (err) {
      setError(err?.message || "Couldn't submit the training request. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = () => {
    const found = validate(formData);
    setErrors(found);
    if (Object.keys(found).length) return false;
    save();
  };

  const text = (field, props) => (
    <Input
      {...fieldAria(field, errors[field])}
      value={formData[field] ?? ''}
      onChange={(event) => change(field, event.target.value)}
      {...props}
    />
  );
  const area = (field, props) => (
    <Textarea
      {...fieldAria(field, errors[field])}
      value={formData[field]}
      onChange={(event) => change(field, event.target.value)}
      {...props}
    />
  );
  const select = (field, labels, placeholder) => (
    <Select value={formData[field]} onValueChange={(value) => change(field, value)}>
      <SelectTrigger {...fieldAria(field, errors[field])}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {Object.entries(labels).map(([value, label]) => (
          <SelectItem key={value} value={value}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title="New training request"
      description="Your supervisor reviews the request first, then HR."
      submitLabel="Submit request"
      submitting={submitting}
      error={error}
      onSubmit={handleSubmit}
    >
      <FormSection title="Training">
        <FormField label="Training title" htmlFor="trainingTitle" error={errors.trainingTitle} required className="sm:col-span-2">
          {text('trainingTitle', { placeholder: 'e.g. Advanced Excel' })}
        </FormField>
        <FormField label="Training type" htmlFor="trainingType" error={errors.trainingType} required>
          {select('trainingType', TRAINING_TYPE_LABELS, 'Select training type')}
        </FormField>
        <FormField label="Priority" htmlFor="priority">
          {select('priority', PRIORITY_LABELS)}
        </FormField>
        <FormField label="Who is it for?" htmlFor="requestScope">
          {select('requestScope', SCOPE_LABELS)}
        </FormField>
        {formData.requestScope === 'TEAM' ? (
          <FormField label="Number of team members" htmlFor="numberOfTeamMembers" error={errors.numberOfTeamMembers} required>
            {text('numberOfTeamMembers', { type: 'number', min: 1, inputMode: 'numeric' })}
          </FormField>
        ) : null}
        <FormField
          label="Description"
          htmlFor="trainingDescription"
          error={errors.trainingDescription}
          required
          className="sm:col-span-2"
        >
          {area('trainingDescription', { placeholder: 'What the training covers' })}
        </FormField>
      </FormSection>

      <FormSection title="Benefit">
        <FormField label="Business justification" htmlFor="businessJustification" className="sm:col-span-2">
          {area('businessJustification', { placeholder: 'How it helps your work or team' })}
        </FormField>
        <FormField label="Skills to gain" htmlFor="skillsToGain" className="sm:col-span-2">
          {area('skillsToGain')}
        </FormField>
      </FormSection>

      <FormSection title="Delivery and cost">
        <FormField label="Delivery method" htmlFor="deliveryMethod" error={errors.deliveryMethod} required>
          {select('deliveryMethod', DELIVERY_METHOD_LABELS, 'Select delivery method')}
        </FormField>
        <FormField label="Preferred timeframe" htmlFor="preferredTimeframe">
          {select('preferredTimeframe', TIMEFRAME_LABELS, 'Select timeframe')}
        </FormField>
        <FormField label="Estimated cost (₦)" htmlFor="estimatedCost" error={errors.estimatedCost} required>
          {text('estimatedCost', { type: 'number', min: 0, step: '0.01', inputMode: 'decimal' })}
        </FormField>
        <FormField label="Duration" htmlFor="estimatedDuration">
          {text('estimatedDuration', { placeholder: 'e.g. 8 hours' })}
        </FormField>
        <FormField label="Provider" htmlFor="trainingProvider">
          {text('trainingProvider', { placeholder: 'e.g. Udemy' })}
        </FormField>
      </FormSection>
    </FormSheet>
  );
};
