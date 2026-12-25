import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { api } from '../api/client.js';
import SignInDialog from './SignInDialog.jsx';
import '../account.css';

export default function Account() {
  const [user, setUser] = useState(null);
  const [demo, setDemo] = useState(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    // Viewing works without a login, so without an answer the page only stays signed out.
    api('/auth/session').then(data => {
      setUser(data.user);
      setDemo(data.demo);
    }).catch(() => {});
  }, []);

  async function signOut() {
    setError('');
    try {
      await api('/auth/session', { method: 'DELETE' });
      setUser(null);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="account">
      {error && <span className="error" role="alert">{error}</span>}
      {user && <span className="account-name">{user.name}</span>}
      {user ? <button className="account-link" onClick={signOut}>Sign out</button>
        : <button className="account-link" onClick={() => setOpen(true)}>Sign in</button>}
      {/* Outside the header, so the header's button styles do not reach the dialog. */}
      {open && createPortal(<SignInDialog demo={demo} onClose={() => setOpen(false)} onSignedIn={signedIn => {
        setUser(signedIn);
        setOpen(false);
      }} />, document.body)}
    </div>
  );
}
