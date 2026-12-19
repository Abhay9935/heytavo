import GradientText from '../bits/GradientText';
import { AlertCircle, Key } from 'lucide-react';
import { useAuth } from '../../firebase/authContext';
import { DevMentorLogo } from '../brand/DevMentorLogo';

interface LoginScreenProps {
  redirectNotice?: string;
}

export function LoginScreen({ redirectNotice }: LoginScreenProps) {
  const { signInWithGoogle, loading, authError, isConfigured, clearError } = useAuth();

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
    } catch {
      // Friendly auth errors are exposed by AuthContext.
    }
  };

  return (
    <div className="sign-in-grid">
      <div className="sign-in-landscape" aria-hidden="true">
        <div>Your next build<br/><GradientText colors={['#a998ff','#ffceff','#a0dcff']}>starts here.</GradientText></div>
      </div>
      <section className="sign-in-form">
        <DevMentorLogo variant="icon" size="md" decorative />
        <h1>Sign in to HeyTavo</h1>
        <p className="mt-3 mb-7 text-sm leading-relaxed text-ui-muted">
          Save your blueprint, open your projects, and pick up where you left off.
        </p>

        {redirectNotice && (
          <div className="mb-4 p-3.5 bg-ui-warning-tint border border-ui-warning/25 rounded-xl flex items-start gap-2.5 text-xs text-ui-warning">
            <AlertCircle className="w-4 h-4 text-ui-warning shrink-0 mt-0.5" />
            <div><span className="font-semibold">Authentication required.</span> {redirectNotice}</div>
          </div>
        )}

        {authError && (
          <div role="alert" className="mb-4 p-3.5 bg-ui-danger-tint border border-ui-danger/25 rounded-xl flex items-start justify-between gap-2 text-xs text-ui-danger">
            <div className="flex items-start gap-2"><AlertCircle className="w-4 h-4 text-ui-danger shrink-0 mt-0.5" /><span>{authError}</span></div>
            <button onClick={clearError} className="text-ui-danger hover:text-ui-ink px-1" aria-label="Dismiss error">✕</button>
          </div>
        )}

        <button onClick={handleSignIn} disabled={loading || !isConfigured} className="google-login w-full flex items-center justify-center gap-3 py-3.5 px-4 bg-ui-panel hover:bg-ui-hover text-ui-ink font-semibold text-sm rounded-full border border-ui-line-strong disabled:opacity-60 disabled:cursor-not-allowed">
          {loading ? (
            <><div className="w-4 h-4 border-2 border-ui-line border-t-transparent rounded-full animate-spin" /><span>Authenticating securely…</span></>
          ) : (
            <>
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
              Continue with Google
            </>
          )}
        </button>

        <p className="mt-4 text-center text-xs leading-relaxed text-ui-muted">
          By signing in, you agree to our{' '}
          <a href="/terms" className="text-ui-accent underline underline-offset-2 hover:opacity-80">Terms of Service</a>
          {' '}and{' '}
          <a href="/privacy" className="text-ui-accent underline underline-offset-2 hover:opacity-80">Privacy Policy</a>.
        </p>

        {!isConfigured && (
          <p className="mt-5 p-3.5 bg-ui-accent-tint text-ui-body rounded-xl flex items-start gap-2.5 text-xs leading-relaxed">
            <Key className="size-4 shrink-0 text-ui-accent" aria-hidden="true" />
            Google sign-in is unavailable in this environment. Add the Firebase web configuration to enable it.
          </p>
        )}
      </section>
    </div>
  );
}
