import { useEffect, useState } from 'react';
import { ConfirmDialog, FileField, FormField } from '@/components/system';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { DOCUMENT_TYPES } from './documents';

// Both match the API, which also checks the file's content.
const MAX_FILE_SIZE = 50 * 1024 * 1024;
const FILE_TYPES = ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.txt', '.csv', '.png', '.jpg', '.jpeg'];
const MAX_NAME_LENGTH = 255;
const EMPTY_UPLOAD = { file: null, name: '', document_type: 'other', access_level: 'private' };

/** `onSubmit` resolves to an error message to show in the form, or nothing on success. */
const useDialogForm = (open, initial) => {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setValues(initial);
    setErrors({});
    // Reset only when the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const change = (field, value) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined, form: undefined }));
  };
  const submit = async (validation, action) => {
    if (saving) return;
    setErrors(validation);
    if (Object.values(validation).some(Boolean)) return;
    setSaving(true);
    try {
      const message = await action();
      if (message) setErrors({ form: message });
    } finally {
      setSaving(false);
    }
  };
  return { values, setValues, errors, saving, change, submit };
};

const FormError = ({ message }) =>
  message ? (
    <p role="alert" className="text-sm text-status-danger">
      {message}
    </p>
  ) : null;

export function UploadDocumentDialog({ open, onOpenChange, folderName, onSubmit }) {
  const { values, setValues, errors, saving, change, submit } = useDialogForm(open, EMPTY_UPLOAD);

  const chooseFile = (file) => {
    change('file', file);
    if (!file) return;
    setValues((current) => ({
      ...current,
      file,
      name: current.name || file.name.replace(/\.[^/.]+$/, '').slice(0, MAX_NAME_LENGTH),
    }));
  };
  const fileError = () => {
    if (!values.file) return 'Choose a file to upload.';
    if (!FILE_TYPES.some((type) => values.file.name.toLowerCase().endsWith(type))) {
      return 'Choose a PDF, Word, Excel, PowerPoint, text, CSV, PNG or JPEG file.';
    }
    if (!values.file.size) return 'This file is empty. Choose another file.';
    if (values.file.size > MAX_FILE_SIZE) return 'Choose a file of 50 MB or smaller.';
    return undefined;
  };
  const upload = () =>
    submit({ file: fileError(), name: values.name.trim() ? undefined : 'Enter a document name.' }, () => {
      const formData = new FormData();
      formData.append('name', values.name.trim());
      formData.append('document_type', values.document_type);
      formData.append('access_level', values.access_level);
      formData.append('file', values.file);
      return onSubmit(formData);
    });

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Upload document"
      description={`The document will be added to ${folderName}.`}
      confirmLabel={saving ? 'Uploading…' : 'Upload document'}
      loading={saving}
      onConfirm={upload}
    >
      <FormField label="File" htmlFor="document-file" required error={errors.file} hint="PDF, Office, text, CSV, PNG or JPEG, up to 50 MB">
        <FileField
          id="document-file"
          file={values.file}
          accept={FILE_TYPES.join(',')}
          invalid={Boolean(errors.file)}
          disabled={saving}
          onChange={chooseFile}
        />
      </FormField>
      <FormField label="Document name" htmlFor="document-name" required error={errors.name}>
        <Input
          id="document-name"
          value={values.name}
          maxLength={MAX_NAME_LENGTH}
          aria-invalid={Boolean(errors.name)}
          disabled={saving}
          onChange={(event) => change('name', event.target.value)}
        />
      </FormField>
      <FormField label="Document type" htmlFor="document-type">
        <Select value={values.document_type} onValueChange={(value) => change('document_type', value)} disabled={saving}>
          <SelectTrigger id="document-type">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {DOCUMENT_TYPES.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FormField>
      <FormField
        label="Who can open it"
        htmlFor="document-access"
        hint={
          values.access_level === 'public'
            ? 'Every signed-in employee will see it in their Document hub.'
            : 'Only HR staff who manage documents can open it.'
        }
      >
        <Select value={values.access_level} onValueChange={(value) => change('access_level', value)} disabled={saving}>
          <SelectTrigger id="document-access">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="private">HR only</SelectItem>
            <SelectItem value="public">All employees</SelectItem>
          </SelectContent>
        </Select>
      </FormField>
      <FormError message={errors.form} />
    </ConfirmDialog>
  );
}

export function CreateFolderDialog({ open, onOpenChange, folderName, onSubmit }) {
  const { values, errors, saving, change, submit } = useDialogForm(open, { name: '' });
  const create = () =>
    submit({ name: values.name.trim() ? undefined : 'Enter a folder name.' }, () => onSubmit(values.name.trim()));

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Create folder"
      description={`The folder will be added to ${folderName}.`}
      confirmLabel="Create folder"
      loading={saving}
      onConfirm={create}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          create();
        }}
      >
        <FormField label="Folder name" htmlFor="folder-name" required error={errors.name || errors.form}>
          <Input
            id="folder-name"
            value={values.name}
            maxLength={MAX_NAME_LENGTH}
            aria-invalid={Boolean(errors.name || errors.form)}
            disabled={saving}
            onChange={(event) => change('name', event.target.value)}
          />
        </FormField>
      </form>
    </ConfirmDialog>
  );
}

/** A confirmation with a reason field: deletion requests (optional) and rejections (required). */
export function ReasonDialog({ open, onOpenChange, reasonLabel, reasonRequired = false, onSubmit, ...dialog }) {
  const { values, errors, saving, change, submit } = useDialogForm(open, { reason: '' });
  const reason = values.reason.trim();

  return (
    <ConfirmDialog
      {...dialog}
      open={open}
      onOpenChange={onOpenChange}
      loading={saving}
      onConfirm={() => submit({ reason: reasonRequired && !reason ? 'Enter a reason.' : undefined }, () => onSubmit(reason))}
    >
      <FormField
        label={reasonLabel}
        htmlFor="decision-reason"
        required={reasonRequired}
        error={errors.reason}
        hint={reasonRequired ? undefined : 'Optional. The reviewer will see this.'}
      >
        <Textarea
          id="decision-reason"
          value={values.reason}
          aria-invalid={Boolean(errors.reason)}
          disabled={saving}
          onChange={(event) => change('reason', event.target.value)}
        />
      </FormField>
      <FormError message={errors.form} />
    </ConfirmDialog>
  );
}
