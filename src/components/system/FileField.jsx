import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { X } from 'lucide-react';
import { useId, useRef } from 'react';

/**
 * File picker styled like the other form inputs (DESIGN.md §6 Forms): 36px, gray-300 border, brand focus ring.
 * Replaces the browser's native "Choose File / No file chosen" control so file fields match text inputs and selects.
 *
 * <FormField label="Document" htmlFor="doc"><FileField id="doc" file={file} onChange={setFile} accept=".pdf" /></FormField>
 */
export function FileField({
  id,
  file,
  onChange,
  accept,
  disabled = false,
  invalid,
  describedBy,
  placeholder = 'No file selected',
  className,
}) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const inputRef = useRef(null);

  return (
    <div
      className={cn(
        'flex h-9 w-full items-center gap-2.5 rounded-md border border-input bg-white pl-1 pr-2.5 text-sm transition-colors',
        'focus-within:border-primary focus-within:ring-[3px] focus-within:ring-brand-100',
        invalid && 'border-destructive',
        disabled && 'cursor-not-allowed bg-gray-50 opacity-70',
        className,
      )}
    >
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={accept}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className="peer sr-only"
        onChange={(event) => {
          onChange?.(event.target.files?.[0] ?? null);
          event.target.value = ''; // lets a corrected file with the same name be chosen again
        }}
      />
      <label
        htmlFor={inputId}
        className={cn(
          'inline-flex h-7 shrink-0 items-center rounded border border-input bg-white px-2.5 text-[13px] font-medium text-foreground hover:bg-gray-50',
          disabled ? 'pointer-events-none' : 'cursor-pointer',
        )}
      >
        Choose file
      </label>
      <span className={cn('min-w-0 flex-1 truncate', file ? 'text-foreground' : 'text-muted-foreground')}>
        {file?.name ?? placeholder}
      </span>
    </div>
  );
}

const formatSize = (bytes) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

/**
 * Several files in one field: the same control as `FileField`, with the chosen files listed below and a remove button on each.
 * Choosing again adds to the list.
 *
 * <FormField label="Supporting documents" htmlFor="docs"><MultiFileField id="docs" files={files} onChange={setFiles} /></FormField>
 */
export function MultiFileField({ id, files, onChange, accept, disabled = false, invalid, describedBy }) {
  const add = (event) => {
    onChange([...files, ...Array.from(event.target.files ?? [])]);
    event.target.value = ''; // lets a removed file be chosen again
  };

  return (
    <div className="flex flex-col gap-2">
      <div
        className={cn(
          'flex h-9 w-full items-center gap-2.5 rounded-md border border-input bg-white pl-1 pr-2.5 text-sm transition-colors',
          'focus-within:border-primary focus-within:ring-[3px] focus-within:ring-brand-100',
          invalid && 'border-destructive',
          disabled && 'cursor-not-allowed bg-gray-50 opacity-70',
        )}
      >
        <input
          id={id}
          type="file"
          multiple
          accept={accept}
          disabled={disabled}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          className="sr-only"
          onChange={add}
        />
        <label
          htmlFor={id}
          className={cn(
            'inline-flex h-7 shrink-0 items-center rounded border border-input bg-white px-2.5 text-[13px] font-medium text-foreground hover:bg-gray-50',
            disabled ? 'pointer-events-none' : 'cursor-pointer',
          )}
        >
          Choose files
        </label>
        <span className="min-w-0 flex-1 truncate text-muted-foreground">
          {files.length ? `${files.length} file${files.length === 1 ? '' : 's'} selected` : 'No files selected'}
        </span>
      </div>
      {files.length ? (
        <ul className="flex flex-col divide-y rounded-md border">
          {files.map((file, index) => (
            <li key={`${file.name}-${file.lastModified}-${index}`} className="flex items-center gap-2 py-1 pl-3 pr-1 text-sm">
              <span className="min-w-0 flex-1 truncate" title={file.name}>
                {file.name}
              </span>
              <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{formatSize(file.size)}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Remove ${file.name}`}
                title={`Remove ${file.name}`}
                disabled={disabled}
                onClick={() => onChange(files.filter((_, fileIndex) => fileIndex !== index))}
              >
                <X aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
