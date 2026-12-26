import { payrollService } from '@/api';
import { FileField, FormField, FormSection, FormSheet, fieldAria, formatPeriod } from '@/components/system';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { logger } from '@/utils';
import { useState } from 'react';
import { toast } from 'sonner';
import { recentPayPeriods } from './pay-periods';

// The same limits as the API (payroll-report.middleware.ts, `payrollReport.maxFileSizeInMB`).
const EXTENSIONS = ['.xlsx', '.xls', '.csv'];
const MAX_SIZE_MB = 5;
const MAX_NAME = 255;

const fileError = (file) => {
  if (!file) return 'Choose the report file';
  if (!EXTENSIONS.some((extension) => file.name.toLowerCase().endsWith(extension))) {
    return 'Choose an Excel or CSV file (.xlsx, .xls or .csv)';
  }
  if (file.size === 0) return 'This file is empty. Choose another file';
  if (file.size > MAX_SIZE_MB * 1024 * 1024) return `This file is larger than ${MAX_SIZE_MB} MB. Choose a smaller file`;
  return undefined;
};

const validate = ({ name, payPeriod, file }) => ({
  name: !name.trim()
    ? 'Enter a report name'
    : name.trim().length > MAX_NAME
      ? `Use ${MAX_NAME} characters or fewer`
      : undefined,
  payPeriod: payPeriod ? undefined : 'Select the pay period',
  file: fileError(file),
});

/** Files a past payroll report. It is stored for download only and doesn't change payroll records. */
export function PayrollUploadSheet({ onClose, onUploaded }) {
  const [values, setValues] = useState({ name: '', payPeriod: '', file: null });
  const [errors, setErrors] = useState({});
  const [uploading, setUploading] = useState(false);
  const [apiError, setApiError] = useState(null);

  // A field that has an error is checked again as it changes; a file is always checked as soon as it is chosen.
  const change = (field, value) => {
    const next = { ...values, [field]: value };
    setValues(next);
    if (errors[field] || field === 'file') setErrors({ ...errors, [field]: validate(next)[field] });
  };

  const submit = async () => {
    const found = validate(values);
    setErrors(found);
    if (Object.values(found).some(Boolean)) return false;

    setUploading(true);
    setApiError(null);
    try {
      const formData = new FormData();
      formData.append('reportFile', values.file);
      formData.append('name', values.name.trim());
      formData.append('payPeriod', values.payPeriod);
      await payrollService.uploadReport(formData);
      toast.success('Payroll report uploaded', { description: `${values.name.trim()}, ${formatPeriod(values.payPeriod)}` });
      onUploaded();
    } catch (error) {
      logger.error({ caller: 'Upload payroll report', payload: error });
      setApiError(`The report wasn't uploaded. ${error?.httpStatus ? (error.message ?? '') : 'Check your connection and try again.'}`);
    } finally {
      setUploading(false);
    }
    return true;
  };

  return (
    <FormSheet
      open
      onOpenChange={(open) => !open && onClose()}
      title="Upload past report"
      description="Keep a payroll report from an earlier period for download. It doesn't change payroll records."
      submitLabel={uploading ? 'Uploading…' : 'Upload report'}
      submitting={uploading}
      error={apiError}
      onSubmit={submit}
    >
      <FormSection>
        <FormField label="Report name" htmlFor="reportName" error={errors.name} required>
          <Input
            {...fieldAria('reportName', errors.name)}
            placeholder="December 2025 payroll"
            value={values.name}
            onChange={(event) => change('name', event.target.value)}
            disabled={uploading}
          />
        </FormField>
        <FormField label="Pay period" htmlFor="reportPeriod" error={errors.payPeriod} required>
          <Select value={values.payPeriod} onValueChange={(value) => change('payPeriod', value)} disabled={uploading}>
            <SelectTrigger {...fieldAria('reportPeriod', errors.payPeriod)}>
              <SelectValue placeholder="Select period" />
            </SelectTrigger>
            <SelectContent>
              {recentPayPeriods(48).map((period) => (
                <SelectItem key={period} value={period}>
                  {formatPeriod(period)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
        <FormField
          label="Report file"
          htmlFor="reportFile"
          error={errors.file}
          hint={`Excel or CSV, up to ${MAX_SIZE_MB} MB`}
          className="sm:col-span-2"
          required
        >
          <FileField
            id="reportFile"
            file={values.file}
            accept={EXTENSIONS.join(',')}
            invalid={Boolean(errors.file)}
            describedBy={fieldAria('reportFile', errors.file, true)['aria-describedby']}
            onChange={(file) => change('file', file)}
            disabled={uploading}
          />
        </FormField>
      </FormSection>
    </FormSheet>
  );
}
