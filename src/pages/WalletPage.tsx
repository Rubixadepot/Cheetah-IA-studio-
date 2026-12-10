import React, { useState } from 'react';
import { Wallet, Upload, ArrowUpRight, ArrowDownLeft, CheckCircle2, Clock, XCircle, Lock } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { formatHtg } from '../data/officialCatalog.ts';
import { submitDepositRequest, getAuthTokenHeader } from '../services/firestoreService.ts';
import { translateDepositStatus } from '../i18n/translations.ts';

export const WalletPage: React.FC = () => {
  const {
    firebaseUser,
    profile,
    wallet,
    deposits,
    transactions,
    settings,
    language,
    t,
    setAuthModalOpen,
    refreshCustomerData,
    showToast,
  } = useApp();

  const [method, setMethod] = useState<'natcash' | 'moncash'>('natcash');
  const [amountStr, setAmountStr] = useState('');
  const [txReference, setTxReference] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  if (!firebaseUser) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <Wallet className="w-12 h-12 text-[#FFD13E] mx-auto" />
        <h1 className="text-2xl font-bold text-white">{t('wallet_title')}</h1>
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

  const handleDepositSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmittedNotice('');
    const amount = Math.round(Number(amountStr));
    if (!Number.isFinite(amount) || amount < 50) {
      setErrorMsg('Minimum deposit is 50 HTG.');
      return;
    }
    if (!txReference.trim()) {
      setErrorMsg('Transaction reference is required.');
      return;
    }
    if (!proofFile) {
      setErrorMsg('Please upload your NatCash or MonCash payment proof.');
      return;
    }

    setSubmitting(true);
    try {
      const headers = await getAuthTokenHeader();
      const fd = new FormData();
      fd.append('file', proofFile);
      const upRes = await fetch('/api/uploads/proof', {
        method: 'POST',
        headers,
        body: fd,
      });
      const upData = await upRes.json();
      if (!upRes.ok) throw new Error(upData.error || 'Proof upload failed.');

      const dep = await submitDepositRequest({
        userId: firebaseUser.uid,
        customerName: profile?.fullName || firebaseUser.displayName || firebaseUser.email || 'Customer',
        customerEmail: profile?.email || firebaseUser.email || '',
        method,
        amountHtg: amount,
        txReference: txReference.trim(),
        proofUrl: upData.proofUrl,
        language,
      });

      setAmountStr('');
      setTxReference('');
      setProofFile(null);
      setSubmittedNotice(`${t('deposit_pending_notice')} (${dep.reference})`);
      showToast(`Deposit ${dep.reference} submitted`, 'success');
      await refreshCustomerData();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to submit deposit request.');
    } finally {
      setSubmitting(false);
    }
  };

  const formatTs = (ts: any) => {
    if (!ts) return '—';
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    return d.toLocaleString();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold text-white">{t('wallet_title')}</h1>
        <p className="text-sm text-slate-400 mt-1">{t('wallet_subtitle')}</p>
      </div>

      {/* Balance + Deposit Form Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Balance & Official Instructions */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-[#0D1B2A] border border-white/10 rounded-xl p-6 space-y-3">
            <p className="text-xs text-slate-400 font-medium">{t('available_balance')}</p>
            <p className="font-mono tabular-nums text-4xl font-extrabold text-[#FFD13E]">
              {formatHtg(wallet.balanceHtg)}
            </p>
            <p className="text-xs text-slate-400 flex items-center gap-1.5 pt-2 border-t border-white/10">
              <Lock className="w-3.5 h-3.5 text-[#FFD13E]" />
              <span>Protected server-verified HTG ledger</span>
            </p>
          </div>

          <div className="bg-[#0A1628] border border-white/10 rounded-xl p-6 space-y-3">
            <h2 className="text-sm font-bold text-white">{t('deposit_instructions')}</h2>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between py-2 border-b border-white/5">
                <span className="text-slate-400">{t('recipient_label')}</span>
                <span className="font-semibold text-white">{settings.recipientName}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-white/5">
                <span className="text-slate-400">NatCash</span>
                <span className="font-mono font-semibold text-[#FFD13E]">{settings.natcashNumber}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-slate-400">MonCash</span>
                <span className="font-mono font-semibold text-[#FFD13E]">{settings.moncashNumber}</span>
              </div>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed pt-2">
              {t('deposit_pending_notice')}
            </p>
          </div>
        </div>

        {/* Right: Deposit Request Submission Form */}
        <div className="lg:col-span-7 bg-[#0D1B2A] border border-white/10 rounded-xl p-6 space-y-5">
          <h2 className="text-lg font-bold text-white">{t('deposit_funds')}</h2>

          {submittedNotice && (
            <div className="p-3.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
              <span>{submittedNotice}</span>
            </div>
          )}

          {errorMsg && (
            <div className="p-3.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-200">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleDepositSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              {(['natcash', 'moncash'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMethod(m)}
                  className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                    method === m
                      ? 'bg-[#5426A8]/25 border-[#FFD13E] text-white'
                      : 'bg-[#090805] border-white/10 text-slate-300'
                  }`}
                >
                  <p className="text-sm font-bold uppercase">{m}</p>
                  <p className="text-xs font-mono text-slate-400 mt-0.5">
                    {m === 'natcash' ? settings.natcashNumber : settings.moncashNumber}
                  </p>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-slate-300 mb-1.5">{t('amount_htg_label')} *</label>
                <input
                  type="number"
                  min={50}
                  max={5000000}
                  required
                  value={amountStr}
                  onChange={(e) => setAmountStr(e.target.value)}
                  placeholder="1000"
                  className="w-full px-3.5 py-2.5 bg-[#090805] border border-white/10 rounded-lg text-sm font-mono text-white focus:outline-none focus:border-[#FFD13E]"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1.5">{t('tx_reference_label')} *</label>
                <input
                  type="text"
                  required
                  value={txReference}
                  onChange={(e) => setTxReference(e.target.value)}
                  placeholder={t('tx_reference_placeholder')}
                  className="w-full px-3.5 py-2.5 bg-[#090805] border border-white/10 rounded-lg text-sm font-mono text-white focus:outline-none focus:border-[#FFD13E]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-300 mb-1.5">{t('upload_proof_label')} *</label>
              <label className="flex items-center justify-center gap-2 px-4 py-4 bg-[#090805] border border-dashed border-white/20 hover:border-[#FFD13E] rounded-lg text-xs text-slate-300 cursor-pointer">
                <Upload className="w-4 h-4 text-[#FFD13E]" />
                <span>{proofFile ? proofFile.name : 'JPG, PNG, WEBP, or PDF (max 5MB)'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  className="hidden"
                  onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 bg-[#FFD13E] hover:bg-[#F5C324] text-[#090805] font-bold text-sm rounded-lg transition-colors cursor-pointer disabled:opacity-50"
            >
              {submitting ? t('loading') : t('submit_deposit_btn')}
            </button>
          </form>
        </div>
      </div>

      {/* Deposit History */}
      <div className="bg-[#0D1B2A] border border-white/10 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-white/10">
          <h2 className="text-base font-bold text-white">{t('deposit_history')}</h2>
        </div>
        {deposits.length === 0 ? (
          <p className="p-6 text-sm text-slate-400">{t('no_deposits')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0A1628] text-slate-400 border-b border-white/10">
                <tr>
                  <th className="px-4 py-3 font-medium">Reference</th>
                  <th className="px-4 py-3 font-medium">Method</th>
                  <th className="px-4 py-3 font-medium">TX ID</th>
                  <th className="px-4 py-3 font-medium text-right">Amount</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {deposits.map((d) => (
                  <tr key={d.id} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-3 font-mono text-white">{d.reference}</td>
                    <td className="px-4 py-3 uppercase text-slate-300">{d.method}</td>
                    <td className="px-4 py-3 font-mono text-slate-300">{d.txReference}</td>
                    <td className="px-4 py-3 font-mono tabular-nums text-right font-semibold text-[#FFD13E]">
                      {formatHtg(d.amountHtg)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          d.status === 'approved'
                            ? 'text-emerald-400'
                            : d.status === 'rejected'
                            ? 'text-red-400'
                            : 'text-amber-400'
                        }`}
                      >
                        {d.status === 'approved' && <CheckCircle2 className="w-3.5 h-3.5" />}
                        {d.status === 'pending' && <Clock className="w-3.5 h-3.5" />}
                        {d.status === 'rejected' && <XCircle className="w-3.5 h-3.5" />}
                        {translateDepositStatus(language, d.status)}
                      </span>
                      {d.rejectionReason && (
                        <p className="text-[11px] text-red-300 mt-0.5">{d.rejectionReason}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-400">{formatTs(d.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Wallet Transaction Ledger */}
      <div className="bg-[#0D1B2A] border border-white/10 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-white/10">
          <h2 className="text-base font-bold text-white">{t('transaction_ledger')}</h2>
        </div>
        {transactions.length === 0 ? (
          <p className="p-6 text-sm text-slate-400">{t('no_transactions')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0A1628] text-slate-400 border-b border-white/10">
                <tr>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">Reference</th>
                  <th className="px-4 py-3 font-medium">Details</th>
                  <th className="px-4 py-3 font-medium text-right">Amount</th>
                  <th className="px-4 py-3 font-medium text-right">Balance After</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {transactions.map((tx) => {
                  const isCredit = tx.type === 'deposit' || tx.type === 'refund';
                  return (
                    <tr key={tx.id} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-3 font-medium text-white">
                        <span className="inline-flex items-center gap-1.5">
                          {isCredit ? (
                            <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <ArrowUpRight className="w-3.5 h-3.5 text-amber-400" />
                          )}
                          {tx.type.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-300">{tx.reference}</td>
                      <td className="px-4 py-3 text-slate-400">{tx.note || '—'}</td>
                      <td
                        className={`px-4 py-3 font-mono tabular-nums text-right font-semibold ${
                          isCredit ? 'text-emerald-400' : 'text-red-300'
                        }`}
                      >
                        {isCredit ? '+' : '-'}
                        {formatHtg(tx.amountHtg)}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-right text-slate-200">
                        {formatHtg(tx.balanceAfter)}
                      </td>
                      <td className="px-4 py-3 text-slate-400">{formatTs(tx.createdAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
