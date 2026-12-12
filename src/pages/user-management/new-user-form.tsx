import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const PROFILE_TYPES = {
  ADMIN: { label: 'Admin' },
  // EMPLOYEE: { label: 'Employee' },
};

const PERMISSION_SETS = {
  USER_ADMIN: { label: 'User Admin' },
  AUDIT: { label: 'Audit' },
};

export const NewUserForm = ({ newUserData, setNewUserData, handleCreateUser }) => {
  return (
    <div className="space-y-4 pt-4">
      <div className="space-y-2">
        <Label htmlFor="email">Email Address</Label>
        <Input
          id="email"
          type="email"
          value={newUserData.email}
          onChange={(e) => setNewUserData((prev) => ({ ...prev, email: e.target.value }))}
          placeholder="user@company.com"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="firstName">First Name</Label>
        <Input
          id="firstName"
          type="text"
          value={newUserData.firstName}
          onChange={(e) => setNewUserData((prev) => ({ ...prev, firstName: e.target.value }))}
          placeholder="John"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="lastName">Last Name</Label>
        <Input
          id="lastName"
          type="text"
          value={newUserData.lastName}
          onChange={(e) => setNewUserData((prev) => ({ ...prev, lastName: e.target.value }))}
          placeholder="Doe"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="profileType" className="block">
          Profile Type
        </Label>
        <select
          className="p-1.5 block w-full"
          value={newUserData.profileType}
          onChange={(e) =>
            setNewUserData((prev) => ({
              ...prev,
              profileType: e.target.value,
              permissionSet: e.target.value === 'ADMIN' ? (newUserData.permissionSet ?? 'USER_ADMIN') : null,
            }))
          }
        >
          {Object.entries(PROFILE_TYPES).map(([key, profileType]) => (
            <option key={key} value={key}>
              {profileType.label}
            </option>
          ))}
          {/* <SelectTrigger>
            <SelectValue />
          </SelectTrigger> */}
          {/* <SelectContent>
            {Object.entries(PROFILE_TYPES).map(([key, profileType]) => (
              <SelectItem key={key} value={key}>
                {profileType.label}
              </SelectItem>
            ))}
          </SelectContent> */}
        </select>
      </div>
      {newUserData.profileType === 'ADMIN' ? (
        <div className="space-y-2">
          <Label htmlFor="permissionSet" className="block">
            Permission Set
          </Label>
          <select
            className="p-1.5 block w-full"
            value={newUserData.permissionSet}
            onChange={(e) => setNewUserData((prev) => ({ ...prev, permissionSet: e.target.value }))}
          >
            {Object.entries(PERMISSION_SETS).map(([key, permissionSet]) => (
              <option key={key} value={key}>
                {permissionSet.label}
              </option>
            ))}
            {/* <SelectTrigger>
              <SelectValue placeholder="Select a permission set" />
            </SelectTrigger> */}
            {/* <SelectContent>
              {Object.entries(PERMISSION_SETS).map(([key, permissionSet]) => (
                <SelectItem key={key} value={key}>
                  {permissionSet.label}
                </SelectItem>
              ))}
            </SelectContent> */}
          </select>
        </div>
      ) : null}

      <Button onClick={handleCreateUser} className="w-full bg-blue-700 hover:bg-blue-800 text-white">
        Create User
      </Button>
    </div>
  );
};
