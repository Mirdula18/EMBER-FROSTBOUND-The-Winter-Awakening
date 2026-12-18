import { useState } from 'react';
import { signIn, signUp } from 'aws-amplify/auth';
import { Lock, Mail, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AmbientVideo } from '../../components/AmbientVideo';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { IconTile } from '../../components/IconTile';
import { isMockMode } from '../../lib/env';

export function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      if (mode === 'signin') {
        await signIn({ username: email.trim(), password });
        navigate('/setup');
      } else {
        const result = await signUp({
          username: email.trim(),
          password,
          options: { userAttributes: { email: email.trim() } },
        });
        if (result.nextStep.signUpStep === 'CONFIRM_SIGN_UP') {
          setNotice('Check your email for the confirmation code, then sign in.');
          setMode('signin');
        } else {
          navigate('/setup');
        }
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="aurora-sky flex min-h-screen items-center justify-center px-5 py-12">
      <AmbientVideo
        src="/video/snowfall-conifers.mp4"
        poster="/video/snowfall-conifers.webp"
        tone="cold"
        placement="fixed"
      />
      <div className="relative z-10 w-full max-w-md space-y-6 rise-in">
        <div className="space-y-4 text-center">
          <div className="flex justify-center">
            <IconTile icon={Sparkles} tone="aurora" size="lg" className="glow-aurora" />
          </div>
          <div className="space-y-2">
            <Badge tone="aurora">Your adventure begins</Badge>
            <h1 className="page-title mt-3 text-glow">Welcome, Guardian</h1>
            <p className="mx-auto max-w-sm text-sm leading-relaxed text-frost-100/70">
              Sign in to carry your winter world with you, wherever you wander.
            </p>
          </div>
        </div>

        <Card className="space-y-6">
          {isMockMode ? (
            <div className="space-y-5">
              <div className="panel-plain flex gap-4 p-4">
                <IconTile icon={Sparkles} tone="aurora" size="sm" className="mt-0.5 shrink-0" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-aurora-300">Demo mode</p>
                  <p className="text-sm leading-relaxed text-frost-100/70">
                    Your progress is saved in this browser — no account or AWS needed.
                  </p>
                </div>
              </div>
              <Button className="w-full py-3 text-base" onClick={() => navigate('/setup')}>
                Continue as a Guardian
              </Button>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-5">
              <div className="grid grid-cols-2 gap-1 rounded-2xl border border-frost-400/10 bg-night-950/55 p-1">
                {(['signin', 'signup'] as const).map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      setMode(item);
                      setError('');
                    }}
                    className={`rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                      mode === item
                        ? 'bg-frost-700/80 text-snow shadow-sm'
                        : 'text-frost-100/55 hover:text-snow'
                    }`}
                  >
                    {item === 'signin' ? 'Sign in' : 'Create account'}
                  </button>
                ))}
              </div>

              <div className="space-y-4">
                <label className="block space-y-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-frost-100/60">
                    Email
                  </span>
                  <div className="relative">
                    <Mail
                      size={18}
                      strokeWidth={1.8}
                      aria-hidden="true"
                      className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-frost-100/35"
                    />
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      className="field py-3 pl-11 pr-4"
                      placeholder="guardian@example.com"
                    />
                  </div>
                </label>

                <label className="block space-y-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-frost-100/60">
                    Password
                  </span>
                  <div className="relative">
                    <Lock
                      size={18}
                      strokeWidth={1.8}
                      aria-hidden="true"
                      className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-frost-100/35"
                    />
                    <input
                      type="password"
                      required
                      minLength={8}
                      autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      className="field py-3 pl-11 pr-4"
                      placeholder="At least 8 characters"
                    />
                  </div>
                </label>
              </div>

              {error && (
                <p className="rounded-xl border border-ember-400/20 bg-ember-500/10 px-4 py-3 text-sm text-ember-300">
                  {error}
                </p>
              )}
              {notice && (
                <p className="rounded-xl border border-aurora-400/20 bg-aurora-400/10 px-4 py-3 text-sm text-aurora-300">
                  {notice}
                </p>
              )}

              <Button type="submit" disabled={busy} className="w-full py-3 text-base">
                {busy ? 'One moment…' : mode === 'signin' ? 'Enter the kingdom' : 'Create your account'}
              </Button>
            </form>
          )}
        </Card>

        <p className="text-center text-xs leading-relaxed text-frost-100/45">
          No fitness tracking. No streaks to break. Just an adventure.
        </p>
      </div>
    </div>
  );
}


