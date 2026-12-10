import React from 'react';
import { ArrowRight, MessageCircle, Wallet, ShoppingBag, Tag, ShieldCheck, Zap, Clock } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { BRAND_ASSETS, formatHtg, buildWhatsAppUrl } from '../data/officialCatalog.ts';
import { GameArtwork } from '../components/GameArtwork.tsx';
import { translateAvailability } from '../i18n/translations.ts';

export const HomePage: React.FC = () => {
  const { games, products, promotions, settings, navigate, openCheckout, language, t } = useApp();

  const activeGames = games.filter((g) => g.isActive);
  const featuredProducts = products
    .filter((p) => p.productType === 'digital' && p.isActive && p.isFeatured)
    .slice(0, 8);
  const physicalProducts = products.filter((p) => p.productType === 'physical' && p.isActive);
  const activePromos = promotions.filter((p) => p.isActive);

  return (
    <div className="space-y-16">
      {/* Hero Section — Split Campaign Layout */}
      <section className="relative overflow-hidden bg-[#0A1628] border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <p className="text-xs font-semibold text-[#FFD13E] tracking-wide">
              {t('hero_kicker')} · {settings.slogan}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white leading-[1.12] tracking-tight">
              {t('hero_title')}
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
              {t('hero_subtitle')}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => navigate('games')}
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#FFD13E] hover:bg-[#F5C324] text-[#090805] font-bold text-sm rounded-lg transition-colors cursor-pointer"
              >
                <span>{t('hero_cta_primary')}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate('wallet')}
                className="inline-flex items-center gap-2 px-5 py-3 bg-[#0D1B2A] hover:bg-[#122338] text-white border border-white/15 font-semibold text-sm rounded-lg transition-colors cursor-pointer"
              >
                <Wallet className="w-4 h-4 text-[#FFD13E]" />
                <span>{t('hero_cta_secondary')}</span>
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-3 border-t border-white/10 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-[#FFD13E]" />
                NatCash &amp; MonCash
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#FFD13E]" />
                HTG Verified Pricing
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#FFD13E]" />
                Live Order Tracking
              </span>
            </div>
          </div>

          <div className="lg:col-span-6 relative rounded-xl overflow-hidden border border-white/10 min-h-[240px] lg:min-h-[380px] bg-[#090805]">
            <img
              src={BRAND_ASSETS.heroBanner}
              alt="CHEETAH XPRESS — VITÈS & KONFYANS"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#090805]/80 via-transparent to-transparent" />
            <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-xs text-slate-200">
              <span className="font-display font-bold tracking-wide text-white">
                {settings.businessName}
              </span>
              <span className="font-mono text-[#FFD13E]">{settings.slogan}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Games Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-white">{t('featured_games')}</h2>
            <p className="text-sm text-slate-400 mt-1">{t('featured_games_sub')}</p>
          </div>
          <button
            type="button"
            onClick={() => navigate('games')}
            className="text-sm font-semibold text-[#FFD13E] hover:underline whitespace-nowrap cursor-pointer"
          >
            {t('view_all')} →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {activeGames.map((game) => {
            const gamePacks = products.filter((p) => p.gameId === game.id && p.isActive);
            const minPrice = gamePacks.length > 0 ? Math.min(...gamePacks.map((p) => p.priceHtg)) : 0;
            return (
              <button
                key={game.id}
                type="button"
                onClick={() => navigate('game-detail', game.slug)}
                className="group text-left bg-[#0D1B2A] border border-white/10 hover:border-[#FFD13E]/60 rounded-xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5 cursor-pointer flex flex-col"
              >
                <GameArtwork game={game} className="aspect-[4/3] w-full" />
                <div className="p-4 flex-1 flex flex-col justify-between space-y-2">
                  <div>
                    <p className="text-xs text-slate-400">
                      {game.currencyLabel} · {gamePacks.length} {t('packs_count')}
                    </p>
                    <h3 className="text-base font-bold text-white mt-0.5 group-hover:text-[#FFD13E] transition-colors">
                      {game.name}
                    </h3>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-white/5 text-xs">
                    <span className="font-mono tabular-nums font-semibold text-[#FFD13E]">
                      {minPrice > 0 ? `${formatHtg(minPrice)}+` : 'HTG'}
                    </span>
                    <span className="text-slate-300 group-hover:text-white">{t('view_packs')} →</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Popular Digital Packs */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-white">{t('popular_products')}</h2>
          <p className="text-sm text-slate-400 mt-1">{t('popular_products_sub')}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {featuredProducts.map((prod) => {
            const game = games.find((g) => g.id === prod.gameId);
            const available = prod.availabilityStatus === 'available';
            return (
              <div
                key={prod.id}
                className="bg-[#0D1B2A] border border-white/10 rounded-xl p-4 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-1">
                  <p className="text-xs text-slate-400">
                    {game?.name || 'Game'} ·{' '}
                    <span className={available ? 'text-emerald-400' : 'text-amber-400'}>
                      {translateAvailability(language, prod.availabilityStatus)}
                    </span>
                  </p>
                  <h3 className="text-base font-bold text-white">{prod.name}</h3>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-white/10">
                  <span className="font-mono tabular-nums text-base font-bold text-[#FFD13E]">
                    {formatHtg(prod.priceHtg)}
                  </span>
                  <button
                    type="button"
                    disabled={!available}
                    onClick={() => openCheckout(prod)}
                    className="px-3.5 py-2 text-xs font-bold bg-[#FFD13E] hover:bg-[#F5C324] text-[#090805] rounded-lg transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
                  >
                    {t('buy_now')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Promotions & Shopping Split Row */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Latest Promotions */}
        <div className="bg-[#0D1B2A] border border-white/10 rounded-xl p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-[#FFD13E] text-xs font-semibold">
              <Tag className="w-4 h-4" />
              <span>{t('latest_promotions')}</span>
            </div>
            {activePromos.length > 0 ? (
              <div className="space-y-3 pt-1">
                {activePromos.slice(0, 2).map((pr) => (
                  <div key={pr.id} className="p-3.5 rounded-lg bg-[#0A1628] border border-white/10">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-white">{pr.title}</h3>
                      <span className="font-mono text-xs font-bold text-[#FFD13E]">
                        {pr.discountType === 'percent' ? `-${pr.discountValue}%` : `-${formatHtg(pr.discountValue)}`}
                      </span>
                    </div>
                    {pr.code && (
                      <p className="text-xs text-slate-400 mt-1">
                        Code: <span className="font-mono text-white">{pr.code}</span>
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-400 leading-relaxed pt-1">{t('no_active_promotions')}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => navigate('promotions')}
            className="text-xs font-semibold text-[#FFD13E] hover:underline self-start cursor-pointer"
          >
            {t('nav_promotions')} →
          </button>
        </div>

        {/* Shopping Category Preview */}
        <div className="bg-[#0D1B2A] border border-white/10 rounded-xl p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-violet-300 text-xs font-semibold">
              <ShoppingBag className="w-4 h-4" />
              <span>{t('shopping_section_title')}</span>
            </div>
            {physicalProducts.length > 0 ? (
              <div className="grid grid-cols-2 gap-3 pt-1">
                {physicalProducts.slice(0, 2).map((p) => (
                  <div key={p.id} className="p-3 rounded-lg bg-[#0A1628] border border-white/10">
                    <p className="text-sm font-semibold text-white truncate">{p.name}</p>
                    <p className="font-mono text-xs text-[#FFD13E] mt-1">{formatHtg(p.priceHtg)}</p>
                  </div>
                ))}
              </div>
            ) : (
              <>
                <h3 className="text-lg font-bold text-white pt-1">{t('shopping_empty_title')}</h3>
                <p className="text-sm text-slate-400 leading-relaxed">{t('shopping_empty_desc')}</p>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={() => navigate('shopping')}
            className="text-xs font-semibold text-[#FFD13E] hover:underline self-start cursor-pointer"
          >
            {t('nav_shopping')} →
          </button>
        </div>
      </section>

      {/* How It Works & WhatsApp Support */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <h2 className="text-2xl sm:text-3xl font-bold text-white">{t('how_it_works')}</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            { title: t('step_1_title'), desc: t('step_1_desc') },
            { title: t('step_2_title'), desc: t('step_2_desc') },
            { title: t('step_3_title'), desc: t('step_3_desc') },
          ].map((s, idx) => (
            <div key={idx} className="bg-[#0D1B2A] border border-white/10 rounded-xl p-6 space-y-2">
              <h3 className="text-base font-bold text-[#FFD13E]">{s.title}</h3>
              <p className="text-sm text-slate-300 leading-relaxed">{s.desc}</p>
            </div>
          ))}
        </div>

        <div className="bg-[#0A1628] border border-white/10 rounded-xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-white">{t('support_title')}</h3>
            <p className="text-sm text-slate-400">
              {settings.recipientName} · NatCash {settings.natcashNumber} · MonCash {settings.moncashNumber}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => navigate('support')}
              className="px-4 py-2.5 text-xs font-semibold bg-[#5426A8] hover:bg-[#6C3DD1] text-white rounded-lg cursor-pointer"
            >
              {t('new_ticket')}
            </button>
            <a
              href={buildWhatsAppUrl('Bonjou CHEETAH XPRESS, mwen bezwen èd.')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{t('whatsapp_cta')}</span>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
};
