import React, { useState, useEffect } from 'react';
import { Receipt, Clock, MessageCircle, Upload, CheckCircle2, XCircle, Loader2 } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { formatHtg, buildWhatsAppUrl } from '../data/officialCatalog.ts';
import { translateOrderStatus } from '../i18n/translations.ts';
import {
  cancelOwnPendingOrder,
  submitOrderManualProof,
  getAuthTokenHeader,
} from '../services/firestoreService.ts';
import type { OrderRecord } from '../types/index.ts';

const CountdownLabel: React.FC<{ expiresAtMs: number; onExpired: () => void }> = ({
  expiresAtMs,
  onExpired,
}) => {
  const [leftMs, setLeftMs] = useState(Math.max(0, expiresAtMs - Date.now()));

  useEffect(() => {
    const id = setInterval(() => {
      const next = Math.max(0, expiresAtMs - Date.now());
      setLeftMs(next);
      if (next === 0) {
        clearInterval(id);
        onExpired();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [expiresAtMs, onExpired]);

  const mins = Math.floor(leftMs / 60000);
  const secs = Math.floor((leftMs % 60000) / 1000);
  return (
    <span className="font-mono tabular-nums text-amber-300">
      {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
    </span>
  );
};

export const OrdersPage: React.FC = () => {
  const { firebaseUser, orders, language, t, setAuthModalOpen, refreshCustomerData, showToast } = useApp();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [proofRef, setProofRef] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  if (!firebaseUser) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <Receipt className="w-12 h-12 text-[#FFD13E] mx-auto" />
        <h1 className="text-2xl font-bold text-white">{t('orders_title')}</h1>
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

  const handleCancel = async (order: OrderRecord) => {
    setBusyId(order.id);
    try {
      await cancelOwnPendingOrder(order.id);
      await refreshCustomerData();
      showToast(`${order.reference} cancelled`, 'info');
    } catch (err: any) {
      showToast(err?.message || 'Could not cancel order', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleUploadProof = async (order: OrderRecord) => {
    if (!proofRef.trim()) {
      showToast('Enter your transaction reference first.', 'error');
      return;
    }
    setBusyId(order.id);
    try {
      let proofUrl = '';
      if (proofFile) {
        const headers = await getAuthTokenHeader();
        const fd = new FormData();
        fd.append('file', proofFile);
        const res = await fetch('/api/uploads/proof', { method: 'POST', headers, body: fd });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Upload failed');
        proofUrl = data.proofUrl;
      }
      await submitOrderManualProof(order.id, proofRef, proofUrl);
      setProofRef('');
      setProofFile(null);
      await refreshCustomerData();
      showToast('Payment proof submitted for verification!', 'success');
    } catch (err: any) {
      showToast(err?.message || 'Failed to submit proof', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const statusColor = (status: OrderRecord['status']) => {
    if (status === 'completed') return 'text-emerald-400';
    if (status === 'failed' || status === 'cancelled') return 'text-red-400';
    if (status === 'refunded') return 'text-violet-300';
    return 'text-amber-400';
  };

  const formatTs = (ts: any) => {
    if (!ts) return '—';
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    return d.toLocaleString();
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold text-white">{t('orders_title')}</h1>
        <p className="text-sm text-slate-400 mt-1">{t('orders_subtitle')}</p>
      </div>

      {orders.length === 0 ? (
        <div className="bg-[#0D1B2A] border border-white/10 rounded-xl p-10 text-center text-sm text-slate-400">
          {t('no_orders')}
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const expanded = expandedId === order.id;
            const canPayOrCancel = order.status === 'awaiting_payment' || order.status === 'pending';
            const whatsappMsg = `Bonjou CHEETAH XPRESS, mwen bezwen èd pou kòmand mwen an: ${order.reference} (${order.productName} - ${formatHtg(order.totalHtg)}).`;

            return (
              <div
                key={order.id}
                className="bg-[#0D1B2A] border border-white/10 rounded-xl overflow-hidden"
              >
                <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                      <span className="font-mono font-semibold text-white">{order.reference}</span>
                      <span>·</span>
                      <span>{order.gameName || (order.orderKind === 'physical' ? 'Shopping' : 'Digital')}</span>
                      <span>·</span>
                      <span>{formatTs(order.createdAt)}</span>
                    </div>
                    <h2 className="text-base font-bold text-white">
                      {order.productName} {order.quantity > 1 ? `×${order.quantity}` : ''}
                    </h2>
                    {order.playerUid && (
                      <p className="text-xs text-slate-400 font-mono">
                        UID: {order.playerUid}
                        {order.playerServer ? ` · Server: ${order.playerServer}` : ''}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    <div className="text-right">
                      <p className="font-mono tabular-nums text-base font-bold text-[#FFD13E]">
                        {formatHtg(order.totalHtg)}
                      </p>
                      <p className={`text-xs font-semibold flex items-center justify-end gap-1 ${statusColor(order.status)}`}>
                        {order.status === 'completed' && <CheckCircle2 className="w-3.5 h-3.5" />}
                        {(order.status === 'cancelled' || order.status === 'failed') && <XCircle className="w-3.5 h-3.5" />}
                        {order.status === 'processing' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        <span>{translateOrderStatus(language, order.status)}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setExpandedId(expanded ? null : order.id)}
                      className="px-3.5 py-2 text-xs font-semibold bg-white/10 hover:bg-white/15 text-white rounded-lg cursor-pointer"
                    >
                      {t('order_details')}
                    </button>
                  </div>
                </div>

                {expanded && (
                  <div className="px-5 pb-5 pt-4 border-t border-white/10 bg-[#0A1628]/60 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div>
                        <span className="text-slate-400 block">{t('payment_method')}</span>
                        <span className="text-white font-semibold uppercase">{order.paymentMethod}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Transaction Ref</span>
                        <span className="font-mono text-white">{order.paymentReference || '—'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Fulfillment / Delivery</span>
                        <span className="text-emerald-300">
                          {order.fulfillmentInfo || order.deliveryStatus || '—'}
                        </span>
                      </div>
                    </div>

                    {canPayOrCancel && order.expiresAtMs && order.expiresAtMs > 0 && (
                      <div className="p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/25 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="flex items-center gap-1.5 text-amber-200">
                          <Clock className="w-4 h-4" />
                          <span>{t('time_remaining')}:</span>
                          <CountdownLabel
                            expiresAtMs={order.expiresAtMs}
                            onExpired={() => refreshCustomerData()}
                          />
                        </span>
                        <button
                          type="button"
                          disabled={busyId === order.id}
                          onClick={() => handleCancel(order)}
                          className="px-3 py-1.5 bg-red-500/20 hover:bg-red-500/30 text-red-200 font-semibold rounded cursor-pointer"
                        >
                          {t('cancel_order')}
                        </button>
                      </div>
                    )}

                    {canPayOrCancel &&
                      (order.paymentMethod === 'natcash' || order.paymentMethod === 'moncash') && (
                        <div className="p-4 rounded-lg bg-[#090805] border border-white/10 space-y-3">
                          <p className="text-xs font-semibold text-[#FFD13E]">{t('submit_payment_proof')}</p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <input
                              type="text"
                              value={proofRef}
                              onChange={(e) => setProofRef(e.target.value)}
                              placeholder={t('tx_reference_placeholder')}
                              className="px-3 py-2 bg-[#0D1B2A] border border-white/10 rounded-lg text-xs font-mono text-white"
                            />
                            <label className="flex items-center gap-2 px-3 py-2 bg-[#0D1B2A] border border-dashed border-white/20 rounded-lg text-xs text-slate-300 cursor-pointer">
                              <Upload className="w-3.5 h-3.5 text-[#FFD13E]" />
                              <span className="truncate">{proofFile ? proofFile.name : 'Proof image / PDF'}</span>
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp,application/pdf"
                                className="hidden"
                                onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                              />
                            </label>
                          </div>
                          <button
                            type="button"
                            disabled={busyId === order.id}
                            onClick={() => handleUploadProof(order)}
                            className="px-4 py-2 text-xs font-bold bg-[#FFD13E] text-[#090805] rounded-lg cursor-pointer"
                          >
                            {busyId === order.id ? t('loading') : t('submit_payment_proof')}
                          </button>
                        </div>
                      )}

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                      <a
                        href={buildWhatsAppUrl(whatsappMsg)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>{t('need_help_order')}</span>
                      </a>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
