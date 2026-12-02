import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { APIWithoutAuth } from '@/api/apiClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import logo from '../../orbit360_logo-new.png';

function AuthenticationPage({ title, children }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-blue-600 px-5 py-10">
      <Card className="w-full max-w-md rounded-3xl border-0 shadow-xl">
        <CardHeader className="space-y-5">
          <img src={logo} alt="Orbit360" className="mx-auto w-40" />
          <CardTitle className="text-center text-2xl text-blue-700">{title}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">{children}</CardContent>
      </Card>
    </main>
  );
}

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
    <AuthenticationPage title="Set or reset your password">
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
          <Button className="w-full bg-blue-600 hover:bg-blue-700" disabled={loading}>{loading ? 'Sending…' : 'Send password link'}</Button>
        </form>
      )}
      <Link className="block text-blue-700 underline" to="/login">
        Back to sign in
      </Link>
    </AuthenticationPage>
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
    <AuthenticationPage title="Set or reset your password">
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
          <Button className="w-full bg-blue-600 hover:bg-blue-700" disabled={loading}>{loading ? 'Saving…' : 'Set password'}</Button>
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
    </AuthenticationPage>
  );
}
