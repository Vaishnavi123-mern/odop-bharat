import React, { useEffect, useMemo, useState } from "react";
import {
  AlertOctagon,
  ArrowLeft,
  BadgeCheck,
  BarChart3,
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  LifeBuoy,
  Lock,
  Mail,
  MailCheck,
  MapPin,
  Palette,
  Phone,
  RefreshCw,
  Send,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store,
  User,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { api } from "../api/client";
import { safeImageUrl, saveSession } from "../utils/security";

const PORTAL_META = {
  buyer: {
    title: "Customer Portal",
    subtitle: "Discover & Buy Authentic ODOP Products from UP",
    icon: Users,
    iconSources: ["/images/icon-customer.png", "/images/icon-customer.jpg"],
    emblemSources: ["/images/odop-logo-up.png", "/images/odop-logo-up.jpg", "/images/odop-logo.png"],
    registerBgSources: [
      "/images/customer-auth-register-bg.png",
      "/images/customer-auth-register-bg.jpg",
      "/images/customer-auth-login-bg.png",
      "/images/card-customer-bg.png",
    ],
    loginBgSources: [
      "/images/customer-auth-login-bg.png",
      "/images/customer-auth-login-bg.jpg",
      "/images/card-customer-bg.png",
    ],
    mobileBgSources: [
      "/images/customer-auth-mobile-bg.png",
      "/images/customer-auth-mobile-bg.jpg",
      "/images/customer-auth-login-bg.png",
      "/images/hero-bg.jpg",
    ],
    tirangaSources: [
      "/images/customer-bottom-tiranga.png",
      "/images/customer-bottom-tiranga.jpg",
      "/images/seller-bottom-right-tiranga.png",
    ],
    heroGradientLogin:
      "radial-gradient(ellipse 80% 65% at 22% 20%, rgba(56,189,248,0.34), transparent 62%), linear-gradient(160deg, #0b2a66 0%, #071b45 55%, #04102b 100%)",
    heroGradientRegister:
      "radial-gradient(ellipse 80% 65% at 78% 20%, rgba(34,211,238,0.34), transparent 62%), linear-gradient(200deg, #0b2a66 0%, #071b45 55%, #04102b 100%)",
    cardBorder: "border-sky-300/75 shadow-[0_0_44px_rgba(56,189,248,0.42)]",
    badgeClass: "odop-badge-customer",
    activePill: "odop-customer-pill-active",
    submitBtn: "odop-customer-send-btn",
    inputClass: "odop-customer-input",
    accentText: "text-cyan-300",
    linkText: "text-cyan-300 hover:text-cyan-200",
    chipIconColor: "text-amber-300",
    seamTint: "rgba(125,211,252,0.65)",
  },
  artisan: {
    title: "Artisan Portal",
    subtitle: "Showcase Your Craft & Expand Your Reach",
    icon: UserCheck,
    iconSources: ["/images/icon-artisan.png", "/images/icon-artisan.jpg"],
    emblemSources: ["/images/icon-artisan.png", "/images/icon-artisan.jpg"],
    registerBgSources: [
      "/images/artisan-auth-register-bg.png",
      "/images/artisan-auth-register-bg.jpg",
    ],
    loginBgSources: [
      "/images/artisan-auth-login-bg.png",
      "/images/artisan-auth-login-bg.jpg",
    ],
    heroGradientRegister:
      "radial-gradient(ellipse 80% 70% at 12% 30%, rgba(251,191,36,0.48), transparent 62%), linear-gradient(155deg, #5c3111 0%, #3a1d0a 56%, #241106 100%)",
    heroGradientLogin:
      "radial-gradient(ellipse 80% 70% at 88% 24%, rgba(251,191,36,0.44), transparent 62%), linear-gradient(205deg, #542d10 0%, #351b09 56%, #221006 100%)",
    cardBorder: "border-amber-200/45 shadow-[0_0_48px_rgba(245,158,11,0.3)]",
    badgeClass: "odop-badge-artisan",
    activePill:
      "bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 text-white border border-amber-200 shadow-[0_0_16px_rgba(251,191,36,0.62)]",
    submitBtn: "odop-auth-amber-btn",
    inputClass: "odop-auth-input",
    accentText: "text-amber-300",
    linkText: "text-amber-300 hover:text-amber-200",
    chipIconColor: "text-amber-200",
    seamTint: "rgba(254,243,199,0.42)",
    registerHeading: "Start your journey.",
    registerDesc:
      "Join Uttar Pradesh's flagship One District One Product (ODOP) movement. Register as a verified artisan to showcase your heritage crafts to the world and connect directly with global buyers.",
    registerChips: [
      { label: "Create Profile", icon: User },
      { label: "Display Crafts", icon: Palette },
      { label: "Expand Reach", icon: Globe },
    ],
    loginHeading: "Welcome back.",
    loginDesc:
      "Access your dashboard to manage authentic ODOP handicrafts, fulfill global orders, and connect directly with buyers across India and worldwide.",
    loginChips: [
      { label: "Manage Orders", icon: CheckCircle2 },
      { label: "Track Analytics", icon: BarChart3 },
      { label: "Global Outreach", icon: Globe },
    ],
  },
  verifier: {
    title: "Officer Portal",
    subtitle: "Track Progress & Manage ODOP Initiatives",
    icon: Shield,
    iconSources: ["/images/icon-officer.png", "/images/icon-officer.jpg"],
    emblemSources: [
      "/images/officer-emblem.png",
      "/images/officer-emblem.jpg",
      "/images/icon-officer.png",
      "/images/icon-officer.jpg",
    ],
    registerBgSources: [
      "/images/officer-auth-bg.png",
      "/images/officer-auth-bg.jpg",
    ],
    loginBgSources: [
      "/images/officer-auth-bg.png",
      "/images/officer-auth-bg.jpg",
    ],
    heroGradientRegister:
      "radial-gradient(ellipse 85% 75% at 18% 18%, rgba(45,212,191,0.34), transparent 60%), linear-gradient(155deg, #064236 0%, #052e27 52%, #021814 100%)",
    heroGradientLogin:
      "radial-gradient(ellipse 85% 75% at 18% 18%, rgba(45,212,191,0.34), transparent 60%), linear-gradient(155deg, #064236 0%, #052e27 52%, #021814 100%)",
    cardBorder: "border-emerald-300/60 shadow-[0_0_48px_rgba(16,185,129,0.32)]",
    badgeClass: "odop-badge-officer",
    activePill:
      "bg-gradient-to-b from-emerald-400 to-teal-600 text-white border border-emerald-200 shadow-[0_0_14px_rgba(52,211,153,0.6)]",
    submitBtn: "odop-auth-emerald-btn",
    inputClass: "odop-auth-input odop-auth-input-officer",
    accentText: "text-emerald-300",
    linkText: "text-emerald-300 hover:text-emerald-200",
    chipIconColor: "text-emerald-200",
    seamTint: "rgba(110,231,183,0.45)",
    registerHeading: "Official Officer Access.",
    registerDesc:
      "Verify district craft batches, issue cryptographic QR heritage passports, review blocked-device appeals, and audit the tamper-evident ledger.",
    registerChips: [
      { label: "Verify Batches", icon: CheckCircle2 },
      { label: "Audit Chain", icon: Shield },
      { label: "Appeal Desk", icon: LifeBuoy },
    ],
    loginHeading: "Official Officer Access.",
    loginDesc:
      "Verify district craft batches, issue cryptographic QR heritage passports, review blocked-device appeals, and audit the tamper-evident ledger.",
    loginChips: [
      { label: "Verify Batches", icon: CheckCircle2 },
      { label: "Audit Chain", icon: Shield },
      { label: "Appeal Desk", icon: LifeBuoy },
    ],
  },
};

function normalizeIndianPhone(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`;
  return String(raw || "").trim();
}

function SafeModalImg({ sources, alt, className, fallback = null }) {
  const key = Array.isArray(sources) ? sources.filter(Boolean).join("|") : "";
  const cleanSources = useMemo(() => {
    if (!key) return [];
    return key
      .split("|")
      .map((s) => safeImageUrl(s))
      .filter(Boolean);
  }, [key]);

  const [idx, setIdx] = useState(0);

  useEffect(() => {
    setIdx(0);
  }, [key]);

  if (idx >= cleanSources.length) return fallback;
  return (
    <img
      src={cleanSources[idx]}
      alt={alt}
      onError={() => setIdx((p) => p + 1)}
      className={className}
    />
  );
}

export default function AuthModal({
  initialPortal = "buyer",
  lockPortal = false,
  districts,
  onClose,
  onAuthSuccess,
  onGuestBrowse,
}) {
  const [portal, setPortal] = useState(initialPortal);
  const [mode, setMode] = useState("login");

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [districtId, setDistrictId] = useState("UP-KNP");

  const [otpChallenge, setOtpChallenge] = useState(null);
  const [otpCode, setOtpCode] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [resendCooldown, setResendCooldown] = useState(0);

  const [deviceBlocked, setDeviceBlocked] = useState(false);
  const [appealReason, setAppealReason] = useState("");
  const [appealSuccess, setAppealSuccess] = useState(null);

  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setPortal(initialPortal);
    if (initialPortal === "verifier") setMode("login");
  }, [initialPortal]);

  useEffect(() => {
    if (!Array.isArray(districts) || districts.length === 0) return;
    if (!districts.some((d) => d.district_id === districtId)) {
      const preferred = districts.find((d) => d.district_id === "UP-KNP") || districts[0];
      if (preferred?.district_id) setDistrictId(preferred.district_id);
    }
  }, [districts, districtId]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const isBuyer = portal === "buyer";
  const isOfficer = portal === "verifier";
  const effectiveMode = isOfficer ? "login" : mode;
  const isRegister = effectiveMode === "register";
  const isLogin = !isRegister;
  const heroOnLeft = isRegister || isOfficer;

  const activeMeta = PORTAL_META[portal] || PORTAL_META.buyer;
  const ActivePortalIcon = activeMeta.icon;

  const passwordsMismatch =
    isRegister && confirmPassword.length > 0 && confirmPassword !== password;

  useEffect(() => {
    if (!otpChallenge) return undefined;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [otpChallenge]);

  const switchMode = (nextMode) => {
    if (isOfficer && nextMode === "register") return;
    setMode(nextMode);
    setError("");
    setPassword("");
    setConfirmPassword("");
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  const switchPortal = (nextPortal) => {
    setPortal(nextPortal);
    if (nextPortal === "verifier") setMode("login");
    setError("");
    setPassword("");
    setConfirmPassword("");
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  const handleStep1Submit = async (e) => {
    e.preventDefault();
    setError("");

    if (isRegister) {
      if (password !== confirmPassword) {
        setError("Password and Confirm Password do not match.");
        return;
      }
      if (password.length < 8) {
        setError("Password must be at least 8 characters long.");
        return;
      }
    }

    setBusy(true);
    try {
      let res;
      if (isLogin) {
        res = await api.login({ email: email.trim(), password });
      } else {
        const body = {
          full_name: fullName.trim(),
          email: email.trim(),
          phone: isBuyer ? normalizeIndianPhone(phone) : phone.trim(),
          password,
          role: portal,
        };
        if (portal === "artisan") {
          body.district_id = districtId;
        }
        res = await api.register(body);
      }

      if (res?.otp_required && res?.challenge_id) {
        setPassword("");
        setConfirmPassword("");
        setShowPassword(false);
        setShowConfirmPassword(false);
        setOtpChallenge(res);
        setOtpCode("");
        setSecondsLeft(Number(res.expires_in_seconds || 300));
        setResendCooldown(30);
        return;
      }

      if (res?.access_token && res?.user) {
        saveSession(res);
        setPassword("");
        setConfirmPassword("");
        onAuthSuccess(res.user);
        onClose();
      }
    } catch (err) {
      if (String(err.message || "").includes("DEVICE_BLOCKED")) {
        setDeviceBlocked(true);
        setOtpChallenge(null);
      }
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (!otpChallenge?.challenge_id) return;
    setError("");
    setBusy(true);
    try {
      const authRes = await api.verifyOtp({
        challenge_id: otpChallenge.challenge_id,
        otp_code: otpCode.trim(),
      });
      saveSession(authRes);
      setOtpCode("");
      onAuthSuccess(authRes.user);
      onClose();
    } catch (err) {
      if (String(err.message || "").includes("DEVICE_BLOCKED")) {
        setDeviceBlocked(true);
        setOtpChallenge(null);
      }
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleResendOtp = async () => {
    if (!otpChallenge?.challenge_id || resendCooldown > 0 || busy) return;
    setError("");
    setBusy(true);
    try {
      const res = await api.resendOtp({ challenge_id: otpChallenge.challenge_id });
      setOtpChallenge(res);
      setOtpCode("");
      setSecondsLeft(Number(res.expires_in_seconds || 300));
      setResendCooldown(30);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitAppeal = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await api.submitDeviceAppeal({
        full_name: fullName.trim() || "ODOP User",
        email: email.trim(),
        reason: appealReason.trim(),
      });
      setAppealSuccess(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const formatTimer = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  };

  const renderPortalSwitcher = () => {
    if (lockPortal) return null;
    return (
      <div className="grid grid-cols-3 gap-1.5">
        {[
          { id: "buyer", label: "Customer", icon: Users },
          { id: "artisan", label: "Artisan", icon: UserCheck },
          { id: "verifier", label: "Officer", icon: Shield },
        ].map((item) => {
          const Icon = item.icon;
          const isActive = portal === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => switchPortal(item.id)}
              className={`py-1.5 px-2 rounded-xl text-[11px] font-semibold border flex items-center justify-center gap-1.5 transition ${
                isActive
                  ? item.id === "verifier"
                    ? "bg-emerald-500/20 border-emerald-300/70 text-emerald-100"
                    : item.id === "buyer"
                      ? "bg-sky-500/20 border-sky-300/70 text-sky-100"
                      : "bg-amber-500/20 border-amber-300/70 text-amber-100"
                  : "bg-white/5 border-white/10 text-slate-300 hover:bg-white/10 hover:text-white"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>
    );
  };

  const renderFormHeader = (subText) => (
    <div className="flex items-center gap-3 pr-7">
      <div
        className={`w-11 h-11 rounded-full shrink-0 flex items-center justify-center overflow-hidden ${activeMeta.badgeClass}`}
      >
        <SafeModalImg
          sources={activeMeta.iconSources}
          alt={activeMeta.title}
          className="w-full h-full object-contain scale-105"
          fallback={<ActivePortalIcon className="w-5 h-5 text-white" />}
        />
      </div>
      <div className="min-w-0">
        <h2 className="text-xl font-extrabold text-white leading-tight truncate">
          {lockPortal ? activeMeta.title : isOfficer ? "Officer Portal" : "ODOP Bharat Portal"}
        </h2>
        <p className="text-xs text-slate-300/90 mt-0.5 truncate">{subText}</p>
      </div>
    </div>
  );

  const renderModeToggle = () => {
    if (isOfficer) {
      return (
        <div className="p-2.5 rounded-xl bg-emerald-500/12 border border-emerald-400/35 text-[11px] text-emerald-100 flex items-start gap-2">
          <Lock className="w-4 h-4 shrink-0 mt-0.5 text-emerald-300" />
          <span>
            <strong>Officer Login + OTP Only:</strong> Public registration is disabled. Sign in with assigned district
            credentials (e.g. <code className="text-emerald-200">officer.kanpur@odopbharat.gov.in</code>).
          </span>
        </div>
      );
    }

    return (
      <div className="grid grid-cols-2 p-1 rounded-full bg-[#051024]/90 border border-sky-200/25">
        <button
          type="button"
          onClick={() => switchMode("login")}
          className={`py-1.5 px-3 rounded-full text-xs font-bold transition-colors duration-200 ${
            isLogin ? activeMeta.activePill : "text-slate-300 hover:text-white"
          }`}
        >
          Login (with OTP)
        </button>
        <button
          type="button"
          onClick={() => switchMode("register")}
          className={`py-1.5 px-3 rounded-full text-xs font-bold transition-colors duration-200 ${
            isRegister ? activeMeta.activePill : "text-slate-300 hover:text-white"
          }`}
        >
          Register (with OTP)
        </button>
      </div>
    );
  };

  const renderGuestLink = () => {
    if (isOfficer || typeof onGuestBrowse !== "function") return null;
    return (
      <button
        type="button"
        onClick={() => {
          onClose();
          onGuestBrowse();
        }}
        className="w-full text-center text-[11.5px] text-sky-300/95 hover:text-sky-200 underline underline-offset-4 transition"
      >
        Browse Public Marketplace &amp; Verify QR without Login →
      </button>
    );
  };

  if (deviceBlocked || otpChallenge) {
    return (
      <div
        onClick={onClose}
        className="odop-auth-backdrop fixed inset-0 z-50 flex items-center justify-center p-4"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className={`odop-auth-modal-enter relative bg-[#0c1a33]/96 rounded-3xl max-w-md w-full max-h-[92dvh] overflow-y-auto odop-no-scrollbar p-5 sm:p-6 space-y-4 border ${activeMeta.cardBorder}`}
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="absolute top-4 right-4 p-1.5 rounded-full text-slate-300 hover:text-white hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-3 pr-8">
            {deviceBlocked ? (
              <div className="w-10 h-10 rounded-full bg-rose-500/20 border border-rose-400 flex items-center justify-center shrink-0">
                <AlertOctagon className="w-5 h-5 text-rose-300" />
              </div>
            ) : (
              <div className="w-10 h-10 rounded-full bg-emerald-500/20 border border-emerald-400 flex items-center justify-center shrink-0">
                <MailCheck className="w-5 h-5 text-emerald-300" />
              </div>
            )}
            <h2 className="text-lg font-extrabold text-white leading-tight">
              {deviceBlocked ? "Device Blocked — Help Center" : "Email OTP Verification"}
            </h2>
          </div>

          {deviceBlocked ? (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200 space-y-1.5">
                <div className="font-bold text-rose-300 flex items-center gap-1.5">
                  <LifeBuoy className="w-4 h-4" /> Anti-Abuse Device Lockout Active
                </div>
                <p>
                  This device was automatically locked because multiple accounts or repeated suspicious attempts were
                  detected. Only an <strong>ODOP District Officer</strong> can approve reactivation.
                </p>
              </div>

              {appealSuccess ? (
                <div className="p-4 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-xs text-emerald-200 space-y-1.5">
                  <div className="font-bold text-emerald-300">Help Center Appeal Submitted!</div>
                  <p>{appealSuccess.message}</p>
                  <div className="text-[11px] font-mono text-amber-300 pt-1">
                    Ticket: {appealSuccess.appeal_id} • Device: {appealSuccess.device_tag}
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmitAppeal} className="space-y-3">
                  <div>
                    <label className="text-xs text-slate-300">Full Name</label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Enter your full name"
                      className={`${activeMeta.inputClass} w-full mt-1 px-3 py-2 rounded-xl text-sm`}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-300">Email Address</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Enter your email"
                      className={`${activeMeta.inputClass} w-full mt-1 px-3 py-2 rounded-xl text-sm`}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-300">Reason for Officer Review (min 10 chars)</label>
                    <textarea
                      required
                      minLength={10}
                      maxLength={600}
                      rows={3}
                      value={appealReason}
                      onChange={(e) => setAppealReason(e.target.value)}
                      placeholder="Explain why multiple accounts were accessed from this device..."
                      className={`${activeMeta.inputClass} w-full mt-1 px-3 py-2 rounded-xl text-sm`}
                    />
                  </div>
                  {error && (
                    <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200">
                      {error}
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={busy}
                    className={`${activeMeta.submitBtn} w-full py-2.5 rounded-xl disabled:opacity-50 font-bold text-sm`}
                  >
                    {busy ? "Sending Appeal to District Officer..." : "Submit Help Center Unblock Appeal"}
                  </button>
                </form>
              )}

              <button
                type="button"
                onClick={() => {
                  setDeviceBlocked(false);
                  switchPortal("verifier");
                  setMode("login");
                }}
                className="w-full py-2 rounded-xl bg-white/5 border border-white/15 text-xs text-slate-200 hover:bg-white/10 hover:text-white transition"
              >
                Are you a District Officer? Sign in to Officer Console →
              </button>
            </div>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 space-y-1.5">
                <div className="font-semibold text-emerald-300">
                  2-Step Security Active ({otpChallenge.purpose === "register" ? "New Account" : "Login"})
                </div>
                <p>{otpChallenge.message}</p>
                <div className="flex items-center justify-between text-[11px] text-slate-300 pt-1">
                  <span>
                    Email: <strong className="text-white">{otpChallenge.masked_email}</strong>
                  </span>
                  <span className={secondsLeft <= 30 ? "text-rose-300 font-bold" : "text-amber-300 font-mono"}>
                    Expires in {formatTimer(secondsLeft)}
                  </span>
                </div>
              </div>

              {otpChallenge.dev_otp_preview && (
                <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/40 text-xs text-amber-200">
                  <strong>Local Dev Mode OTP Preview:</strong>{" "}
                  <code className="px-2 py-0.5 rounded bg-slate-950 text-amber-300 font-mono text-sm font-bold tracking-widest">
                    {otpChallenge.dev_otp_preview}
                  </code>
                  <div className="text-[11px] text-amber-200/80 mt-1">
                    (Set <code>SMTP_USER</code> &amp; Gmail App Password in <code>backend/.env</code> to send real emails
                    to Gmail.)
                  </div>
                </div>
              )}

              <div>
                <label className="text-xs text-slate-300 flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-emerald-300" />
                  Enter 6-Digit Email OTP
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  autoComplete="one-time-code"
                  autoFocus
                  required
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="000000"
                  className={`${activeMeta.inputClass} w-full mt-1.5 px-4 py-3 rounded-xl text-center text-2xl font-mono tracking-[0.45em]`}
                />
              </div>

              {error && (
                <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={busy || otpCode.length !== 6 || secondsLeft === 0}
                className="odop-auth-emerald-btn w-full py-2.5 rounded-xl disabled:opacity-50 font-bold text-sm"
              >
                {busy ? "Verifying OTP..." : "Verify OTP & Enter Portal"}
              </button>

              <div className="flex items-center justify-between pt-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setOtpChallenge(null);
                    setOtpCode("");
                    setError("");
                  }}
                  className="text-slate-300 hover:text-white flex items-center gap-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back
                </button>
                <button
                  type="button"
                  disabled={resendCooldown > 0 || busy}
                  onClick={handleResendOtp}
                  className={`${activeMeta.linkText} disabled:text-slate-500 flex items-center gap-1 font-semibold`}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend OTP"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    );
  }

  /* ---------- CUSTOMER PORTAL: GLOWING SPLIT-CURTAIN (DESKTOP) + RESPONSIVE GLASS CARD (MOBILE) ---------- */
  if (isBuyer) {
    const customerHeroOnLeft = isLogin;

    const customerBadges = [
      { label: "Shop Local\nBuy Global", icon: ShoppingBag },
      { label: "Trusted\nQuality", icon: ShieldCheck },
      { label: "Support\nArtisans", icon: Star },
    ];

    const renderLotusDivider = () => (
      <div className="flex items-center justify-center gap-2.5 my-2">
        <span className="h-px w-14 sm:w-16 bg-gradient-to-r from-transparent via-amber-300/70 to-amber-300" />
        <svg viewBox="0 0 40 24" className="w-7 h-4 text-amber-300 drop-shadow-[0_0_8px_rgba(251,191,36,0.75)]" fill="currentColor">
          <path d="M20 2c2.5 5 3.6 9.5 0 15.5C16.4 11.5 17.5 7 20 2Z" />
          <path d="M13 6c3.2 3.2 4.8 7 4.4 12.2-4.4-1.5-6.6-5.2-4.4-12.2Z" opacity="0.9" />
          <path d="M27 6c-3.2 3.2-4.8 7-4.4 12.2 4.4-1.5 6.6-5.2 4.4-12.2Z" opacity="0.9" />
          <path d="M6 12c4.2 1 7.2 3.2 9.4 7.2-4.4.8-7.8-1.4-9.4-7.2Z" opacity="0.75" />
          <path d="M34 12c-4.2 1-7.2 3.2-9.4 7.2 4.4.8 7.8-1.4 9.4-7.2Z" opacity="0.75" />
        </svg>
        <span className="h-px w-14 sm:w-16 bg-gradient-to-l from-transparent via-amber-300/70 to-amber-300" />
      </div>
    );

    const renderBottomTirangaImage = () => (
      <SafeModalImg
        sources={activeMeta.tirangaSources}
        alt=""
        className="pointer-events-none select-none absolute bottom-0 right-0 w-[62%] max-w-[235px] h-auto z-[12] drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]"
      />
    );

    const renderCustomerModeTabs = () => (
      <div className="odop-customer-pill-wrap grid grid-cols-2 p-1 rounded-full">
        <button
          type="button"
          onClick={() => switchMode("login")}
          className={`py-2 px-3 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition-all duration-200 ${
            isLogin ? "odop-customer-pill-active" : "text-slate-200/90 hover:text-white"
          }`}
        >
          <User className="w-3.5 h-3.5 shrink-0" />
          <span>Login (with OTP)</span>
        </button>
        <button
          type="button"
          onClick={() => switchMode("register")}
          className={`py-2 px-3 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition-all duration-200 ${
            isRegister ? "odop-customer-pill-active" : "text-slate-200/90 hover:text-white"
          }`}
        >
          <Edit3 className="w-3.5 h-3.5 shrink-0" />
          <span>Register (with OTP)</span>
        </button>
      </div>
    );

    const renderCustomerOrGuest = (switchLabel, switchTarget, promptText) => (
      <div className="space-y-2.5 pt-1">
        <div className="flex items-center gap-3">
          <span className="h-px flex-1 bg-sky-300/25" />
          <span className="text-[11px] font-bold tracking-widest text-slate-200/90">OR</span>
          <span className="h-px flex-1 bg-sky-300/25" />
        </div>

        <div className="text-center text-xs text-slate-200/90">
          {promptText}{" "}
          <button
            type="button"
            onClick={() => switchMode(switchTarget)}
            className="font-bold text-cyan-300 hover:text-cyan-200 hover:underline underline-offset-2"
          >
            {switchLabel}
          </button>
        </div>

        {typeof onGuestBrowse === "function" && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onGuestBrowse();
            }}
            className="odop-customer-guest-btn w-full py-2.5 px-4 rounded-2xl text-xs font-semibold text-white flex items-center justify-center gap-2.5"
          >
            <Store className="w-4 h-4 text-cyan-300 shrink-0" />
            <span className="text-left sm:text-center leading-snug">
              Browse Public Marketplace &amp; Verify QR without Login →
            </span>
          </button>
        )}
      </div>
    );

    return (
      <div
        onClick={onClose}
        className="odop-auth-backdrop fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto odop-no-scrollbar"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="odop-auth-modal-enter odop-customer-split-shell relative w-full max-w-[440px] md:max-w-[920px] max-h-[94dvh] rounded-[24px] overflow-hidden my-auto"
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="absolute top-3 right-3 md:top-4 md:right-4 z-40 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#071a3e]/85 hover:bg-sky-500/30 border border-sky-300/55 text-sky-100 hover:text-white flex items-center justify-center shadow-[0_0_14px_rgba(56,189,248,0.35)] transition"
          >
            <X className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>

          <div className="relative w-full max-h-[94dvh] overflow-y-auto md:overflow-hidden odop-no-scrollbar">
            {/* MOBILE TOP HERO (< md only) */}
            <div className="md:hidden relative px-4 pt-4 pb-5 text-center overflow-hidden">
              <SafeModalImg
                sources={activeMeta.mobileBgSources}
                alt=""
                className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover object-top opacity-70"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#041438]/75 via-[#061b47]/65 to-[#051536]" />

              <div className="relative z-10 flex items-center gap-2 pr-10 mb-3 text-left">
                <SafeModalImg
                  sources={activeMeta.emblemSources}
                  alt="ODOP Bharat"
                  className="w-8 h-8 object-contain shrink-0 drop-shadow-[0_0_10px_rgba(125,211,252,0.75)]"
                  fallback={<ShieldCheck className="w-7 h-7 text-amber-300 shrink-0" />}
                />
                <div className="leading-tight">
                  <div className="text-sm font-extrabold tracking-tight">
                    <span className="text-white">ODOP</span>{" "}
                    <span className="text-amber-400">Bharat</span>
                  </div>
                  <div className="text-[10px] text-sky-100/85">One District One Product</div>
                </div>
              </div>

              <div className="relative z-10 flex flex-col items-center">
                <div className="flex items-center justify-center gap-3">
                  <div className="w-12 h-12 rounded-full odop-badge-customer flex items-center justify-center shrink-0 overflow-hidden">
                    <SafeModalImg
                      sources={activeMeta.iconSources}
                      alt="Customer Portal"
                      className="w-full h-full object-contain scale-105"
                      fallback={<Users className="w-6 h-6 text-white" />}
                    />
                  </div>
                  <div className="text-left leading-none">
                    <div className="text-2xl font-black italic text-white drop-shadow">Customer</div>
                    <div className="text-2xl font-black italic text-cyan-300 drop-shadow">Portal</div>
                  </div>
                </div>

                <p className="text-xs font-medium text-sky-100/95 mt-2 max-w-[270px] leading-snug drop-shadow">
                  Discover &amp; Buy Authentic ODOP Products from UP
                </p>
                {renderLotusDivider()}
              </div>
            </div>

            {/* MAIN 2-COLUMN SPLIT GRID (DESKTOP) / GLASS CARD (MOBILE) */}
            <div className="relative grid grid-cols-1 md:grid-cols-2 md:min-h-[575px] px-3 pb-4 md:p-0">
              {/* SLOT 1 (LEFT ON DESKTOP): REGISTER FORM */}
              <div
                className={`${
                  !customerHeroOnLeft ? "flex" : "hidden md:flex"
                } flex-col justify-center odop-customer-mobile-card md:rounded-none md:border-0 md:shadow-none md:bg-transparent px-4 py-5 sm:px-6 md:px-9 md:py-7 odop-auth-form-slot ${
                  !customerHeroOnLeft
                    ? "opacity-100 translate-x-0 pointer-events-auto"
                    : "md:opacity-0 md:-translate-x-4 md:pointer-events-none"
                }`}
                aria-hidden={customerHeroOnLeft}
              >
                <form onSubmit={handleStep1Submit} className="w-full max-w-[380px] mx-auto space-y-2.5">
                  <fieldset disabled={customerHeroOnLeft} className="space-y-2.5 border-0 p-0 m-0 min-w-0">
                    {renderPortalSwitcher()}
                    {renderCustomerModeTabs()}

                    <div className="odop-customer-field-wrap">
                      <User className="w-4 h-4 text-sky-200/85 shrink-0" />
                      <span className="h-4 w-px bg-sky-300/25 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <label className="block text-[10px] font-semibold text-sky-200/85 leading-none mb-0.5">
                          Full Name
                        </label>
                        <input
                          type="text"
                          required
                          minLength={2}
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Enter your full name"
                          className="w-full bg-transparent text-[13px] text-white placeholder:text-slate-300/60 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="odop-customer-field-wrap">
                      <Mail className="w-4 h-4 text-sky-200/85 shrink-0" />
                      <span className="h-4 w-px bg-sky-300/25 shrink-0" />
                      <input
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Enter your email"
                        className="flex-1 min-w-0 bg-transparent text-[13px] text-white placeholder:text-slate-300/60 focus:outline-none"
                      />
                    </div>

                    <div className="odop-customer-field-wrap">
                      <Phone className="w-4 h-4 text-sky-200/85 shrink-0" />
                      <span className="h-4 w-px bg-sky-300/25 shrink-0" />
                      <span className="text-xs font-bold text-cyan-300 shrink-0">+91</span>
                      <input
                        type="tel"
                        required
                        inputMode="tel"
                        maxLength={14}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="Enter mobile number"
                        className="flex-1 min-w-0 bg-transparent text-[13px] text-white placeholder:text-slate-300/60 focus:outline-none"
                      />
                    </div>

                    <div className="odop-customer-field-wrap">
                      <Lock className="w-4 h-4 text-sky-200/85 shrink-0" />
                      <span className="h-4 w-px bg-sky-300/25 shrink-0" />
                      <input
                        type={showPassword ? "text" : "password"}
                        required
                        minLength={8}
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Create password"
                        className="flex-1 min-w-0 bg-transparent text-[13px] text-white placeholder:text-slate-300/60 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        className="text-sky-200/80 hover:text-cyan-300 p-0.5 transition"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>

                    <div className={`odop-customer-field-wrap ${passwordsMismatch ? "!border-rose-400" : ""}`}>
                      <Lock className="w-4 h-4 text-sky-200/85 shrink-0" />
                      <span className="h-4 w-px bg-sky-300/25 shrink-0" />
                      <input
                        type={showConfirmPassword ? "text" : "password"}
                        required
                        minLength={8}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Confirm password"
                        className="flex-1 min-w-0 bg-transparent text-[13px] text-white placeholder:text-slate-300/60 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((v) => !v)}
                        aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                        className="text-sky-200/80 hover:text-cyan-300 p-0.5 transition"
                      >
                        {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>

                    {passwordsMismatch && (
                      <div className="text-[11px] font-medium text-rose-300">Passwords do not match.</div>
                    )}

                    {error && isRegister && (
                      <div className="p-2.5 rounded-xl bg-rose-500/20 border border-rose-400/50 text-xs text-rose-200">
                        {error}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={busy || passwordsMismatch}
                      className="odop-customer-send-btn w-full py-2.5 px-4 rounded-2xl disabled:opacity-60 font-bold text-sm flex items-center justify-center gap-2"
                    >
                      <Send className="w-4 h-4 shrink-0" />
                      <span>{busy ? "Sending Verification OTP..." : "Register on Customer Portal (Send OTP)"}</span>
                    </button>

                    {renderCustomerOrGuest("Login (with OTP)", "login", "Already have an account?")}
                  </fieldset>
                </form>
              </div>

              {/* SLOT 2 (RIGHT ON DESKTOP): LOGIN FORM */}
              <div
                className={`${
                  customerHeroOnLeft ? "flex" : "hidden md:flex"
                } flex-col justify-center odop-customer-mobile-card md:rounded-none md:border-0 md:shadow-none md:bg-transparent px-4 py-5 sm:px-6 md:px-9 md:py-8 odop-auth-form-slot ${
                  customerHeroOnLeft
                    ? "opacity-100 translate-x-0 pointer-events-auto"
                    : "md:opacity-0 md:translate-x-4 md:pointer-events-none"
                }`}
                aria-hidden={!customerHeroOnLeft}
              >
                <form onSubmit={handleStep1Submit} className="w-full max-w-[380px] mx-auto space-y-3.5">
                  <fieldset disabled={!customerHeroOnLeft} className="space-y-3.5 border-0 p-0 m-0 min-w-0">
                    <div className="hidden md:flex items-center gap-3.5 pr-8">
                      <div className="w-12 h-12 rounded-full odop-badge-customer flex items-center justify-center shrink-0 overflow-hidden">
                        <SafeModalImg
                          sources={activeMeta.iconSources}
                          alt="Customer Portal"
                          className="w-full h-full object-contain scale-105"
                          fallback={<Users className="w-6 h-6 text-white" />}
                        />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-2xl font-extrabold text-white leading-tight">Customer Portal</h2>
                        <p className="text-xs italic text-sky-200/85 mt-0.5">Discover • Shop • Support</p>
                      </div>
                    </div>

                    {renderPortalSwitcher()}
                    {renderCustomerModeTabs()}

                    <div className="odop-customer-field-wrap">
                      <Mail className="w-4 h-4 text-sky-200/85 shrink-0" />
                      <span className="h-4 w-px bg-sky-300/25 shrink-0" />
                      <input
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Enter your email"
                        className="flex-1 min-w-0 bg-transparent text-sm text-white placeholder:text-slate-300/60 focus:outline-none"
                      />
                    </div>

                    <div className="odop-customer-field-wrap">
                      <Lock className="w-4 h-4 text-sky-200/85 shrink-0" />
                      <span className="h-4 w-px bg-sky-300/25 shrink-0" />
                      <input
                        type={showPassword ? "text" : "password"}
                        required
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter password"
                        className="flex-1 min-w-0 bg-transparent text-sm text-white placeholder:text-slate-300/60 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        className="text-sky-200/80 hover:text-cyan-300 p-0.5 transition"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>

                    {error && isLogin && (
                      <div className="p-2.5 rounded-xl bg-rose-500/20 border border-rose-400/50 text-xs text-rose-200">
                        {error}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={busy}
                      className="odop-customer-send-btn w-full py-2.5 px-4 rounded-2xl disabled:opacity-60 font-bold text-sm flex items-center justify-center gap-2"
                    >
                      <Send className="w-4 h-4 shrink-0" />
                      <span>{busy ? "Sending Verification OTP..." : "Login to Customer Portal (Send OTP)"}</span>
                    </button>

                    {renderCustomerOrGuest("Register (with OTP)", "register", "Don't have an account?")}
                  </fieldset>
                </form>
              </div>

              {/* DESKTOP SLIDING HERITAGE CURTAIN (EXACT ARTISAN-STYLE SMOOTH 560ms SLIDE) */}
              <div
                className={`hidden md:block absolute inset-y-0 left-0 w-1/2 z-20 overflow-hidden odop-auth-curtain ${
                  customerHeroOnLeft ? "odop-auth-curtain-left" : "odop-auth-curtain-right"
                }`}
              >
                <div
                  className={`odop-auth-seam odop-auth-seam-right ${customerHeroOnLeft ? "opacity-100" : "opacity-0"}`}
                  style={{ borderRightColor: activeMeta.seamTint }}
                />
                <div
                  className={`odop-auth-seam odop-auth-seam-left ${!customerHeroOnLeft ? "opacity-100" : "opacity-0"}`}
                  style={{ borderLeftColor: activeMeta.seamTint }}
                />

                {/* Curtain Layer A: Login Hero */}
                <div
                  className={`absolute inset-0 flex flex-col justify-between px-8 py-7 odop-auth-hero-layer ${
                    customerHeroOnLeft
                      ? "opacity-100 translate-x-0 pointer-events-auto"
                      : "opacity-0 -translate-x-5 pointer-events-none"
                  }`}
                  style={{ background: activeMeta.heroGradientLogin }}
                >
                  <SafeModalImg
                    sources={activeMeta.loginBgSources}
                    alt=""
                    className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover object-center opacity-85"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#041232]/72 via-[#071d4d]/48 to-[#04102b]/78" />

                  <div className="relative z-10 flex items-center gap-2.5">
                    <SafeModalImg
                      sources={activeMeta.emblemSources}
                      alt="ODOP Bharat"
                      className="w-10 h-10 object-contain drop-shadow-[0_0_12px_rgba(125,211,252,0.8)]"
                      fallback={<ShieldCheck className="w-8 h-8 text-amber-300" />}
                    />
                    <div className="leading-tight">
                      <div className="text-lg font-extrabold tracking-tight">
                        <span className="text-white">ODOP</span>{" "}
                        <span className="text-amber-400">Bharat</span>
                      </div>
                      <div className="text-[11px] text-sky-100/90">One District One Product</div>
                    </div>
                  </div>

                  <div className="relative z-10 space-y-2.5 my-auto pb-16">
                    <h3 className="text-[42px] leading-[1.03] font-black italic tracking-tight drop-shadow-[0_4px_18px_rgba(0,0,0,0.65)]">
                      <span className="block text-white">Customer</span>
                      <span className="block text-cyan-300">Portal</span>
                    </h3>
                    <p className="text-sm font-semibold italic text-sky-50/95 max-w-[310px] leading-snug drop-shadow">
                      Discover &amp; Buy Authentic ODOP Products from UP
                    </p>
                    <div className="w-fit">{renderLotusDivider()}</div>

                    <div className="grid grid-cols-3 gap-2 pt-1 max-w-[345px]">
                      {customerBadges.map(({ label, icon: BIcon }) => (
                        <div key={label} className="odop-customer-chip px-2.5 py-2 rounded-xl flex items-center gap-1.5">
                          <BIcon className="w-4 h-4 text-amber-300 shrink-0" />
                          <span className="text-[10px] font-semibold text-white leading-tight whitespace-pre-line">
                            {label}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                  
                </div>

                {/* Curtain Layer B: Register Hero */}
                <div
                  className={`absolute inset-0 flex flex-col justify-between px-8 py-7 odop-auth-hero-layer ${
                    !customerHeroOnLeft
                      ? "opacity-100 translate-x-0 pointer-events-auto"
                      : "opacity-0 translate-x-5 pointer-events-none"
                  }`}
                  style={{ background: activeMeta.heroGradientRegister }}
                >
                  <SafeModalImg
                    sources={activeMeta.registerBgSources}
                    alt=""
                    className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover object-center opacity-85"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#041232]/72 via-[#071d4d]/48 to-[#04102b]/78" />

                  <div className="relative z-10 flex items-center gap-3 pr-8">
                    <div className="w-12 h-12 rounded-full odop-badge-customer flex items-center justify-center shrink-0 overflow-hidden">
                      <SafeModalImg
                        sources={activeMeta.iconSources}
                        alt="Customer Portal"
                        className="w-full h-full object-contain scale-105"
                        fallback={<Users className="w-6 h-6 text-white" />}
                      />
                    </div>
                    <div>
                      <div className="text-lg font-extrabold text-white leading-tight">Customer Portal</div>
                      <span className="inline-flex items-center gap-1 mt-1 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-300/45 text-[10.5px] font-semibold text-emerald-200">
                        <CheckCircle2 className="w-3 h-3 text-emerald-300" /> Discover &amp; Shop
                      </span>
                    </div>
                  </div>

                  <div className="relative z-10 space-y-2.5 my-auto pb-16">
                    <h3 className="text-[40px] leading-[1.05] font-black tracking-tight drop-shadow-[0_4px_18px_rgba(0,0,0,0.65)]">
                      <span className="block text-white">Start your</span>
                      <span className="block text-cyan-300">journey.</span>
                    </h3>
                    <p className="text-sm font-semibold text-sky-50/95 max-w-[310px] leading-snug drop-shadow">
                      Discover &amp; Buy Authentic ODOP Products from UP
                    </p>
                    <div className="w-fit">{renderLotusDivider()}</div>

                    <div className="grid grid-cols-3 gap-2 pt-1 max-w-[345px]">
                      {customerBadges.map(({ label, icon: BIcon }) => (
                        <div key={label} className="odop-customer-chip px-2.5 py-2 rounded-xl flex items-center gap-1.5">
                          <BIcon className="w-4 h-4 text-amber-300 shrink-0" />
                          <span className="text-[10px] font-semibold text-white leading-tight whitespace-pre-line">
                            {label}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                  
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ARTISAN & OFFICER SPLIT-CARD MODALS */
  return (
    <div
      onClick={onClose}
      className="odop-auth-backdrop fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`odop-auth-modal-enter relative w-full max-w-[900px] max-h-[93dvh] rounded-[24px] overflow-hidden border bg-[#0c1628]/92 ${activeMeta.cardBorder}`}
      >
        <div className="relative w-full max-h-[93dvh] overflow-y-auto md:overflow-hidden odop-no-scrollbar">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="absolute top-3 right-3 md:top-3.5 md:right-3.5 z-40 p-1.5 rounded-full bg-black/35 hover:bg-black/55 border border-white/15 text-slate-100 hover:text-white transition"
          >
            <X className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>

          <div
            className="md:hidden relative px-5 pt-5 pb-4 text-white overflow-hidden"
            style={{
              background: heroOnLeft ? activeMeta.heroGradientRegister : activeMeta.heroGradientLogin,
            }}
          >
            <SafeModalImg
              sources={heroOnLeft ? activeMeta.registerBgSources : activeMeta.loginBgSources}
              alt=""
              className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover object-center opacity-50"
            />
            <div className="relative z-10 pr-8 flex items-center gap-3.5">
              {isOfficer && (
                <SafeModalImg
                  sources={activeMeta.emblemSources}
                  alt="ODOP Officer Emblem"
                  className="w-12 h-12 object-contain shrink-0 odop-auth-officer-crest"
                  fallback={<Shield className="w-10 h-10 text-emerald-300 shrink-0" />}
                />
              )}
              <div className="min-w-0">
                <div className="text-xl sm:text-2xl font-extrabold leading-tight tracking-tight drop-shadow">
                  {heroOnLeft ? activeMeta.registerHeading : activeMeta.loginHeading}
                </div>
                <div className={`text-xs font-semibold mt-0.5 ${activeMeta.accentText}`}>
                  {activeMeta.subtitle}
                </div>
              </div>
            </div>
          </div>

          <div className="relative grid grid-cols-1 md:grid-cols-2 md:min-h-[565px]">
            <div
              className={`${
                !heroOnLeft ? "flex" : "hidden md:flex"
              } flex-col justify-center px-5 py-6 sm:px-8 sm:py-7 bg-gradient-to-b from-[#132036]/88 to-[#0b1322]/94 odop-auth-form-slot ${
                !heroOnLeft
                  ? "opacity-100 translate-x-0 pointer-events-auto"
                  : "md:opacity-0 md:-translate-x-4 md:pointer-events-none"
              }`}
              aria-hidden={heroOnLeft}
            >
              <form onSubmit={handleStep1Submit} className="w-full max-w-[360px] mx-auto space-y-3.5">
                <fieldset disabled={heroOnLeft} className="space-y-3.5 border-0 p-0 m-0 min-w-0">
                  {renderFormHeader("Sign in to your account")}
                  {renderPortalSwitcher()}
                  {renderModeToggle()}

                  <div>
                    <label className="text-xs font-medium text-slate-200 flex items-center gap-1.5 mb-1">
                      <Mail className="w-3.5 h-3.5 text-slate-300" />
                      Real Email Address (Temp-Mail Blocked)
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Enter your email"
                        className={`${activeMeta.inputClass} w-full pl-9 pr-3 py-2.5 rounded-xl text-sm`}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-medium text-slate-200 flex items-center gap-1.5 mb-1">
                      <Lock className="w-3.5 h-3.5 text-slate-300" />
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type={showPassword ? "text" : "password"}
                        required
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter password"
                        className={`${activeMeta.inputClass} w-full pl-9 pr-10 py-2.5 rounded-xl text-sm`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-amber-300 transition"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {error && !heroOnLeft && (
                    <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={busy}
                    className={`w-full py-2.5 px-4 rounded-xl disabled:opacity-60 font-bold text-sm ${activeMeta.submitBtn}`}
                  >
                    {busy ? "Sending Verification OTP..." : `Login to ${activeMeta.title} (Send OTP)`}
                  </button>

                  <div className="text-center text-xs text-slate-300 pt-0.5">
                    Don&apos;t have an account?{" "}
                    <button
                      type="button"
                      onClick={() => switchMode("register")}
                      className={`font-bold hover:underline underline-offset-2 ${activeMeta.linkText}`}
                    >
                      Register (with OTP)
                    </button>
                  </div>

                  {renderGuestLink()}
                </fieldset>
              </form>
            </div>

            <div
              className={`${
                heroOnLeft ? "flex" : "hidden md:flex"
              } flex-col justify-center px-5 py-6 sm:px-8 sm:py-6 ${
                isOfficer
                  ? "bg-gradient-to-b from-[#0b1b26]/92 to-[#07111a]/96"
                  : "bg-gradient-to-b from-[#132036]/88 to-[#0b1322]/94"
              } odop-auth-form-slot ${
                heroOnLeft
                  ? "opacity-100 translate-x-0 pointer-events-auto"
                  : "md:opacity-0 md:translate-x-4 md:pointer-events-none"
              }`}
              aria-hidden={!heroOnLeft}
            >
              {isOfficer ? (
                <form onSubmit={handleStep1Submit} className="w-full max-w-[360px] mx-auto space-y-4">
                  <fieldset disabled={!isOfficer} className="space-y-4 border-0 p-0 m-0 min-w-0">
                    {renderFormHeader("Authorized District Officer Login")}
                    {renderPortalSwitcher()}
                    {renderModeToggle()}

                    <div>
                      <label className="text-xs font-medium text-slate-200 flex items-center gap-1.5 mb-1">
                        <BadgeCheck className="w-3.5 h-3.5 text-emerald-300" />
                        Officer ID / Official Email
                      </label>
                      <div className="relative">
                        <BadgeCheck className="w-4 h-4 text-emerald-300/70 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          required
                          autoComplete="username"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="Enter officer ID"
                          className={`${activeMeta.inputClass} w-full pl-9 pr-3 py-2.5 rounded-xl text-sm`}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-medium text-slate-200 flex items-center gap-1.5 mb-1">
                        <Lock className="w-3.5 h-3.5 text-emerald-300" />
                        Passcode
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-emerald-300/70 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type={showPassword ? "text" : "password"}
                          required
                          autoComplete="current-password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Enter passcode"
                          className={`${activeMeta.inputClass} w-full pl-9 pr-10 py-2.5 rounded-xl text-sm`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? "Hide passcode" : "Show passcode"}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-emerald-300 transition"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {error && isOfficer && (
                      <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200">
                        {error}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={busy}
                      className={`w-full py-2.5 px-4 rounded-xl disabled:opacity-60 font-bold text-sm ${activeMeta.submitBtn}`}
                    >
                      {busy ? "Sending Verification OTP..." : "Login to Officer Portal (Send OTP)"}
                    </button>

                    <div className="text-center text-[11px] text-emerald-200/75 flex items-center justify-center gap-1.5 pt-0.5">
                      <Shield className="w-3.5 h-3.5 text-emerald-300" />
                      <span>2-Step Email OTP &amp; Tamper-Evident Audit Logging</span>
                    </div>
                  </fieldset>
                </form>
              ) : (
                <form onSubmit={handleStep1Submit} className="w-full max-w-[360px] mx-auto space-y-2.5">
                  <fieldset disabled={!isRegister} className="space-y-2.5 border-0 p-0 m-0 min-w-0">
                    {renderFormHeader("Create your account")}
                    {renderPortalSwitcher()}
                    {renderModeToggle()}

                    <div>
                      <label className="text-[11.5px] font-medium text-slate-200 flex items-center gap-1.5 mb-0.5">
                        <User className="w-3 h-3 text-slate-300" />
                        Full Name
                      </label>
                      <div className="relative">
                        <User className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          required
                          minLength={2}
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Enter your full name"
                          className={`${activeMeta.inputClass} w-full pl-9 pr-3 py-2 rounded-xl text-[13px]`}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[11.5px] font-medium text-slate-200 flex items-center gap-1.5 mb-0.5">
                        <Mail className="w-3 h-3 text-slate-300" />
                        Real Email Address (Temp-Mail Blocked)
                      </label>
                      <div className="relative">
                        <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="email"
                          required
                          autoComplete="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="Enter your email"
                          className={`${activeMeta.inputClass} w-full pl-9 pr-3 py-2 rounded-xl text-[13px]`}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[11.5px] font-medium text-slate-200 flex items-center gap-1.5 mb-0.5">
                        <Phone className="w-3 h-3 text-amber-300" />
                        10-Digit Indian Mobile Number (1 Account per Number)
                      </label>
                      <div className="relative">
                        <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="tel"
                          required
                          inputMode="tel"
                          maxLength={14}
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="Enter your phone"
                          className={`${activeMeta.inputClass} w-full pl-9 pr-3 py-2 rounded-xl text-[13px]`}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-[11.5px] font-medium text-slate-200 flex items-center gap-1 mb-0.5">
                          <Lock className="w-3 h-3 text-slate-300" />
                          Password
                        </label>
                        <div className="relative">
                          <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type={showPassword ? "text" : "password"}
                            required
                            minLength={8}
                            autoComplete="new-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Enter password"
                            className={`${activeMeta.inputClass} w-full pl-8 pr-8 py-2 rounded-xl text-[13px]`}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((v) => !v)}
                            aria-label={showPassword ? "Hide password" : "Show password"}
                            className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-amber-300 transition"
                          >
                            {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="text-[11.5px] font-medium text-slate-200 flex items-center gap-1 mb-0.5">
                          <Lock className="w-3 h-3 text-slate-300" />
                          Confirm Password
                        </label>
                        <div className="relative">
                          <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type={showConfirmPassword ? "text" : "password"}
                            required
                            minLength={8}
                            autoComplete="new-password"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder="Confirm password"
                            className={`${activeMeta.inputClass} w-full pl-8 pr-8 py-2 rounded-xl text-[13px] ${
                              passwordsMismatch ? "!border-rose-400" : ""
                            }`}
                          />
                          <button
                            type="button"
                            onClick={() => setShowConfirmPassword((v) => !v)}
                            aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                            className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-amber-300 transition"
                          >
                            {showConfirmPassword ? (
                              <EyeOff className="w-3.5 h-3.5" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    {passwordsMismatch && (
                      <div className="text-[11px] font-medium text-rose-300">
                        Passwords do not match.
                      </div>
                    )}

                    <div>
                      <label className="text-[11.5px] font-medium text-slate-200 flex items-center gap-1.5 mb-0.5">
                        <MapPin className="w-3 h-3 text-amber-300" />
                        Your UP ODOP District
                      </label>
                      <select
                        value={districtId}
                        onChange={(e) => setDistrictId(e.target.value)}
                        className={`${activeMeta.inputClass} w-full px-3 py-2 rounded-xl text-[13px] bg-[#132036]`}
                      >
                        {(districts || []).map((d) => (
                          <option
                            key={d.district_id}
                            value={d.district_id}
                            className="bg-[#0f172a] text-white"
                          >
                            {d.name_en} — {d.odop_product_en} ({d.district_id})
                          </option>
                        ))}
                      </select>
                    </div>

                    {error && isRegister && (
                      <div className="p-2 rounded-xl bg-rose-500/15 border border-rose-400/45 text-xs text-rose-200">
                        {error}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={busy || passwordsMismatch}
                      className={`w-full py-2.5 px-4 rounded-xl disabled:opacity-60 font-bold text-sm mt-1 ${activeMeta.submitBtn}`}
                    >
                      {busy ? "Sending Verification OTP..." : `Register on ${activeMeta.title} (Send OTP)`}
                    </button>

                    <div className="text-center text-xs text-slate-300 pt-0.5">
                      Already have an account?{" "}
                      <button
                        type="button"
                        onClick={() => switchMode("login")}
                        className={`font-bold hover:underline underline-offset-2 ${activeMeta.linkText}`}
                      >
                        Login (with OTP)
                      </button>
                    </div>

                    {renderGuestLink()}
                  </fieldset>
                </form>
              )}
            </div>

            <div
              className={`hidden md:block absolute inset-y-0 left-0 w-1/2 z-20 overflow-hidden odop-auth-curtain ${
                heroOnLeft ? "odop-auth-curtain-left" : "odop-auth-curtain-right"
              }`}
            >
              <div
                className={`odop-auth-seam odop-auth-seam-right ${heroOnLeft ? "opacity-100" : "opacity-0"}`}
                style={{ borderRightColor: activeMeta.seamTint }}
              />
              <div
                className={`odop-auth-seam odop-auth-seam-left ${!heroOnLeft ? "opacity-100" : "opacity-0"}`}
                style={{ borderLeftColor: activeMeta.seamTint }}
              />

              <div
                className={`absolute inset-0 flex flex-col justify-center px-9 py-9 odop-auth-hero-layer ${
                  heroOnLeft
                    ? "opacity-100 translate-x-0 pointer-events-auto"
                    : "opacity-0 -translate-x-5 pointer-events-none"
                }`}
                style={{ background: activeMeta.heroGradientRegister }}
              >
                <SafeModalImg
                  sources={activeMeta.registerBgSources}
                  alt=""
                  className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover object-center opacity-95"
                />
                <div
                  className={`pointer-events-none absolute inset-0 ${
                    isOfficer
                      ? "bg-gradient-to-b from-[#031f1a]/55 via-[#031915]/28 to-[#02120f]/68"
                      : "bg-gradient-to-r from-black/28 via-black/14 to-black/32"
                  }`}
                />

                <div className="relative z-10 space-y-3 max-w-[345px]">
                  {isOfficer && (
                    <div className="mb-1">
                      <SafeModalImg
                        sources={activeMeta.emblemSources}
                        alt="ODOP Officer Crest"
                        className="w-20 h-20 object-contain odop-auth-officer-crest select-none pointer-events-none"
                        fallback={
                          <div className="w-16 h-16 rounded-full odop-badge-officer flex items-center justify-center">
                            <Shield className="w-8 h-8 text-white" />
                          </div>
                        }
                      />
                    </div>
                  )}

                  <h3 className="text-[36px] xl:text-[39px] leading-[1.06] font-extrabold text-white tracking-tight drop-shadow-[0_4px_16px_rgba(0,0,0,0.6)]">
                    {activeMeta.registerHeading}
                  </h3>
                  <div className={`text-sm font-bold drop-shadow ${activeMeta.accentText}`}>
                    {activeMeta.subtitle}
                  </div>
                  <p className="text-xs leading-relaxed text-slate-100/90 drop-shadow">
                    {activeMeta.registerDesc}
                  </p>

                  {activeMeta.registerChips.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-2">
                      {activeMeta.registerChips.map((chip) => {
                        const ChipIcon = chip.icon;
                        return (
                          <span
                            key={chip.label}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium text-white backdrop-blur-sm border ${
                              isOfficer
                                ? "bg-emerald-950/55 border-emerald-300/35"
                                : "bg-white/10 border-white/25"
                            }`}
                          >
                            <ChipIcon className={`w-3 h-3 ${activeMeta.chipIconColor}`} />
                            {chip.label}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div
                className={`absolute inset-0 flex flex-col justify-center px-9 py-10 odop-auth-hero-layer ${
                  !heroOnLeft
                    ? "opacity-100 translate-x-0 pointer-events-auto"
                    : "opacity-0 translate-x-5 pointer-events-none"
                }`}
                style={{ background: activeMeta.heroGradientLogin }}
              >
                <SafeModalImg
                  sources={activeMeta.loginBgSources}
                  alt=""
                  className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover object-center opacity-95"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-l from-black/28 via-black/14 to-black/32" />

                <div className="relative z-10 space-y-3 max-w-[330px]">
                  <h3 className="text-[40px] leading-[1.06] font-extrabold text-white tracking-tight drop-shadow-[0_4px_16px_rgba(0,0,0,0.55)]">
                    {activeMeta.loginHeading}
                  </h3>
                  <div className={`text-sm font-bold drop-shadow ${activeMeta.accentText}`}>
                    {activeMeta.subtitle}
                  </div>
                  <p className="text-xs leading-relaxed text-amber-50/90 drop-shadow">
                    {activeMeta.loginDesc}
                  </p>
                  {activeMeta.loginChips.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-2">
                      {activeMeta.loginChips.map((chip) => {
                        const ChipIcon = chip.icon;
                        return (
                          <span
                            key={chip.label}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/25 text-[11px] font-medium text-white backdrop-blur-sm"
                          >
                            <ChipIcon className={`w-3 h-3 ${activeMeta.chipIconColor}`} />
                            {chip.label}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
