import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Bell,
  Calculator,
  CheckCircle2,
  ChevronDown,
  Compass,
  FileText,
  Home,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  Phone,
  PieChart,
  QrCode,
  Radio,
  RefreshCw,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { API_BASE_URL, api, setUnauthorizedHandler } from "./api/client";
import { clearSession, loadSession, safeImageUrl } from "./utils/security";
import { stopVoice } from "./utils/offlineVoice";
import HomeDashboard from "./components/HomeDashboard";
import UPHeritage3DMap from "./components/UPHeritage3DMap";
import CustomerMarketplaceDashboard from "./components/CustomerMarketplaceDashboard";
import SubsidyAndAadhaarPanel from "./components/SubsidyAndAadhaarPanel";
import EncryptedChatPanel from "./components/EncryptedChatPanel";
import ArtisanStudioPanel from "./components/ArtisanStudioPanel";
import OfficerConsolePanel from "./components/OfficerConsolePanel";
import AuthModal from "./components/AuthModal";

const IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes idle auto-logout

function InnerBrandLogo() {
  const sources = ["/images/odop-logo-up.png", "/images/odop-logo-up.jpg", "/images/odop-logo.png"];
  const [idx, setIdx] = useState(0);
  const src = idx < sources.length ? safeImageUrl(sources[idx]) : null;

  if (!src) {
    return (
      <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-600 flex items-center justify-center shadow-lg shadow-amber-500/20 shrink-0">
        <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6 text-slate-950" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt="ODOP Bharat"
      onError={() => setIdx((prev) => prev + 1)}
      className="w-10 h-10 sm:w-11 sm:h-11 object-contain shrink-0 drop-shadow-[0_0_10px_rgba(125,211,252,0.75)]"
    />
  );
}

function BannerBgImage({ sources, opacityClass = "opacity-100" }) {
  const [idx, setIdx] = useState(0);
  const src = idx < sources.length ? safeImageUrl(sources[idx]) : null;
  if (!src) return null;

  return (
    <img
      src={src}
      alt=""
      onError={() => setIdx((prev) => prev + 1)}
      className={`pointer-events-none select-none absolute inset-0 w-full h-full object-cover object-center ${opacityClass}`}
    />
  );
}

export default function App() {
  const [user, setUser] = useState(() => loadSession()?.user || null);
  const [activeTab, setActiveTab] = useState(() => {
    const saved = loadSession()?.user;
    if (saved?.role === "artisan") return "artisan";
    if (saved?.role === "verifier") return "officer";
    return "home";
  });
  const [officerSection, setOfficerSection] = useState("console");
  const [officerTabCounts, setOfficerTabCounts] = useState({});
  const [authModalState, setAuthModalState] = useState(null); // { portal, lockPortal } | null
  const [infoModal, setInfoModal] = useState(null); // "about" | "contact" | null
  const [innerMobileNav, setInnerMobileNav] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef(null);

  const [districtsData, setDistrictsData] = useState(null);
  const [languages, setLanguages] = useState([]);
  const [marketDistrictFilter, setMarketDistrictFilter] = useState("");
  const [activeChatId, setActiveChatId] = useState(null);
  const [backendOnline, setBackendOnline] = useState(true);
  const [idleNotice, setIdleNotice] = useState(false);
  const [retrying, setRetrying] = useState(false);

  const openAuthModal = useCallback((portal = "buyer", lockPortal = false) => {
    setIdleNotice(false);
    setAuthModalState({ portal, lockPortal });
  }, []);

  // Hard Zero-Trust Route Guard: Seller Studio never stays active for non-sellers
  useEffect(() => {
    if (activeTab === "artisan" && user?.role !== "artisan") {
      setActiveTab("home");
    }
    if (user?.role === "verifier" && activeTab !== "officer") {
    setActiveTab("officer");
  }
  if (activeTab === "officer" && user?.role !== "verifier") {
      setActiveTab("home");
    }
    if ((activeTab === "subsidies" || activeTab === "chat") && user?.role !== "buyer") {
      if (user?.role === "artisan") setActiveTab("artisan");
      else setActiveTab("home");
    }
  }, [activeTab, user?.role]);

  // Zero-Trust Role-Aware Navigation Guard
  const handleNavigate = useCallback(
    (tabId) => {
      if (tabId === "subsidies") {
        if (user?.role === "artisan") {
          setActiveTab("artisan");
          return;
        }
        if (user?.role === "buyer") {
          setActiveTab("subsidies");
          return;
        }
        openAuthModal("artisan", true);
        return;
      }

      if (tabId === "artisan") {
        if (user?.role === "artisan") {
          setActiveTab("artisan");
        } else {
          openAuthModal("artisan", true);
        }
        return;
      }

      if (tabId === "officer") {
        if (user?.role === "verifier") {
          setActiveTab("officer");
        } else {
          openAuthModal("verifier", true);
        }
        return;
      }

      if (tabId === "chat") {
        if (user?.role === "artisan") {
          setActiveTab("artisan");
        } else if (user?.role === "buyer") {
          setActiveTab("chat");
        } else {
          openAuthModal("buyer", false);
        }
        return;
      }

      setActiveTab(tabId);
    },
    [user?.role, openAuthModal]
  );

  const handleLogout = useCallback(async (isIdle = false) => {
    stopVoice();
    try {
      await api.logout();
    } catch {
      // Clear local session regardless
    }
    clearSession();
    setUser(null);
    setActiveChatId(null);
    setOfficerSection("console");
    setOfficerTabCounts({});
    setActiveTab("home");
    setInnerMobileNav(false);
    setProfileMenuOpen(false);
    if (isIdle) setIdleNotice(true);
  }, []);

  const syncBackendData = useCallback(async () => {
    setRetrying(true);
    try {
      const [healthRes, distRes, langRes] = await Promise.allSettled([
        api.health(),
        api.getDistricts(false),
        api.getLanguages(),
      ]);

      if (distRes.status === "fulfilled" && distRes.value) {
        setDistrictsData(distRes.value);
      }
      if (langRes.status === "fulfilled" && langRes.value) {
        setLanguages(langRes.value?.languages || []);
      }

      const reachable = healthRes.status === "fulfilled" || distRes.status === "fulfilled";
      setBackendOnline(reachable);
    } finally {
      setRetrying(false);
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
      setActiveChatId(null);
      setOfficerSection("console");
      setOfficerTabCounts({});
      setProfileMenuOpen(false);
      setActiveTab("home");
    });

    if (loadSession()?.access_token) {
      api
        .me()
        .then((freshUser) => {
          setUser(freshUser);
          if (freshUser?.role === "artisan") setActiveTab("artisan");
          else if (freshUser?.role === "verifier") setActiveTab("officer");
        })
        .catch(() => {
          clearSession();
          setUser(null);
          setActiveTab("home");
        });
    }

    syncBackendData();
    return () => stopVoice();
  }, [syncBackendData]);

  useEffect(() => {
    if (!infoModal) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setInfoModal(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [infoModal]);

  useEffect(() => {
    if (!profileMenuOpen) return undefined;
    const onMouseDown = (e) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target)) {
        setProfileMenuOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") setProfileMenuOpen(false);
    };
    document.addEventListener("mousedown", onMouseDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [profileMenuOpen]);

  // 30-Minute Idle Auto-Logout Guard
  useEffect(() => {
    if (!user) return undefined;
    let idleTimer = setTimeout(() => handleLogout(true), IDLE_TIMEOUT_MS);
    const resetTimer = () => {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => handleLogout(true), IDLE_TIMEOUT_MS);
    };
    const events = ["mousemove", "keydown", "click", "touchstart", "scroll"];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    return () => {
      clearTimeout(idleTimer);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [user, handleLogout]);

  // Strict Role-Based Navigation Isolation (Seller Studio has NO outer navbar!)
  const isOfficer = user?.role === "verifier";
  const navTabs = [
    { id: "home", label: "Home", icon: Home, visible: !isOfficer },
    { id: "map", label: "3D UP Map (75)", icon: Compass, visible: !isOfficer },
    { id: "market", label: "Marketplace & QR", icon: ShoppingBag, visible: !isOfficer },
    {
      id: "subsidies",
      label: "Aadhaar KYC",
      icon: Calculator,
      visible: user?.role === "buyer",
    },
    {
      id: "chat",
      label: "13-Lang Chat",
      icon: MessageSquare,
      visible: user?.role === "buyer",
    },
    { id: "artisan", label: "Seller Studio", icon: Sparkles, visible: user?.role === "artisan" },
    { id: "officer", label: "Officer Console", icon: Shield, visible: user?.role === "verifier" },
  ].filter((t) => t.visible);

  const officerNavTabs = [
    { id: "console", label: "Officer Console", icon: Shield },
    { id: "batches", label: "GI & QR", icon: QrCode },
    { id: "escrow", label: "Escrow & DBT", icon: FileText },
    { id: "disputes", label: "Disputes", icon: MessageSquare },
    { id: "support", label: "Support", icon: Bell },
    { id: "appeals", label: "Appeals", icon: PieChart },
    { id: "sentinel", label: "AI Sentinel", icon: Radio },
  ];

  const authModal = authModalState && (
    <AuthModal
      initialPortal={authModalState.portal}
      lockPortal={authModalState.lockPortal}
      districts={districtsData?.districts || []}
      onClose={() => setAuthModalState(null)}
      onGuestBrowse={() => setActiveTab("market")}
      onAuthSuccess={(loggedInUser) => {
        setIdleNotice(false);
        setOfficerSection("console");
        setOfficerTabCounts({});
        setUser(loggedInUser);
        if (loggedInUser.role === "verifier") setActiveTab("officer");
        else if (loggedInUser.role === "artisan") setActiveTab("artisan");
        else setActiveTab("market");
      }}
    />
  );

  const sharedInfoModal = infoModal && (
    <div
      onClick={() => setInfoModal(null)}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-card rounded-2xl max-w-lg w-full max-h-[90dvh] overflow-y-auto odop-no-scrollbar p-5 sm:p-6 space-y-4 border border-sky-400/35"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2">
            {infoModal === "about" ? (
              <>
                <ShieldCheck className="w-5 h-5 text-amber-400" /> About ODOP Bharat
              </>
            ) : (
              <>
                <Phone className="w-5 h-5 text-emerald-400" /> Contact &amp; Help Center
              </>
            )}
          </h3>
          <button type="button" onClick={() => setInfoModal(null)} className="text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {infoModal === "about" ? (
          <div className="space-y-3 text-sm text-slate-200 leading-relaxed">
            <p>
              <strong>ODOP Bharat</strong> brings Uttar Pradesh&apos;s One District One Product ecosystem onto a
              zero-trust platform connecting global buyers, verified artisans, and district verification officers.
            </p>
            <ul className="space-y-1.5 text-xs text-slate-300">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                Zero-Login HMAC-SHA256 QR Heritage Passports &amp; 3D 75-District Spatial Map
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                100% Offline AI Bilingual Listing Studio &amp; Browser-Local Sweet Female Voice
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                Envelope AES-256-GCM Vaulted Aadhaar KYC (UIDAI Verhoeff) &amp; 13-Language Encrypted Chat
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                Official Margin Money &amp; MDA Export Fair Subsidy Calculators + Tamper-Evident Audit Chain
              </li>
            </ul>
            <div className="pt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setInfoModal(null);
                  handleNavigate("map");
                }}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
              >
                Explore 3D UP Map
              </button>
              <button
                type="button"
                onClick={() => {
                  setInfoModal(null);
                  handleNavigate("artisan");
                }}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white text-xs font-semibold"
              >
                Artisan Studio &amp; Subsidies
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3 text-sm text-slate-200">
            <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-700 text-xs space-y-1">
              <div className="font-bold text-amber-300">Team SigmaShield — Hack Uttar Pradesh 2026</div>
              <div className="text-slate-300">Kanpur, Uttar Pradesh</div>
              <div className="text-slate-400 pt-1 break-all">
                Backend Status:{" "}
                <strong className={backendOnline ? "text-emerald-300" : "text-rose-300"}>
                  {backendOnline ? "Connected" : "Offline"}
                </strong>{" "}
                ({API_BASE_URL})
              </div>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Agar anti-abuse lockout ki wajah se device block ho gaya ho, to login screen par automatically{" "}
              <strong>Help Center Unblock Appeal</strong> form khul jaata hai jise District Officer{" "}
              <code className="text-amber-300">Officer Console</code> se review aur unblock karte hain.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setInfoModal(null);
                  openAuthModal("buyer", false);
                }}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
              >
                Open Login / Help Appeal
              </button>
              <button
                type="button"
                onClick={syncBackendData}
                disabled={retrying}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${retrying ? "animate-spin" : ""}`} /> Check Backend
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  // 1. STRICT STANDALONE SELLER STUDIO — Opens ONLY when user.role === "artisan"
  if (user?.role === "artisan" && activeTab === "artisan") {
    return (
      <>
        <ArtisanStudioPanel
          user={user}
          districts={districtsData?.districts || []}
          districtsData={districtsData}
          languages={languages}
          initialChatId={activeChatId}
          onLogout={() => handleLogout(false)}
        />
        {sharedInfoModal}
        {authModal}
      </>
    );
  }

  // 2. Full-bleed ODOP Bharat Home Dashboard
  if (activeTab === "home") {
    return (
      <>
        {idleNotice && !user && (
          <div className="bg-sky-500/20 border-b border-sky-400/40 text-sky-100 text-xs text-center py-2 px-4">
            Session automatically locked after 30 minutes of inactivity. Please sign in again.
          </div>
        )}
        <HomeDashboard
          user={user}
          districtsData={districtsData}
          languages={languages}
          backendOnline={backendOnline}
          onNavigate={handleNavigate}
          onOpenAuth={openAuthModal}
          onOpenAbout={() => setInfoModal("about")}
          onOpenContact={() => setInfoModal("contact")}
          onLogout={() => handleLogout(false)}
        />
        {sharedInfoModal}
        {authModal}
      </>
    );
  }

  // 2.5 Full-bleed Customer Marketplace Dashboard (Image 2 Design — 100% Live API Connected)
  if (activeTab === "market") {
    return (
      <>
        <CustomerMarketplaceDashboard
          user={user}
          districtsData={districtsData}
          languages={languages}
          selectedDistrictFilter={marketDistrictFilter}
          onClearDistrictFilter={() => setMarketDistrictFilter("")}
          onNavigate={handleNavigate}
          onOpenAuth={openAuthModal}
          onLogout={() => handleLogout(false)}
          onStartChatSuccess={(inqId) => {
            setActiveChatId(inqId);
            setActiveTab(user?.role === "artisan" ? "artisan" : "chat");
          }}
        />
        {sharedInfoModal}
        {authModal}
      </>
    );
  }

  // 3. Dedicated Full-Frame Map Page
  if (activeTab === "map") {
    return (
      <>
        <UPHeritage3DMap
          districtsData={districtsData}
          user={user}
          onNavigate={handleNavigate}
          onOpenAuth={() => openAuthModal("buyer", false)}
          onLogout={() => handleLogout(false)}
          onSelectDistrictForMarket={(distId) => {
            setMarketDistrictFilter(distId);
            setActiveTab("market");
          }}
        />
        {sharedInfoModal}
        {authModal}
      </>
    );
  }

  // 4. All Other Inner Pages (Marketplace, Buyer KYC, Buyer Chat, Officer Console)
  return (
    <div className="relative min-h-screen odop-hero-bg text-slate-100 flex flex-col overflow-x-hidden odop-no-scrollbar">
      <header className="sticky top-0 z-40 bg-[#020818] border-b border-cyan-400/35 shadow-[0_6px_26px_rgba(0,0,0,0.75)] shrink-0">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <BannerBgImage sources={["/images/header-banner.png", "/images/header-banner.jpg"]} />
          <div className="absolute inset-0 bg-[#020818]/25" />
        </div>

        <div className="relative z-10 w-full px-3 sm:px-5 lg:px-7 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 lg:gap-5 min-w-0">
            <button
              type="button"
              onClick={() => {
                setInnerMobileNav(false);
                if (isOfficer) {
                  setActiveTab("officer");
                  setOfficerSection("console");
                } else {
                  setActiveTab("home");
                }
              }}
              className="flex items-center gap-2.5 text-left min-w-0 shrink-0"
            >
              <InnerBrandLogo />
              <div className="min-w-0">
                <div className="text-base sm:text-xl font-extrabold tracking-tight odop-wordmark-serif leading-none flex items-center gap-2 drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
                  <span className="truncate">
                    <span className="text-white">ODOP</span>{" "}
                    <span className="text-amber-400">Bharat</span>
                  </span>
                </div>
                <div className="hidden md:block text-[10.5px] italic text-sky-100/90 mt-0.5 truncate drop-shadow">
                  One District • One Product • Global Pride
                </div>
              </div>
            </button>

            <div className="hidden lg:block h-7 w-px bg-white/30 shrink-0" />

            <nav className="hidden lg:flex items-center gap-1.5 xl:gap-2">
              {isOfficer && activeTab === "officer"
                ? officerNavTabs.map((t) => {
                    const Icon = t.icon;
                    const isActive = officerSection === t.id;
                    const count = officerTabCounts[t.id] || 0;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setOfficerSection(t.id)}
                        className={`px-2.5 xl:px-3 py-1.5 rounded-full text-[11px] xl:text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
                          isActive ? "odop-cyan-pill-active" : "odop-nav-pill"
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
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
                  })
                : navTabs.map((t) => {
                    const Icon = t.icon;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => handleNavigate(t.id)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
                          activeTab === t.id ? "odop-cyan-pill-active" : "odop-nav-pill"
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {t.label}
                      </button>
                    );
                  })}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {user ? (
              <div className="hidden sm:block relative" ref={profileMenuRef}>
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((v) => !v)}
                  aria-expanded={profileMenuOpen}
                  aria-haspopup="menu"
                  className="flex items-center gap-2.5 pl-3 pr-2 py-1 rounded-full bg-[#071534]/85 hover:bg-[#0b1f4a]/95 border border-sky-400/40 hover:border-cyan-300/75 transition shadow-[0_0_14px_rgba(56,189,248,0.22)]"
                >
                  <div className="text-right hidden xl:block leading-tight">
                    <div className="text-xs font-bold text-white max-w-[175px] truncate">{user.full_name}</div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                      {user.role === "verifier" ? `Officer (${user.district_id})` : user.role}
                    </div>
                  </div>
                  <span className="w-8 h-8 rounded-full bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-700 border border-sky-200/70 flex items-center justify-center shadow-[0_0_12px_rgba(56,189,248,0.65)] shrink-0">
                    <User className="w-4 h-4 text-white" />
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-sky-200 transition-transform ${profileMenuOpen ? "rotate-180" : ""}`}
                  />
                </button>

                {profileMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 top-full mt-2 w-64 rounded-2xl bg-[#06122e]/98 border border-sky-400/45 shadow-[0_18px_48px_rgba(2,6,23,0.88)] backdrop-blur-xl p-3 space-y-2.5 z-50"
                  >
                    <div className="flex items-center gap-2.5 pb-2.5 border-b border-sky-400/20">
                      <span className="w-9 h-9 rounded-full bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-700 border border-sky-200/70 flex items-center justify-center shrink-0">
                        <User className="w-4 h-4 text-white" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">{user.full_name}</div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300 truncate">
                          {user.role === "verifier" ? `Officer (${user.district_id})` : user.role}
                        </div>
                        {user.email && (
                          <div className="text-[10px] text-sky-200/80 truncate mt-0.5">{user.email}</div>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        handleLogout(false);
                      }}
                      className="w-full px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/45 text-rose-100 text-xs font-bold flex items-center justify-center gap-2 transition"
                    >
                      <LogOut className="w-3.5 h-3.5 text-rose-300" /> Logout Securely
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal("buyer", false)}
                className="hidden sm:flex px-3.5 py-1.5 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 text-xs font-bold items-center gap-1.5 shadow-[0_0_14px_rgba(251,191,36,0.55)]"
              >
                <Lock className="w-3.5 h-3.5" /> Login / Portal
              </button>
            )}

            <button
              type="button"
              onClick={() => setInnerMobileNav((v) => !v)}
              className="lg:hidden p-2 rounded-xl bg-[#081533]/90 border border-sky-300/40 text-white"
              aria-label="Toggle menu"
            >
              {innerMobileNav ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {innerMobileNav && (
          <div className="relative z-10 lg:hidden border-t border-white/10 bg-[#05102d]/98 px-4 py-3 space-y-2">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {isOfficer && activeTab === "officer"
                ? officerNavTabs.map((t) => {
                    const Icon = t.icon;
                    const isActive = officerSection === t.id;
                    const count = officerTabCounts[t.id] || 0;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setOfficerSection(t.id);
                          setInnerMobileNav(false);
                        }}
                        className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-1.5 transition ${
                          isActive ? "odop-cyan-pill-active" : "odop-nav-pill"
                        }`}
                      >
                        <span className="flex items-center gap-1.5 min-w-0">
                          <Icon className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{t.label}</span>
                        </span>
                        {count > 0 && (
                          <span
                            className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold leading-none shrink-0 ${
                              isActive
                                ? "bg-slate-950 text-amber-300"
                                : t.id === "disputes" || t.id === "sentinel"
                                ? "bg-rose-600 text-white"
                                : "bg-sky-400 text-slate-950"
                            }`}
                          >
                            {count}
                          </span>
                        )}
                      </button>
                    );
                  })
                : navTabs.map((t) => {
                    const Icon = t.icon;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          handleNavigate(t.id);
                          setInnerMobileNav(false);
                        }}
                        className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
                          activeTab === t.id ? "odop-cyan-pill-active" : "odop-nav-pill"
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{t.label}</span>
                      </button>
                    );
                  })}
            </div>
            <div className="sm:hidden pt-1">
              {user ? (
                <button
                  type="button"
                  onClick={() => handleLogout(false)}
                  className="w-full py-2 rounded-xl bg-rose-500/20 border border-rose-500/40 text-xs font-semibold text-white flex items-center justify-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5" /> Logout ({user.full_name})
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setInnerMobileNav(false);
                    openAuthModal("buyer", false);
                  }}
                  className="w-full py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Lock className="w-3.5 h-3.5" /> Login / Portal
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {idleNotice && !user && (
        <div className="relative z-20 bg-sky-500/15 border-b border-sky-500/40 text-sky-200 text-xs text-center py-1.5 px-4 shrink-0">
          Session automatically locked after 30 minutes of inactivity to protect your account. Please sign in again.
        </div>
      )}

      {!backendOnline && (
        <div className="relative z-20 bg-amber-500/15 border-b border-amber-500/40 text-amber-200 text-xs py-1.5 px-4 flex flex-wrap items-center justify-center gap-3 shrink-0">
          <span>
            Connecting to ODOP Bharat cloud server (first wake-up may take 20–30 seconds). Tap Retry in a moment.
          </span>
          <button
            type="button"
            onClick={syncBackendData}
            disabled={retrying}
            className="px-2.5 py-0.5 rounded-lg bg-amber-500 text-slate-950 font-bold text-[11px] flex items-center gap-1"
          >
            <RefreshCw className={`w-3 h-3 ${retrying ? "animate-spin" : ""}`} /> Retry
          </button>
        </div>
      )}

      <main className="relative z-20 flex-1 max-w-7xl w-full mx-auto px-3.5 sm:px-6 py-5 sm:py-7">


        {activeTab === "subsidies" && user?.role === "buyer" && (
          <SubsidyAndAadhaarPanel user={user} districts={districtsData?.districts || []} />
        )}

        {activeTab === "chat" && user?.role === "buyer" && (
          <EncryptedChatPanel user={user} languages={languages} initialInquiryId={activeChatId} />
        )}

        {activeTab === "officer" && user?.role === "verifier" && (
          <OfficerConsolePanel
            user={user}
            activeSection={officerSection}
            onSectionChange={setOfficerSection}
            onCountsChange={setOfficerTabCounts}
          />
        )}
      </main>

      <footer className="relative z-20 border-t border-cyan-400/25 bg-[#020818] overflow-hidden shrink-0">
        <BannerBgImage sources={["/images/footer-banner.png", "/images/footer-banner.jpg"]} />
        <div className="relative z-10 w-full px-6 sm:px-16 lg:px-24 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm sm:text-lg text-white odop-script-tagline drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)] leading-none">
            Vocal for Local • Made in Uttar Pradesh
          </span>
          <span className="hidden sm:inline text-[11px] text-sky-100/85 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
            ODOP Bharat • Team SigmaShield (Kanpur, UP)
          </span>
        </div>
      </footer>

      {sharedInfoModal}
      {authModal}
    </div>
  );
}
