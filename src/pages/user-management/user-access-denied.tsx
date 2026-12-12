import { Shield } from 'lucide-react';

export const UserAccessDenied = () => {
  return (
    <div className="p-8 text-center">
      <Shield className="w-16 h-16 mx-auto mb-4 text-gray-300" />
      <h2 className="text-xl font-semibold text-gray-700 mb-2">Access Denied</h2>
      <p className="text-gray-500">You don&apos;t have permission to manage users and roles.</p>
    </div>
  );
};
