import React, { useEffect, useState } from "react";
import { CheckCircle2, LifeBuoy, Lock, Shield, ShieldCheck, Unlock, XCircle } from "lucide-react";
import { api } from "../api/client";

export default function OfficerConsolePanel({ user }) {
  const [queue, setQueue] = useState([]);
  const [appeals, setAppeals] = useState([]);
  const [auditResult, setAuditResult] = useState(null);
  const [statusMsg, setStatusMsg] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const loadAll = async () => {
    try {
      const [qRes, aRes] = await Promise.all([api.listVerifierQueue(), api.listDeviceAppeals()]);
      setQueue(Array.isArray(qRes) ? qRes : []);
      setAppeals(Array.isArray(aRes) ? aRes : []);
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    if (user?.role === "verifier") loadAll();
  }, [user?.id]);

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
        403 Restricted: District Officer Verification Console is strictly isolated to pre-provisioned UP District Officers.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-white flex items-center gap-2">
            <Shield className="w-6 h-6 text-emerald-400" />
            UP District Officer Verification Console
          </h2>
          <p className="text-xs text-slate-400">
            Officer: <strong>{user.full_name}</strong> • Assigned District: <strong className="text-amber-300">{user.district_id}</strong> • Strictly Login-Only Portal
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleVerifyLedger}
            className="px-4 py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-200 text-xs font-bold flex items-center gap-1.5"
          >
            <ShieldCheck className="w-4 h-4" /> Verify Hash-Chain Ledger
          </button>
          <button
            type="button"
            onClick={handleCheckpoint}
            className="px-4 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-xs font-bold flex items-center gap-1.5"
          >
            <Lock className="w-4 h-4" /> Create Checkpoint
          </button>
        </div>
      </div>

      {error && <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200">{error}</div>}
      {statusMsg && <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-xs text-emerald-200">{statusMsg}</div>}

      {auditResult && (
        <div className="glass-card rounded-2xl p-4 border-emerald-500/40 text-xs space-y-1">
          <div className="font-bold text-emerald-300">
            Tamper-Evident Audit Chain Status: {auditResult.status === "intact" ? "100% INTACT (ZERO TAMPERING)" : `ALERT: ${String(auditResult.status || "BROKEN").toUpperCase()}`}
          </div>
          <div className="text-slate-300">
            Verified Events: <strong>{auditResult.checked_events}</strong> • Latest Seq: <strong>{auditResult.latest_seq_no ?? auditResult.last_seq_no ?? 0}</strong>
          </div>
        </div>
      )}

      {/* Pending Batch Queue */}
      <div className="glass-card rounded-2xl p-5 space-y-4">
        <h3 className="text-lg font-bold text-white">Pending Batch Verification Queue ({queue.length})</h3>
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

      {/* Help Center Blocked-Device Unblock Appeals Queue */}
      <div className="glass-card rounded-2xl p-5 space-y-4 border-amber-500/30">
        <h3 className="text-lg font-bold text-white flex items-center gap-2">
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
                    <span>{a.full_name} ({a.email})</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-amber-300">
                      {a.device_tag}
                    </span>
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
                        a.status === "approved"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-rose-500/20 text-rose-300"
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
    </div>
  );
}
