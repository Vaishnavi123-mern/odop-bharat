import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowUp,
  BadgeIndianRupee,
  Ban,
  BarChart3,
  Bell,
  CheckCircle2,
  ChevronRight,
  Clock,
  CreditCard,
  FileText,
  Landmark,
  LifeBuoy,
  Lock,
  MessageSquare,
  PieChart,
  QrCode,
  Radio,
  RefreshCw,
  Search,
  Send,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  Users,
  Volume2,
  VolumeX,
  X,
  XCircle,
  Zap,
} from "lucide-react";
import { api } from "../api/client";
import { formatInr, sanitizeTextInput } from "../utils/security";
import "./officer-console.css";

const TABS = [
  { id: "batches", label: "GI Batches & QR", icon: QrCode },
  { id: "escrow", label: "Escrow & DBT Payouts", icon: FileText },
  { id: "disputes", label: "Disputes & Refunds", icon: MessageSquare },
  { id: "support", label: "Support & Notices", icon: Bell },
  { id: "appeals", label: "Device Appeals & Audit", icon: PieChart },
  { id: "sentinel", label: "AI Security Sentinel", icon: Radio },
];

/* ---------- Crisp Inline SVG Graphics (Zero Extra Network/Bundle Bloat) ---------- */

function OfficerHeroShieldSvg() {
  return (
    <svg
      viewBox="0 0 72 80"
      className="w-12 h-14 sm:w-14 sm:h-16 shrink-0 odop-off-shield-glow"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="offShieldGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="55%" stopColor="#2563eb" />
          <stop offset="100%" stopColor="#1e3a8a" />
        </linearGradient>
        <linearGradient id="offShieldRim" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#e0f2fe" />
          <stop offset="100%" stopColor="#38bdf8" />
        </linearGradient>
      </defs>
      <path
        d="M36 4 L64 15 V38 C64 56 51.5 69.5 36 76 C20.5 69.5 8 56 8 38 V15 Z"
        fill="url(#offShieldGrad)"
        stroke="url(#offShieldRim)"
        strokeWidth="3"
      />
      <path
        d="M36 11 L57 19.5 V37.5 C57 51.8 47.4 62.6 36 68 C24.6 62.6 15 51.8 15 37.5 V19.5 Z"
        fill="rgba(4, 18, 52, 0.48)"
        stroke="rgba(186, 230, 253, 0.55)"
        strokeWidth="1.2"
      />
      {/* Subtle Chakra / Heritage Wheel */}
      <circle cx="36" cy="39" r="11" fill="none" stroke="#bae6fd" strokeWidth="1.8" />
      <circle cx="36" cy="39" r="2.8" fill="#e0f2fe" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
        <line
          key={deg}
          x1="36"
          y1="39"
          x2={36 + 10.5 * Math.cos((deg * Math.PI) / 180)}
          y2={39 + 10.5 * Math.sin((deg * Math.PI) / 180)}
          stroke="#bae6fd"
          strokeWidth="1.35"
        />
      ))}
    </svg>
  );
}

function VocalForLocalBadgeSvg() {
  return (
    <div className="hidden md:flex flex-col items-end select-none pointer-events-none">
      <span
        className="text-xl lg:text-2xl font-bold tracking-wide text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]"
        style={{ fontFamily: 'Georgia, "Times New Roman", serif', fontStyle: "italic" }}
      >
        Vocal for Local
      </span>
      <svg viewBox="0 0 180 28" className="w-36 lg:w-44 h-6 -mt-1" aria-hidden="true">
        <path d="M10 22 Q95 2 174 8" fill="none" stroke="#f97316" strokeWidth="4.2" strokeLinecap="round" />
        <path d="M18 24 Q100 7 172 13" fill="none" stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M26 26 Q105 12 170 18" fill="none" stroke="#22c55e" strokeWidth="3.8" strokeLinecap="round" />
      </svg>
    </div>
  );
}

function UPMiniMapSvg() {
  return (
    <svg
      viewBox="0 0 120 96"
      className="w-12 h-10 odop-off-up-map shrink-0"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="upMapGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#60a5fa" />
          <stop offset="55%" stopColor="#2563eb" />
          <stop offset="100%" stopColor="#0ea5e9" />
        </linearGradient>
      </defs>
      <path
        d="M22 10 L36 14 L48 26 L66 32 L85 40 L103 45 L112 56 L105 68 L94 70 L90 84 L79 86 L74 75 L58 76 L49 85 L39 78 L42 66 L26 62 L18 52 L11 36 L14 20 Z"
        fill="url(#upMapGrad)"
        stroke="#bae6fd"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="56" cy="52" r="3.2" fill="#fde047" />
    </svg>
  );
}

