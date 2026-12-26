import { FormSubmitError } from '@/components/shared/submit-error';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Loader2 } from 'lucide-react';
import { useRef } from 'react';

/**
 * Side sheet for a form that is longer than one screen (DESIGN.md §6 Modal and Forms). The title and the buttons stay in
 * view while the fields scroll, and clicking outside doesn't discard what was typed.
 * - `onSubmit` returns (or resolves to) `false` when a field is invalid; focus then moves to the first field marked `aria-invalid`.
 * - `error` is a failed request, shown above the buttons. Field errors belong under their field.
 * - `onBack` adds a "Back" button, for forms with a `Stepper`.
 *
 * <FormSheet open={open} onOpenChange={setOpen} title="New leave request" submitLabel="Submit request" onSubmit={submit}>
 *   <FormSection>…</FormSection>
 * </FormSheet>
 */
export function FormSheet({
  open,
  onOpenChange,
  title,
  description,
  onSubmit,
  submitLabel,
  submitting = false,
  error,
  onBack,
  children,
}) {
  const formRef = useRef(null);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    if ((await onSubmit(event)) !== false) return;
    requestAnimationFrame(() => formRef.current?.querySelector('[aria-invalid="true"]')?.focus());
  };

  return (
    <Sheet open={open} onOpenChange={submitting ? undefined : onOpenChange}>
      <SheetContent
        className="flex w-full flex-col gap-0 p-0 sm:max-w-2xl"
        onInteractOutside={(event) => event.preventDefault()}
        {...(description ? {} : { 'aria-describedby': undefined })}
      >
        <SheetHeader className="border-b px-4 py-4 pr-14 sm:px-6 sm:pr-14">
          <SheetTitle>{title}</SheetTitle>
          {description ? <SheetDescription>{description}</SheetDescription> : null}
        </SheetHeader>
        <form ref={formRef} noValidate onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-4 py-5 sm:px-6">{children}</div>
          <div className="flex flex-col gap-3 border-t bg-gray-50 px-4 py-3.5 sm:px-6">
            {error ? <FormSubmitError>{error}</FormSubmitError> : null}
            <div className="flex justify-end gap-2">
              {onBack ? (
                <Button type="button" variant="secondary" className="mr-auto" onClick={onBack} disabled={submitting}>
                  Back
                </Button>
              ) : null}
              <Button type="button" variant="secondary" onClick={() => onOpenChange(false)} disabled={submitting}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
                {submitLabel}
              </Button>
            </div>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
