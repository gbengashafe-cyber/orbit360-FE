import { cn } from '@/lib/utils';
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
        className="peer sr-only"
        onChange={(event) => onChange?.(event.target.files?.[0] ?? null)}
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
