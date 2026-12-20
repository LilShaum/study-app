/**
 * The first run's account page (an email and password, made or signed in to
 * there) and the words every first-run page leads with.
 */
import { useState, type FormEvent } from 'react';
import { cloud, cloudError, syncNow } from '@/lib/data/cloud';

/** A page's words: the one thing to see, and the one thing to do. */
export function Words({ lead, line, big = false }: { lead: string; line?: string; big?: boolean }) {
  return (
    <div>
      <h1 className={`font-display font-semibold text-text ${big ? 'text-display' : 'text-title'}`}>{lead}</h1>
      {line && <p className="mt-2 max-w-prose text-body text-text-2">{line}</p>}
    </div>
  );
}

/**
 * An account in the first run: email and password, made or signed in to
 * here, so the lectures to come are kept and synced from the start (the
 * owner, 2026-11-25). Not now carries on; so does an account that needs its
 * email confirmed first.
 */
export function AccountStep({ signingIn, onDone, onSkip }: { signingIn: boolean; onDone: () => void; onSkip: () => void }) {
  const [have, setHave] = useState(signingIn);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const sb = await cloud();
      const { data, error: authError } = have
        ? await sb.auth.signInWithPassword({ email, password })
        : await sb.auth.signUp({ email, password });
      if (authError) throw authError;
      if (!data.session) {
        setError('Check your email to confirm the account, then sign in from Settings.');
        return;
      }
      await syncNow().catch(() => undefined);
      onDone();
    } catch (err) {
      setError(cloudError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex w-full max-w-sm flex-col gap-4">
      <Words
        lead={have ? 'Welcome back.' : 'Keep your progress on every device.'}
        line={
          have
            ? 'Sign in and your lectures and progress come back.'
            : 'An account syncs your lectures and progress, and keeps them safe if you lose this device.'
        }
      />
      <input
        type="email"
        autoComplete="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Email"
        aria-label="Email"
        className="field w-full"
      />
      <input
        type="password"
        autoComplete={have ? 'current-password' : 'new-password'}
        required
        minLength={6}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder={have ? 'Password' : 'A password, 6 characters or more'}
        aria-label="Password"
        className="field w-full"
      />
      {error && <p className="text-small text-error">{error}</p>}
      <div className="mt-2 flex flex-col items-center gap-3 wide:items-start">
        <button type="submit" disabled={busy} className="press press-ink tap-safe">
          {have ? 'Sign in' : 'Make my account'}
        </button>
        <button type="button" onClick={() => setHave((h) => !h)} className="tap-safe text-small text-text-3 hover:text-text">
          {have ? 'I need an account' : 'I already have an account'}
        </button>
        <button type="button" onClick={onSkip} className="tap-safe text-small text-text-3 hover:text-text">
          Not now
        </button>
      </div>
    </form>
  );
}
