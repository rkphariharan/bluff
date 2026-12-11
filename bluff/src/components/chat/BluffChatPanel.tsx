import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  ArrowUpRight,
  History,
  Image as ImageIcon,
  Loader2,
  MessageSquare,
  Plus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { sendBluffChatApi, multimodalSearchApi } from '../../services/api';
import type {
  ChatHistorySession,
  ChatMessage,
  ComparisonResponse,
  QueueProductIntent,
} from '../../types/bluff';

const CHAT_HISTORY_STORAGE_KEY = 'bluff_chat_history_v1';
const ACTIVE_SESSION_KEY = 'bluff_chat_active_v1';

// ── Persistence helpers ───────────────────────────────────────────────────────
function readStoredHistory(): ChatHistorySession[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CHAT_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ChatHistorySession[];
    return Array.isArray(parsed) ? parsed.slice(0, 25) : [];
  } catch { return []; }
}

function writeStoredHistory(sessions: ChatHistorySession[]) {
  if (typeof window === 'undefined') return;
  try { window.localStorage.setItem(CHAT_HISTORY_STORAGE_KEY, JSON.stringify(sessions.slice(0, 25))); } catch {}
}

function readActiveSession(): { sessionId: string; messages: ChatMessage[] } | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ACTIVE_SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as { sessionId: string; messages: ChatMessage[] };
  } catch { return null; }
}

function writeActiveSession(sessionId: string, messages: ChatMessage[]) {
  if (typeof window === 'undefined') return;
  try { window.localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify({ sessionId, messages })); } catch {}
}
// ─────────────────────────────────────────────────────────────────────────────

interface BluffChatPanelProps {
  userName: string | null;
  city: string;
  pincode: string;
  activeComparison: ComparisonResponse | null;
  resetSignal?: number;
  incomingPrompt?: { id: number; text: string } | null;
  onCompareSuggestedProduct: (query: string, vertical?: 'ecom' | 'qcom', queriesList?: string[]) => Promise<void> | void;
  onLoadQueueItems?: (items: QueueProductIntent[]) => Promise<void> | void;
  requireLogin?: boolean;
  onLoginRequired?: () => void;
  onTriggerDrilldown?: (brand: string, category: string, vertical: 'ecom' | 'qcom', productType?: string) => void;
  onTriggerFood?: (query?: string) => void;
  onTriggerRide?: (from?: string, to?: string) => void;
  lastHealthEval?: {
    overallScorePct: number;
    pillars: { air: number; water: number; food: number; sleep: number };
    summary: string;
    suggestions: string[];
    screenBalanceNote: string;
  } | null;
  recentReviews?: Array<{ productName: string; rating: number; reviewText: string; userName: string }> | null;
}

