import { useState } from 'react';
import { api } from '../api/client.js';
import Dialog from './Dialog.jsx';

export default function SignInDialog({ demo, onSignedIn, onClose }) {
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function send(path, fields) {
    setError('');
    setSaving(true);
    try {
      const { user } = await api(path, { method: 'POST', body: JSON.stringify(fields) });
      onSignedIn(user);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  function submit(event) {
    event.preventDefault();
    send(creating ? '/auth/users' : '/auth/session', Object.fromEntries(new FormData(event.currentTarget)));
  }

  // The page clears the picked people on Escape, so Escape must stay inside this dialog.
  return (
    <div onKeyDown={event => {
      if (event.key === 'Escape') event.stopPropagation();
    }}>
      <Dialog title={creating ? 'Create account' : 'Sign in'} saving={saving} onClose={onClose}>
        <form onSubmit={submit} noValidate>
          <fieldset disabled={saving}>
            {demo && (
              <div className="account-demo">
                <button type="button" className="secondary" onClick={() => send('/auth/demo', {})}>Use the demo account</button>
                <small>One click, no password. You can edit, delete and plan leave.</small>
              </div>
            )}
            <label>Your name
              <input name="name" required maxLength={100} autoComplete="username" />
            </label>
            <label>Password
              <input name="password" type="password" required maxLength={200}
                autoComplete={creating ? 'new-password' : 'current-password'} />
            </label>
            {creating && <small>Use the name your team knows. The password needs at least 8 characters.</small>}
            {error && <p className="error" role="alert">{error}</p>}
            <div className="dialog-actions account-actions">
              <button type="button" className="account-link" onClick={() => {
                setCreating(!creating);
                setError('');
              }}>{creating ? 'I have an account' : 'Create an account'}</button>
              <button className="primary" type="submit">
                {saving ? 'Please wait…' : creating ? 'Create account' : 'Sign in'}
              </button>
            </div>
          </fieldset>
        </form>
      </Dialog>
    </div>
  );
}
