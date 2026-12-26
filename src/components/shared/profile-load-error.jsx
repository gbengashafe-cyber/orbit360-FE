import { LoadError } from '@/components/system';
import { useGlobalContext } from '@/state/context';

/**
 * For pages that check the user's permissions, when the profile holding them failed to load. "Access denied" would be wrong
 * here because the permissions are unknown.
 */
export function ProfileLoadError() {
  const { refreshUser } = useGlobalContext();
  return (
    <div className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8">
      <LoadError
        title="Couldn't load your profile"
        error="Your access can't be checked until your profile loads. Try again."
        onRetry={refreshUser}
        className="rounded-lg border bg-card"
      />
    </div>
  );
}