function QueueClipboardGraphicSvg() {
  return (
    <svg
      viewBox="0 0 110 100"
      className="w-20 h-20 sm:w-24 sm:h-24 shrink-0 drop-shadow-[0_0_20px_rgba(56,189,248,0.45)]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="clipBody" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f8fafc" />
          <stop offset="100%" stopColor="#cbd5e1" />
        </linearGradient>
        <linearGradient id="clipAccent" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#2563eb" />
        </linearGradient>
        <linearGradient id="clipCheck" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#34d399" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
      </defs>
      <rect x="16" y="14" width="60" height="72" rx="10" fill="url(#clipBody)" stroke="#93c5fd" strokeWidth="2.5" />
      <rect x="33" y="8" width="26" height="12" rx="5" fill="url(#clipAccent)" stroke="#e0f2fe" strokeWidth="1.5" />
      {[32, 48, 64].map((y) => (
        <g key={y}>
          <rect x="24" y={y - 5} width="10" height="10" rx="2.5" fill="#2563eb" />
          <path d={`M26.5 ${y} L28.5 ${y + 2} L32 ${y - 2}`} fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="40" y={y - 2.5} width="26" height="5" rx="2.5" fill="#64748b" opacity="0.65" />
        </g>
      ))}
      <circle cx="80" cy="70" r="19" fill="url(#clipCheck)" stroke="#a7f3d0" strokeWidth="2.5" />
      <path d="M71.5 70.5 L77.5 76.5 L89 64.5" fill="none" stroke="#ffffff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function RevokeShieldGraphicSvg() {
  return (
    <svg
      viewBox="0 0 100 108"
      className="w-20 h-[88px] sm:w-24 sm:h-24 shrink-0 drop-shadow-[0_0_24px_rgba(56,189,248,0.45)]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="revShieldGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1e3a8a" />
          <stop offset="55%" stopColor="#0f172a" />
          <stop offset="100%" stopColor="#1d4ed8" />
        </linearGradient>
        <linearGradient id="revShieldEdge" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#7dd3fc" />
          <stop offset="100%" stopColor="#3b82f6" />
        </linearGradient>
      </defs>
      <ellipse cx="50" cy="96" rx="34" ry="6" fill="rgba(56, 189, 248, 0.28)" />
      <path
        d="M50 8 L86 22 V50 C86 72 70 88 50 96 C30 88 14 72 14 50 V22 Z"
        fill="url(#revShieldGrad)"
        stroke="url(#revShieldEdge)"
        strokeWidth="3.2"
      />
      <path
        d="M50 17 L77 27.5 V49.5 C77 66.5 64.5 79 50 85.5 C35.5 79 23 66.5 23 49.5 V27.5 Z"
        fill="rgba(3, 12, 34, 0.72)"
        stroke="rgba(125, 211, 252, 0.45)"
        strokeWidth="1.2"
      />
      <path
        d="M38 40 L62 64 M62 40 L38 64"
        stroke="#ef4444"
        strokeWidth="7"
        strokeLinecap="round"
        style={{ filter: "drop-shadow(0 0 10px rgba(239,68,68,0.85))" }}
      />
    </svg>
  );
}

function AmbientWaveBackdrop() {
  return (
    <svg
      viewBox="0 0 1200 180"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-x-0 bottom-0 w-full h-28 opacity-30"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="offWaveStroke" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="rgba(56,189,248,0)" />
          <stop offset="50%" stopColor="rgba(56,189,248,0.85)" />
          <stop offset="100%" stopColor="rgba(37,99,235,0)" />
        </linearGradient>
      </defs>
      <path
        d="M0 135 C220 90, 420 175, 680 120 C910 72, 1060 115, 1200 88"
        fill="none"
        stroke="url(#offWaveStroke)"
        strokeWidth="2.2"
      />
      <path
        d="M0 158 C260 118, 480 185, 760 135 C980 96, 1090 132, 1200 112"
        fill="none"
        stroke="url(#offWaveStroke)"
        strokeWidth="1.4"
        opacity="0.65"
      />
    </svg>
  );
}

/* ---------- Main Officer Console Component ---------- */

export default function OfficerConsolePanel({ user, activeSection, onSectionChange, onCountsChange }) {
  const [internalActiveTab, setInternalActiveTab] = useState("batches");
  const activeTab = activeSection || internalActiveTab;
  const setActiveTab = useCallback(
    (nextTab) => {
      if (onSectionChange) onSectionChange(nextTab);
      else setInternalActiveTab(nextTab);
    },
    [onSectionChange]
  );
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
  const [pendingConfirm, setPendingConfirm] = useState(null);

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

  // Phase 5: Universal Lookup, Team Workload, Voice Alert & 24/7 Security Sentinel
  const [lookupQuery, setLookupQuery] = useState("");
  const [lookupResult, setLookupResult] = useState(null);
  const [lookupBusy, setLookupBusy] = useState(false);
  const [ticketScope, setTicketScope] = useState("all");
  const [workload, setWorkload] = useState(null);
  const [sentinelData, setSentinelData] = useState({
    open_high_critical_count: 0,
    contained_count: 0,
    auto_shield_enabled: false,
    incidents: [],
  });
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [voiceLang, setVoiceLang] = useState("hi-IN");
  const seenIncidentIdsRef = useRef(new Set());

  const speakAlert = useCallback(
    (text, langOverride) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(String(text || "").slice(0, 260));
        utter.lang = langOverride || voiceLang;
        utter.rate = 1.0;
        window.speechSynthesis.speak(utter);
      } catch {
        // Ignore browser speech synthesis errors cleanly
      }
    },
    [voiceLang]
  );

  const toggleVoiceAlerts = () => {
    const next = !voiceEnabled;
    setVoiceEnabled(next);
    if (next) {
      speakAlert(
        voiceLang === "hi-IN"
          ? "ODOP Bharat AI Security Sentinel voice alert active ho gaya hai."
          : "ODOP Bharat AI Security Sentinel voice alerts are now active.",
        voiceLang
      );
    } else if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // no-op
      }
    }
  };

  const loadAll = useCallback(async () => {
    setBusy(true);
    try {
      const [qRes, aRes, sRes, eRes, tRes, nRes, wRes, secRes] = await Promise.allSettled([
        api.listVerifierQueue(),
        api.listDeviceAppeals(),
        api.getOfficerGovernanceSummary(),
        api.listOfficerEscrowQueue(),
        api.listSupportTickets(ticketScope),
        api.listDistrictNotices(),
        api.getOfficerTeamWorkload(),
        api.listSecurityIncidents(),
      ]);
      if (qRes.status === "fulfilled" && Array.isArray(qRes.value)) setQueue(qRes.value);
      if (aRes.status === "fulfilled" && Array.isArray(aRes.value)) setAppeals(aRes.value);
      if (sRes.status === "fulfilled" && sRes.value) setSummary(sRes.value);
      if (eRes.status === "fulfilled" && Array.isArray(eRes.value)) setEscrowQueue(eRes.value);
      if (tRes.status === "fulfilled" && Array.isArray(tRes.value)) setTickets(tRes.value);
      if (nRes.status === "fulfilled" && Array.isArray(nRes.value)) setNotices(nRes.value);
      if (wRes.status === "fulfilled" && wRes.value) setWorkload(wRes.value);
      if (secRes.status === "fulfilled" && secRes.value) {
        setSentinelData(secRes.value);
        for (const inc of secRes.value.incidents || []) {
          seenIncidentIdsRef.current.add(inc.incident_id);
        }
      }

      const failed = [qRes, aRes, sRes, eRes, tRes, nRes, wRes, secRes].filter((r) => r.status === "rejected");
      if (failed.length > 0) {
        const firstReason = failed[0]?.reason?.message || "Some district governance feeds failed to refresh.";
        setError(`${failed.length} feed(s) could not refresh: ${firstReason}`);
      } else {
        setError("");
      }
    } catch (err) {
      setError(err?.message || "Failed to load officer governance data.");
    } finally {
      setBusy(false);
    }
  }, [ticketScope]);

  useEffect(() => {
    if (user?.role === "verifier") loadAll();
  }, [user?.id, user?.role, loadAll]);

  useEffect(() => {
    if (!pendingConfirm) return;
    const onKey = (e) => {
      if (e.key === "Escape" && !busy) setPendingConfirm(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pendingConfirm, busy]);

  // Visibility-aware 18-second Sentinel polling (Atlas M0 friendly + Hindi/EN Voice Alert)
  useEffect(() => {
    if (user?.role !== "verifier") return undefined;
    const pollSentinel = async () => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      try {
        const res = await api.listSecurityIncidents();
        if (!res) return;
        setSentinelData(res);
        const freshHigh = (res.incidents || []).filter(
          (i) => i.status === "open" && (i.severity === "HIGH" || i.severity === "CRITICAL") && !seenIncidentIdsRef.current.has(i.incident_id)
        );
        for (const inc of res.incidents || []) {
          seenIncidentIdsRef.current.add(inc.incident_id);
        }
        if (freshHigh.length > 0 && voiceEnabled) {
          const first = freshHigh[0];
          const msg =
            voiceLang === "hi-IN"
              ? `Alert! ${user?.district_id || "district"} mein ${first.attack_type.replaceAll("_", " ")} detect hua hai. Kya main security lock laga doon?`
              : `Security Alert! ${first.attack_type.replaceAll("_", " ")} detected in ${user?.district_id || "your district"}. Permission requested to contain and lock.`;
          speakAlert(msg);
        }
      } catch {
        // Silent background poll failure
      }
    };
    const timer = window.setInterval(pollSentinel, 18000);
    return () => {
      window.clearInterval(timer);
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, [user?.role, user?.district_id, voiceEnabled, voiceLang, speakAlert]);

  const handleUniversalLookup = async (e) => {
    e.preventDefault();
    const q = sanitizeTextInput(lookupQuery, 80);
    if (q.length < 2) {
      setError("Enter at least 2 characters (Order ID, Ticket ID, Email, or Artisan Name).");
      return;
    }
    setLookupBusy(true);
    setError("");
    try {
      const res = await api.officerLookup(q);
      setLookupResult(res);
    } catch (err) {
      setError(err?.message || "Universal lookup failed.");
    } finally {
      setLookupBusy(false);
    }
  };

  const handleToggleAvailability = async () => {
    const current = workload?.my_availability_status || "available";
    const next = current === "available" ? "on_leave" : "available";
    setBusy(true);
    setError("");
    setStatusMsg("");
    try {
      const res = await api.updateOfficerAvailability({ availability_status: next });
      setStatusMsg(
        next === "on_leave"
          ? `Status set to On Leave (${res.reassigned_tickets || 0} open ticket(s) auto-reassigned to active district officers).`
          : "Status set to Available — you are now active in the district Round-Robin queue."
      );
      await loadAll();
    } catch (err) {
      setError(err?.message || "Failed to update availability.");
    } finally {
      setBusy(false);
    }
  };

  const handleToggleAutoShield = async () => {
    const next = !(workload?.my_auto_shield_enabled ?? sentinelData?.auto_shield_enabled);
    setBusy(true);
    setError("");
    setStatusMsg("");
    try {
      await api.updateOfficerAvailability({ auto_shield_enabled: next });
      setStatusMsg(next ? "AI Auto-Shield Mode enabled for your district console." : "AI Auto-Shield Mode switched to Manual Permission mode.");
      await loadAll();
    } catch (err) {
      setError(err?.message || "Failed to update Auto-Shield mode.");
    } finally {
      setBusy(false);
    }
  };

  const handleContainIncident = async (incidentId) => {
    setBusy(true);
    setError("");
    setStatusMsg("");
    try {
      const res = await api.containSecurityIncident(incidentId, {
        officer_remarks: "Verified threat via AI Security Sentinel; 4-lock containment granted by District Officer.",
      });
      setStatusMsg(`Threat ${incidentId} Contained: ${(res.containment_actions || []).join(" • ")}`);
      await loadAll();
    } catch (err) {
      setError(err?.message || "Containment failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleContainAllThreats = async () => {
    setBusy(true);
    setError("");
    setStatusMsg("");
    try {
      const res = await api.containAllSecurityIncidents();
      setStatusMsg(
        `Auto-Fix Complete: ${res.contained_count || 0} active threat(s) contained${
          res.skipped_self_lockout_guard ? ` (${res.skipped_self_lockout_guard} skipped by Self-Lockout Guard)` : ""
        }.`
      );
      await loadAll();
    } catch (err) {
      setError(err?.message || "Batch containment failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleSimulateDemoThreat = async () => {
    setBusy(true);
    setError("");
    setStatusMsg("");
    try {
      const res = await api.simulateDemoThreat();
      setStatusMsg(res.message || "Demo threat triggered in AI Security Sentinel.");
      if (voiceEnabled) {
        speakAlert(
          voiceLang === "hi-IN"
            ? `Alert! ${user?.district_id || "UP-KNP"} mein unauthorized bank hijack bot attack detect hua hai. Kya main 4-lock security laga doon?`
            : `Critical Alert! Unauthorized bank hijack bot attack detected in ${user?.district_id || "UP-KNP"}. Grant permission to execute 4-lock containment.`
        );
      }
      await loadAll();
    } catch (err) {
      setError(err?.message || "Demo simulation is unavailable in strict live mode.");
    } finally {
      setBusy(false);
    }
  };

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
      setError(err?.message || "Request failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const executeRevokePassport = async (pid, reason) => {
    setBusy(true);
    setError("");
    setStatusMsg("");
    try {
      await api.revokePassport(pid, reason);
      setRevokePassportId("");
      setRevokeReason("");
      setStatusMsg(`QR Passport ${pid} revoked immediately and logged in SHA-256 audit ledger.`);
      await loadAll();
    } catch (err) {
      setError(err?.message || "Failed to revoke QR passport.");
    } finally {
      setBusy(false);
    }
  };

  const handleRevokePassport = (e) => {
    e.preventDefault();
    const pid = sanitizeTextInput(revokePassportId, 64);
    const reason = sanitizeTextInput(revokeReason, 240);
    if (!pid || reason.length < 8) {
      setError("Enter a valid Passport ID and revocation reason (min 8 chars).");
      return;
    }
    setPendingConfirm({
      title: "Confirm Permanent QR Passport Revocation",
      detail: `Passport ${pid} will be marked REVOKED in the cryptographic provenance registry. Reason: "${reason}"`,
      confirmLabel: "Confirm Revoke",
      tone: "danger",
      onConfirm: () => executeRevokePassport(pid, reason),
    });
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
      setError(err?.message || "Request failed. Please try again.");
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
      setError(err?.message || "Request failed. Please try again.");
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
      setError(err?.message || "Request failed. Please try again.");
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
      setError(err?.message || "Request failed. Please try again.");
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
      setStatusMsg(`Official Sarkari Notice published for ${(user?.district_id || "—")} artisans.`);
      await loadAll();
    } catch (err) {
      setError(err?.message || "Request failed. Please try again.");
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
      setError(err?.message || "Request failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyLedger = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await api.verifyAuditChain();
      setAuditResult(res);
    } catch (err) {
      setError(err?.message || "Failed to verify tamper-evident audit chain.");
    } finally {
      setBusy(false);
    }
  };

  const handleCheckpoint = async () => {
    setBusy(true);
    setError("");
    setStatusMsg("");
    try {
      const res = await api.createAuditCheckpoint();
      setStatusMsg(`Signed Audit Checkpoint Created up to seq #${res?.up_to_seq_no || "latest"}.`);
    } catch (err) {
      setError(err?.message || "Failed to create signed audit checkpoint.");
    } finally {
      setBusy(false);
    }
  };

  const disputeOrders = escrowQueue.filter((o) => o.escrow_status === "disputed");
  const eligibleEscrowCount = escrowQueue.filter((o) => o.escrow_status === "eligible_for_payout").length;
  const openTicketsCount =
    summary?.open_tickets_count ?? tickets.filter((t) => t.status !== "resolved").length;
  const pendingAppealsCount = appeals.filter((a) => a.status === "pending_officer_review").length;
  const openSentinelCount = sentinelData?.open_high_critical_count || 0;

  useEffect(() => {
    if (!onCountsChange) return;
    onCountsChange({
      batches: queue.length,
      escrow: eligibleEscrowCount,
      disputes: disputeOrders.length,
      support: openTicketsCount,
      appeals: pendingAppealsCount,
      sentinel: openSentinelCount,
    });
  }, [
    onCountsChange,
    queue.length,
    eligibleEscrowCount,
    disputeOrders.length,
    openTicketsCount,
    pendingAppealsCount,
    openSentinelCount,
  ]);

  if (user?.role !== "verifier") {
    return (
      <div className="odop-off-panel p-8 text-center text-sm text-rose-300">
        403 Restricted: District Officer Governance Console is strictly isolated to pre-provisioned UP District Officers.
      </div>
    );
  }

  const tabCounts = {
    batches: queue.length,
    escrow: eligibleEscrowCount,
    disputes: disputeOrders.length,
    support: openTicketsCount,
    appeals: pendingAppealsCount,
    sentinel: openSentinelCount,
  };

  return (
    <div className="odop-off-shell space-y-4">
      {/* 1. UP GOVERNMENT HERITAGE HERO HEADER */}
      <div className="odop-off-hero">
        <div className="odop-off-hero-bg" aria-hidden="true" />
        <div className="odop-off-hero-vignette" aria-hidden="true" />

        <div className="relative z-10 flex flex-col gap-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
              <OfficerHeroShieldSvg />
              <div className="min-w-0">
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]">
                  UP District DIC Officer
                </h2>
                <div className="text-xl sm:text-2xl font-extrabold tracking-tight leading-tight text-sky-300 drop-shadow-[0_2px_12px_rgba(56,189,248,0.45)]">
                  Governance Console
                </div>
              </div>
            </div>

            <VocalForLocalBadgeSvg />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs sm:text-[13px] text-slate-200/90 drop-shadow">
              Officer: <strong className="text-white">{(user?.full_name || "Officer")}</strong>{" "}
              <span className="text-sky-400/70 mx-1">•</span>
              Jurisdiction: <strong className="text-amber-300">{(user?.district_id || "—")}</strong>{" "}
              <span className="text-sky-400/70 mx-1">•</span>
              <span className="text-sky-100/85">Zero-Trust District-Scoped Portal</span>
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={loadAll}
                className="odop-off-btn-refresh disabled:opacity-50 px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Refresh
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleVerifyLedger}
                className="odop-off-btn-verify disabled:opacity-50 px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5"
              >
                <ShieldCheck className="w-4 h-4" /> Verify Hash-Chain
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleCheckpoint}
                className="odop-off-btn-checkpoint disabled:opacity-50 px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5"
              >
                <Lock className="w-3.5 h-3.5" /> Checkpoint
              </button>
              <button
                type="button"
                onClick={toggleVoiceAlerts}
                className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border ${
                  voiceEnabled
                    ? "bg-emerald-500/25 border-emerald-400/60 text-emerald-100"
                    : "bg-slate-900/75 border-sky-400/35 text-slate-200 hover:bg-slate-800"
                }`}
              >
                {voiceEnabled ? <Volume2 className="w-3.5 h-3.5 text-emerald-300" /> : <VolumeX className="w-3.5 h-3.5 text-slate-400" />}
                Voice {voiceEnabled ? "ON" : "OFF"}
              </button>
              <button
                type="button"
                onClick={() => setVoiceLang((l) => (l === "hi-IN" ? "en-IN" : "hi-IN"))}
                className="px-2.5 py-2 rounded-xl bg-slate-900/75 border border-sky-400/35 text-sky-200 hover:bg-slate-800 text-[11px] font-extrabold"
                title="Switch Voice Alert Language (Hindi / English)"
              >
                {voiceLang === "hi-IN" ? "HI" : "EN"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleToggleAvailability}
                className={`px-3 py-2 rounded-xl text-xs font-bold border disabled:opacity-50 ${
                  (workload?.my_availability_status || "available") === "on_leave"
                    ? "bg-amber-500/25 border-amber-400/60 text-amber-200"
                    : "bg-cyan-500/20 border-cyan-400/50 text-cyan-100"
                }`}
              >
                {(workload?.my_availability_status || "available") === "on_leave" ? "On Leave" : "Available"}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 2. DISTRICT KPI SUMMARY BAR (4 COLOR-CODED GLASS CARDS) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* KPI 1: DISTRICT GMV (BLUE) */}
        <div className="odop-off-kpi odop-off-kpi-blue">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-full bg-blue-500/30 border border-sky-300/60 flex items-center justify-center shrink-0 shadow-[0_0_14px_rgba(56,189,248,0.5)]">
              <BarChart3 className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-100/85">
                District GMV ({(user?.district_id || "—")})
              </div>
              <div className="text-2xl font-extrabold text-white mt-0.5 tracking-tight">
                {formatInr(summary?.district_gmv_inr || 0)}
              </div>
              <div className="text-xs font-semibold text-emerald-300 mt-1 flex items-center gap-1">
                <ArrowUp className="w-3.5 h-3.5" />
                {summary?.total_district_orders || 0} district orders
              </div>
            </div>
          </div>
          <svg
            viewBox="0 0 48 48"
            className="pointer-events-none absolute right-3 bottom-2 w-11 h-11 text-sky-300/20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path d="M12 16h24l2 24H10l2-24Z" />
            <path d="M18 16a6 6 0 0 1 12 0" />
          </svg>
        </div>

        {/* KPI 2: GOVT GST LEDGER 5% (PURPLE) */}
        <div className="odop-off-kpi odop-off-kpi-purple">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-full bg-violet-500/35 border border-violet-300/65 flex items-center justify-center shrink-0 shadow-[0_0_14px_rgba(167,139,250,0.5)]">
              <Landmark className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-violet-100/85">
                Govt GST Ledger (5%)
              </div>
              <div className="text-2xl font-extrabold text-white mt-0.5 tracking-tight">
                {formatInr(summary?.gst_ledger_inr || 0)}
              </div>
              <div className="text-xs font-medium text-violet-200/90 mt-1">
                CGST 2.5% + SGST 2.5%
              </div>
            </div>
          </div>
          <svg
            viewBox="0 0 48 48"
            className="pointer-events-none absolute right-3 bottom-2 w-11 h-11 text-violet-300/20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path d="M12 8h18l8 8v24H12V8Z" />
            <path d="M18 22h12M18 29h12M18 35h8" />
          </svg>
        </div>

        {/* KPI 3: GOVT ESCROW HELD (EMERALD — Ready for DBT typo fixed) */}
        <div className="odop-off-kpi odop-off-kpi-emerald">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-full bg-emerald-500/35 border border-emerald-300/65 flex items-center justify-center shrink-0 shadow-[0_0_14px_rgba(52,211,153,0.5)]">
              <CheckCircle2 className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-100/85">
                Govt Escrow Held
              </div>
              <div className="text-2xl font-extrabold text-amber-300 mt-0.5 tracking-tight">
                {formatInr((summary?.escrow_held_inr || 0) + (summary?.ready_for_dbt_inr || 0))}
              </div>
              <div className="mt-1.5">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-400/50 text-[11px] font-bold text-emerald-100">
                  Ready for DBT: {formatInr(summary?.ready_for_dbt_inr || 0)}
                </span>
              </div>
            </div>
          </div>
          <svg
            viewBox="0 0 48 48"
            className="pointer-events-none absolute right-3 bottom-2 w-11 h-11 text-emerald-300/20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <circle cx="28" cy="18" r="8" />
            <path d="M10 34c4-3 10-3 16 0l10-4c2-1 4 1 2 3l-11 7H10v-6Z" />
          </svg>
        </div>

        {/* KPI 4: 0% COMM. DBT SETTLED (CYAN) */}
        <div className="odop-off-kpi odop-off-kpi-cyan">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-full bg-cyan-500/35 border border-cyan-300/65 flex items-center justify-center shrink-0 shadow-[0_0_14px_rgba(34,211,238,0.5)]">
              <BadgeIndianRupee className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-cyan-100/85">
                0% Comm. DBT Settled
              </div>
              <div className="text-2xl font-extrabold text-white mt-0.5 tracking-tight">
                {formatInr(summary?.dbt_settled_inr || 0)}
              </div>
              <div className="text-xs font-medium text-cyan-100/85 mt-1">
                Disputes: <strong className="text-white">{summary?.open_disputes_count || 0}</strong> • Tickets:{" "}
                <strong className="text-white">{summary?.open_tickets_count || 0}</strong>
              </div>
            </div>
          </div>
          <svg
            viewBox="0 0 48 48"
            className="pointer-events-none absolute right-3 bottom-2 w-12 h-11 text-cyan-300/20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path d="M8 25l8-8 8 6 8-6 8 8-12 11-4-3-4 3L8 25Z" />
          </svg>
        </div>
      </div>

      {/* 2B. LIVE SENTINEL CRITICAL THREAT BANNER */}
      {(sentinelData?.open_high_critical_count || 0) > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-rose-950/75 border border-rose-400/70 text-xs text-rose-100 shadow-[0_0_24px_rgba(244,63,94,0.35)]">
          <div className="flex items-center gap-2.5">
            <Radio className="w-4 h-4 text-rose-300 animate-pulse shrink-0" />
            <span>
              <strong>AI Security Sentinel Alert:</strong> {sentinelData.open_high_critical_count} active HIGH/CRITICAL
              threat(s) detected in {user?.district_id || "your district"}. Permission requested to execute 4-Lock Containment.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("sentinel")}
              className="px-3 py-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 border border-rose-300/40 text-rose-100 font-bold"
            >
              Inspect Threats
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                setPendingConfirm({
                  title: "Grant Permission: Auto-Fix All Active Threats",
                  detail: `Execute 4-Lock Containment (Force-Logout JWT + Device Block + Bank Payout Freeze + SHA-256 Audit Seal) on ${sentinelData.open_high_critical_count} open threat(s)? Self-Lockout Guard keeps your Officer account & laptop 100% safe.`,
                  confirmLabel: "Grant Permission & Lock",
                  tone: "danger",
                  onConfirm: handleContainAllThreats,
                })
              }
              className="odop-off-revoke-cta px-3.5 py-1.5 rounded-lg disabled:opacity-50 font-extrabold flex items-center gap-1.5"
            >
              <Zap className="w-3.5 h-3.5" /> Auto-Fix All Threats
            </button>
          </div>
        </div>
      )}

      {/* 2C. AMAZON/FLIPKART-STYLE UNIVERSAL 1-SECOND X-RAY CASE LOOKUP */}
      <div className="odop-off-panel p-4 space-y-3">
        <form onSubmit={handleUniversalLookup} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1 flex items-center">
            <Search className="w-4 h-4 text-sky-300/80 absolute left-3.5 pointer-events-none" />
            <input
              type="text"
              value={lookupQuery}
              onChange={(e) => setLookupQuery(e.target.value)}
              maxLength={80}
              placeholder="1-Second Case X-Ray Lookup: Enter Order ID (ORD-...), Ticket ID, Email, Phone, or Artisan Name..."
              className="odop-off-input w-full pl-10 pr-3.5 py-2.5 rounded-xl text-xs"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={lookupBusy}
              className="px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 shadow-[0_0_16px_rgba(56,189,248,0.4)]"
            >
              <Search className="w-3.5 h-3.5" /> {lookupBusy ? "Searching..." : "X-Ray Lookup"}
            </button>
            {lookupResult && (
              <button
                type="button"
                onClick={() => {
                  setLookupResult(null);
                  setLookupQuery("");
                }}
                className="px-3 py-2.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-bold"
              >
                Clear
              </button>
            )}
          </div>
        </form>

        {lookupResult && (
          <div className="space-y-2.5 pt-2 border-t border-sky-400/20">
            <div className="text-xs font-bold text-sky-200">
              Lookup Results for &ldquo;{lookupResult.query}&rdquo; in {lookupResult.district_id}:{" "}
              <span className="text-amber-300">{lookupResult.total_matches} match(es)</span>
            </div>
            {lookupResult.total_matches === 0 ? (
              <p className="text-xs text-slate-300">No matching orders, artisans, tickets, or incidents found in your district.</p>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                {(lookupResult.orders || []).map((o) => (
                  <div key={o.order_id} className="odop-off-item-card p-3 space-y-1.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-white">
                        {o.product_title} <span className="font-mono text-cyan-300">({o.order_id})</span>
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/45 text-amber-200 text-[10px] font-extrabold">
                        {o.diagnostic_stage}
                      </span>
                    </div>
                    <div className="text-slate-300">
                      Buyer: <strong className="text-white">{o.buyer_name}</strong> • Artisan:{" "}
                      <strong className="text-white">{o.artisan_name}</strong> • Total: {formatInr(o.grand_total_inr)}
                    </div>
                    <div className="text-emerald-200 bg-emerald-950/50 border border-emerald-400/30 rounded-lg px-2.5 py-1.5">
                      <strong>Diagnostic:</strong> {o.diagnostic_reason}
                    </div>
                  </div>
                ))}
                {(lookupResult.artisans || []).map((a) => (
                  <div key={a.artisan_id} className="odop-off-item-card p-3 space-y-1 text-xs">
                    <div className="font-bold text-white">
                      Artisan: {a.display_name} ({a.craft_type || "ODOP"})
                    </div>
                    <div className="text-slate-300">
                      Bank: {a.bank_linked ? `${a.account_masked} (${a.ifsc_code})` : "Not linked"} • KYC:{" "}
                      <strong className={a.bank_kyc_verified ? "text-emerald-300" : "text-amber-300"}>
                        {a.payout_frozen ? "FROZEN BY SENTINEL" : a.bank_kyc_verified ? "VERIFIED" : "PENDING"}
                      </strong>
                    </div>
                  </div>
                ))}
                {(lookupResult.tickets || []).map((t) => (
                  <div key={t.ticket_id} className="odop-off-item-card p-3 space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-white">{t.subject}</span>
                      <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 text-[10px] font-bold uppercase">
                        {t.requester_role}
                      </span>
                    </div>
                    <div className="text-slate-300">
                      {t.requester_name} • {t.ticket_id} • Assigned: {t.assigned_officer_name || "District Pool"}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 3. DEDICATED AUDIT CHAIN & STATUS / ERROR ALERT SLOT */}
      {(error || statusMsg || auditResult) && (
        <div className="space-y-2.5">
          {error && (
            <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-rose-500/15 border border-rose-400/50 text-xs text-rose-100 shadow-[0_0_18px_rgba(244,63,94,0.2)]">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={() => setError("")}
                className="p-1 rounded-lg hover:bg-rose-500/20 text-rose-200"
                aria-label="Dismiss error"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {statusMsg && (
            <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-emerald-500/15 border border-emerald-400/50 text-xs text-emerald-100 shadow-[0_0_18px_rgba(16,185,129,0.22)]">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                <span>{statusMsg}</span>
              </div>
              <button
                type="button"
                onClick={() => setStatusMsg("")}
                className="p-1 rounded-lg hover:bg-emerald-500/20 text-emerald-200"
                aria-label="Dismiss status message"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {auditResult && (
            <div
              className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 rounded-2xl border text-xs backdrop-blur-md ${
                auditResult.status === "intact"
                  ? "bg-emerald-950/55 border-emerald-400/55 shadow-[0_0_22px_rgba(16,185,129,0.24)]"
                  : "bg-rose-950/60 border-rose-400/60 shadow-[0_0_22px_rgba(244,63,94,0.28)]"
              }`}
            >
              <div className="space-y-1">
                <div
                  className={`font-bold flex items-center gap-2 ${
                    auditResult.status === "intact" ? "text-emerald-300" : "text-rose-300"
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  Tamper-Evident Audit Chain Status:{" "}
                  {auditResult.status === "intact"
                    ? "100% INTACT (ZERO TAMPERING)"
                    : `ALERT: ${String(auditResult.status || "BROKEN").toUpperCase()}`}
                </div>
                <div className="text-slate-200">
                  Verified Events: <strong>{auditResult.checked_events}</strong> • Latest Seq:{" "}
                  <strong>{auditResult.latest_seq_no ?? auditResult.last_seq_no ?? 0}</strong>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAuditResult(null)}
                className="px-2.5 py-1 rounded-lg bg-slate-900/70 hover:bg-slate-800 border border-slate-700 text-[11px] text-slate-300"
              >
                Dismiss
              </button>
            </div>
          )}
        </div>
      )}

      {/* 4. NAVIGATION TABS BAR (Hidden when controlled by Officer Top Navbar) */}
      {!activeSection && (
        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            {TABS.map((t) => {
              const Icon = t.icon;
              const isActive = activeTab === t.id;
              const count = tabCounts[t.id] || 0;

              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`px-4 py-2.5 rounded-2xl text-xs sm:text-[13px] font-bold flex items-center gap-2 ${
                    isActive ? "odop-off-tab-active" : "odop-off-tab"
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? "text-slate-950" : "text-sky-300"
                    }`}
                  />
                  <span>{t.label}</span>
                  {count > 0 && (
                    <span
                      className={`ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-extrabold leading-none ${
                        isActive
                          ? "bg-slate-950 text-amber-300"
                          : t.id === "disputes" || t.id === "sentinel"
                          ? "bg-rose-600 text-white shadow-[0_0_8px_rgba(244,63,94,0.7)]"
                          : "bg-sky-400 text-slate-950 shadow-[0_0_8px_rgba(56,189,248,0.6)]"
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="hidden xl:flex items-center gap-2.5 pl-2">
            <div className="w-10 h-px bg-gradient-to-r from-transparent via-sky-400/70 to-transparent" />
            <UPMiniMapSvg />
          </div>
        </div>
      )}

      {/* ================================================================
          TAB 1: GI BATCH VERIFICATION QUEUE + REVOKE QR PASSPORT
          ================================================================ */}
      {(activeTab === "console" || activeTab === "batches") && (
        <div className="space-y-4">
          {/* Pending Batch Verification Queue Card */}
          <div className="odop-off-panel p-5 sm:p-6">
            <AmbientWaveBackdrop />
            <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-3 flex-1 min-w-0">
                <h3 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-full bg-blue-500/30 border border-sky-300/60 flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(56,189,248,0.5)]">
                    <Clock className="w-4 h-4 text-sky-200" />
                  </span>
                  <span>Pending Batch Verification Queue ({queue.length})</span>
                </h3>

                {queue.length === 0 ? (
                  <div className="flex items-center gap-2.5 text-sm text-sky-100/90 pl-1">
                    <span className="w-6 h-6 rounded-full bg-emerald-500/25 border border-emerald-400/60 flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                    </span>
                    <span>No pending batches in your district queue right now.</span>
                  </div>
                ) : (
                  <div className="space-y-3 pt-1">
                    {queue.map((b) => (
                      <div
                        key={b.batch_id || b._id}
                        className="odop-off-item-card p-4 flex flex-wrap items-center justify-between gap-4"
                      >
                        <div className="space-y-1">
                          <div className="text-sm font-bold text-white flex flex-wrap items-center gap-2">
                            <span>Batch: {b.batch_code}</span>
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-sky-500/20 border border-sky-400/40 text-sky-200">
                              {b.district_id}
                            </span>
                          </div>
                          <div className="text-xs text-slate-300">
                            Product: <span className="font-mono text-sky-200">{b.product_id}</span> • Qty:{" "}
                            <strong>{b.quantity}</strong> • Status:{" "}
                            <span className="text-amber-300 font-semibold">{b.lifecycle_status}</span>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleDecide(b.batch_id || b._id, "approved")}
                            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 border border-emerald-300/50 text-white text-xs font-bold flex items-center gap-1.5 shadow-[0_0_16px_rgba(16,185,129,0.35)]"
                          >
                            <CheckCircle2 className="w-4 h-4" /> Approve &amp; Issue QR
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setPendingConfirm({ title: "Reject GI Batch?", detail: `Batch ${b.batch_code} will be marked rejected in the immutable audit ledger.`, confirmLabel: "Confirm Reject", tone: "danger", onConfirm: () => handleDecide(b.batch_id || b._id, "rejected") })}
                            className="px-4 py-2 rounded-xl bg-rose-600/85 hover:bg-rose-600 disabled:opacity-50 border border-rose-300/40 text-white text-xs font-bold flex items-center gap-1.5"
                          >
                            <XCircle className="w-4 h-4" /> Reject
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {queue.length === 0 && (
                <div className="hidden sm:flex items-center justify-end">
                  <QueueClipboardGraphicSvg />
                </div>
              )}
            </div>
          </div>

          {/* QR Passport Revocation Card */}
          <form onSubmit={handleRevokePassport} className="odop-off-panel-danger p-5 sm:p-6">
            <AmbientWaveBackdrop />
            <div className="relative z-10 flex flex-col md:flex-row md:items-center gap-5">
              <div className="hidden md:flex items-center justify-center shrink-0">
                <RevokeShieldGraphicSvg />
              </div>

              <div className="flex-1 space-y-3 min-w-0">
                <div>
                  <h3 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2">
                    <Ban className="w-5 h-5 text-rose-400 shrink-0" />
                    <span>Revoke Compromised / Counterfeit GI QR Passport</span>
                  </h3>
                  <p className="text-xs sm:text-[13px] text-slate-300/90 mt-1">
                    Immediately marks a QR Passport as REVOKED in the cryptographic provenance registry and logs an
                    immutable audit entry.
                  </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-1">
                  <div className="lg:col-span-4 relative flex items-center">
                    <CreditCard className="w-4 h-4 text-sky-300/75 absolute left-3.5 pointer-events-none" />
                    <input
                      type="text"
                      value={revokePassportId}
                      onChange={(e) => setRevokePassportId(e.target.value)}
                      maxLength={64}
                      placeholder="Passport ID (e.g. UP-ODOP-2026-...)"
                      className="odop-off-input w-full pl-10 pr-3.5 py-2.5 rounded-xl text-xs"
                    />
                  </div>
                  <div className="lg:col-span-5 relative flex items-center">
                    <ShieldAlert className="w-4 h-4 text-sky-300/75 absolute left-3.5 pointer-events-none" />
                    <input
                      type="text"
                      value={revokeReason}
                      onChange={(e) => setRevokeReason(e.target.value)}
                      maxLength={240}
                      placeholder="Revocation reason (e.g. Counterfeit batch detected)"
                      className="odop-off-input w-full pl-10 pr-3.5 py-2.5 rounded-xl text-xs"
                    />
                  </div>
                  <div className="lg:col-span-3">
                    <button
                      type="submit"
                      disabled={busy}
                      className="odop-off-revoke-cta w-full h-full px-4 py-2.5 rounded-xl disabled:opacity-50 text-xs font-extrabold flex items-center justify-center gap-1.5"
                    >
                      <XCircle className="w-4 h-4 shrink-0" />
                      <span>Revoke QR Passport</span>
                      <ChevronRight className="w-4 h-4 shrink-0" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ================================================================
          TAB 2: ESCROW & 0% COMMISSION DBT PAYOUT DESK
          ================================================================ */}
      {activeTab === "escrow" && (
        <div className="odop-off-panel p-5 sm:p-6 space-y-4">
          <AmbientWaveBackdrop />
          <div className="relative z-10 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2">
                <Landmark className="w-5 h-5 text-amber-400" />
                District Escrow &amp; 0% Commission DBT Payout Desk ({eligibleEscrowCount} ready • {escrowQueue.length} total)
              </h3>
              <span className="text-[11px] px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/45 text-emerald-200 font-semibold">
                Sandbox PFMS DBT • 0% Platform Commission
              </span>
            </div>

            {escrowQueue.length === 0 ? (
              <p className="text-sm text-slate-300">No district orders found in escrow ledger yet.</p>
            ) : (
              <div className="space-y-3">
                {escrowQueue.map((o) => (
                  <div
                    key={o.order_id}
                    className="odop-off-item-card p-4 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="text-sm font-bold text-white flex flex-wrap items-center gap-2">
                        <span>{o.product_title}</span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-900 border border-sky-400/35 text-cyan-300">
                          {o.order_id}
                        </span>
                        <span className="text-[10px] uppercase px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 font-bold">
                          {o.escrow_status}
                        </span>
                      </div>
                      <div className="text-xs text-slate-300">
                        Artisan: <strong className="text-white">{o.artisan_name}</strong> • Order: {o.order_status} •
                        Payment: {o.payment_mode} ({o.payment_status})
                      </div>
                      <div className="text-xs text-emerald-300 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span>
                          Artisan 100% Payout: <strong>{formatInr(o.artisan_payout_inr)}</strong>
                        </span>
                        <span className="text-slate-500">•</span>
                        <span>Govt GST: {formatInr(o.gst_inr)}</span>
                        {o.payout_profile_ready ? (
                          <span className="px-2 py-0.5 rounded-lg bg-slate-900/90 border border-sky-400/30 text-sky-100 font-mono text-[11px]">
                            Bank: {o.account_masked} ({o.ifsc_code})
                          </span>
                        ) : (
                          <span className="text-amber-300 font-medium">• Artisan Bank/UPI not linked yet</span>
                        )}
                      </div>
                      {o.pfms_utr && (
                        <div className="text-[11px] font-mono text-emerald-300">Settled PFMS UTR: {o.pfms_utr}</div>
                      )}
                      {o.refund_ref && (
                        <div className="text-[11px] font-mono text-rose-300">Buyer Refund Ref: {o.refund_ref}</div>
                      )}
                    </div>

                    <div>
                      {o.escrow_status === "eligible_for_payout" ? (
                        <div className="flex flex-wrap items-center gap-2">
                          {o.payout_profile_ready && !o.payout_profile_verified && o.artisan_id && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleVerifyBankKyc(o.artisan_id)}
                              className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-45 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 shadow-[0_0_16px_rgba(251,191,36,0.4)]"
                            >
                              <ShieldCheck className="w-4 h-4" /> Approve Bank KYC
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busy || !o.payout_profile_ready || !o.payout_profile_verified}
                            onClick={() => setPendingConfirm({ title: "Confirm 0% Commission DBT Payout", detail: `Release ${formatInr(o.artisan_payout_inr)} via PFMS DBT to ${o.artisan_name} (${o.account_masked || "Verified Bank"} • ${o.ifsc_code || ""}) for Order ${o.order_id}?`, confirmLabel: "Release DBT Now", tone: "emerald", onConfirm: () => handleReleaseDbt(o.order_id) })}
                            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 border border-emerald-300/50 text-white text-xs font-bold flex items-center gap-1.5 shadow-[0_0_16px_rgba(16,185,129,0.35)]"
                          >
                            <BadgeIndianRupee className="w-4 h-4" /> Release DBT Payout
                          </button>
                        </div>
                      ) : (
                        <span className="px-3 py-1 rounded-full bg-slate-900/80 border border-slate-700 text-[11px] text-slate-300 font-semibold">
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
        </div>
      )}

      {/* ================================================================
          TAB 3: RETURN & REFUND DISPUTE DESK
          ================================================================ */}
      {activeTab === "disputes" && (
        <div className="odop-off-panel-danger p-5 sm:p-6 space-y-4">
          <AmbientWaveBackdrop />
          <div className="relative z-10 space-y-4">
            <h3 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-rose-400" />
              Active Return &amp; Refund Disputes ({disputeOrders.length})
            </h3>

            {disputeOrders.length === 0 ? (
              <div className="flex items-center gap-2.5 text-sm text-sky-100/90">
                <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                <span>Zero open return or refund disputes in {(user?.district_id || "—")}.</span>
              </div>
            ) : (
              <div className="space-y-3">
                {disputeOrders.map((o) => (
                  <div key={o.order_id} className="odop-off-item-card p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-sm font-bold text-white">
                        {o.product_title} ({o.order_id}) — {formatInr(o.grand_total_inr)}
                      </div>
                      <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/45 text-rose-200 font-bold">
                        {o.order_status} / {o.payment_status}
                      </span>
                    </div>
                    <div className="text-xs text-slate-300">
                      Buyer: <strong className="text-white">{o.buyer_name}</strong> • Artisan:{" "}
                      <strong className="text-white">{o.artisan_name}</strong>
                      {o.return_reason && (
                        <div className="text-amber-300 mt-1">Return Reason: &ldquo;{o.return_reason}&rdquo;</div>
                      )}
                      {o.cancel_reason && (
                        <div className="text-amber-300 mt-1">Cancel Reason: &ldquo;{o.cancel_reason}&rdquo;</div>
                      )}
                    </div>
                    <input
                      type="text"
                      value={disputeNotes[o.order_id] || ""}
                      onChange={(e) => setDisputeNotes((prev) => ({ ...prev, [o.order_id]: e.target.value }))}
                      maxLength={300}
                      placeholder="Officer resolution remarks (logged in SHA-256 audit chain)..."
                      className="odop-off-input w-full px-3.5 py-2.5 rounded-xl text-xs"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setPendingConfirm({ title: "Approve Buyer Refund (Irreversible Lock)", detail: `Order ${o.order_id} (${formatInr(o.grand_total_inr)}) will be locked as REFUNDED and artisan payout will be permanently blocked.`, confirmLabel: "Lock & Refund Buyer", tone: "danger", onConfirm: () => handleResolveDispute(o.order_id, "approve_refund") })}
                        className="odop-off-revoke-cta px-4 py-2 rounded-xl disabled:opacity-50 text-xs font-bold"
                      >
                        Approve Buyer Refund (Lock Refunded)
                      </button>
                      {o.order_status === "return_requested" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleResolveDispute(o.order_id, "release_to_artisan")}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 border border-emerald-300/50 text-white text-xs font-bold shadow-[0_0_16px_rgba(16,185,129,0.35)]"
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
        </div>
      )}

      {/* ================================================================
          TAB 4: ARTISAN SUPPORT TICKETS & DISTRICT SARKARI NOTICES
          ================================================================ */}
      {activeTab === "support" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="odop-off-panel p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-cyan-400" />
                Customer &amp; Artisan Support Tickets ({tickets.length})
              </h3>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setTicketScope("mine")}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                    ticketScope === "mine"
                      ? "bg-amber-400 text-slate-950 border-amber-300"
                      : "bg-slate-900/70 text-slate-300 border-slate-700"
                  }`}
                >
                  My Queue
                </button>
                <button
                  type="button"
                  onClick={() => setTicketScope("all")}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                    ticketScope === "all"
                      ? "bg-amber-400 text-slate-950 border-amber-300"
                      : "bg-slate-900/70 text-slate-300 border-slate-700"
                  }`}
                >
                  All District
                </button>
              </div>
            </div>
            {tickets.length === 0 ? (
              <p className="text-sm text-slate-300">No artisan support tickets in {(user?.district_id || "—")} yet.</p>
            ) : (
              <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
                {tickets.map((t) => (
                  <div key={t.ticket_id} className="odop-off-item-card p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-bold text-white">{t.subject}</div>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                          t.status === "resolved"
                            ? "bg-emerald-500/20 border border-emerald-400/40 text-emerald-300"
                            : "bg-amber-500/20 border border-amber-400/40 text-amber-300"
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                      <span
                        className={`px-1.5 py-0.5 rounded font-extrabold uppercase text-[10px] ${
                          t.requester_role === "buyer"
                            ? "bg-fuchsia-500/20 border border-fuchsia-400/45 text-fuchsia-200"
                            : "bg-sky-500/20 border border-sky-400/45 text-sky-200"
                        }`}
                      >
                        {t.requester_role === "buyer" ? "CUSTOMER" : "ARTISAN"}
                      </span>
                      <span>
                        {t.requester_name || t.artisan_name} • {t.category} • {t.ticket_id}
                      </span>
                      {t.assigned_officer_name && (
                        <span className="text-emerald-300/90">• Assigned: {t.assigned_officer_name}</span>
                      )}
                    </div>
                    <p className="text-xs text-slate-200">{t.message}</p>
                    {t.replies?.length > 0 && (
                      <div className="space-y-1 pl-3 border-l-2 border-cyan-400/50">
                        {t.replies.map((r, idx) => (
                          <div key={r.reply_id || `${t.ticket_id}-${idx}`} className="text-[11px] text-slate-200">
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
                        className="odop-off-input flex-1 px-3 py-1.5 rounded-lg text-xs"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleReplyTicket(t.ticket_id, false)}
                        className="px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-cyan-100 text-xs font-bold"
                      >
                        Reply
                      </button>
                      {t.status !== "resolved" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleReplyTicket(t.ticket_id, true)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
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

          <div className="odop-off-panel p-5 space-y-4">
            <h3 className="text-base font-extrabold text-white flex items-center gap-2">
              <Bell className="w-5 h-5 text-amber-400" />
              Publish District Sarkari Notice ({(user?.district_id || "—")})
            </h3>
            <form onSubmit={handlePublishNotice} className="space-y-3">
              <input
                type="text"
                value={noticeTitle}
                onChange={(e) => setNoticeTitle(e.target.value)}
                maxLength={140}
                placeholder="Notice Title (e.g. UP ODOP Margin Money Subsidy Camp)"
                className="odop-off-input w-full px-3.5 py-2.5 rounded-xl text-xs"
              />
              <textarea
                rows={3}
                value={noticeBody}
                onChange={(e) => setNoticeBody(e.target.value)}
                maxLength={1200}
                placeholder="Official instructions, deadline, or expo schedule for district artisans..."
                className="odop-off-input w-full px-3.5 py-2.5 rounded-xl text-xs"
              />
              <div className="flex items-center justify-between gap-2">
                <select
                  value={noticePriority}
                  onChange={(e) => setNoticePriority(e.target.value)}
                  className="odop-off-input px-3 py-2 rounded-xl text-xs"
                >
                  <option value="normal">Normal Priority</option>
                  <option value="important">Important</option>
                  <option value="urgent">Urgent Alert</option>
                </select>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 shadow-[0_0_16px_rgba(251,191,36,0.45)]"
                >
                  <Send className="w-3.5 h-3.5" /> Publish Notice
                </button>
              </div>
            </form>

            <div className="space-y-2 pt-3 border-t border-sky-400/20">
              <div className="text-xs font-bold text-sky-200">Recent District Notices ({notices.length})</div>
              {notices.map((n) => (
                <div key={n.notice_id} className="odop-off-item-card p-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-amber-300">{n.title}</span>
                    <span className="text-[10px] uppercase px-2 py-0.5 rounded bg-slate-900 border border-sky-400/30 text-sky-200">
                      {n.priority}
                    </span>
                  </div>
                  <p className="text-xs text-slate-200">{n.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================
          TAB 5: DEVICE UNBLOCK APPEALS & AUDIT
          ================================================================ */}
      {activeTab === "appeals" && (
        <div className="odop-off-panel p-5 sm:p-6 space-y-4">
          <AmbientWaveBackdrop />
          <div className="relative z-10 space-y-4">
            <h3 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2">
              <LifeBuoy className="w-5 h-5 text-amber-400" />
              Blocked Devices &amp; Help Center Unblock Appeals ({appeals.length})
            </h3>
            {appeals.length === 0 ? (
              <div className="flex items-center gap-2.5 text-sm text-sky-100/90">
                <Shield className="w-4 h-4 text-emerald-300" />
                <span>No blocked-device unblock appeals right now.</span>
              </div>
            ) : (
              <div className="space-y-3">
                {appeals.map((a) => (
                  <div
                    key={a.appeal_id}
                    className="odop-off-item-card p-4 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="space-y-1 max-w-xl">
                      <div className="text-sm font-bold text-white flex flex-wrap items-center gap-2">
                        <span>
                          {a.full_name} ({a.email})
                        </span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-900 border border-amber-400/40 text-amber-300">
                          {a.device_tag}
                        </span>
                      </div>
                      <div className="text-xs text-rose-300">Trigger: {a.block_reason}</div>
                      <div className="text-xs text-slate-200">User Appeal: &ldquo;{a.reason}&rdquo;</div>
                    </div>
                    <div className="flex items-center gap-2">
                      {a.status === "pending_officer_review" ? (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleAppealDecision(a.appeal_id, "approved")}
                            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 border border-emerald-300/50 text-white text-xs font-bold flex items-center gap-1.5 shadow-[0_0_16px_rgba(16,185,129,0.35)]"
                          >
                            <Unlock className="w-4 h-4" /> Approve &amp; Unblock
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setPendingConfirm({ title: "Keep Device Blocked?", detail: `Appeal for ${a.full_name} (${a.device_tag}) will be rejected and the device will stay blocked.`, confirmLabel: "Confirm Keep Blocked", tone: "danger", onConfirm: () => handleAppealDecision(a.appeal_id, "rejected") })}
                            className="px-4 py-2 rounded-xl bg-rose-600/85 hover:bg-rose-600 border border-rose-300/40 text-white text-xs font-bold flex items-center gap-1.5"
                          >
                            <XCircle className="w-4 h-4" /> Keep Blocked
                          </button>
                        </>
                      ) : (
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${
                            a.status === "approved"
                              ? "bg-emerald-500/20 border border-emerald-400/40 text-emerald-300"
                              : "bg-rose-500/20 border border-rose-400/40 text-rose-300"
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
      )}

      {/* ================================================================
          TAB 6: 24/7 AI SECURITY SENTINEL & MULTI-OFFICER LOAD BALANCER
          ================================================================ */}
      {activeTab === "sentinel" && (
        <div className="space-y-5">
          <div className="odop-off-panel-danger p-5 sm:p-6 space-y-4">
            <AmbientWaveBackdrop />
            <div className="relative z-10 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2">
                    <Radio className="w-5 h-5 text-rose-400" />
                    24/7 AI Security Sentinel &amp; 4-Lock Auto-Containment ({sentinelData?.incidents?.length || 0})
                  </h3>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Real-time threat radar with 5-min dedup flood guard &amp; Self-Lockout Protection (your Officer account &amp; demo laptop can never be locked).
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleToggleAutoShield}
                    className={`px-3 py-2 rounded-xl text-xs font-bold border disabled:opacity-50 ${
                      (workload?.my_auto_shield_enabled ?? sentinelData?.auto_shield_enabled)
                        ? "bg-emerald-500/25 border-emerald-400/60 text-emerald-100"
                        : "bg-slate-900/80 border-slate-600 text-slate-200"
                    }`}
                  >
                    Auto-Shield: {(workload?.my_auto_shield_enabled ?? sentinelData?.auto_shield_enabled) ? "ON" : "Manual"}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleSimulateDemoThreat}
                    className="px-3 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 text-xs font-bold disabled:opacity-50"
                  >
                    Test Demo Threat
                  </button>
                  {(sentinelData?.open_high_critical_count || 0) > 0 && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        setPendingConfirm({
                          title: "Auto-Fix All Active Threats",
                          detail: `Execute 4-Lock Containment across all ${sentinelData.open_high_critical_count} active HIGH/CRITICAL incidents in ${user?.district_id}?`,
                          confirmLabel: "Contain All Now",
                          tone: "danger",
                          onConfirm: handleContainAllThreats,
                        })
                      }
                      className="odop-off-revoke-cta px-3.5 py-2 rounded-xl text-xs font-extrabold disabled:opacity-50 flex items-center gap-1.5"
                    >
                      <Zap className="w-3.5 h-3.5" /> Auto-Fix All ({sentinelData.open_high_critical_count})
                    </button>
                  )}
                </div>
              </div>

              {(sentinelData?.incidents || []).length === 0 ? (
                <div className="flex items-center gap-2.5 text-sm text-emerald-200">
                  <ShieldCheck className="w-4 h-4 text-emerald-300" />
                  <span>All clear — zero active security incidents detected in {user?.district_id || "your district"}.</span>
                </div>
              ) : (
                <div className="space-y-3">
                  {(sentinelData.incidents || []).map((inc) => (
                    <div key={inc.incident_id} className="odop-off-item-card p-4 flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-1.5 max-w-2xl">
                        <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-white">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                              inc.severity === "CRITICAL"
                                ? "bg-rose-600 text-white"
                                : inc.severity === "HIGH"
                                ? "bg-amber-500/25 border border-amber-400/50 text-amber-200"
                                : "bg-sky-500/20 border border-sky-400/40 text-sky-200"
                            }`}
                          >
                            {inc.severity}
                          </span>
                          <span>{inc.attack_type.replaceAll("_", " ").toUpperCase()}</span>
                          <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-cyan-300">
                            Hits: {inc.hit_count}
                          </span>
                          <span className="text-[11px] font-mono text-slate-400">{inc.device_tag}</span>
                        </div>
                        <p className="text-xs text-slate-200">{inc.summary}</p>
                        <p className="text-[11px] text-amber-200/90">
                          <strong>AI Sentinel:</strong> {inc.ai_recommendation}
                        </p>
                        {inc.containment_actions?.length > 0 && (
                          <div className="text-[11px] text-emerald-300 font-mono">
                            Locked: {inc.containment_actions.join(" • ")}
                          </div>
                        )}
                      </div>

                      <div>
                        {inc.status === "open" ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              setPendingConfirm({
                                title: "Grant Permission: 4-Lock Security Containment",
                                detail: `Contain ${inc.incident_id} (${inc.attack_type})? This will revoke attacker JWTs, block attacker device (${inc.device_tag}), freeze affected artisan payouts, and seal the event in the SHA-256 ledger.`,
                                confirmLabel: "Grant Permission & Lock",
                                tone: "danger",
                                onConfirm: () => handleContainIncident(inc.incident_id),
                              })
                            }
                            className="odop-off-revoke-cta px-4 py-2 rounded-xl disabled:opacity-50 text-xs font-extrabold flex items-center gap-1.5"
                          >
                            <Lock className="w-3.5 h-3.5" /> Contain &amp; Lock
                          </button>
                        ) : (
                          <span className="px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/45 text-emerald-200 text-[11px] font-extrabold uppercase">
                            CONTAINED
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Multi-Officer Round-Robin Workload Roster */}
          <div className="odop-off-panel p-5 space-y-3">
            <h3 className="text-base font-extrabold text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-sky-400" />
              District Officer Round-Robin Load Distribution ({user?.district_id || "—"})
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {(workload?.officers || []).map((off) => (
                <div key={off.officer_id} className="odop-off-item-card p-3.5 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-white">
                      {off.full_name} {off.is_me ? "(You)" : ""}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                        off.availability_status === "on_leave"
                          ? "bg-amber-500/20 border border-amber-400/45 text-amber-200"
                          : "bg-emerald-500/20 border border-emerald-400/45 text-emerald-200"
                      }`}
                    >
                      {off.availability_status}
                    </span>
                  </div>
                  <div className="text-slate-300">
                    Active Queue: <strong className="text-sky-200">{off.open_tickets}</strong> ticket(s) • SLA Overdue:{" "}
                    <strong className={off.overdue_tickets > 0 ? "text-rose-300" : "text-emerald-300"}>
                      {off.overdue_tickets}
                    </strong>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* In-App Confirmation Modal for Irreversible Financial / Security Actions */}
      {pendingConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="odop-confirm-title"
        >
          <div className="odop-off-panel max-w-md w-full p-5 sm:p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 border ${
                  pendingConfirm.tone === "emerald"
                    ? "bg-emerald-500/25 border-emerald-400/60 text-emerald-200"
                    : "bg-rose-500/25 border-rose-400/60 text-rose-200"
                }`}
              >
                {pendingConfirm.tone === "emerald" ? (
                  <BadgeIndianRupee className="w-5 h-5" />
                ) : (
                  <AlertTriangle className="w-5 h-5" />
                )}
              </div>
              <div className="space-y-1 min-w-0">
                <h4 id="odop-confirm-title" className="text-base font-extrabold text-white">
                  {pendingConfirm.title}
                </h4>
                <p className="text-xs text-slate-200 leading-relaxed">{pendingConfirm.detail}</p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setPendingConfirm(null)}
                className="px-4 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-600 text-slate-200 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  const fn = pendingConfirm.onConfirm;
                  setPendingConfirm(null);
                  await fn();
                }}
                className={`px-4 py-2 rounded-xl text-xs font-extrabold disabled:opacity-50 ${
                  pendingConfirm.tone === "emerald"
                    ? "bg-emerald-600 hover:bg-emerald-500 border border-emerald-300/50 text-white"
                    : "odop-off-revoke-cta"
                }`}
              >
                {pendingConfirm.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
