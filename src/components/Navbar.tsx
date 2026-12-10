import React, { useState } from 'react';
import {
  Menu,
  X,
  Globe,
  User,
  Wallet,
  Shield,
  Home,
  Gamepad2,
  ShoppingBag,
  Receipt,
  MessageCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { BRAND_ASSETS, formatHtg, buildWhatsAppUrl } from '../data/officialCatalog.ts';
import { LANGUAGE_META } from '../i18n/translations.ts';
import type { AppPage, Language } from '../types/index.ts';

export const Navbar: React.FC = () => {
  const {
    page,
    navigate,
    language,
    setLanguage,
    t,
    firebaseUser,
    isAdmin,
    wallet,
    notifications,
    setAuthModalOpen,
  } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const navItems: { id: AppPage; label: string }[] = [
    { id: 'home', label: t('nav_home') },
    { id: 'games', label: t('nav_games') },
    { id: 'shopping', label: t('nav_shopping') },
    { id: 'wallet', label: t('nav_wallet') },
    { id: 'orders', label: t('nav_orders') },
    { id: 'promotions', label: t('nav_promotions') },
    { id: 'support', label: t('nav_support') },
  ];

  const handleNav = (id: AppPage) => {
    navigate(id, null);
    setMobileMenuOpen(false);
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-[#090805]/95 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 lg:gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer group"
          >
            <img
              src={BRAND_ASSETS.logoEmblem}
              alt="CHEETAH XPRESS"
              className="w-8 h-8 rounded-md object-cover border border-[#FFD13E]/40"
            />
            <span className="font-display text-lg font-extrabold tracking-tight text-white group-hover:text-[#FFD13E] transition-colors">
              CHEETAH <span className="text-[#FFD13E]">XPRESS</span>
            </span>
          </button>

          {/* Zone 2: Clean Desktop Single-Line Nav Links */}
          <nav className="hidden lg:flex items-center gap-6 overflow-x-auto">
            {navItems.map((item) => {
              const active = page === item.id || (item.id === 'games' && page === 'game-detail');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                    active
                      ? 'text-[#FFD13E] border-[#FFD13E]'
                      : 'text-slate-300 border-transparent hover:text-white hover:border-white/25'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            {isAdmin && (
              <button
                type="button"
                onClick={() => handleNav('admin')}
                className={`flex items-center gap-1.5 text-sm font-semibold whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  page === 'admin'
                    ? 'text-[#FFD13E] border-[#FFD13E]'
                    : 'text-violet-300 border-transparent hover:text-white'
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                <span>{t('nav_admin')}</span>
              </button>
            )}
          </nav>

          {/* Zone 3: Language Selector + Primary Account / Sign In Action */}
          <div className="flex items-center gap-2.5 shrink-0">
            {/* Language Switcher */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setLangOpen((o) => !o)}
                className="flex items-center gap-1.5 px-2.5 py-2 text-xs font-semibold text-slate-200 bg-[#0D1B2A] hover:bg-[#122338] border border-white/10 rounded-lg cursor-pointer whitespace-nowrap"
                aria-label="Language"
              >
                <Globe className="w-3.5 h-3.5 text-[#FFD13E]" />
                <span>{LANGUAGE_META[language].code}</span>
              </button>
              {langOpen && (
                <div className="absolute right-0 mt-2 w-44 bg-[#0D1B2A] border border-white/15 rounded-lg shadow-xl py-1 z-50">
                  {(['ht', 'fr', 'en', 'es'] as Language[]).map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => {
                        setLanguage(code);
                        setLangOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3.5 py-2 text-xs text-left hover:bg-white/5 cursor-pointer ${
                        language === code ? 'text-[#FFD13E] font-semibold' : 'text-slate-200'
                      }`}
                    >
                      <span>{LANGUAGE_META[code].label}</span>
                      <span className="font-mono text-[11px] opacity-70">{LANGUAGE_META[code].code}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {firebaseUser ? (
              <button
                type="button"
                onClick={() => handleNav('account')}
                className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#090805] bg-[#FFD13E] hover:bg-[#F5C324] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <User className="w-3.5 h-3.5" />
                <span className="hidden sm:inline font-mono tabular-nums">
                  {formatHtg(wallet.balanceHtg)}
                </span>
                <span className="sm:hidden">{t('nav_account')}</span>
                {unreadCount > 0 && (
                  <span className="ml-0.5 text-[10px] font-mono bg-[#090805] text-[#FFD13E] px-1.5 py-0.5 rounded">
                    {unreadCount}
                  </span>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="px-4 py-2 text-xs font-bold text-[#090805] bg-[#FFD13E] hover:bg-[#F5C324] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                {t('sign_in')}
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((o) => !o)}
              className="lg:hidden p-2 text-slate-300 hover:text-white rounded-lg cursor-pointer"
              aria-label="Menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer Menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-[#0A1628] border-t border-white/10 px-4 py-4 space-y-1.5">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
                  page === item.id
                    ? 'bg-[#FFD13E]/15 text-[#FFD13E]'
                    : 'text-slate-200 hover:bg-white/5'
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleNav('account')}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
                page === 'account'
                  ? 'bg-[#FFD13E]/15 text-[#FFD13E]'
                  : 'text-slate-200 hover:bg-white/5'
              }`}
            >
              {t('nav_account')}
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => handleNav('admin')}
                className="w-full flex items-center gap-2 text-left px-3 py-2.5 rounded-lg text-sm font-semibold text-violet-300 bg-[#5426A8]/20 cursor-pointer"
              >
                <Shield className="w-4 h-4" />
                <span>{t('nav_admin')}</span>
              </button>
            )}
          </div>
        )}
      </header>

      {/* Mobile Compact Bottom Bar (<= 56px, strictly respecting Android thumb reach & 15% sticky cap) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-[#0A1628]/95 backdrop-blur-md border-t border-white/10 grid grid-cols-5">
        {[
          { id: 'home' as AppPage, label: t('nav_home'), icon: Home },
          { id: 'games' as AppPage, label: t('nav_games'), icon: Gamepad2 },
          { id: 'shopping' as AppPage, label: t('nav_shopping'), icon: ShoppingBag },
          { id: 'wallet' as AppPage, label: t('nav_wallet'), icon: Wallet },
          { id: 'orders' as AppPage, label: t('nav_orders'), icon: Receipt },
        ].map((item) => {
          const Icon = item.icon;
          const active = page === item.id || (item.id === 'games' && page === 'game-detail');
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer ${
                active ? 'text-[#FFD13E]' : 'text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-[68px]">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};

export const Footer: React.FC = () => {
  const { settings, navigate, language, setLanguage, t } = useApp();

  return (
    <footer className="bg-[#0A1628] border-t border-white/10 mt-16 pb-20 lg:pb-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="space-y-3">
          <div className="flex items-center gap-2.5">
            <img
              src={BRAND_ASSETS.logoEmblem}
              alt="CHEETAH XPRESS"
              className="w-8 h-8 rounded-md object-cover border border-[#FFD13E]/30"
            />
            <span className="font-display text-lg font-extrabold text-white">
              CHEETAH <span className="text-[#FFD13E]">XPRESS</span>
            </span>
          </div>
          <p className="text-xs font-semibold tracking-wider text-[#FFD13E]">{settings.slogan}</p>
          <p className="text-xs text-slate-400 leading-relaxed">{t('footer_rights')}</p>
        </div>

        <div className="space-y-2.5">
          <h3 className="text-sm font-semibold text-white">{t('nav_games')}</h3>
          <div className="flex flex-col gap-1.5 text-xs text-slate-400">
            {['free-fire', 'pubg-mobile', 'dream-league-soccer', 'delta-force', 'mobile-legends', 'blood-strike', 'call-of-duty-mobile'].map(
              (slug) => (
                <button
                  key={slug}
                  type="button"
                  onClick={() => navigate('game-detail', slug)}
                  className="text-left hover:text-[#FFD13E] transition-colors capitalize cursor-pointer"
                >
                  {slug.replace(/-/g, ' ')}
                </button>
              )
            )}
          </div>
        </div>

        <div className="space-y-2.5">
          <h3 className="text-sm font-semibold text-white">{t('deposit_instructions')}</h3>
          <div className="text-xs text-slate-400 space-y-1.5 font-mono">
            <p className="font-sans text-slate-300">
              {t('recipient_label')}: <strong className="text-white">{settings.recipientName}</strong>
            </p>
            <p>NatCash: {settings.natcashNumber}</p>
            <p>MonCash: {settings.moncashNumber}</p>
            <p>WhatsApp: {settings.whatsappNumber}</p>
          </div>
          <a
            href={buildWhatsAppUrl('Bonjou CHEETAH XPRESS, mwen bezwen enfòmasyon.')}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 mt-2 px-3.5 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>{t('whatsapp_cta')}</span>
          </a>
        </div>

        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-white">{t('preferred_language')}</h3>
          <div className="grid grid-cols-2 gap-2">
            {(['ht', 'fr', 'en', 'es'] as Language[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLanguage(code)}
                className={`px-3 py-2 text-xs rounded-lg border text-left cursor-pointer transition-colors ${
                  language === code
                    ? 'bg-[#FFD13E]/15 border-[#FFD13E] text-[#FFD13E] font-semibold'
                    : 'bg-[#090805] border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                {LANGUAGE_META[code].nativeName}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
        <span>© {new Date().getFullYear()} {settings.businessName} · Haiti (HTG)</span>
        <span>NatCash · MonCash · Kobara · Wallet HTG</span>
      </div>
    </footer>
  );
};
