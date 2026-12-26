/** A failed save or submit, shown inside the form. Pass the message as `children` (or `errorMessage`). */
export const FormSubmitError = ({ errorMessage, children }) => (
  <div role="alert" className="rounded-md bg-status-danger-bg p-3 text-sm text-status-danger">
    {children ?? errorMessage}
  </div>
);

export const FormSubmitErrorV1 = FormSubmitError;
