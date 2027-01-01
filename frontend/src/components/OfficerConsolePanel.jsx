import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  BadgeIndianRupee,
  Ban,
  Bell,
  CheckCircle2,
  Landmark,
  LifeBuoy,
  Lock,
  MessageSquare,
  RefreshCw,
  Send,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  XCircle,
} from "lucide-react";
import { api } from "../api/client";
import { formatInr, sanitizeTextInput } from "../utils/security";

const TABS = [
  { id: "batches", label: "GI Batches & QR" },
  { id: "escrow", label: "Escrow & DBT Payouts" },
  { id: "disputes", label: "Disputes & Refunds" },
  { id: "support", label: "Support & Notices" },
  { id: "appeals", label: "Device Appeals & Audit" },
];

export default function OfficerConsolePanel({ user }) {
  const [activeTab, setActiveTab] = useState("batches");
  const [summary, setSummary] = useState(null);
  const [queue, setQueue] = useState([]);
  const [escrowQueue, setEscrowQueue] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [notices, setNotices] = useState([]);
  const [appeals, setAppeals] = useState([]);
  const [auditResult, setAuditResult] = useState(null);

  const [statusMsg, setStatusMsg] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // QR Passport Revoke state
  const [revokePassportId, setRevokePassportId] = useState("");
  const [revokeReason, setRevokeReason] = useState("");

  // Dispute resolution notes map
  const [disputeNotes, setDisputeNotes] = useState({});

  // Support ticket reply & district notice state
  const [replyDrafts, setReplyDrafts] = useState({});
  const [noticeTitle, setNoticeTitle] = useState("");
  const [noticeBody, setNoticeBody] = useState("");
  const [noticePriority, setNoticePriority] = useState("important");

  const loadAll = useCallback(async () => {
    try {
      const [qRes, aRes, sRes, eRes, tRes, nRes] = await Promise.allSettled([
        api.listVerifierQueue(),
        api.listDeviceAppeals(),
        api.getOfficerGovernanceSummary(),
        api.listOfficerEscrowQueue(),
        api.listSupportTickets(),
        api.listDistrictNotices(),
      ]);
      if (qRes.status === "fulfilled" && Array.isArray(qRes.value)) setQueue(qRes.value);
      if (aRes.status === "fulfilled" && Array.isArray(aRes.value)) setAppeals(aRes.value);
      if (sRes.status === "fulfilled" && sRes.value) setSummary(sRes.value);
      if (eRes.status === "fulfilled" && Array.isArray(eRes.value)) setEscrowQueue(eRes.value);
      if (tRes.status === "fulfilled" && Array.isArray(tRes.value)) setTickets(tRes.value);
      if (nRes.status === "fulfilled" && Array.isArray(nRes.value)) setNotices(nRes.value);
    } catch (err) {
      setError(err.message || "Failed to load officer governance data.");
    }
  }, []);

  useEffect(() => {
    if (user?.role === "verifier") loadAll();
  }, [user?.id, user?.role, loadAll]);

  const handleDecide = async (batchId, decision) => {
    setBusy(true);
    setError("");
    setStatusMsg("");
    try {
      const isApprove = decision === "approved";
      const res = await api.decideBatch(batchId, {
        decision,
        inspection_notes: isApprove
          ? "Verified authentic UP ODOP batch by District Officer"
          : "Insufficient craft provenance evidence",
        physical_checklist: {
          artisan_identity_checked: isApprove,
          workshop_origin_verified: isApprove,
          craft_authenticity_verified: isApprove,
        },
      });
      setStatusMsg(
        isApprove
          ? `Approved! Cryptographic QR Passport Issued: ${res.passport?.passport_id || res.passport_id || "Issued"}`
          : `Batch ${batchId} rejected and recorded in tamper-evident ledger.`
      );
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRevokePassport = async (e) => {
    e.preventDefault();
    const pid = sanitizeTextInput(revokePassportId, 64);
    const reason = sanitizeTextInput(revokeReason, 240);
    if (!pid || reason.length < 8) {
      setError("Enter a valid Passport ID and revocation reason (min 8 chars).");
      return;
    }
    setBusy(true);
    setError("");
    setStatusMsg("");
    try {
      await api.revokePassport(pid, reason);
      setRevokePassportId("");
      setRevokeReason("");
      setStatusMsg(`QR Passport ${pid} revoked immediately and logged in SHA-256 audit ledger.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyBankKyc = async (artisanId) => {
    setBusy(true);
    setError("");
    setStatusMsg("");
    try {
      const res = await api.verifyArtisanPayoutProfile(artisanId);
      setStatusMsg(
        `Bank KYC Verified for Artisan ${artisanId} (${res.account_masked} • ${res.ifsc_code}). Ready for 0% DBT payout.`
      );
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleReleaseDbt = async (orderId) => {
    setBusy(true);
    setError("");
    setStatusMsg("");
    try {
      const res = await api.releaseOfficerDbtPayout(orderId, {
        officer_remarks: "Verified delivery & QR seal — 0% commission DBT released by UP DIC Officer.",
      });
      setStatusMsg(
        `0% Commission DBT Released (${formatInr(res.settled_amount_inr)}) → PFMS UTR: ${res.pfms_utr} (Acct: ${res.account_masked})`
      );
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleResolveDispute = async (orderId, action) => {
    const notes = sanitizeTextInput(
      disputeNotes[orderId] ||
        (action === "approve_refund"
          ? "Verified buyer claim; Govt Escrow refund approved by District Officer."
          : "Delivery & GI craft quality verified; escrow released back to artisan payout queue."),
      300
    );
    if (notes.length < 5) {
      setError("Enter resolution remarks (min 5 chars).");
      return;
    }
    setBusy(true);
    setError("");
    setStatusMsg("");
    try {
      const res = await api.resolveOfficerDispute(orderId, {
        action,
        resolution_notes: notes,
      });
      setStatusMsg(
        action === "approve_refund"
          ? `Refund Approved for ${orderId} • Ref: ${res.refund_ref} (${formatInr(res.refund_amount_inr)})`
          : `Dispute cleared for ${orderId} — moved to Eligible for DBT Payout.`
      );
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleReplyTicket = async (ticketId, markResolved) => {
    const msg = sanitizeTextInput(replyDrafts[ticketId] || "", 1000);
    if (msg.length < 2) {
      setError("Write a reply message before sending.");
      return;
    }
    setBusy(true);
    setError("");
    setStatusMsg("");
    try {
      await api.replySupportTicket(ticketId, { message: msg, mark_resolved: markResolved });
      setReplyDrafts((prev) => ({ ...prev, [ticketId]: "" }));
      setStatusMsg(markResolved ? `Ticket ${ticketId} replied & marked resolved.` : `Reply sent on ${ticketId}.`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handlePublishNotice = async (e) => {
    e.preventDefault();
    const title = sanitizeTextInput(noticeTitle, 140);
    const body = sanitizeTextInput(noticeBody, 1200);
    if (title.length < 4 || body.length < 8) {
      setError("Enter notice title (min 4 chars) and official message (min 8 chars).");
      return;
    }
    setBusy(true);
    setError("");
    setStatusMsg("");
    try {
      await api.createDistrictNotice({ title, body, priority: noticePriority });
      setNoticeTitle("");
      setNoticeBody("");
      setStatusMsg(`Official Sarkari Notice published for ${user.district_id} artisans.`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleAppealDecision = async (appealId, decision) => {
    setBusy(true);
    setError("");
    setStatusMsg("");
    try {
      const res = await api.decideDeviceAppeal(appealId, {
        decision,
        officer_notes:
          decision === "approved"
            ? "Identity verified via Help Center; device reactivated by District Officer."
            : "Suspicious multi-account abuse confirmed; device remains blocked.",
      });
      setStatusMsg(res.message || `Appeal ${appealId} marked ${decision}.`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyLedger = async () => {
    setError("");
    try {
      const res = await api.verifyAuditChain();
      setAuditResult(res);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCheckpoint = async () => {
    setError("");
    try {
      const res = await api.createAuditCheckpoint();
      setStatusMsg(`Signed Audit Checkpoint Created up to seq #${res.up_to_seq_no || "latest"}.`);
    } catch (err) {
      setError(err.message);
    }
  };

  if (user?.role !== "verifier") {
    return (
      <div className="glass-card rounded-2xl p-8 text-center text-sm text-rose-300">
        403 Restricted: District Officer Governance Console is strictly isolated to pre-provisioned UP District Officers.
      </div>
    );
  }

  const disputeOrders = escrowQueue.filter((o) => o.escrow_status === "disputed");

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
            <Shield className="w-6 h-6 text-emerald-400 shrink-0" />
            UP District DIC Officer Governance Console
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Officer: <strong className="text-slate-200">{user.full_name}</strong> • Jurisdiction:{" "}
            <strong className="text-amber-300">{user.district_id}</strong> • Zero-Trust District-Scoped Portal
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={loadAll}
            className="px-3 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
          <button
            type="button"
            onClick={handleVerifyLedger}
            className="px-3.5 py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-200 text-xs font-bold flex items-center gap-1.5"
          >
            <ShieldCheck className="w-4 h-4" /> Verify Hash-Chain
          </button>
          <button
            type="button"
            onClick={handleCheckpoint}
            className="px-3.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-xs font-bold flex items-center gap-1.5"
          >
            <Lock className="w-4 h-4" /> Checkpoint
          </button>
        </div>
      </div>

      {/* District KPI Summary Bar (4 Live Numbers) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="glass-card rounded-2xl p-4 border-cyan-500/25">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">District GMV ({user.district_id})</div>
          <div className="text-xl font-extrabold text-white mt-1">{formatInr(summary?.district_gmv_inr || 0)}</div>
          <div className="text-[11px] text-cyan-300 mt-0.5">{summary?.total_district_orders || 0} district orders</div>
        </div>
        <div className="glass-card rounded-2xl p-4 border-indigo-500/25">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">Govt GST Ledger (5%)</div>
          <div className="text-xl font-extrabold text-indigo-300 mt-1">{formatInr(summary?.gst_ledger_inr || 0)}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">CGST 2.5% + SGST 2.5%</div>
        </div>
        <div className="glass-card rounded-2xl p-4 border-amber-500/30">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">Govt Escrow Held</div>
          <div className="text-xl font-extrabold text-amber-300 mt-1">
            {formatInr((summary?.escrow_held_inr || 0) + (summary?.ready_for_dbt_inr || 0))}
          </div>
          <div className="text-[11px] text-amber-200/80 mt-0.5">
            Ready for DBT: {formatInr(summary?.ready_for_dbt_inr || 0)}
          </div>
        </div>
        <div className="glass-card rounded-2xl p-4 border-emerald-500/30">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">0% Comm. DBT Settled</div>
          <div className="text-xl font-extrabold text-emerald-300 mt-1">{formatInr(summary?.dbt_settled_inr || 0)}</div>
          <div className="text-[11px] text-emerald-200/80 mt-0.5">
            Disputes: {summary?.open_disputes_count || 0} • Tickets: {summary?.open_tickets_count || 0}
          </div>
        </div>
      </div>

      {error && <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200">{error}</div>}
      {statusMsg && <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-xs text-emerald-200">{statusMsg}</div>}

      {auditResult && (
        <div className="glass-card rounded-2xl p-4 border-emerald-500/40 text-xs space-y-1">
          <div className="font-bold text-emerald-300">
            Tamper-Evident Audit Chain Status:{" "}
            {auditResult.status === "intact" ? "100% INTACT (ZERO TAMPERING)" : `ALERT: ${String(auditResult.status || "BROKEN").toUpperCase()}`}
          </div>
          <div className="text-slate-300">
            Verified Events: <strong>{auditResult.checked_events}</strong> • Latest Seq:{" "}
            <strong>{auditResult.latest_seq_no ?? auditResult.last_seq_no ?? 0}</strong>
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${
              activeTab === t.id
                ? "bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950"
                : "bg-slate-900/90 border border-slate-700/80 text-slate-300 hover:text-white"
            }`}
          >
            {t.label}
            {t.id === "disputes" && disputeOrders.length > 0 && (
              <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px]">{disputeOrders.length}</span>
            )}
            {t.id === "support" && (summary?.open_tickets_count || 0) > 0 && (
              <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-cyan-500 text-slate-950 text-[10px]">
                {summary.open_tickets_count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* TAB 1: GI BATCH QUEUE + QR PASSPORT REVOKE */}
      {activeTab === "batches" && (
        <div className="space-y-5">
          <div className="glass-card rounded-2xl p-5 space-y-4">
            <h3 className="text-base font-bold text-white">Pending Batch Verification Queue ({queue.length})</h3>
            {queue.length === 0 ? (
              <p className="text-sm text-slate-400">No pending batches in your district queue right now.</p>
            ) : (
              <div className="space-y-3">
                {queue.map((b) => (
                  <div key={b.batch_id || b._id} className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="text-sm font-bold text-white">
                        Batch: {b.batch_code} ({b.district_id})
                      </div>
                      <div className="text-xs text-slate-400">
                        Product: {b.product_id} • Qty: {b.quantity} • Status: {b.lifecycle_status}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDecide(b.batch_id || b._id, "approved")}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-4 h-4" /> Approve &amp; Issue QR
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDecide(b.batch_id || b._id, "rejected")}
                        className="px-4 py-2 rounded-xl bg-rose-600/80 hover:bg-rose-600 text-white text-xs font-bold flex items-center gap-1"
                      >
                        <XCircle className="w-4 h-4" /> Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* QR Passport Revocation Card */}
          <form onSubmit={handleRevokePassport} className="glass-card rounded-2xl p-5 border-rose-500/30 space-y-3">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Ban className="w-5 h-5 text-rose-400" />
              Revoke Compromised / Counterfeit GI QR Passport
            </h3>
            <p className="text-xs text-slate-400">
              Immediately marks a QR Passport as REVOKED in the cryptographic provenance registry and logs an immutable audit entry.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                type="text"
                value={revokePassportId}
                onChange={(e) => setRevokePassportId(e.target.value)}
                maxLength={64}
                placeholder="Passport ID (e.g. UP-ODOP-2026-...)"
                className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
              />
              <input
                type="text"
                value={revokeReason}
                onChange={(e) => setRevokeReason(e.target.value)}
                maxLength={240}
                placeholder="Revocation reason (e.g. Counterfeit batch detected)"
                className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
              />
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <ShieldAlert className="w-4 h-4" /> Revoke QR Passport
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 2: ESCROW & 0% COMMISSION DBT PAYOUT DESK */}
      {activeTab === "escrow" && (
        <div className="glass-card rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Landmark className="w-5 h-5 text-amber-400" />
              District Escrow &amp; 0% Commission DBT Payout Desk ({escrowQueue.length})
            </h3>
            <span className="text-[11px] px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 font-semibold">
              Sandbox PFMS DBT • 0% Platform Commission
            </span>
          </div>
          {escrowQueue.length === 0 ? (
            <p className="text-sm text-slate-400">No district orders found in escrow ledger yet.</p>
          ) : (
            <div className="space-y-3">
              {escrowQueue.map((o) => (
                <div key={o.order_id} className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-sm font-bold text-white flex flex-wrap items-center gap-2">
                      <span>{o.product_title}</span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-cyan-300">{o.order_id}</span>
                      <span className="text-[10px] uppercase px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold">
                        {o.escrow_status}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400">
                      Artisan: <strong className="text-slate-200">{o.artisan_name}</strong> • Order: {o.order_status} • Payment: {o.payment_mode} ({o.payment_status})
                    </div>
                    <div className="text-xs text-emerald-300">
                      Artisan 100% Payout: <strong>{formatInr(o.artisan_payout_inr)}</strong> • Govt GST: {formatInr(o.gst_inr)}
                      {o.payout_profile_ready ? (
                        <span className="text-slate-300 ml-2">• Bank: {o.account_masked} ({o.ifsc_code})</span>
                      ) : (
                        <span className="text-amber-300 ml-2">• Artisan Bank/UPI not linked yet</span>
                      )}
                    </div>
                    {o.pfms_utr && <div className="text-[11px] font-mono text-emerald-400">Settled PFMS UTR: {o.pfms_utr}</div>}
                    {o.refund_ref && <div className="text-[11px] font-mono text-rose-300">Buyer Refund Ref: {o.refund_ref}</div>}
                  </div>
                  <div>
                    {o.escrow_status === "eligible_for_payout" ? (
                      <div className="flex flex-wrap items-center gap-2">
                        {o.payout_profile_ready && !o.payout_profile_verified && o.artisan_id && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleVerifyBankKyc(o.artisan_id)}
                            className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-slate-950 text-xs font-extrabold flex items-center gap-1.5"
                          >
                            <ShieldCheck className="w-4 h-4" /> Approve Bank KYC
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busy || !o.payout_profile_ready || !o.payout_profile_verified}
                          onClick={() => handleReleaseDbt(o.order_id)}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs font-bold flex items-center gap-1.5"
                        >
                          <BadgeIndianRupee className="w-4 h-4" /> Release DBT Payout
                        </button>
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-400 font-medium">
                        {o.escrow_status === "settled"
                          ? "Settled via DBT"
                          : o.escrow_status === "refunded"
                          ? "Refunded to Buyer"
                          : o.escrow_status === "disputed"
                          ? "Action in Disputes Tab"
                          : "Awaiting Delivery"}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: RETURN & REFUND DISPUTE DESK */}
      {activeTab === "disputes" && (
        <div className="glass-card rounded-2xl p-5 space-y-4 border-rose-500/25">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-rose-400" />
            Active Return &amp; Refund Disputes ({disputeOrders.length})
          </h3>
          {disputeOrders.length === 0 ? (
            <p className="text-sm text-slate-400">Zero open return or refund disputes in {user.district_id}.</p>
          ) : (
            <div className="space-y-3">
              {disputeOrders.map((o) => (
                <div key={o.order_id} className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm font-bold text-white">
                      {o.product_title} ({o.order_id}) — {formatInr(o.grand_total_inr)}
                    </div>
                    <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 font-bold">
                      {o.order_status} / {o.payment_status}
                    </span>
                  </div>
                  <div className="text-xs text-slate-300">
                    Buyer: <strong>{o.buyer_name}</strong> • Artisan: <strong>{o.artisan_name}</strong>
                    {o.return_reason && <div className="text-amber-300 mt-1">Return Reason: &ldquo;{o.return_reason}&rdquo;</div>}
                    {o.cancel_reason && <div className="text-amber-300 mt-1">Cancel Reason: &ldquo;{o.cancel_reason}&rdquo;</div>}
                  </div>
                  <input
                    type="text"
                    value={disputeNotes[o.order_id] || ""}
                    onChange={(e) => setDisputeNotes((prev) => ({ ...prev, [o.order_id]: e.target.value }))}
                    maxLength={300}
                    placeholder="Officer resolution remarks (logged in SHA-256 audit chain)..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleResolveDispute(o.order_id, "approve_refund")}
                      className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-bold"
                    >
                      Approve Buyer Refund (Lock Refunded)
                    </button>
                    {o.order_status === "return_requested" && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleResolveDispute(o.order_id, "release_to_artisan")}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold"
                      >
                        Reject Claim &amp; Release to Artisan
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: ARTISAN SUPPORT TICKETS & DISTRICT SARKARI NOTICES */}
      {activeTab === "support" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="glass-card rounded-2xl p-5 space-y-4">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-cyan-400" />
              Artisan Support Tickets ({tickets.length})
            </h3>
            {tickets.length === 0 ? (
              <p className="text-sm text-slate-400">No artisan support tickets in {user.district_id} yet.</p>
            ) : (
              <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
                {tickets.map((t) => (
                  <div key={t.ticket_id} className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-bold text-white">{t.subject}</div>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                          t.status === "resolved" ? "bg-emerald-500/20 text-emerald-300" : "bg-amber-500/20 text-amber-300"
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {t.artisan_name} • {t.category} • {t.ticket_id}
                    </div>
                    <p className="text-xs text-slate-200">{t.message}</p>
                    {t.replies?.length > 0 && (
                      <div className="space-y-1 pl-3 border-l-2 border-cyan-500/40">
                        {t.replies.map((r, idx) => (
                          <div key={idx} className="text-[11px] text-slate-300">
                            <strong className={r.sender_role === "verifier" ? "text-emerald-300" : "text-cyan-300"}>
                              {r.sender_name}:
                            </strong>{" "}
                            {r.message}
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="flex gap-2 pt-1">
                      <input
                        type="text"
                        value={replyDrafts[t.ticket_id] || ""}
                        onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [t.ticket_id]: e.target.value }))}
                        maxLength={1000}
                        placeholder="Write official reply..."
                        className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleReplyTicket(t.ticket_id, false)}
                        className="px-2.5 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 text-xs font-bold"
                      >
                        Reply
                      </button>
                      {t.status !== "resolved" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleReplyTicket(t.ticket_id, true)}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold"
                        >
                          Resolve
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="glass-card rounded-2xl p-5 space-y-4">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Bell className="w-5 h-5 text-amber-400" />
              Publish District Sarkari Notice ({user.district_id})
            </h3>
            <form onSubmit={handlePublishNotice} className="space-y-3">
              <input
                type="text"
                value={noticeTitle}
                onChange={(e) => setNoticeTitle(e.target.value)}
                maxLength={140}
                placeholder="Notice Title (e.g. UP ODOP Margin Money Subsidy Camp)"
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
              />
              <textarea
                rows={3}
                value={noticeBody}
                onChange={(e) => setNoticeBody(e.target.value)}
                maxLength={1200}
                placeholder="Official instructions, deadline, or expo schedule for district artisans..."
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
              />
              <div className="flex items-center justify-between gap-2">
                <select
                  value={noticePriority}
                  onChange={(e) => setNoticePriority(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
                >
                  <option value="normal">Normal Priority</option>
                  <option value="important">Important</option>
                  <option value="urgent">Urgent Alert</option>
                </select>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" /> Publish Notice
                </button>
              </div>
            </form>

            <div className="space-y-2 pt-2 border-t border-slate-800">
              <div className="text-xs font-bold text-slate-300">Recent District Notices ({notices.length})</div>
              {notices.map((n) => (
                <div key={n.notice_id} className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-amber-300">{n.title}</span>
                    <span className="text-[10px] uppercase px-2 py-0.5 rounded bg-slate-800 text-slate-300">{n.priority}</span>
                  </div>
                  <p className="text-xs text-slate-300">{n.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: DEVICE UNBLOCK APPEALS */}
      {activeTab === "appeals" && (
        <div className="glass-card rounded-2xl p-5 space-y-4 border-amber-500/30">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <LifeBuoy className="w-5 h-5 text-amber-400" />
            Blocked Devices &amp; Help Center Unblock Appeals ({appeals.length})
          </h3>
          {appeals.length === 0 ? (
            <p className="text-sm text-slate-400">No blocked-device unblock appeals right now.</p>
          ) : (
            <div className="space-y-3">
              {appeals.map((a) => (
                <div key={a.appeal_id} className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1 max-w-xl">
                    <div className="text-sm font-bold text-white flex items-center gap-2">
                      <span>
                        {a.full_name} ({a.email})
                      </span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-amber-300">{a.device_tag}</span>
                    </div>
                    <div className="text-xs text-rose-300">Trigger: {a.block_reason}</div>
                    <div className="text-xs text-slate-300">User Appeal: &ldquo;{a.reason}&rdquo;</div>
                  </div>
                  <div className="flex items-center gap-2">
                    {a.status === "pending_officer_review" ? (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleAppealDecision(a.appeal_id, "approved")}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1"
                        >
                          <Unlock className="w-4 h-4" /> Approve &amp; Unblock
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleAppealDecision(a.appeal_id, "rejected")}
                          className="px-4 py-2 rounded-xl bg-rose-600/80 hover:bg-rose-600 text-white text-xs font-bold flex items-center gap-1"
                        >
                          <XCircle className="w-4 h-4" /> Keep Blocked
                        </button>
                      </>
                    ) : (
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${
                          a.status === "approved" ? "bg-emerald-500/20 text-emerald-300" : "bg-rose-500/20 text-rose-300"
                        }`}
                      >
                        {a.status}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
