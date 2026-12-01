import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { APIWithoutAuth } from '@/api/apiClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function RequestPasswordSetup() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const response = await APIWithoutAuth.post('/auth/password-setup/request', { email });
      setMessage(response.data.message);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to request a password link. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="mx-auto mt-16 max-w-md space-y-5 rounded-xl border bg-white p-6">
      <h1 className="text-2xl font-bold">Set or reset your password</h1>
      <p>Enter your employee email address. If your account is eligible, we will send a password link.</p>
      {message ? (
        <p role="status">{message}</p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Label htmlFor="email">Employee email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          {error && (
            <p role="alert" className="text-red-700">
              {error}
            </p>
          )}
          <Button disabled={loading}>{loading ? 'Sending…' : 'Send password link'}</Button>
        </form>
      )}
      <Link className="block text-blue-700 underline" to="/login">
        Back to sign in
      </Link>
    </main>
  );
}

export function CompletePasswordSetup() {
  const [token] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('token') || '');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [loading, setLoading] = useState(false);
  const [complete, setComplete] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (password !== confirmation) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await APIWithoutAuth.post('/auth/password-setup/complete', { token, password });
      setPassword('');
      setConfirmation('');
      setComplete(true);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to set your password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="mx-auto mt-16 max-w-md space-y-5 rounded-xl border bg-white p-6">
      <h1 className="text-2xl font-bold">Set or reset your password</h1>
      {complete ? (
        <p role="status">Your password has been set. You can now sign in.</p>
      ) : !token ? (
        <p role="alert">
          This setup link is invalid.{' '}
          <Link className="text-blue-700 underline" to="/request-password-setup">
            Request a new link
          </Link>
          .
        </p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <p>
            Use at least 12 characters, including upper and lower case letters, a number and a symbol. Passwords can be at most 72
            bytes.
          </p>
          <Label htmlFor="password">New password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={12}
            maxLength={128}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <Label htmlFor="confirmation">Confirm password</Label>
          <Input
            id="confirmation"
            type="password"
            autoComplete="new-password"
            required
            minLength={12}
            maxLength={128}
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
          />
          {error && (
            <p role="alert" className="text-red-700">
              {error}
            </p>
          )}
          <Button disabled={loading}>{loading ? 'Saving…' : 'Set password'}</Button>
        </form>
      )}
      {!complete && token && (
        <Link className="block text-blue-700 underline" to="/request-password-setup">
          Request a new link
        </Link>
      )}
      <Link className="block text-blue-700 underline" to="/login">
        Back to sign in
      </Link>
    </main>
  );
}
