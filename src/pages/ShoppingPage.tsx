import React from 'react';
import { ShoppingBag, Truck, MessageCircle } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { formatHtg, buildWhatsAppUrl } from '../data/officialCatalog.ts';
import { translateAvailability } from '../i18n/translations.ts';

export const ShoppingPage: React.FC = () => {
  const { products, openCheckout, language, t } = useApp();
  const physicalProducts = products
    .filter((p) => p.productType === 'physical' && p.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold text-white">{t('shopping_section_title')}</h1>
        <p className="text-sm text-slate-400 mt-1">{t('shopping_empty_desc')}</p>
      </div>

      {physicalProducts.length === 0 ? (
        <div className="bg-[#0D1B2A] border border-white/10 rounded-xl p-10 sm:p-14 text-center max-w-2xl mx-auto space-y-4">
          <div className="w-14 h-14 rounded-xl bg-[#5426A8]/25 border border-[#5426A8]/40 flex items-center justify-center mx-auto text-[#FFD13E]">
            <ShoppingBag className="w-7 h-7" />
          </div>
          <h2 className="text-2xl font-bold text-white">{t('shopping_empty_title')}</h2>
          <p className="text-sm text-slate-400 leading-relaxed max-w-md mx-auto">
            {t('shopping_empty_desc')}
          </p>
          <div className="pt-2">
            <a
              href={buildWhatsAppUrl('Bonjou CHEETAH XPRESS, mwen ta renmen enfòmasyon sou pwodwi Shopping yo.')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{t('whatsapp_cta')}</span>
            </a>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {physicalProducts.map((item) => {
            const inStock = item.availabilityStatus === 'available' && (item.stockQuantity ?? 1) > 0;
            return (
              <div
                key={item.id}
                className="bg-[#0D1B2A] border border-white/10 rounded-xl overflow-hidden flex flex-col justify-between"
              >
                <div className="aspect-[4/3] bg-[#0A1628] overflow-hidden flex items-center justify-center">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <ShoppingBag className="w-10 h-10 text-slate-600" />
                  )}
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-1.5">
                    <p className="text-xs text-slate-400">
                      {translateAvailability(language, item.availabilityStatus)} ·{' '}
                      {inStock ? `${t('in_stock')} (${item.stockQuantity ?? 1})` : t('out_of_stock')}
                    </p>
                    <h2 className="text-lg font-bold text-white">{item.name}</h2>
                    {item.description && (
                      <p className="text-xs text-slate-400 leading-relaxed line-clamp-3">
                        {item.description}
                      </p>
                    )}
                    {item.deliveryInfo && (
                      <p className="text-xs text-slate-300 flex items-center gap-1.5 pt-1">
                        <Truck className="w-3.5 h-3.5 text-[#FFD13E]" />
                        <span>{item.deliveryInfo}</span>
                      </p>
                    )}
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-white/10">
                    <span className="font-mono tabular-nums text-lg font-bold text-[#FFD13E]">
                      {formatHtg(item.priceHtg)}
                    </span>
                    <button
                      type="button"
                      disabled={!inStock}
                      onClick={() => openCheckout(item)}
                      className="px-4 py-2 text-xs font-bold bg-[#FFD13E] hover:bg-[#F5C324] text-[#090805] rounded-lg cursor-pointer disabled:opacity-40"
                    >
                      {t('buy_now')}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
