import React from 'react';
import { Tag, Copy, ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { formatHtg } from '../data/officialCatalog.ts';

export const PromotionsPage: React.FC = () => {
  const { promotions, games, navigate, showToast, t } = useApp();
  const activePromos = promotions.filter((p) => p.isActive);

  const copyCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    showToast(`Copied: ${code}`, 'success');
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold text-white">{t('latest_promotions')}</h1>
        <p className="text-sm text-slate-400 mt-1">CHEETAH XPRESS · HTG</p>
      </div>

      {activePromos.length === 0 ? (
        <div className="bg-[#0D1B2A] border border-white/10 rounded-xl p-12 text-center space-y-3">
          <Tag className="w-10 h-10 text-[#FFD13E] mx-auto" />
          <p className="text-base font-semibold text-white">{t('no_active_promotions')}</p>
          <button
            type="button"
            onClick={() => navigate('games')}
            className="inline-flex items-center gap-2 px-5 py-2.5 mt-2 bg-[#FFD13E] text-[#090805] font-bold text-xs rounded-lg cursor-pointer"
          >
            <span>{t('hero_cta_primary')}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {activePromos.map((pr) => {
            const targetGame = pr.eligibleGameId
              ? games.find((g) => g.id === pr.eligibleGameId)
              : null;
            return (
              <div
                key={pr.id}
                className="bg-[#0D1B2A] border border-white/10 rounded-xl p-6 flex flex-col justify-between space-y-5"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="text-xl font-bold text-white">{pr.title}</h2>
                    <span className="font-mono text-lg font-extrabold text-[#FFD13E] whitespace-nowrap">
                      {pr.discountType === 'percent'
                        ? `-${pr.discountValue}%`
                        : `-${formatHtg(pr.discountValue)}`}
                    </span>
                  </div>
                  {pr.description && (
                    <p className="text-sm text-slate-300 leading-relaxed">{pr.description}</p>
                  )}
                  <p className="text-xs text-slate-400">
                    {targetGame ? `${targetGame.name}` : t('all_games')}
                    {pr.endsAt ? ` · Ends ${pr.endsAt}` : ''}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-4 border-t border-white/10">
                  {pr.code ? (
                    <button
                      type="button"
                      onClick={() => copyCode(pr.code!)}
                      className="inline-flex items-center gap-2 px-3 py-1.5 bg-[#090805] border border-white/15 rounded-lg text-xs font-mono text-[#FFD13E] cursor-pointer"
                    >
                      <span>{pr.code}</span>
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <span className="text-xs text-slate-400">Auto-applied</span>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      targetGame ? navigate('game-detail', targetGame.slug) : navigate('games')
                    }
                    className="text-xs font-semibold text-[#FFD13E] hover:underline cursor-pointer"
                  >
                    {t('buy_now')} →
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
