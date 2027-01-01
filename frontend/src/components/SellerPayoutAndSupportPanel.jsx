import React, { useCallback, useEffect, useState } from "react";
import {
  BadgeIndianRupee,
  Bell,
  Building2,
  CheckCircle2,
  FileText,
  Landmark,
  MessageSquare,
  Printer,
  Send,
  ShieldCheck,
  X,
} from "lucide-react";
import { api } from "../api/client";
import { formatInr, sanitizeTextInput } from "../utils/security";

export function SellerGstInvoiceModal({ invoice, onClose }) {
  if (!invoice) return null;
  return (
    <div onClick={onClose} className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-slate-950 border border-cyan-400/40 p-5 sm:p-6 text-slate-100 space-y-4"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-amber-300">ODOP Bharat — Official GST Tax Invoice</div>
            <h3 className="text-lg font-extrabold text-white mt-0.5">{invoice.invoice_number}</h3>
            <div className="text-[11px] text-slate-400">
              Order: {invoice.order_id} • Issued: {invoice.issued_at ? new Date(invoice.issued_at).toLocaleString() : "Live"}
            </div>
          </div>
          <div className="flex items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 text-xs font-bold flex items-center gap-1"
            >
              <Printer className="w-3.5 h-3.5" /> Print / PDF
            </button>
            <button type="button" onClick={onClose} className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
            <div className="text-[10px] uppercase text-slate-400 font-bold">Artisan / Seller</div>
            <div className="font-bold text-white">{invoice.seller?.artisan_name}</div>
            <div className="text-slate-300">{invoice.seller?.district_id} • {invoice.seller?.state}</div>
            <div className="text-slate-400">HSN: {invoice.seller?.hsn_code}</div>
          </div>
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
            <div className="text-[10px] uppercase text-slate-400 font-bold">Buyer (PII Minimized)</div>
            <div className="font-bold text-white">{invoice.buyer?.name}</div>
            <div className="text-slate-300">{invoice.buyer?.shipping_city}, {invoice.buyer?.shipping_country}</div>
            <div className="text-emerald-300">KYC Verified: {invoice.buyer?.kyc_verified ? "Yes" : "Pending"}</div>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 text-xs space-y-1.5">
          <div className="flex justify-between gap-2 font-bold text-white">
            <span>{invoice.line_item?.title} (×{invoice.line_item?.quantity})</span>
            <span>{formatInr(invoice.line_item?.taxable_subtotal_inr || 0)}</span>
          </div>
          <div className="text-[11px] text-amber-300">
            GI Tag: {invoice.line_item?.gi_tag_name} • {invoice.line_item?.craft_category}
          </div>
          <div className="flex justify-between text-slate-300 pt-1 border-t border-slate-800">
            <span>GST ({invoice.tax_summary?.gst_rate_pct}% — {invoice.tax_summary?.tax_type})</span>
            <span>{formatInr(invoice.tax_summary?.total_gst_inr || 0)}</span>
          </div>
          <div className="flex justify-between text-sm font-extrabold text-emerald-300 pt-1 border-t border-slate-800">
            <span>Grand Total (0% Platform Commission)</span>
            <span>{formatInr(invoice.tax_summary?.grand_total_inr || 0)}</span>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-[11px] space-y-1 font-mono">
          <div className="text-emerald-300 font-bold">
            Payment: {invoice.payment?.payment_mode} ({invoice.payment?.payment_status})
            {invoice.payment?.upi_vpa ? ` • UPI: ${invoice.payment.upi_vpa}` : ""}
          </div>
          <div className="text-cyan-200">
            QR Packing Seal: {invoice.authenticity?.packing_seal_code || "Pending Packing"}
          </div>
          <div className="text-amber-200">
            Server Integrity Hash: {invoice.authenticity?.invoice_integrity_hash}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function SellerPayoutAndSupportPanel({ mode = "ledger", onOpenGstInvoice }) {
  const [ledger, setLedger] = useState(null);
  const [profile, setProfile] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [notices, setNotices] = useState([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  // Bank/UPI form
  const [holderName, setHolderName] = useState("");
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [ifscCode, setIfscCode] = useState("");
  const [upiVpa, setUpiVpa] = useState("");

  // Support ticket form
  const [tCategory, setTCategory] = useState("payout_escrow");
  const [tSubject, setTSubject] = useState("");
  const [tMessage, setTMessage] = useState("");

  const loadData = useCallback(async () => {
    try {
      if (mode === "ledger") {
        const [pRes, lRes] = await Promise.allSettled([api.getSellerPayoutProfile(), api.getSellerEarningsLedger()]);
        if (pRes.status === "fulfilled" && pRes.value) {
          setProfile(pRes.value);
          setHolderName(pRes.value.account_holder_name || "");
          setBankName(pRes.value.bank_name || "");
          setIfscCode(pRes.value.ifsc_code || "");
          setUpiVpa(pRes.value.upi_vpa || "");
        }
        if (lRes.status === "fulfilled" && lRes.value) setLedger(lRes.value);
      } else {
        const [tRes, nRes] = await Promise.allSettled([api.listSupportTickets(), api.listDistrictNotices()]);
        if (tRes.status === "fulfilled" && Array.isArray(tRes.value)) setTickets(tRes.value);
        if (nRes.status === "fulfilled" && Array.isArray(nRes.value)) setNotices(nRes.value);
      }
    } catch {
      // Non-blocking secondary load
    }
  }, [mode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSavePayoutProfile = async (e) => {
    e.preventDefault();
    setErr("");
    setMsg("");
    setBusy(true);
    try {
      const payload = {
        account_holder_name: sanitizeTextInput(holderName, 80),
        bank_name: sanitizeTextInput(bankName, 80),
        ifsc_code: sanitizeTextInput(ifscCode, 11).toUpperCase(),
      };
      if (accountNumber.trim()) payload.account_number = accountNumber.replace(/\s+/g, "");
      if (upiVpa.trim()) payload.upi_vpa = sanitizeTextInput(upiVpa, 100);
      const res = await api.saveSellerPayoutProfile(payload);
      setAccountNumber("");
      setMsg(`Bank/UPI Profile encrypted (AES-256-GCM) & saved (${res.account_masked}) — Pending District Officer Bank KYC approval.`);
      await loadData();
    } catch (error) {
      setErr(error.message || "Could not save payout profile.");
    } finally {
      setBusy(false);
    }
  };

  const handleCreateTicket = async (e) => {
    e.preventDefault();
    setErr("");
    setMsg("");
    setBusy(true);
    try {
      const res = await api.createSupportTicket({
        category: tCategory,
        subject: sanitizeTextInput(tSubject, 120),
        message: sanitizeTextInput(tMessage, 1000),
      });
      setTSubject("");
      setTMessage("");
      setMsg(`Support Ticket ${res.ticket_id} sent to your District DIC Officer (${res.district_id}).`);
      await loadData();
    } catch (error) {
      setErr(error.message || "Could not create support ticket.");
    } finally {
      setBusy(false);
    }
  };

  if (mode === "ledger") {
    return (
      <div className="space-y-4">
        {/* 3-Box Earnings Ledger */}
        <div className="rounded-2xl bg-slate-900/80 border border-sky-400/25 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
              <Landmark className="w-4 h-4 text-amber-400" />
              Govt ODOP Escrow &amp; 0% Commission DBT Earnings Ledger
            </h3>
            <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold">
              0% Platform Commission
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3 rounded-xl bg-slate-950/90 border border-amber-400/30">
              <div className="text-[11px] text-slate-400">In Govt Escrow (Held)</div>
              <div className="text-lg font-extrabold text-amber-300 mt-0.5">{formatInr(ledger?.escrow_held_inr || 0)}</div>
              <div className="text-[10px] text-slate-400">Awaiting delivery confirmation</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-950/90 border border-cyan-400/30">
              <div className="text-[11px] text-slate-400">Ready for DBT Payout</div>
              <div className="text-lg font-extrabold text-cyan-300 mt-0.5">{formatInr(ledger?.ready_for_dbt_inr || 0)}</div>
              <div className="text-[10px] text-slate-400">Delivered • Queued for Officer PFMS</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-950/90 border border-emerald-400/30">
              <div className="text-[11px] text-slate-400">Settled to Bank (PFMS UTR)</div>
              <div className="text-lg font-extrabold text-emerald-300 mt-0.5">{formatInr(ledger?.settled_dbt_inr || 0)}</div>
              <div className="text-[10px] text-emerald-200/80">Govt GST Tracked: {formatInr(ledger?.gst_govt_ledger_inr || 0)}</div>
            </div>
          </div>

          {ledger?.entries?.length > 0 && (
            <div className="space-y-1.5 pt-1">
              {ledger.entries.slice(0, 6).map((item) => (
                <div key={item.order_id} className="flex flex-wrap items-center justify-between gap-2 text-xs p-2.5 rounded-lg bg-slate-950/70 border border-slate-800">
                  <div>
                    <span className="font-bold text-white">{item.product_title}</span>{" "}
                    <span className="text-[10px] font-mono text-slate-400">({item.order_id})</span>
                    {item.pfms_utr && <span className="ml-2 text-[10px] font-mono text-emerald-300">UTR: {item.pfms_utr}</span>}
                    {item.refund_ref && <span className="ml-2 text-[10px] font-mono text-rose-300">Refund: {item.refund_ref}</span>}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-emerald-300">{formatInr(item.artisan_payout_inr)}</span>
                    <span className="text-[10px] uppercase px-2 py-0.5 rounded-full bg-slate-800 text-amber-300 font-semibold">
                      {item.escrow_status}
                    </span>
                    {onOpenGstInvoice && (
                      <button
                        type="button"
                        onClick={() => onOpenGstInvoice(item.order_id)}
                        className="px-2 py-1 rounded bg-cyan-500/20 border border-cyan-400/30 text-cyan-200 text-[10px] font-bold flex items-center gap-1"
                      >
                        <FileText className="w-3 h-3" /> GST Invoice
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Masked Bank / IFSC / UPI Payout Profile */}
        <form onSubmit={handleSavePayoutProfile} className="rounded-2xl bg-slate-900/80 border border-emerald-400/25 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
              <Building2 className="w-4 h-4 text-emerald-400" />
              Artisan Bank / UPI DBT Payout Profile (AES-256-GCM Encrypted)
            </h3>
            {profile?.configured && (
              <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Linked: {profile.account_masked} ({profile.ifsc_code})
              </span>
            )}
          </div>

          {err && <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200">{err}</div>}
          {msg && <div className="p-2.5 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-xs text-emerald-200">{msg}</div>}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            <input
              type="text"
              required
              value={holderName}
              onChange={(e) => setHolderName(e.target.value)}
              maxLength={80}
              placeholder="Account Holder Name"
              className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
            />
            <input
              type="text"
              required
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              maxLength={80}
              placeholder="Bank Name (e.g. State Bank of India)"
              className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
            />
            <input
              type="password"
              required={!profile?.configured}
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, "").slice(0, 18))}
              maxLength={18}
              placeholder={profile?.configured ? `Update Account (${profile.account_masked})` : "Bank Account Number (9-18 digits)"}
              className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
            />
            <input
              type="text"
              required
              value={ifscCode}
              onChange={(e) => setIfscCode(e.target.value.toUpperCase().slice(0, 11))}
              maxLength={11}
              placeholder="IFSC Code (e.g. SBIN0001234)"
              className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white font-mono"
            />
            <input
              type="text"
              value={upiVpa}
              onChange={(e) => setUpiVpa(e.target.value)}
              maxLength={100}
              placeholder="Optional UPI ID (e.g. artisan@oksbi)"
              className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
            />
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 disabled:opacity-50 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1.5"
            >
              <ShieldCheck className="w-4 h-4" /> {busy ? "Encrypting..." : "Save DBT Payout Profile"}
            </button>
          </div>
        </form>
      </div>
    );
  }

  // mode === "support": Live District Officer Support Tickets & Official Sarkari Notices
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
      <div className="rounded-2xl bg-slate-900/80 border border-cyan-400/25 p-4 space-y-3">
        <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-cyan-400" />
          Direct District DIC Officer Support Tickets
        </h3>
        {err && <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200">{err}</div>}
        {msg && <div className="p-2.5 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-xs text-emerald-200">{msg}</div>}

        <form onSubmit={handleCreateTicket} className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <select
              value={tCategory}
              onChange={(e) => setTCategory(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
            >
              <option value="payout_escrow">DBT Payout / Escrow</option>
              <option value="kyc_gi">GI Tag / Batch KYC</option>
              <option value="subsidy">ODOP Margin Money / MDA Subsidy</option>
              <option value="order_dispute">Order Dispute</option>
              <option value="general">General Help</option>
            </select>
            <input
              type="text"
              required
              value={tSubject}
              onChange={(e) => setTSubject(e.target.value)}
              maxLength={120}
              placeholder="Ticket Subject"
              className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
            />
          </div>
          <textarea
            rows={2}
            required
            value={tMessage}
            onChange={(e) => setTMessage(e.target.value)}
            maxLength={1000}
            placeholder="Describe your question for your UP District ODOP Officer..."
            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
          />
          <button
            type="submit"
            disabled={busy}
            className="px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:opacity-50 text-slate-950 text-xs font-extrabold flex items-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" /> Submit Ticket to District Officer
          </button>
        </form>

        <div className="space-y-2 pt-2 border-t border-slate-800 max-h-64 overflow-y-auto">
          {tickets.length === 0 ? (
            <p className="text-xs text-slate-400">No tickets raised yet.</p>
          ) : (
            tickets.map((t) => (
              <div key={t.ticket_id} className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 space-y-1">
                <div className="flex justify-between gap-2 text-xs">
                  <span className="font-bold text-white">{t.subject}</span>
                  <span className="text-[10px] uppercase px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold">
                    {t.status}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300">{t.message}</p>
                {t.replies?.map((r, i) => (
                  <div key={i} className="text-[11px] pl-2 border-l-2 border-emerald-400/50 text-emerald-200">
                    <strong>{r.sender_name}:</strong> {r.message}
                  </div>
                ))}
              </div>
            ))
          )}
        </div>
      </div>

      <div className="rounded-2xl bg-slate-900/80 border border-amber-400/25 p-4 space-y-3">
        <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
          <Bell className="w-4 h-4 text-amber-400" />
          Official UP District DIC Sarkari Notices ({notices.length})
        </h3>
        {notices.length === 0 ? (
          <p className="text-xs text-slate-400">No official district notices published yet.</p>
        ) : (
          <div className="space-y-2.5 max-h-80 overflow-y-auto">
            {notices.map((n) => (
              <div key={n.notice_id} className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-amber-300">{n.title}</span>
                  <span className="text-[10px] uppercase px-2 py-0.5 rounded bg-slate-800 text-cyan-300">{n.priority}</span>
                </div>
                <p className="text-xs text-slate-300">{n.body}</p>
                <div className="text-[10px] text-slate-500">Issued by: {n.issued_by} ({n.district_id})</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
