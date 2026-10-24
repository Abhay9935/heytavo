import React from 'react';
import {
  Sparkles,
  ShieldCheck,
  Database,
  ArrowRight,
  AlertCircle,
  Key,
  LockKeyhole,
  Cloud,
} from 'lucide-react';
import { useAuth } from '../../firebase/authContext';
import { ScreenId } from '../../types/blueprint';
import { DevMentorLogo } from '../brand/DevMentorLogo';

interface LoginScreenProps {
  onNavigate: (screen: ScreenId) => void;
  redirectNotice?: string;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onNavigate, redirectNotice }) => {
  const { signInWithGoogle, loading, authError, isConfigured, clearError } = useAuth();

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      const pending = sessionStorage.getItem('devmentor_post_login_screen') as ScreenId | null;
      sessionStorage.removeItem('devmentor_post_login_screen');
      onNavigate(pending || 'dashboard');
    } catch {
      // Friendly auth errors are exposed by AuthContext.
    }
  };

  return (
    <div className="w-full min-h-[calc(100vh-3.5rem)] flex items-center justify-center p-4 sm:p-6 md:p-10 relative overflow-hidden">
      <div className="w-full max-w-6xl grid lg:grid-cols-2 gap-5 items-stretch relative z-10">
        <section className="hidden lg:flex glass-panel rounded-3xl min-h-[620px] relative overflow-hidden p-8 flex-col justify-between">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(124,58,237,.14),transparent_38%)]" />
          <div className="relative z-10">
            <div className="holo-label rounded-full px-3 py-1.5 text-[10px] font-semibold w-fit">
              <Sparkles className="w-3 h-3" /> SECURE DEVELOPER IDENTITY
            </div>
            <h2 className="text-3xl font-bold tracking-tight text-white mt-5 max-w-md">Enter your connected AI development workspace.</h2>
            <p className="text-sm text-slate-400 leading-relaxed mt-3 max-w-md">Your blueprints, roadmap progress, project context, and AI workspace stay synced through Firebase while privileged Mentor AI calls remain on the server.</p>
          </div>

          <div className="relative z-10 flex-1 grid place-items-center py-4">
            <div className="relative grid place-items-center">
              <div className="absolute w-64 h-64 rounded-full bg-[radial-gradient(circle,rgba(34,211,238,.12),rgba(124,58,237,.12),transparent_68%)] blur-2xl" aria-hidden="true" />
              <DevMentorLogo variant="hero" size="xl" animated className="dm-auth-hero" />
            </div>
          </div>

          <div className="relative z-10 grid grid-cols-3 gap-2">
            {[
              { icon: ShieldCheck, label: 'Owner Rules', value: 'Protected' },
              { icon: Database, label: 'Firestore', value: 'Synced' },
              { icon: Cloud, label: 'Google Cloud', value: 'Connected' },
            ].map(({ icon: Icon, label, value }) => (
              <div key={label} className="spatial-card rounded-xl p-3">
                <Icon className="w-4 h-4 text-cyan-300" />
                <div className="text-[10px] text-slate-500 mt-3">{label}</div>
                <div className="text-xs font-semibold text-slate-200 mt-0.5">{value}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="glass-panel rounded-3xl p-6 sm:p-9 min-h-[620px] flex flex-col justify-center relative overflow-hidden">
          <div className="absolute -top-24 -right-20 w-64 h-64 rounded-full bg-violet-600/10 blur-3xl" />
          <div className="relative z-10 max-w-md w-full mx-auto">
            <div className="mb-8">
              <DevMentorLogo variant="full" size="lg" showTagline />
              <h1 className="text-2xl font-bold tracking-tight text-white mt-5">Welcome back, developer.</h1>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed mb-6">Sign in with Google to unlock the project dashboard, AI Copilot, roadmap tracking, Firestore persistence, security plans, and deployment guidance.</p>

            {redirectNotice && (
              <div className="mb-4 p-3.5 bg-amber-500/6 border border-amber-400/20 rounded-xl flex items-start gap-2.5 text-xs text-amber-100">
                <AlertCircle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                <div><span className="font-semibold">Authentication required.</span> {redirectNotice}</div>
              </div>
            )}

            {authError && (
              <div className="mb-4 p-3.5 bg-rose-500/7 border border-rose-400/20 rounded-xl flex items-start justify-between gap-2 text-xs text-rose-100">
                <div className="flex items-start gap-2"><AlertCircle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" /><span>{authError}</span></div>
                <button onClick={clearError} className="text-rose-300 hover:text-white px-1" aria-label="Dismiss error">✕</button>
              </div>
            )}

            {!isConfigured && (
              <div className="mb-4 p-3.5 bg-violet-500/7 border border-violet-400/18 rounded-xl space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-violet-200"><Key className="w-4 h-4" /> Firebase configuration notice</div>
                <p className="text-[11px] text-slate-400 leading-relaxed">Live Firebase credentials are not loaded. Add the project environment values to enable production Google authentication.</p>
              </div>
            )}

            <button onClick={handleSignIn} disabled={loading} className="w-full flex items-center justify-center gap-3 py-3.5 px-4 bg-white hover:bg-slate-100 text-slate-950 font-semibold text-sm rounded-xl shadow-[0_14px_34px_rgba(255,255,255,.08)] border border-white/80 disabled:opacity-60 disabled:cursor-not-allowed">
              {loading ? (
                <><div className="w-4 h-4 border-2 border-slate-900 border-t-transparent rounded-full animate-spin" /><span>Authenticating securely…</span></>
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

            <div className="mt-4 flex items-center justify-center gap-2 text-[10px] text-slate-600"><LockKeyhole className="w-3 h-3 text-emerald-400" /> Firebase ID tokens · owner-scoped Firestore rules</div>

            <button onClick={() => onNavigate('landing')} className="mt-7 w-full py-2.5 text-xs text-slate-500 hover:text-slate-200 flex items-center justify-center gap-1">Back to DevMentor AI <ArrowRight className="w-3.5 h-3.5" /></button>
          </div>
        </section>
      </div>
    </div>
  );
};
