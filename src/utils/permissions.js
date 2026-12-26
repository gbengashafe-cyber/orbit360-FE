/** Whether the signed-in user holds a permission. Only decides what to show; the API enforces access. */
export const hasPermission = (user, permission) =>
  (user?.permissions ?? []).some((held) => held?.toString().toUpperCase() === permission);
