import React, { useState } from 'react';
import {
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile,
} from 'firebase/auth';
import { X, Mail, Lock, User, ArrowRight, ShieldCheck } from 'lucide-react';
import {
  auth,
  googleProvider,
  facebookProvider,
  appleProvider,
  microsoftProvider,
} from '../lib/firebase.ts';
import { useApp } from '../context/AppContext.tsx';
import { BRAND_ASSETS } from '../data/officialCatalog.ts';

type Mode = 'signin' | 'register' | 'reset';

export const AuthModal: React.FC = () => {
  const { authModalOpen, setAuthModalOpen, t, showToast } = useApp();
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  if (!authModalOpen) return null;

  const handleSocial = async (providerName: 'google' | 'facebook' | 'apple' | 'microsoft') => {
    setErrorMsg('');
    setInfoMsg('');
    setLoading(true);
    try {
      const providerMap = {
        google: googleProvider,
        facebook: facebookProvider,
        apple: appleProvider,
        microsoft: microsoftProvider,
      };
      await signInWithPopup(auth, providerMap[providerName]);
      setAuthModalOpen(false);
      showToast('CHEETAH XPRESS — Welcome!', 'success');
    } catch (err: any) {
      const code = err?.code || '';
      if (
        code === 'auth/operation-not-allowed' ||
        code === 'auth/configuration-not-found' ||
        code === 'auth/unauthorized-domain'
      ) {
        setErrorMsg(t('provider_not_enabled'));
      } else if (code !== 'auth/popup-closed-by-user') {
        setErrorMsg(err?.message || 'Authentication failed.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    setLoading(true);

    try {
      if (mode === 'signin') {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        setAuthModalOpen(false);
        showToast('CHEETAH XPRESS — Signed in', 'success');
      } else if (mode === 'register') {
        if (password.length < 6) {
          setErrorMsg('Password must be at least 6 characters.');
          setLoading(false);
          return;
        }
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (fullName.trim()) {
          await updateProfile(cred.user, { displayName: fullName.trim() });
        }
        await sendEmailVerification(cred.user).catch(() => {});
        setAuthModalOpen(false);
        showToast(t('verification_sent'), 'success');
      } else {
        await sendPasswordResetEmail(auth, email.trim());
        setInfoMsg(t('reset_sent'));
      }
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setErrorMsg(
          'Email/Password sign-in needs to be enabled in Firebase Console -> Authentication -> Sign-in method. You can sign in immediately with Google below.'
        );
      } else {
        setErrorMsg(err?.message?.replace('Firebase: ', '') || 'Authentication error.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md bg-[#0D1B2A] border border-white/10 rounded-xl overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-[#0A1628]">
          <div className="flex items-center gap-3">
            <img
              src={BRAND_ASSETS.logoEmblem}
              alt="CHEETAH XPRESS"
              className="w-8 h-8 rounded-md object-cover border border-[#FFD13E]/30"
            />
            <div>
              <h2 className="text-base font-bold text-white leading-tight">
                {mode === 'signin'
                  ? t('auth_signin_title')
                  : mode === 'register'
                  ? t('auth_register_title')
                  : t('auth_reset_title')}
              </h2>
              <p className="text-xs text-[#FFD13E] font-medium">VITÈS &amp; KONFYANS</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAuthModalOpen(false)}
            className="p-2 text-slate-400 hover:text-white rounded-lg transition-colors"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Primary Google Sign-In */}
          <button
            type="button"
            disabled={loading}
            onClick={() => handleSocial('google')}
            className="w-full flex items-center justify-center gap-3 px-4 py-3 bg-[#FFD13E] hover:bg-[#F5C324] text-[#090805] font-semibold text-sm rounded-lg transition-colors cursor-pointer disabled:opacity-60"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{t('continue_with_google')}</span>
          </button>

          {/* Secondary OAuth Providers */}
          <div>
            <p className="text-xs text-slate-400 mb-2">{t('other_providers')}</p>
            <div className="grid grid-cols-3 gap-2">
              {(['facebook', 'apple', 'microsoft'] as const).map((prov) => (
                <button
                  key={prov}
                  type="button"
                  disabled={loading}
                  onClick={() => handleSocial(prov)}
                  className="px-3 py-2 text-xs font-medium text-slate-200 bg-[#0A1628] hover:bg-[#122338] border border-white/10 rounded-lg capitalize transition-colors cursor-pointer"
                >
                  {prov}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="h-px flex-1 bg-white/10" />
            <span className="text-xs text-slate-500">Email</span>
            <div className="h-px flex-1 bg-white/10" />
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-200">
              {errorMsg}
            </div>
          )}
          {infoMsg && (
            <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200">
              {infoMsg}
            </div>
          )}

          <form onSubmit={handleEmailSubmit} className="space-y-3.5">
            {mode === 'register' && (
              <div>
                <label className="block text-xs text-slate-300 mb-1.5">{t('full_name_label')}</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 bg-[#090805] border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:border-[#FFD13E]"
                    placeholder="Jean Baptiste"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs text-slate-300 mb-1.5">{t('email_label')}</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 bg-[#090805] border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:border-[#FFD13E]"
                  placeholder="name@example.com"
                />
              </div>
            </div>

            {mode !== 'reset' && (
              <div>
                <label className="block text-xs text-slate-300 mb-1.5">{t('password_label')}</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 bg-[#090805] border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:border-[#FFD13E]"
                    placeholder="••••••••"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-[#5426A8] hover:bg-[#6C3DD1] text-white font-semibold text-sm rounded-lg transition-colors cursor-pointer disabled:opacity-60"
            >
              <span>
                {mode === 'signin'
                  ? t('sign_in')
                  : mode === 'register'
                  ? t('create_account')
                  : t('send_reset_link')}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="flex items-center justify-between text-xs text-slate-400 pt-1">
            {mode === 'signin' ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setErrorMsg('');
                  }}
                  className="text-[#FFD13E] hover:underline cursor-pointer"
                >
                  {t('create_account')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('reset');
                    setErrorMsg('');
                  }}
                  className="hover:text-white cursor-pointer"
                >
                  {t('forgot_password')}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setErrorMsg('');
                }}
                className="text-[#FFD13E] hover:underline cursor-pointer"
              >
                {t('sign_in')}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
