import PropTypes from 'prop-types';

export function LeaveBalanceBar({ balance }) {
  if (balance.leaveType === 'unpaid') {
    return (
      <div className="flex items-center justify-between">
        <p className="text-body font-medium text-foreground">Unpaid</p>
        <span className="text-body text-muted-foreground">No balance limit</span>
      </div>
    );
  }
  const used = balance.usedDays ?? 0;
  const total = balance.totalDays ?? 0;
  const percentage = total > 0 ? Math.min((used / total) * 100, 100) : 0;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-body font-medium text-foreground capitalize">{balance.leaveType}</p>
        <span className="text-body font-medium tabular-nums text-muted-foreground">
          {used}/{total}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={`${balance.leaveType} leave used`}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={used}
        className="h-2 w-full overflow-hidden rounded-full bg-muted"
      >
        <div className="h-full rounded-full bg-primary/50 transition-all duration-300" style={{ width: `${percentage}%` }} />
      </div>
    </div>
  );
}

LeaveBalanceBar.propTypes = {
  balance: PropTypes.shape({
    leaveType: PropTypes.string,
    usedDays: PropTypes.number,
    totalDays: PropTypes.number,
  }).isRequired,
};
