/** HTTP status of a rejected API request, if the server answered. */
export const getErrorStatus = (error) => Number(error?.httpStatus ?? error?.response?.status) || undefined;

export const isAccessDenied = (error) => getErrorStatus(error) === 403;

/** Text for a failed page load. Server faults use our own wording so internal messages never reach the page. */
export const describeLoadError = (error) => {
  if (typeof error === 'string') return error;
  const status = getErrorStatus(error);
  if (status === 403) return "You don't have permission to view this.";
  if (status >= 500) return "The server couldn't complete the request. Try again in a moment.";
  if (status) return error?.message || 'The request was refused. Try again.';
  if (error?.isAxiosError) return 'Check your connection and try again.';
  return 'Something went wrong while loading. Try again.';
};