export function BluffChatPanel({
  userName,
  city,
  pincode,
  activeComparison,
  resetSignal = 0,
  incomingPrompt = null,
  onCompareSuggestedProduct,
  onLoadQueueItems,
  requireLogin = false,
  onLoginRequired,
  onTriggerDrilldown,
  onTriggerFood,
  onTriggerRide,
  lastHealthEval = null,
  recentReviews = null,
}: BluffChatPanelProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'chat' | 'history'>('chat');

  // Restore active session from localStorage on mount
  const restoredSession = readActiveSession();
  const [sessionId, setSessionId] = useState<string>(() => restoredSession?.sessionId ?? `sess-${Date.now()}`);
  const [messages, setMessages] = useState<ChatMessage[]>(() => restoredSession?.messages ?? []);
  const [historySessions, setHistorySessions] = useState<ChatHistorySession[]>(() => readStoredHistory());

  const [draft, setDraft] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const lastHandledPromptId = useRef<number>(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const greetingText = userName
    ? `Hi ${userName}! I'm Agent Bluff. Ask me about any product — specs, prices, comparisons, reviews, or your health score.`
    : 'Hi! I\'m Agent Bluff. Ask me about any product — specs, prices, comparisons, or reviews.';

  // Persist active session whenever messages change
  useEffect(() => {
    writeActiveSession(sessionId, messages);
  }, [sessionId, messages]);

  useEffect(() => {
    if (resetSignal > 0) setIsOpen(false);
  }, [resetSignal]);

  useEffect(() => {
    if (isOpen && activeTab === 'chat' && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [isOpen, activeTab, messages, isSending]);

  const upsertSessionIntoHistory = (sid: string, msgs: ChatMessage[]) => {
    if (msgs.length === 0) return;
    const firstUserMsg = msgs.find((m) => m.role === 'user')?.text ?? 'Product chat';
    const nextSession: ChatHistorySession = {
      id: sid,
      title: firstUserMsg.slice(0, 64),
      updatedAt: new Date().toISOString(),
      messages: msgs,
    };
    setHistorySessions((prev) => {
      const filtered = prev.filter((s) => s.id !== sid);
      const updated = [nextSession, ...filtered].slice(0, 25);
      writeStoredHistory(updated);
      return updated;
    });
  };

  const startNewChat = () => {
    if (messages.length > 0) upsertSessionIntoHistory(sessionId, messages);
    const newId = `sess-${Date.now()}`;
    setSessionId(newId);
    setMessages([]);
    setChatError(null);
    setActiveTab('chat');
    writeActiveSession(newId, []);
  };

  const loadHistorySession = (sess: ChatHistorySession) => {
    if (messages.length > 0 && sessionId !== sess.id) upsertSessionIntoHistory(sessionId, messages);
    setSessionId(sess.id);
    setMessages(sess.messages);
    setChatError(null);
    setActiveTab('chat');
  };

  const deleteHistorySession = (sid: string) => {
    setHistorySessions((prev) => {
      const updated = prev.filter((s) => s.id !== sid);
      writeStoredHistory(updated);
      return updated;
    });
  };

  const clearAllHistory = () => {
    setHistorySessions([]);
    writeStoredHistory([]);
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || isSending) return;
    setIsProcessingImage(true);
    setChatError(null);
    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: 'user', text: `[Uploaded image: ${file.name}]` };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setActiveTab('chat');
    try {
      const imageDataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Could not read image'));
        reader.onload = () => {
          const img = new Image();
          img.onerror = () => reject(new Error('Invalid image'));
          img.onload = () => {
            const maxSide = 1024;
            const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(img.width * scale);
            canvas.height = Math.round(img.height * scale);
            const ctx = canvas.getContext('2d');
            if (ctx) { ctx.drawImage(img, 0, 0, canvas.width, canvas.height); resolve(canvas.toDataURL('image/jpeg', 0.85)); }
            else resolve(String(reader.result));
          };
          img.src = String(reader.result);
        };
        reader.readAsDataURL(file);
      });
      const result = await multimodalSearchApi({ mode: 'image', imageDataUrl });
      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`, role: 'assistant',
        text: `I identified: **${result.recognizedText}**\n\n${result.confidenceNote}\n\nWould you like me to compare prices for this product?`,
        isProductRelated: true, suggestedSearchQuery: result.recognizedText, suggestedVertical: result.vertical,
      };
      const updatedMessages = [...nextHistory, assistantMsg];
      setMessages(updatedMessages);
      upsertSessionIntoHistory(sessionId, updatedMessages);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Could not analyze image');
    } finally {
      setIsProcessingImage(false);
    }
  };

  async function submitMessage(rawText: string) {
    const trimmed = rawText.trim();
    if (!trimmed || isSending) return;
    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: 'user', text: trimmed };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setActiveTab('chat');
    setDraft('');
    setChatError(null);
    setIsSending(true);
    try {
      const response = await sendBluffChatApi({
        message: trimmed,
        history: nextHistory.slice(-10).map((m) => ({ role: m.role, text: m.text })),
        userName: userName ?? undefined,
        city, pincode, activeComparison,
        lastHealthEval: lastHealthEval ?? undefined,
        recentReviews: recentReviews ?? undefined,
      });
      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`, role: 'assistant',
        text: response.reply,
        isProductRelated: response.isProductRelated,
        suggestedSearchQuery: response.suggestedSearchQuery,
        suggestedProducts: response.suggestedProducts,
        suggestedVertical: response.suggestedVertical,
        suggestedQueueItems: response.suggestedQueueItems,
        newsArticles: response.newsArticles,
      };
      const updatedMessages = [...nextHistory, assistantMsg];
      setMessages(updatedMessages);
      upsertSessionIntoHistory(sessionId, updatedMessages);

      if (response.suggestedQueueItems && response.suggestedQueueItems.length > 1 && onLoadQueueItems) {
        setIsOpen(false);
        await onLoadQueueItems(response.suggestedQueueItems);
        return;
      }

      // Drill-down: minimize chat (don't close) so user can come back
      if (response.autoTriggerDrilldown && response.drilldownBrand && onTriggerDrilldown) {
        setIsOpen(false);
        onTriggerDrilldown(response.drilldownBrand, response.drilldownCategory ?? 'Electronics', response.drilldownVertical ?? 'ecom', response.drilldownProductType);
        return;
      }

      if (response.autoTriggerFood && onTriggerFood) {
        setIsOpen(false);
        onTriggerFood(response.foodQuery);
        return;
      }

      if (response.autoTriggerRide && onTriggerRide) {
        setIsOpen(false);
        onTriggerRide(response.rideFrom, response.rideTo);
        return;
      }

      if (response.autoTriggerCompare && response.suggestedSearchQuery) {
        setIsOpen(false);
        await onCompareSuggestedProduct(response.suggestedSearchQuery, response.suggestedVertical, response.suggestedProducts);
      }
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Unable to reply right now.');
    } finally {
      setIsSending(false);
    }
  }

  useEffect(() => {
    if (incomingPrompt && incomingPrompt.id > lastHandledPromptId.current && incomingPrompt.text.trim()) {
      lastHandledPromptId.current = incomingPrompt.id;
      setIsOpen(true);
      setActiveTab('chat');
      void submitMessage(incomingPrompt.text);
    }
  }, [incomingPrompt]);

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => {
          if (requireLogin && onLoginRequired) { onLoginRequired(); return; }
          setIsOpen(true);
        }}
        aria-label="Open BLUFF product chat"
        className="fixed bottom-5 right-5 z-40 h-12 px-4 rounded-full bg-[#00FF00] text-black font-semibold text-xs sm:text-sm shadow-lg shadow-black/60 hover:bg-[#a3ff1a] transition-colors inline-flex items-center gap-2"
      >
        <MessageSquare className="w-4 h-4" />
        <span>Agent Bluff{messages.length > 0 ? ` (${messages.length})` : ''}</span>
      </button>
    );
  }

  return (
    <aside
      aria-label="BLUFF product chat assistant"
      className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-[420px] z-40 rounded-2xl border border-[#00FF00]/40 bg-[#060905] shadow-2xl shadow-black/80 flex flex-col max-h-[78vh]"
    >
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-white/10">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-[#00FF00]/15 border border-[#00FF00]/35 flex items-center justify-center shrink-0">
            <MessageSquare className="w-3.5 h-3.5 text-[#00FF00]" />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-semibold text-slate-100 truncate">Agent Bluff</p>
            <p className="text-[11px] text-slate-400 truncate">Products · Health · Reviews</p>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button type="button" onClick={startNewChat} title="Start new chat"
            className="px-2 py-1 rounded-lg border border-white/10 text-[11px] text-slate-300 hover:border-[#00FF00]/60 hover:text-[#00FF00] inline-flex items-center gap-1">
            <Plus className="w-3 h-3" /><span>New</span>
          </button>
          <button type="button" onClick={() => setIsOpen(false)} aria-label="Close BLUFF chat"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-white/5 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 border-b border-white/10 text-xs">
        <button type="button" onClick={() => setActiveTab('chat')}
          className={`py-2 font-medium inline-flex items-center justify-center gap-1.5 border-b-2 transition-colors ${activeTab === 'chat' ? 'border-[#00FF00] text-[#00FF00] bg-[#00FF00]/5' : 'border-transparent text-slate-400 hover:text-slate-200'}`}>
          <MessageSquare className="w-3.5 h-3.5" /><span>Chat</span>
        </button>
        <button type="button" onClick={() => setActiveTab('history')}
          className={`py-2 font-medium inline-flex items-center justify-center gap-1.5 border-b-2 transition-colors ${activeTab === 'history' ? 'border-[#00FF00] text-[#00FF00] bg-[#00FF00]/5' : 'border-transparent text-slate-400 hover:text-slate-200'}`}>
          <History className="w-3.5 h-3.5" /><span>History ({historySessions.length})</span>
        </button>
      </div>

      {activeTab === 'history' ? (
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5">
          {historySessions.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">No saved chats yet.</div>
          ) : (
            <>
              <div className="flex items-center justify-between text-[11px] text-slate-400 pb-1">
                <span>Recent sessions</span>
                <button type="button" onClick={clearAllHistory} className="text-red-300 hover:underline">Clear all</button>
              </div>
              {historySessions.map((sess) => (
                <div key={sess.id}
                  className={`rounded-xl border p-3 flex items-start justify-between gap-2 transition-colors ${sess.id === sessionId ? 'border-[#00FF00]/50 bg-[#0d1508]' : 'border-white/10 bg-black hover:border-[#00FF00]/35'}`}>
                  <button type="button" onClick={() => loadHistorySession(sess)} className="flex-1 min-w-0 text-left">
                    <p className="text-xs font-medium text-slate-100 truncate">{sess.title}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {sess.messages.length} messages · {new Date(sess.updatedAt).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })}
                    </p>
                  </button>
                  <button type="button" onClick={() => deleteHistorySession(sess.id)} aria-label="Delete conversation"
                    className="p-1 text-slate-500 hover:text-red-300 shrink-0">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </>
          )}
        </div>
      ) : (
        <>
          <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5">
            <div className="rounded-xl px-3.5 py-2.5 bg-black border border-white/10 text-xs sm:text-sm text-slate-100 leading-relaxed">
              {greetingText}
            </div>

            {messages.map((msg) => (
              <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] rounded-xl px-3.5 py-2 text-xs sm:text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-[#00FF00]/15 border border-[#00FF00]/35 text-slate-100'
                    : msg.isProductRelated === false
                      ? 'bg-black border border-white/15 text-slate-400'
                      : 'bg-black border border-white/10 text-slate-200'
                }`}>
                  <p className="whitespace-pre-line">{msg.text}</p>
                  {msg.role === 'assistant' && msg.suggestedQueueItems && msg.suggestedQueueItems.length > 1 && onLoadQueueItems && (
                    <button type="button" onClick={() => { setIsOpen(false); void onLoadQueueItems(msg.suggestedQueueItems!); }}
                      className="mt-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#00FF00] text-black text-xs font-semibold hover:bg-[#a3ff1a] transition-colors">
                      <span>Open {msg.suggestedQueueItems.length} items on Home</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {msg.role === 'assistant' && (!msg.suggestedQueueItems || msg.suggestedQueueItems.length <= 1) && msg.suggestedSearchQuery && (
                    <button type="button" onClick={() => { setIsOpen(false); void onCompareSuggestedProduct(msg.suggestedSearchQuery!, msg.suggestedVertical, msg.suggestedProducts); }}
                      className="mt-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#00FF00] text-black text-xs font-semibold hover:bg-[#a3ff1a] transition-colors">
                      <span>View prices: {msg.suggestedSearchQuery}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {msg.role === 'assistant' && msg.newsArticles && msg.newsArticles.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {msg.newsArticles.slice(0, 4).map((article, i) => (
                        <a key={`${article.url}-${i}`} href={article.url} target="_blank" rel="noopener noreferrer"
                          className="block rounded-lg border border-white/10 bg-[#060905] px-3 py-2 hover:border-[#00FF00]/40 transition-colors">
                          <p className="text-xs font-medium text-slate-100 line-clamp-2">{article.title}</p>
                          <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">{article.summary}</p>
                          <p className="text-[11px] text-[#00FF00]/70 mt-1">{article.source}</p>
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {isSending && (
              <div className="flex justify-start">
                <div className="rounded-xl px-3 py-2 bg-black border border-white/10 text-xs text-slate-400 inline-flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 text-[#00FF00] animate-spin" /><span>Thinking...</span>
                </div>
              </div>
            )}
            {chatError && (
              <p className="text-xs text-red-300 bg-red-950/35 border border-red-500/35 rounded-lg px-3 py-2">{chatError}</p>
            )}
          </div>

          <form onSubmit={(e) => { e.preventDefault(); void submitMessage(draft); }}
            className="p-3 border-t border-white/10 flex items-center gap-2">
            <input ref={fileInputRef} type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
            <button type="button" disabled={isSending || isProcessingImage} onClick={() => fileInputRef.current?.click()}
              title="Upload product image"
              className="min-h-[40px] px-2.5 rounded-xl border border-[#00FF00]/30 bg-black text-slate-400 hover:text-[#00FF00] hover:border-[#00FF00] transition-colors inline-flex items-center justify-center shrink-0 disabled:opacity-50">
              {isProcessingImage ? <Loader2 className="w-4 h-4 animate-spin text-[#00FF00]" /> : <ImageIcon className="w-4 h-4" />}
            </button>
            <input type="text" value={draft} onChange={(e) => setDraft(e.target.value)}
              placeholder="Ask about any product, spec, price..." aria-label="Chat with Agent Bluff"
              className="flex-1 min-h-[40px] rounded-xl border border-[#00FF00]/30 bg-black px-3 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#00FF00]" />
            <button type="submit" disabled={isSending || !draft.trim()} aria-label="Send message"
              className="min-h-[40px] px-3.5 rounded-xl bg-[#00FF00] text-black font-semibold text-xs hover:bg-[#a3ff1a] transition-colors inline-flex items-center justify-center shrink-0 disabled:opacity-50">
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </>
      )}
    </aside>
  );
}
