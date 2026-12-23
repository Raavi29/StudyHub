import { useState } from 'react';
import { api } from '../lib/api';

export default function SignIn({ onDone }: { onDone: () => Promise<void> }) {
  const [isNew, setIsNew] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const username = String(form.get('username'));
    const password = String(form.get('password'));
    setBusy(true);
    setError('');
    try {
      await (isNew ? api.register(username, password) : api.login(username, password));
      await onDone();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <main className="signin">
      <div className="signin-words">
        <h1>StudyHub</h1>
        <p>Every course, every due date and your focus time in one planner.</p>
      </div>
      <form className="slip" onSubmit={submit}>
        <h2>{isNew ? 'Create an account' : 'Sign in'}</h2>
        <label>Username<input name="username" autoComplete="username" required maxLength={40} /></label>
        <label>
          Password
          <input name="password" type="password" autoComplete={isNew ? 'new-password' : 'current-password'} required minLength={isNew ? 8 : 1} />
        </label>
        {isNew && <p className="hint">At least 8 characters. There is no password reset, so keep it safe.</p>}
        {error && <p className="notice bad" role="alert">{error}</p>}
        <div className="buttons">
          <button className="primary" disabled={busy}>{isNew ? 'Create account' : 'Sign in'}</button>
          <button type="button" className="plain" onClick={() => { setIsNew(!isNew); setError(''); }}>
            {isNew ? 'I have an account' : 'Create an account'}
          </button>
        </div>
      </form>
    </main>
  );
}
