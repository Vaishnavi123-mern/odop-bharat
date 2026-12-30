import React, { useEffect, useState } from "react";
import { Globe, Lock, MessageSquare, Send, ShieldCheck, Volume2, VolumeX } from "lucide-react";
import { api } from "../api/client";
import { speakSweetVoice, stopVoice } from "../utils/offlineVoice";

export default function EncryptedChatPanel({ user, languages, initialInquiryId }) {
  const [threads, setThreads] = useState([]);
  const [activeId, setActiveId] = useState(initialInquiryId || null);
  const [threadDetail, setThreadDetail] = useState(null);
  const [text, setText] = useState("");
  const [translationMode, setTranslationMode] = useState("smart_offline_first");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [speakingMsgId, setSpeakingMsgId] = useState(null);

  const loadThreads = async () => {
    try {
      const list = await api.listMyInquiries();
      setThreads(Array.isArray(list) ? list : []);
      if (!activeId && list?.length > 0) {
        setActiveId(list[0].inquiry_id);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const loadDetail = async (id) => {
    if (!id) return;
    try {
      const detail = await api.getInquiryThread(id);
      setThreadDetail(detail);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    if (user && (user.role === "buyer" || user.role === "artisan")) {
      loadThreads();
    }
  }, [user?.id]);

  useEffect(() => {
    if (initialInquiryId) setActiveId(initialInquiryId);
  }, [initialInquiryId]);

  useEffect(() => {
    if (activeId) loadDetail(activeId);
  }, [activeId]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!activeId || !text.trim()) return;
    setSending(true);
    setError("");
    try {
      await api.sendInquiryMessage(activeId, {
        text: text.trim(),
        translation_mode: translationMode,
      });
      setText("");
      await loadDetail(activeId);
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  const handleLangChange = async (newLang) => {
    if (!activeId) return;
    try {
      await api.updateChatLanguage(activeId, newLang);
      await loadDetail(activeId);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSpeak = (msg) => {
    if (speakingMsgId === msg.message_id) {
      stopVoice();
      setSpeakingMsgId(null);
      return;
    }
    setSpeakingMsgId(msg.message_id);
    const ok = speakSweetVoice(msg.display_text, msg.voice_profile, () => setSpeakingMsgId(null));
    if (!ok) setSpeakingMsgId(null);
  };

  if (!user || user.role === "verifier") {
    return (
      <div className="glass-card rounded-2xl p-8 text-center text-sm text-slate-400">
        Encrypted Buyer–Artisan Chat is strictly isolated to Customer &amp; Artisan participants (Officers have zero access).
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-white flex items-center gap-2">
            <MessageSquare className="w-6 h-6 text-emerald-400" />
            Encrypted 13-Language Global ↔ Local Chat
          </h2>
          <p className="text-xs text-slate-400">
            Envelope AES-256-GCM encrypted at rest • Strict 2-participant access • 100% Offline Sweet Female Voice
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
            <Lock className="w-3.5 h-3.5" /> AES-256-GCM Vaulted
          </span>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-5 min-h-[460px]">
        {/* Thread List */}
        <div className="glass-card rounded-2xl p-4 space-y-2 overflow-y-auto max-h-[520px]">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 px-1 pb-2 border-b border-slate-800">
            My Encrypted Conversations ({threads.length})
          </div>
          {threads.length === 0 ? (
            <p className="text-xs text-slate-400 p-2">
              No conversations yet. Go to Marketplace and click &quot;13-Lang Chat&quot; on any artisan&apos;s product!
            </p>
          ) : (
            threads.map((t) => (
              <button
                key={t.inquiry_id}
                type="button"
                onClick={() => setActiveId(t.inquiry_id)}
                className={`w-full text-left p-3 rounded-xl border transition ${
                  activeId === t.inquiry_id
                    ? "bg-amber-500/15 border-amber-400/60"
                    : "bg-slate-900/70 border-slate-800 hover:border-slate-700"
                }`}
              >
                <div className="text-sm font-semibold text-white truncate">{t.counterparty_name}</div>
                <div className="text-xs text-slate-400 truncate">{t.product_title}</div>
                <div className="text-[11px] text-emerald-400 mt-1">
                  Incoming Lang: {String(t.my_language || "hi").toUpperCase()}
                </div>
              </button>
            ))
          )}
        </div>

        {/* Active Thread */}
        <div className="lg:col-span-2 glass-card rounded-2xl p-4 flex flex-col justify-between max-h-[520px]">
          {threadDetail ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
                <div>
                  <div className="text-sm font-bold text-white">{threadDetail.product_title}</div>
                  <div className="text-xs text-slate-400">
                    Buyer: {threadDetail.buyer_name} ({threadDetail.buyer_language}) ↔ Artisan: {threadDetail.artisan_name} (
                    {threadDetail.artisan_language})
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Globe className="w-4 h-4 text-amber-400" />
                  <select
                    value={threadDetail.my_language}
                    onChange={(e) => handleLangChange(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                  >
                    {(languages || []).map((l) => (
                      <option key={l.code} value={l.code}>
                        Receive in: {l.native_name} ({l.code})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto py-4 space-y-3 pr-1">
                {(threadDetail.messages || []).map((m) => {
                  const isMine = m.sender_role === threadDetail.my_role;
                  return (
                    <div key={m.message_id} className={`flex ${isMine ? "justify-end" : "justify-start"}`}>
                      <div
                        className={`max-w-[82%] rounded-2xl px-4 py-2.5 space-y-1.5 border ${
                          isMine
                            ? "bg-amber-500/15 border-amber-400/40 text-amber-50"
                            : "bg-slate-900 border-slate-700 text-slate-100"
                        }`}
                      >
                        <div className="text-sm leading-relaxed">{m.display_text}</div>
                        {!isMine && m.original_text !== m.translated_text && (
                          <div className="text-[11px] text-slate-400 border-t border-slate-800 pt-1">
                            Original ({m.source_lang}): {m.original_text}
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-3 text-[10px] text-slate-400 pt-0.5">
                          <span>{m.engine_used}</span>
                          <button
                            type="button"
                            onClick={() => handleSpeak(m)}
                            className="text-amber-300 hover:text-amber-200 flex items-center gap-1 font-semibold"
                          >
                            {speakingMsgId === m.message_id ? (
                              <>
                                <VolumeX className="w-3 h-3" /> Stop
                              </>
                            ) : (
                              <>
                                <Volume2 className="w-3 h-3" /> Sweet Voice
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {error && <div className="text-xs text-rose-300 mb-2">{error}</div>}

              <form onSubmit={handleSend} className="pt-3 border-t border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span className="flex items-center gap-1 text-emerald-300">
                    <ShieldCheck className="w-3.5 h-3.5" /> PII-Redacted Privacy Shield Active
                  </span>
                  <select
                    value={translationMode}
                    onChange={(e) => setTranslationMode(e.target.value)}
                    className="bg-slate-900 border border-slate-700 rounded-md px-2 py-0.5 text-[11px] text-slate-200"
                  >
                    <option value="smart_offline_first">Option B: Offline-First (PII-Shielded Fallback)</option>
                    <option value="offline">100% Strict Offline Only</option>
                  </select>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Type message in your own language..."
                    className="flex-1 px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-400"
                  />
                  <button
                    type="submit"
                    disabled={sending}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold flex items-center gap-1.5"
                  >
                    <Send className="w-4 h-4" /> Send
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div className="m-auto text-sm text-slate-400">Select a conversation on the left to decrypt &amp; view messages.</div>
          )}
        </div>
      </div>
    </div>
  );
}
