import PropTypes from 'prop-types';
import { LeaveBalanceBar } from './leave-balance-bar';

export function LeaveBalanceSummary({ balances, isLoading, isError }) {
  let content;

  if (isLoading) {
    content = <p className="text-sm text-muted-foreground">Loading leave balances...</p>;
  } else if (isError) {
    content = (
      <p role="alert" className="text-sm text-destructive">
        Unable to load leave data.
      </p>
    );
  } else if (balances.length === 0) {
    content = <p className="text-sm text-muted-foreground">No leave balance available.</p>;
  } else {
    content = balances.map((balance) => <LeaveBalanceBar key={balance.id} balance={balance} />);
  }

  return (
    <div className="rounded-lg border bg-card p-4 sm:p-6">
      <h3 className="mb-4 text-card-title text-foreground">Leave balance summary</h3>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{content}</div>
    </div>
  );
}

LeaveBalanceSummary.propTypes = {
  balances: PropTypes.array.isRequired,
  isLoading: PropTypes.bool,
  isError: PropTypes.bool,
};
