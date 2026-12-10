import React, { useState } from 'react';
import { ArrowLeft, Search, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { formatHtg } from '../data/officialCatalog.ts';
import { GameArtwork } from '../components/GameArtwork.tsx';
import { translateAvailability } from '../i18n/translations.ts';

export const GamesPage: React.FC = () => {
  const { games, products, navigate, t } = useApp();
  const [search, setSearch] = useState('');

  const filteredGames = games.filter(
    (g) =>
      g.isActive &&
      (g.name.toLowerCase().includes(search.toLowerCase()) ||
        g.currencyLabel.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-white">{t('all_games')}</h1>
          <p className="text-sm text-slate-400 mt-1">{t('featured_games_sub')}</p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('search_placeholder')}
            className="w-full pl-9 pr-3.5 py-2.5 bg-[#0D1B2A] border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:border-[#FFD13E]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredGames.map((game) => {
          const packs = products.filter((p) => p.gameId === game.id && p.isActive);
          const minPrice = packs.length ? Math.min(...packs.map((p) => p.priceHtg)) : 0;
          const maxPrice = packs.length ? Math.max(...packs.map((p) => p.priceHtg)) : 0;
          return (
            <button
              key={game.id}
              type="button"
              onClick={() => navigate('game-detail', game.slug)}
              className="group text-left bg-[#0D1B2A] border border-white/10 hover:border-[#FFD13E]/60 rounded-xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5 cursor-pointer flex flex-col"
            >
              <GameArtwork game={game} className="aspect-[16/10] w-full" />
              <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                <div>
                  <p className="text-xs text-[#FFD13E] font-medium">
                    {game.currencyLabel} · {packs.length} {t('packs_count')}
                  </p>
                  <h2 className="text-xl font-bold text-white mt-1 group-hover:text-[#FFD13E] transition-colors">
                    {game.name}
                  </h2>
                  {game.tagline && <p className="text-xs text-slate-400 mt-1">{game.tagline}</p>}
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-white/10 text-xs">
                  <span className="font-mono tabular-nums text-slate-200">
                    {minPrice > 0 ? `${formatHtg(minPrice)} – ${formatHtg(maxPrice)}` : 'HTG'}
                  </span>
                  <span className="font-semibold text-[#FFD13E]">{t('view_packs')} →</span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const GameDetailPage: React.FC = () => {
  const { selectedGameSlug, games, products, navigate, openCheckout, language, t } = useApp();
  const game = games.find((g) => g.slug === selectedGameSlug || g.id === selectedGameSlug) || games[0];

  if (!game) return null;

  const gameProducts = products
    .filter((p) => p.gameId === game.id && p.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <button
        type="button"
        onClick={() => navigate('games')}
        className="inline-flex items-center gap-2 text-xs font-semibold text-slate-300 hover:text-[#FFD13E] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{t('back_to_games')}</span>
      </button>

      {/* Dedicated Game Banner */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 bg-[#0D1B2A] border border-white/10 rounded-xl overflow-hidden">
        <div className="lg:col-span-5">
          <GameArtwork game={game} className="aspect-[16/10] lg:h-full w-full" />
        </div>
        <div className="lg:col-span-7 p-6 lg:p-8 flex flex-col justify-center space-y-3">
          <p className="text-xs font-semibold text-[#FFD13E]">
            {game.currencyLabel} · {t('official_htg_price')}
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white">{game.name}</h1>
          {game.tagline && <p className="text-sm text-slate-300 max-w-xl">{game.tagline}</p>}
          <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#FFD13E]" />
              {game.uidLabel}
              {game.requiresServer ? ` + ${game.serverLabel || 'Server'}` : ''}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{gameProducts.length} {t('packs_count')}</span>
          </div>
        </div>
      </div>

      {/* Exact Official Products Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {gameProducts.map((prod) => {
          const available = prod.availabilityStatus === 'available';
          return (
            <div
              key={prod.id}
              className="bg-[#0D1B2A] border border-white/10 hover:border-[#FFD13E]/40 rounded-xl p-5 flex flex-col justify-between space-y-4 transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <h2 className="text-base font-bold text-white">{prod.name}</h2>
                  <p className="text-xs text-slate-400">
                    {game.name} ·{' '}
                    <span
                      className={
                        prod.availabilityStatus === 'available'
                          ? 'text-emerald-400'
                          : prod.availabilityStatus === 'suspended'
                          ? 'text-amber-400'
                          : 'text-red-400'
                      }
                    >
                      {translateAvailability(language, prod.availabilityStatus)}
                    </span>
                  </p>
                </div>
                {prod.imageUrl && (
                  <img
                    src={prod.imageUrl}
                    alt={prod.name}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-lg object-cover border border-white/10 shrink-0"
                  />
                )}
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-white/10">
                <div>
                  <p className="text-[11px] text-slate-400">{t('official_htg_price')}</p>
                  <p className="font-mono tabular-nums text-lg font-bold text-[#FFD13E]">
                    {formatHtg(prod.priceHtg)}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!available}
                  onClick={() => openCheckout(prod)}
                  className="px-4 py-2.5 text-xs font-bold bg-[#FFD13E] hover:bg-[#F5C324] text-[#090805] rounded-lg transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
                >
                  {t('buy_now')}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
