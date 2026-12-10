import React, { useState, useMemo } from 'react';
import { X, Wallet, Smartphone, CreditCard, Upload, CheckCircle2, AlertTriangle, Clock } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { formatHtg } from '../data/officialCatalog.ts';
import {
  placeOrderAtomic,
  getAuthTokenHeader,
} from '../services/firestoreService.ts';
import type { PaymentMethod, Promotion } from '../types/index.ts';

export const CheckoutModal: React.FC = () => {
  const {
    checkoutProduct,
    closeCheckout,
    games,
    promotions,
    settings,
    wallet,
    profile,
    firebaseUser,
    language,
    t,
    refreshCustomerData,
    navigate,
    showToast,
  } = useApp();

  const [quantity, setQuantity] = useState(1);
  const [playerUid, setPlayerUid] = useState('');
  const [playerServer, setPlayerServer] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [contactPhone, setContactPhone] = useState(profile?.phone || '');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('wallet');
  const [paymentReference, setPaymentReference] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<Promotion | null>(null);
  const [promoError, setPromoError] = useState('');
  const [step, setStep] = useState<'form' | 'confirm'>('form');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const game = useMemo(
    () => (checkoutProduct?.gameId ? games.find((g) => g.id === checkoutProduct.gameId) || null : null),
    [checkoutProduct, games]
  );

  const isDigital = checkoutProduct?.productType === 'digital';
  const subtotalHtg = (checkoutProduct?.priceHtg ?? 0) * quantity;

  const discountHtg = useMemo(() => {
    if (!appliedPromo || subtotalHtg <= 1) return 0;
    if (appliedPromo.discountType === 'fixed_htg') {
      return Math.min(subtotalHtg - 1, appliedPromo.discountValue);
    }
    return Math.min(subtotalHtg - 1, Math.floor((subtotalHtg * appliedPromo.discountValue) / 100));
  }, [appliedPromo, subtotalHtg]);

  if (!checkoutProduct || !firebaseUser) return null;

  const totalHtg = subtotalHtg - discountHtg;
  const walletInsufficient = paymentMethod === 'wallet' && wallet.balanceHtg < totalHtg;

  const handleApplyPromo = () => {
    setPromoError('');
    const code = promoInput.trim().toUpperCase();
    if (!code) return;
    const match = promotions.find(
      (p) =>
        p.isActive &&
        (p.code || '').toUpperCase() === code &&
        (!p.eligibleGameId || p.eligibleGameId === checkoutProduct.gameId)
    );
    if (!match) {
      setAppliedPromo(null);
      setPromoError(t('promo_invalid'));
      return;
    }
    setAppliedPromo(match);
  };

  const handleReview = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (isDigital && !playerUid.trim()) {
      setErrorMsg(`${game?.uidLabel || 'Player ID'} is required.`);
      return;
    }
    if (isDigital && game?.requiresServer && !playerServer.trim()) {
      setErrorMsg(`${game.serverLabel || 'Server'} is required.`);
      return;
    }
    if (!isDigital && !deliveryAddress.trim()) {
      setErrorMsg(t('delivery_address'));
      return;
    }
    if (walletInsufficient) {
      setErrorMsg(t('insufficient_balance'));
      return;
    }
    setStep('confirm');
  };

  const handlePlaceOrder = async () => {
    setSubmitting(true);
    setErrorMsg('');
    try {
      let proofUrl = '';
      if (proofFile && (paymentMethod === 'natcash' || paymentMethod === 'moncash')) {
        const headers = await getAuthTokenHeader();
        const fd = new FormData();
        fd.append('file', proofFile);
        const upRes = await fetch('/api/uploads/proof', {
          method: 'POST',
          headers,
          body: fd,
        });
        const upData = await upRes.json();
        if (!upRes.ok) {
          throw new Error(upData.error || 'Proof upload failed.');
        }
        proofUrl = upData.proofUrl;
      }

      const order = await placeOrderAtomic({
        userId: firebaseUser.uid,
        customerName: profile?.fullName || firebaseUser.displayName || firebaseUser.email || 'Customer',
        customerEmail: profile?.email || firebaseUser.email || '',
        customerPhone: contactPhone || profile?.phone || '',
        product: checkoutProduct,
        game,
        quantity,
        playerUid,
        playerServer,
        deliveryAddress,
        paymentMethod,
        paymentReference,
        proofUrl,
        promotion: appliedPromo,
        language,
      });

      // If Kobara selected, initialize Kobara payment adapter honestly
      if (paymentMethod === 'kobara') {
        const headers = await getAuthTokenHeader();
        const kobRes = await fetch('/api/payments/kobara/init', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify({
            reference: order.reference,
            amountHtg: order.totalHtg,
            orderId: order.id,
          }),
        });
        const kobData = await kobRes.json();
        if (kobData.checkoutUrl) {
          window.location.href = kobData.checkoutUrl;
          return;
        }
        showToast(kobData.error || t('kobara_not_live'), 'info');
      } else {
        showToast(`${t('order_created_success')} (${order.reference})`, 'success');
      }

      await refreshCustomerData();
      closeCheckout();
      navigate('orders');
    } catch (err: any) {
      if (err?.message === 'INSUFFICIENT_WALLET_BALANCE') {
        setErrorMsg(t('insufficient_balance'));
      } else if (err?.message === 'CATALOG_NOT_SEEDED') {
        setErrorMsg('Catalog is initializing in database. Please sign in as Admin once to seed official products.');
      } else {
        setErrorMsg(err?.message || 'Failed to place order.');
      }
      setStep('form');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg bg-[#0D1B2A] border border-white/10 rounded-xl overflow-hidden my-8">
        <div className="flex items-center justify-between px-6 py-4 bg-[#0A1628] border-b border-white/10">
          <div>
            <h2 className="text-lg font-bold text-white">{t('checkout_title')}</h2>
            <p className="text-xs text-slate-400">
              {game ? `${game.name} · ${game.currencyLabel}` : t('nav_shopping')}
            </p>
          </div>
          <button
            type="button"
            onClick={closeCheckout}
            className="p-2 text-slate-400 hover:text-white rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Selected Product Summary Strip */}
          <div className="flex items-center justify-between p-4 rounded-lg bg-[#0A1628] border border-white/10">
            <div>
              <p className="text-sm font-semibold text-white">{checkoutProduct.name}</p>
              <p className="text-xs text-slate-400 mt-0.5">
                {game ? game.name : checkoutProduct.deliveryInfo || 'Physical delivery'}
              </p>
            </div>
            <div className="text-right">
              <p className="font-mono tabular-nums text-base font-bold text-[#FFD13E]">
                {formatHtg(checkoutProduct.priceHtg)}
              </p>
              {!isDigital && (
                <div className="flex items-center justify-end gap-2 mt-1">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="w-6 h-6 rounded bg-white/10 text-white text-xs cursor-pointer"
                  >
                    -
                  </button>
                  <span className="font-mono text-xs">{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                    className="w-6 h-6 rounded bg-white/10 text-white text-xs cursor-pointer"
                  >
                    +
                  </button>
                </div>
              )}
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          {step === 'form' ? (
            <form onSubmit={handleReview} className="space-y-4">
              {/* Game-Specific Player Info OR Physical Delivery Info */}
              {isDigital ? (
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-slate-300">{t('player_info')}</p>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      {game?.uidLabel || 'Player ID / UID'} *
                    </label>
                    <input
                      type="text"
                      required
                      value={playerUid}
                      onChange={(e) => setPlayerUid(e.target.value)}
                      placeholder={game?.uidPlaceholder || 'Enter Player ID'}
                      className="w-full px-3.5 py-2.5 bg-[#090805] border border-white/10 rounded-lg text-sm font-mono text-white focus:outline-none focus:border-[#FFD13E]"
                    />
                  </div>
                  {game?.requiresServer && (
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">
                        {game.serverLabel || 'Server / Zone ID'} *
                      </label>
                      <input
                        type="text"
                        required
                        value={playerServer}
                        onChange={(e) => setPlayerServer(e.target.value)}
                        placeholder="Ex: 5219 / Global"
                        className="w-full px-3.5 py-2.5 bg-[#090805] border border-white/10 rounded-lg text-sm font-mono text-white focus:outline-none focus:border-[#FFD13E]"
                      />
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-slate-300">{t('delivery_details')}</p>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">{t('delivery_address')} *</label>
                    <textarea
                      required
                      rows={2}
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-[#090805] border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:border-[#FFD13E]"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs text-slate-400 mb-1">{t('contact_phone')} *</label>
                <input
                  type="tel"
                  required
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="+509 XXXX-XXXX"
                  className="w-full px-3.5 py-2.5 bg-[#090805] border border-white/10 rounded-lg text-sm font-mono text-white focus:outline-none focus:border-[#FFD13E]"
                />
              </div>

              {/* Promo Code */}
              <div>
                <label className="block text-xs text-slate-400 mb-1">{t('promo_code')}</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    placeholder="CHEETAH10"
                    className="flex-1 px-3.5 py-2 bg-[#090805] border border-white/10 rounded-lg text-sm font-mono uppercase text-white focus:outline-none focus:border-[#FFD13E]"
                  />
                  <button
                    type="button"
                    onClick={handleApplyPromo}
                    className="px-4 py-2 text-xs font-semibold bg-white/10 hover:bg-white/15 text-white rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    {t('apply_promo')}
                  </button>
                </div>
                {appliedPromo && (
                  <p className="text-xs text-emerald-400 mt-1">{t('promo_applied')} (-{formatHtg(discountHtg)})</p>
                )}
                {promoError && <p className="text-xs text-red-400 mt-1">{promoError}</p>}
              </div>

              {/* Payment Method */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-300">{t('payment_method')}</p>
                <div className="grid grid-cols-1 gap-2">
                  {[
                    {
                      id: 'wallet' as const,
                      label: t('pay_wallet'),
                      sub: `${t('wallet_balance_label')}: ${formatHtg(wallet.balanceHtg)}`,
                      icon: Wallet,
                    },
                    {
                      id: 'natcash' as const,
                      label: t('pay_natcash'),
                      sub: `${settings.recipientName} · ${settings.natcashNumber}`,
                      icon: Smartphone,
                    },
                    {
                      id: 'moncash' as const,
                      label: t('pay_moncash'),
                      sub: `${settings.recipientName} · ${settings.moncashNumber}`,
                      icon: Smartphone,
                    },
                    {
                      id: 'kobara' as const,
                      label: t('pay_kobara'),
                      sub: 'HTG Online Gateway',
                      icon: CreditCard,
                    },
                  ].map((opt) => {
                    const Icon = opt.icon;
                    const active = paymentMethod === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPaymentMethod(opt.id)}
                        className={`flex items-center justify-between p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#5426A8]/20 border-[#FFD13E] text-white'
                            : 'bg-[#090805] border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <Icon className={`w-4 h-4 ${active ? 'text-[#FFD13E]' : 'text-slate-400'}`} />
                          <div>
                            <p className="text-sm font-medium">{opt.label}</p>
                            <p className="text-xs text-slate-400 font-mono tabular-nums">{opt.sub}</p>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Manual Payment Reference & Proof Upload */}
              {(paymentMethod === 'natcash' || paymentMethod === 'moncash') && (
                <div className="p-4 rounded-lg bg-[#0A1628] border border-white/10 space-y-3">
                  <div className="text-xs text-slate-300 space-y-1">
                    <p className="font-semibold text-[#FFD13E]">{t('deposit_instructions')}</p>
                    <p>
                      {t('recipient_label')}: <strong className="text-white">{settings.recipientName}</strong>
                    </p>
                    <p className="font-mono">
                      {paymentMethod === 'natcash' ? `NatCash: ${settings.natcashNumber}` : `MonCash: ${settings.moncashNumber}`}
                    </p>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">{t('tx_reference_label')}</label>
                    <input
                      type="text"
                      value={paymentReference}
                      onChange={(e) => setPaymentReference(e.target.value)}
                      placeholder={t('tx_reference_placeholder')}
                      className="w-full px-3 py-2 bg-[#090805] border border-white/10 rounded-lg text-sm font-mono text-white focus:outline-none focus:border-[#FFD13E]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">{t('upload_proof_label')}</label>
                    <label className="flex items-center gap-2 px-3 py-2 bg-[#090805] border border-dashed border-white/20 rounded-lg text-xs text-slate-300 cursor-pointer hover:border-[#FFD13E]">
                      <Upload className="w-4 h-4 text-[#FFD13E]" />
                      <span className="truncate">{proofFile ? proofFile.name : 'Choose JPG / PNG / PDF'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        className="hidden"
                        onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                      />
                    </label>
                  </div>
                </div>
              )}

              {/* Totals */}
              <div className="pt-2 border-t border-white/10 space-y-1.5 text-sm">
                <div className="flex justify-between text-slate-400">
                  <span>{t('subtotal')}</span>
                  <span className="font-mono tabular-nums">{formatHtg(subtotalHtg)}</span>
                </div>
                {discountHtg > 0 && (
                  <div className="flex justify-between text-emerald-400">
                    <span>{t('discount')}</span>
                    <span className="font-mono tabular-nums">-{formatHtg(discountHtg)}</span>
                  </div>
                )}
                <div className="flex justify-between text-base font-bold text-white pt-1">
                  <span>{t('total_to_pay')}</span>
                  <span className="font-mono tabular-nums text-[#FFD13E]">{formatHtg(totalHtg)}</span>
                </div>
              </div>

              {walletInsufficient && (
                <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
                  <span>{t('insufficient_balance')}</span>
                  <button
                    type="button"
                    onClick={() => {
                      closeCheckout();
                      navigate('wallet');
                    }}
                    className="px-3 py-1.5 bg-[#FFD13E] text-[#090805] font-semibold rounded whitespace-nowrap cursor-pointer"
                  >
                    {t('deposit_funds')}
                  </button>
                </div>
              )}

              <button
                type="submit"
                disabled={walletInsufficient}
                className="w-full py-3 bg-[#FFD13E] hover:bg-[#F5C324] text-[#090805] font-bold text-sm rounded-lg transition-colors cursor-pointer disabled:opacity-40"
              >
                {t('confirm_order_btn')}
              </button>
            </form>
          ) : (
            /* Step 2: Explicit Confirmation Screen */
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-[#0A1628] border border-white/10 space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-400">Product</span>
                  <span className="font-semibold text-white">
                    {checkoutProduct.name} {quantity > 1 ? `×${quantity}` : ''}
                  </span>
                </div>
                {isDigital && (
                  <div className="flex justify-between">
                    <span className="text-slate-400">{game?.uidLabel || 'Player ID'}</span>
                    <span className="font-mono text-[#FFD13E] font-semibold">
                      {playerUid}
                      {playerServer ? ` (${playerServer})` : ''}
                    </span>
                  </div>
                )}
                {!isDigital && (
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-400">Delivery</span>
                    <span className="text-white text-right">{deliveryAddress}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-400">{t('payment_method')}</span>
                  <span className="uppercase font-medium text-white">{paymentMethod}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-white/10 text-base font-bold">
                  <span className="text-white">{t('total_to_pay')}</span>
                  <span className="font-mono tabular-nums text-[#FFD13E]">{formatHtg(totalHtg)}</span>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-white/5 text-xs text-slate-300 space-y-1">
                <p>{t('order_confirm_warning')}</p>
                {paymentMethod !== 'wallet' && (
                  <p className="flex items-center gap-1.5 text-amber-300">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{t('order_expiry_notice')}</span>
                  </p>
                )}
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setStep('form')}
                  className="flex-1 py-2.5 border border-white/15 text-slate-200 hover:text-white text-sm font-medium rounded-lg cursor-pointer"
                >
                  {t('cancel')}
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handlePlaceOrder}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-[#FFD13E] hover:bg-[#F5C324] text-[#090805] font-bold text-sm rounded-lg cursor-pointer disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{submitting ? t('loading') : t('confirm_order_btn')}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
