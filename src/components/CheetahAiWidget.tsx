import React, { useState, useRef, useEffect } from 'react';
import { MessageSquare, X, Send, Headset, MessageCircle } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { BRAND_ASSETS, buildWhatsAppUrl } from '../data/officialCatalog.ts';
import {
  getAuthTokenHeader,
  logAiConversation,
  createSupportTicket,
} from '../services/firestoreService.ts';

interface ChatMsg {
  role: 'user' | 'model';
  text: string;
  showEscalate?: boolean;
}

export const CheetahAiWidget: React.FC = () => {
  const {
    firebaseUser,
    profile,
    wallet,
    orders,
    games,
    products,
    promotions,
    language,
    t,
    navigate,
    setAuthModalOpen,
    showToast,
  } = useApp();

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const sessionIdRef = useRef(`sess_${Date.now()}`);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (messages.length === 0) {
      setMessages([{ role: 'model', text: t('ai_welcome') }]);
    }
  }, [language, messages.length, t]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || sending) return;

    const nextMessages: ChatMsg[] = [...messages, { role: 'user', text }];
    setMessages(nextMessages);
    setInput('');
    setSending(true);

    try {
      const headers = await getAuthTokenHeader();
      const catalogContext = {
        products: products
          .filter((p) => p.isActive)
          .map((p) => ({
            gameName: games.find((g) => g.id === p.gameId)?.name || p.productType,
            productType: p.productType,
            name: p.name,
            priceHtg: p.priceHtg,
            availabilityStatus: p.availabilityStatus,
          })),
        promotions: promotions.filter((pr) => pr.isActive),
      };

      const userContext = firebaseUser
        ? {
            fullName: profile?.fullName || firebaseUser.displayName || firebaseUser.email,
            walletBalanceHtg: wallet.balanceHtg,
            orders: orders.slice(0, 10).map((o) => ({
              reference: o.reference,
              productName: o.productName,
              totalHtg: o.totalHtg,
              status: o.status,
            })),
          }
        : null;

      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          message: text,
          history: nextMessages.slice(-8),
          catalogContext,
          userContext,
          uiLanguage: language,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Cheetah AI unavailable');
      }

      const replyText = data.reply;
      setMessages((prev) => [
        ...prev,
        { role: 'model', text: replyText, showEscalate: Boolean(data.shouldOfferEscalation) },
      ]);

      if (firebaseUser) {
        logAiConversation({
          userId: firebaseUser.uid,
          sessionId: sessionIdRef.current,
          language: data.detectedLanguage || language,
          userMessage: text,
          assistantReply: replyText,
          escalated: false,
        });
      }
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'model',
          text: err?.message || 'Unable to reach Cheetah AI right now. Please contact human support.',
          showEscalate: true,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleEscalate = async () => {
    if (!firebaseUser) {
      setAuthModalOpen(true);
      return;
    }
    const lastUser = [...messages].reverse().find((m) => m.role === 'user')?.text || 'Customer requested human support';
    try {
      await createSupportTicket({
        userId: firebaseUser.uid,
        customerName: profile?.fullName || firebaseUser.email || 'Customer',
        customerEmail: profile?.email || firebaseUser.email || '',
        subject: 'Cheetah AI Escalation',
        message: lastUser,
        language,
        channel: 'ai_escalation',
      });
      showToast(t('ai_escalated_msg'), 'success');
      setOpen(false);
      navigate('support');
    } catch {
      showToast('Escalation failed. Please use WhatsApp.', 'error');
    }
  };

  return (
    <div className="fixed right-4 bottom-18 lg:bottom-6 z-40">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex items-center gap-2.5 px-4 py-3 bg-[#FFD13E] hover:bg-[#F5C324] text-[#090805] font-bold text-sm rounded-full shadow-2xl border border-[#090805]/20 transition-transform hover:scale-[1.03] cursor-pointer"
          aria-label="Open Cheetah AI"
        >
          <MessageSquare className="w-4 h-4" />
          <span>{t('ai_title')}</span>
        </button>
      ) : (
        <div className="w-[340px] sm:w-[390px] h-[500px] max-h-[75vh] bg-[#0D1B2A] border border-white/15 rounded-xl shadow-2xl flex flex-col overflow-hidden">
          {/* Header */}
          <div className="px-4 py-3 bg-[#0A1628] border-b border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <img
                src={BRAND_ASSETS.logoEmblem}
                alt="Cheetah AI"
                className="w-8 h-8 rounded-md object-cover border border-[#FFD13E]/40"
              />
              <div>
                <p className="text-sm font-bold text-white leading-tight">{t('ai_title')}</p>
                <p className="text-[11px] text-[#FFD13E]">{t('ai_subtitle')}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1.5 text-slate-400 hover:text-white rounded cursor-pointer"
              aria-label="Close chat"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 p-4 space-y-3 overflow-y-auto">
            {messages.map((m, idx) => (
              <div key={idx} className="space-y-2">
                <div
                  className={`p-3 rounded-lg text-xs leading-relaxed whitespace-pre-wrap max-w-[88%] ${
                    m.role === 'user'
                      ? 'ml-auto bg-[#5426A8] text-white'
                      : 'mr-auto bg-[#0A1628] border border-white/10 text-slate-100'
                  }`}
                >
                  {m.text}
                </div>
                {m.showEscalate && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleEscalate}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#FFD13E] text-[#090805] font-semibold text-[11px] rounded-lg cursor-pointer"
                    >
                      <Headset className="w-3.5 h-3.5" />
                      <span>{t('ai_escalate')}</span>
                    </button>
                    <a
                      href={buildWhatsAppUrl('Bonjou CHEETAH XPRESS, mwen bezwen yon ajan imen.')}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white font-semibold text-[11px] rounded-lg"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp</span>
                    </a>
                  </div>
                )}
              </div>
            ))}
            {sending && (
              <div className="mr-auto p-3 rounded-lg bg-[#0A1628] border border-white/10 text-xs text-slate-400">
                Cheetah AI...
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Quick Escalation Bar + Input */}
          <div className="p-3 border-t border-white/10 bg-[#0A1628] space-y-2">
            <div className="flex items-center justify-between text-[11px] text-slate-400 px-0.5">
              <span>HT · FR · EN · ES</span>
              <button
                type="button"
                onClick={handleEscalate}
                className="text-[#FFD13E] hover:underline cursor-pointer"
              >
                {t('ai_escalate')}
              </button>
            </div>
            <form onSubmit={handleSend} className="flex gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={t('ai_placeholder')}
                className="flex-1 px-3 py-2 bg-[#090805] border border-white/10 rounded-lg text-xs text-white focus:outline-none focus:border-[#FFD13E]"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                className="px-3 py-2 bg-[#FFD13E] hover:bg-[#F5C324] text-[#090805] rounded-lg cursor-pointer disabled:opacity-40"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
