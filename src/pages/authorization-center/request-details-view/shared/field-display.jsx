export function FieldDisplay({ label, value, fullWidth }) {
  return (
    <div className={fullWidth ? 'min-w-0 sm:col-span-2' : 'min-w-0'}>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-0.5 whitespace-pre-wrap break-words text-sm text-foreground">{value}</div>
    </div>
  );
}
