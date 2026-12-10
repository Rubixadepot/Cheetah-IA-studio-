import React, { useState, useEffect } from 'react';
import { sendEmailVerification } from 'firebase/auth';
import { User, Bell, LogOut, Shield, CheckCircle2, AlertCircle } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { formatHtg } from '../data/officialCatalog.ts';
import { LANGUAGE_META } from '../i18n/translations.ts';
import { updateUserProfileData, markNotificationRead } from '../services/firestoreService.ts';
import type { Language } from '../types/index.ts';

export const AccountPage: React.FC = () => {
  const {
    firebaseUser,
    userRecord,
    profile,
    wallet,
    orders,
    deposits,
    notifications,
    isAdmin,
    language,
    setLanguage,
    t,
    setAuthModalOpen,
    logout,
    navigate,
    refreshCustomerData,
    showToast,
  } = useApp();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [notifyEmail, setNotifyEmail] = useState(true);
  const [notifyOrders, setNotifyOrders] = useState(true);
  const [notifyPromotions, setNotifyPromotions] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName || '');
      setPhone(profile.phone || '');
      setPhotoUrl(profile.photoUrl || '');
      setNotifyEmail(profile.notifyEmail);
      setNotifyOrders(profile.notifyOrders);
      setNotifyPromotions(profile.notifyPromotions);
    }
  }, [profile]);

  if (!firebaseUser) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <User className="w-12 h-12 text-[#FFD13E] mx-auto" />
        <h1 className="text-2xl font-bold text-white">{t('nav_account')}</h1>
        <p className="text-sm text-slate-400">{t('sign_in_required')}</p>
        <button
          type="button"
          onClick={() => setAuthModalOpen(true)}
          className="px-6 py-2.5 bg-[#FFD13E] text-[#090805] font-bold text-sm rounded-lg cursor-pointer"
        >
          {t('sign_in')}
        </button>
      </div>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateUserProfileData(firebaseUser.uid, {
        fullName: fullName.trim() || firebaseUser.email || 'Customer',
        phone: phone.trim(),
        photoUrl: photoUrl.trim(),
        preferredLanguage: language,
        notifyEmail,
        notifyOrders,
        notifyPromotions,
      });
      showToast(t('profile_saved'), 'success');
    } catch (err: any) {
      showToast(err?.message || 'Failed to save profile', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleResendVerification = async () => {
    try {
      await sendEmailVerification(firebaseUser);
      showToast(t('verification_sent'), 'success');
    } catch (err: any) {
      showToast(err?.message || 'Could not send verification email.', 'error');
    }
  };

  const handleMarkAllRead = async () => {
    const unread = notifications.filter((n) => !n.isRead);
    await Promise.all(unread.map((n) => markNotificationRead(n.id)));
    await refreshCustomerData();
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-white">{t('profile_title')}</h1>
          <p className="text-sm text-slate-400 mt-1">
            {firebaseUser.email} · {userRecord?.role || 'customer'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {isAdmin && (
            <button
              type="button"
              onClick={() => navigate('admin')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold bg-[#5426A8] hover:bg-[#6C3DD1] text-white rounded-lg cursor-pointer"
            >
              <Shield className="w-4 h-4" />
              <span>{t('nav_admin')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-white/10 hover:bg-white/15 text-slate-200 rounded-lg cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{t('sign_out')}</span>
          </button>
        </div>
      </div>

      {/* Email Verification Alert */}
      {!firebaseUser.emailVerified && (
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-200">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-400" />
            <span>{t('email_not_verified')}</span>
          </span>
          <button
            type="button"
            onClick={handleResendVerification}
            className="px-3.5 py-1.5 bg-[#FFD13E] text-[#090805] font-bold rounded-lg cursor-pointer"
          >
            {t('resend_verification')}
          </button>
        </div>
      )}

      {/* Quick Account Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => navigate('wallet')}
          className="text-left bg-[#0D1B2A] border border-white/10 hover:border-[#FFD13E]/40 rounded-xl p-5 cursor-pointer"
        >
          <p className="text-xs text-slate-400">{t('available_balance')}</p>
          <p className="font-mono tabular-nums text-2xl font-extrabold text-[#FFD13E] mt-1">
            {formatHtg(wallet.balanceHtg)}
          </p>
        </button>
        <button
          type="button"
          onClick={() => navigate('orders')}
          className="text-left bg-[#0D1B2A] border border-white/10 hover:border-[#FFD13E]/40 rounded-xl p-5 cursor-pointer"
        >
          <p className="text-xs text-slate-400">{t('nav_orders')}</p>
          <p className="font-mono tabular-nums text-2xl font-extrabold text-white mt-1">
            {orders.length}
          </p>
        </button>
        <button
          type="button"
          onClick={() => navigate('wallet')}
          className="text-left bg-[#0D1B2A] border border-white/10 hover:border-[#FFD13E]/40 rounded-xl p-5 cursor-pointer"
        >
          <p className="text-xs text-slate-400">{t('deposit_history')}</p>
          <p className="font-mono tabular-nums text-2xl font-extrabold text-white mt-1">
            {deposits.length}
          </p>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Profile Form */}
        <form
          onSubmit={handleSave}
          className="lg:col-span-7 bg-[#0D1B2A] border border-white/10 rounded-xl p-6 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-slate-300 mb-1.5">{t('full_name_label')}</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#090805] border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:border-[#FFD13E]"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1.5">{t('phone_label')}</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+509 XXXX-XXXX"
                className="w-full px-3.5 py-2.5 bg-[#090805] border border-white/10 rounded-lg text-sm font-mono text-white focus:outline-none focus:border-[#FFD13E]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-300 mb-1.5">Profile Photo URL (Optional)</label>
            <input
              type="url"
              value={photoUrl}
              onChange={(e) => setPhotoUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-3.5 py-2.5 bg-[#090805] border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:border-[#FFD13E]"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-300 mb-1.5">{t('preferred_language')}</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(['ht', 'fr', 'en', 'es'] as Language[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLanguage(code)}
                  className={`py-2 px-3 rounded-lg border text-xs font-medium cursor-pointer ${
                    language === code
                      ? 'bg-[#FFD13E]/15 border-[#FFD13E] text-[#FFD13E]'
                      : 'bg-[#090805] border-white/10 text-slate-300'
                  }`}
                >
                  {LANGUAGE_META[code].nativeName}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2 border-t border-white/10 space-y-2.5">
            <p className="text-xs font-semibold text-slate-300">{t('notifications_prefs')}</p>
            {[
              { label: t('notify_email'), checked: notifyEmail, set: setNotifyEmail },
              { label: t('notify_orders'), checked: notifyOrders, set: setNotifyOrders },
              { label: t('notify_promotions'), checked: notifyPromotions, set: setNotifyPromotions },
            ].map((item, idx) => (
              <label key={idx} className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={(e) => item.set(e.target.checked)}
                  className="accent-[#FFD13E] w-4 h-4"
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#FFD13E] hover:bg-[#F5C324] text-[#090805] font-bold text-sm rounded-lg cursor-pointer disabled:opacity-50"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{saving ? t('loading') : t('save_profile')}</span>
          </button>
        </form>

        {/* Customer Notification Inbox */}
        <div className="lg:col-span-5 bg-[#0D1B2A] border border-white/10 rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 bg-[#0A1628] border-b border-white/10 flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-bold text-white">
              <Bell className="w-4 h-4 text-[#FFD13E]" />
              {t('my_notifications')}
            </span>
            {notifications.some((n) => !n.isRead) && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="text-xs text-[#FFD13E] hover:underline cursor-pointer"
              >
                {t('mark_all_read')}
              </button>
            )}
          </div>
          <div className="divide-y divide-white/5 max-h-[380px] overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="p-6 text-xs text-slate-400 text-center">No notifications yet.</p>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`p-4 space-y-1 ${n.isRead ? 'opacity-70' : 'bg-[#5426A8]/10'}`}
                >
                  <p className="text-xs font-bold text-white">{n.title}</p>
                  <p className="text-xs text-slate-300 leading-relaxed">{n.body}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
