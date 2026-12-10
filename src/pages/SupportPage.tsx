import React, { useState, useEffect, useCallback } from 'react';
import { MessageCircle, Send, LifeBuoy, CheckCircle2, Clock } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { buildWhatsAppUrl } from '../data/officialCatalog.ts';
import {
  createSupportTicket,
  fetchCustomerTickets,
  fetchSupportMessages,
  sendSupportMessage,
} from '../services/firestoreService.ts';
import type { SupportConversation, SupportMessage } from '../types/index.ts';

export const SupportPage: React.FC = () => {
  const { firebaseUser, profile, settings, language, t, setAuthModalOpen, showToast } = useApp();
  const [tickets, setTickets] = useState<SupportConversation[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [subject, setSubject] = useState('');
  const [orderRef, setOrderRef] = useState('');
  const [body, setBody] = useState('');
  const [replyText, setReplyText] = useState('');
  const [busy, setBusy] = useState(false);

  const loadTickets = useCallback(async () => {
    if (!firebaseUser) return;
    const list = await fetchCustomerTickets(firebaseUser.uid);
    setTickets(list);
    if (list.length > 0 && !selectedId) {
      setSelectedId(list[0].id);
    }
  }, [firebaseUser, selectedId]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  useEffect(() => {
    if (!selectedId) return;
    fetchSupportMessages(selectedId).then(setMessages).catch(() => {});
  }, [selectedId]);

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      setAuthModalOpen(true);
      return;
    }
    if (!subject.trim() || !body.trim()) return;
    setBusy(true);
    try {
      const created = await createSupportTicket({
        userId: firebaseUser.uid,
        customerName: profile?.fullName || firebaseUser.displayName || firebaseUser.email || 'Customer',
        customerEmail: profile?.email || firebaseUser.email || '',
        subject,
        orderReference: orderRef,
        message: body,
        language,
      });
      setSubject('');
      setOrderRef('');
      setBody('');
      await loadTickets();
      setSelectedId(created.id);
      showToast('Support ticket opened!', 'success');
    } catch (err: any) {
      showToast(err?.message || 'Failed to create ticket', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !selectedId || !replyText.trim()) return;
    setBusy(true);
    try {
      await sendSupportMessage({
        convId: selectedId,
        senderId: firebaseUser.uid,
        senderRole: 'customer',
        senderName: profile?.fullName || firebaseUser.email || 'Customer',
        body: replyText,
      });
      setReplyText('');
      const updated = await fetchSupportMessages(selectedId);
      setMessages(updated);
      await loadTickets();
    } catch (err: any) {
      showToast(err?.message || 'Failed to send reply', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-white">{t('support_title')}</h1>
          <p className="text-sm text-slate-400 mt-1">{t('support_subtitle')}</p>
        </div>
        <a
          href={buildWhatsAppUrl('Bonjou CHEETAH XPRESS, mwen bezwen èd ak kont mwen oswa kòmand mwen.')}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs rounded-lg self-start"
        >
          <MessageCircle className="w-4 h-4" />
          <span>
            {t('whatsapp_cta')} ({settings.whatsappNumber})
          </span>
        </a>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* New Support Ticket Form */}
        <div className="lg:col-span-5 bg-[#0D1B2A] border border-white/10 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-white font-bold text-base">
            <LifeBuoy className="w-4 h-4 text-[#FFD13E]" />
            <h2>{t('new_ticket')}</h2>
          </div>

          {!firebaseUser ? (
            <div className="space-y-3 py-4">
              <p className="text-xs text-slate-400">{t('sign_in_required')}</p>
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="px-4 py-2 bg-[#FFD13E] text-[#090805] font-bold text-xs rounded-lg cursor-pointer"
              >
                {t('sign_in')}
              </button>
            </div>
          ) : (
            <form onSubmit={handleCreateTicket} className="space-y-3.5">
              <div>
                <label className="block text-xs text-slate-300 mb-1">{t('ticket_subject')} *</label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#090805] border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:border-[#FFD13E]"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">{t('ticket_order_ref')}</label>
                <input
                  type="text"
                  value={orderRef}
                  onChange={(e) => setOrderRef(e.target.value)}
                  placeholder="CX-2026-XXXXXX"
                  className="w-full px-3.5 py-2.5 bg-[#090805] border border-white/10 rounded-lg text-sm font-mono text-white focus:outline-none focus:border-[#FFD13E]"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">{t('ticket_message')} *</label>
                <textarea
                  required
                  rows={4}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#090805] border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:border-[#FFD13E]"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 bg-[#FFD13E] hover:bg-[#F5C324] text-[#090805] font-bold text-sm rounded-lg cursor-pointer disabled:opacity-50"
              >
                {busy ? t('loading') : t('send_message')}
              </button>
            </form>
          )}
        </div>

        {/* Conversations & Thread */}
        <div className="lg:col-span-7 bg-[#0D1B2A] border border-white/10 rounded-xl overflow-hidden flex flex-col min-h-[420px]">
          <div className="px-5 py-3.5 bg-[#0A1628] border-b border-white/10 flex items-center justify-between">
            <h2 className="text-sm font-bold text-white">{t('my_tickets')}</h2>
            <span className="text-xs font-mono text-slate-400">{tickets.length}</span>
          </div>

          {!firebaseUser || tickets.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400 flex-1 flex items-center justify-center">
              {t('no_tickets')}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-12 flex-1">
              <div className="md:col-span-5 border-b md:border-b-0 md:border-r border-white/10 divide-y divide-white/5 max-h-[420px] overflow-y-auto">
                {tickets.map((tk) => (
                  <button
                    key={tk.id}
                    type="button"
                    onClick={() => setSelectedId(tk.id)}
                    className={`w-full text-left p-3.5 hover:bg-white/5 cursor-pointer ${
                      selectedId === tk.id ? 'bg-[#5426A8]/20' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white truncate">{tk.subject}</span>
                      <span
                        className={`text-[10px] font-semibold flex items-center gap-1 ${
                          tk.status === 'resolved' ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      >
                        {tk.status === 'resolved' ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : (
                          <Clock className="w-3 h-3" />
                        )}
                        {tk.status}
                      </span>
                    </div>
                    {tk.orderReference && (
                      <p className="text-[11px] font-mono text-[#FFD13E] mt-0.5">{tk.orderReference}</p>
                    )}
                    <p className="text-xs text-slate-400 truncate mt-1">{tk.lastMessagePreview}</p>
                  </button>
                ))}
              </div>

              <div className="md:col-span-7 flex flex-col justify-between max-h-[420px]">
                <div className="p-4 space-y-3 overflow-y-auto flex-1">
                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className={`p-3 rounded-lg text-xs max-w-[88%] ${
                        m.senderRole === 'customer'
                          ? 'ml-auto bg-[#5426A8]/35 text-white border border-[#5426A8]/50'
                          : 'mr-auto bg-[#0A1628] text-slate-200 border border-white/10'
                      }`}
                    >
                      <p className="text-[10px] font-semibold text-[#FFD13E] mb-1">
                        {m.senderName || m.senderRole}
                      </p>
                      <p className="whitespace-pre-wrap leading-relaxed">{m.body}</p>
                    </div>
                  ))}
                </div>
                <form onSubmit={handleReply} className="p-3 border-t border-white/10 flex gap-2">
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder={t('ticket_message')}
                    className="flex-1 px-3 py-2 bg-[#090805] border border-white/10 rounded-lg text-xs text-white focus:outline-none focus:border-[#FFD13E]"
                  />
                  <button
                    type="submit"
                    disabled={busy || !replyText.trim()}
                    className="px-3.5 py-2 bg-[#FFD13E] text-[#090805] font-bold rounded-lg cursor-pointer disabled:opacity-40"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
