import React, { useMemo, useState } from "react";
import { ArrowRight, LogOut, Menu, ShieldCheck, X } from "lucide-react";
import { safeImageUrl } from "../utils/security";

/* ---------- Solid Navbar Icons ---------- */
function NavHomeIcon({ active }) {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="currentColor">
      <path d="M12 2.8 2.6 10.6c-.5.4-.2 1.2.4 1.2h2v8.4c0 .6.5 1 1 1h4.1v-5.6h3.8v5.6H18c.6 0 1-.5 1-1v-8.4h2c.6 0 .9-.8.4-1.2L12 2.8Z" />
      <rect x="10.2" y="15.8" width="3.6" height="5.4" fill={active ? "#ffffff" : "#081432"} />
    </svg>
  );
}

function NavAboutIcon({ active }) {
  const cut = active ? "#ffffff" : "#081432";
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="currentColor">
      <circle cx="12" cy="12" r="9.5" />
      <circle cx="12" cy="8.4" r="2.1" fill={cut} />
      <path d="M7.8 17.2c.4-2.8 2-4.3 4.2-4.3s3.8 1.5 4.2 4.3a7.2 7.2 0 0 1-8.4 0Z" fill={cut} />
    </svg>
  );
}

function NavMapPinIcon({ active }) {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="currentColor">
      <path d="M12 2.2c-4.3 0-7.7 3.3-7.7 7.5 0 5.3 6.5 11.4 7.1 11.9.3.3.9.3 1.2 0 .6-.5 7.1-6.6 7.1-11.9 0-4.2-3.4-7.5-7.7-7.5Z" />
      <circle cx="12" cy="9.6" r="2.9" fill={active ? "#ffffff" : "#081432"} />
    </svg>
  );
}

function NavSchemesIcon({ active }) {
  const cut = active ? "#ffffff" : "#081432";
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="currentColor">
      <rect x="4" y="3.5" width="16" height="17" rx="2.4" />
      <rect x="7" y="7.2" width="10" height="2" rx="1" fill={cut} />
      <rect x="7" y="11" width="10" height="1.8" rx="0.9" fill={cut} />
      <rect x="7" y="14.6" width="6.5" height="1.8" rx="0.9" fill={cut} />
    </svg>
  );
}

function NavDashboardIcon({ active }) {
  const cut = active ? "#ffffff" : "#081432";
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="currentColor">
      <rect x="3.5" y="4" width="17" height="16" rx="2.8" />
      <rect x="6.7" y="12.5" width="2.6" height="4.5" rx="0.6" fill={cut} />
      <rect x="10.7" y="9.5" width="2.6" height="7.5" rx="0.6" fill={cut} />
      <rect x="14.7" y="7" width="2.6" height="10" rx="0.6" fill={cut} />
    </svg>
  );
}

function NavContactIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="currentColor">
      <path d="M6.6 10.8a15.3 15.3 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.6 21 3 13.4 3 4c0-.6.4-1 1-1h3.4c.6 0 1 .4 1 1 0 1.2.2 2.5.6 3.6.1.4 0 .8-.2 1l-2.2 2.2Z" />
    </svg>
  );
}

/* ---------- Fallback Portal Icons (if PNG/JPG icons aren't present) ---------- */
function CustomerBadgeIcon() {
  return (
    <svg viewBox="0 0 48 48" className="w-8 h-8 lg:w-9 lg:h-9 fill-white drop-shadow">
      <circle cx="19" cy="17.5" r="5.8" />
      <path d="M8.5 36.2c0-6 4.6-10.3 10.5-10.3s10.5 4.3 10.5 10.3c0 .8-.7 1.5-1.5 1.5H10c-.8 0-1.5-.7-1.5-1.5Z" />
      <circle cx="31.5" cy="19.2" r="4.6" opacity="0.95" />
      <path
        d="M30.4 26.2c5 .3 9.1 4.1 9.1 9.7 0 .8-.7 1.5-1.5 1.5h-6.9c.2-.6.3-1.2.3-1.8 0-3.7-1.4-6.9-3.7-9.1.9-.2 1.8-.3 2.7-.3Z"
        opacity="0.95"
      />
    </svg>
  );
}

function ArtisanBadgeIcon() {
  return (
    <svg viewBox="0 0 48 48" className="w-8 h-8 lg:w-9 lg:h-9 fill-white drop-shadow">
      <circle cx="20" cy="12" r="4.1" />
      <path d="M11 32c0-4.9 1.7-10.7 4.7-13.1 1.2-.9 2.7-1.3 4.2-1 1.6.3 2.9 1.3 3.6 2.8l2 3.5 2.4.5c1 .2 1.6 1.1 1.4 2.1-.2 1-1.1 1.5-2.1 1.3l-3.6-.8c-.5-.1-1-.4-1.2-.9l-1.3-2.3-.9 7.9H11Z" />
      <path d="M27.4 23.2c-.6 0-1.1.4-1.2 1l-.3 1.4c-1.8 1.1-2.8 3-2.6 5 .1 1.1.6 2.1 1.4 2.8h9.6c.8-.7 1.3-1.7 1.4-2.8.2-2-.8-3.9-2.6-5l-.3-1.4c-.1-.6-.6-1-1.2-1h-4.2Z" />
      <rect x="19" y="34.4" width="18" height="2.6" rx="1.3" />
      <rect x="24.5" y="37.2" width="7" height="3.2" rx="1.2" />
    </svg>
  );
}

function OfficerBadgeIcon() {
  return (
    <svg viewBox="0 0 48 48" className="w-8 h-8 lg:w-9 lg:h-9 fill-white drop-shadow">
      <path d="M11.2 14.3 24 8.8l12.8 5.5-2.7 4.3H13.9l-2.7-4.3Z" />
      <circle cx="24" cy="14" r="1.7" fill="#064e3b" />
      <path d="M14.2 19.3c3.1-.8 6.4-1.2 9.8-1.2s6.7.4 9.8 1.2l-.9 2c-2.8-.7-5.8-1-8.9-1s-6.1.3-8.9 1l-.9-2Z" />
      <circle cx="24" cy="25.9" r="5" />
      <path d="M10.2 39.6c.8-4.9 4.9-7.8 11.2-7.8h3.1c1 0 1.9.1 2.8.3a8.2 8.2 0 0 0-2 5.4c0 .7.1 1.4.3 2.1H10.2Z" />
      <g transform="translate(33.8 34)">
        <rect x="-1.6" y="-7.1" width="3.2" height="14.2" rx="0.9" />
        <rect x="-7.1" y="-1.6" width="14.2" height="3.2" rx="0.9" />
        <rect x="-1.6" y="-7.1" width="3.2" height="14.2" rx="0.9" transform="rotate(45)" />
        <rect x="-7.1" y="-1.6" width="14.2" height="3.2" rx="0.9" transform="rotate(45)" />
        <circle cx="0" cy="0" r="5" />
        <circle cx="0" cy="0" r="2.2" fill="#064e3b" />
      </g>
    </svg>
  );
}

/* ---------- Solid Golden Bottom Stats Icons ---------- */
function StatDistrictsIcon() {
  return (
    <svg viewBox="0 0 32 32" className="w-6 h-6 lg:w-7 lg:h-7 shrink-0">
      <rect x="3.5" y="21" width="4.6" height="7" rx="1" fill="#FBBF24" />
      <rect x="10.2" y="16.8" width="4.6" height="11.2" rx="1" fill="#FBBF24" />
      <rect x="16.9" y="12.4" width="4.6" height="15.6" rx="1" fill="#FBBF24" />
      <rect x="23.6" y="8" width="4.6" height="20" rx="1" fill="#F59E0B" />
      <path d="M5 17 15.5 9.5 23.8 5" stroke="#FDE68A" strokeWidth="2.3" strokeLinecap="round" fill="none" />
      <polygon points="27,3.4 20.8,3.9 24.4,9.1" fill="#FDE68A" />
    </svg>
  );
}

function StatGiGemIcon() {
  return (
    <svg viewBox="0 0 32 32" className="w-6 h-6 lg:w-7 lg:h-7 shrink-0">
      <polygon points="7.5,6 24.5,6 30,13 16,28 2,13" fill="#FBBF24" />
      <path
        d="M2 13h28M7.5 6l4.2 7L16 28l4.3-15 4.2-7M11.7 13 16 6l4.3 7"
        stroke="#081634"
        strokeWidth="1.45"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}

function StatExportStarIcon() {
  return (
    <svg viewBox="0 0 32 32" className="w-6 h-6 lg:w-7 lg:h-7 shrink-0">
      <circle cx="16" cy="16" r="13" fill="#FBBF24" />
      <polygon
        points="16,7.4 18.6,12.8 24.6,13.5 20.1,17.5 21.4,23.3 16,20.2 10.6,23.3 11.9,17.5 7.4,13.5 13.4,12.8"
        fill="#081634"
      />
    </svg>
  );
}

function StatFocusUsersIcon() {
  return (
    <svg viewBox="0 0 32 32" className="w-6 h-6 lg:w-7 lg:h-7 shrink-0">
      <circle cx="12" cy="11" r="4.6" fill="#FBBF24" />
      <path
        d="M3.2 25.5c0-4.9 3.8-8.3 8.8-8.3s8.8 3.4 8.8 8.3c0 .7-.5 1.2-1.2 1.2H4.4c-.7 0-1.2-.5-1.2-1.2Z"
        fill="#FBBF24"
      />
      <circle cx="22.8" cy="12.6" r="3.7" fill="#F59E0B" />
      <path
        d="M21.8 18.1c4.1.2 7 3.1 7 7.4 0 .6-.5 1.2-1.1 1.2h-5.4c.2-.5.2-1 .2-1.5 0-2.6-.9-5-2.6-6.9.6-.1 1.2-.2 1.9-.2Z"
        fill="#F59E0B"
      />
    </svg>
  );
}

function StatGlobeIcon() {
  return (
    <svg viewBox="0 0 32 32" className="w-6 h-6 lg:w-7 lg:h-7 shrink-0">
      <circle cx="16" cy="16" r="12.5" fill="#FBBF24" />
      <ellipse cx="16" cy="16" rx="5.4" ry="12.5" fill="none" stroke="#081634" strokeWidth="1.55" />
      <line x1="3.5" y1="16" x2="28.5" y2="16" stroke="#081634" strokeWidth="1.55" />
      <line x1="5.6" y1="10.2" x2="26.4" y2="10.2" stroke="#081634" strokeWidth="1.4" />
      <line x1="5.6" y1="21.8" x2="26.4" y2="21.8" stroke="#081634" strokeWidth="1.4" />
      <line x1="16" y1="3.5" x2="16" y2="28.5" stroke="#081634" strokeWidth="1.35" />
    </svg>
  );
}

/* ---------- Top-Middle Floating Portal Icon (PNG -> JPG -> SVG fallback) ---------- */
function PortalTopBadge({ sources, badgeClass, alt, FallbackIcon }) {
  const [idx, setIdx] = useState(0);
  const src = idx < sources.length ? safeImageUrl(sources[idx]) : null;

  if (src) {
    return (
      <img
        src={src}
        alt={alt}
        onError={() => setIdx((prev) => prev + 1)}
        className="absolute -top-7 lg:-top-8 left-1/2 -translate-x-1/2 z-30 w-16 h-16 lg:w-[68px] lg:h-[68px] object-contain select-none pointer-events-none"
      />
    );
  }

  return (
    <div
      className={`absolute -top-6 lg:-top-7 left-1/2 -translate-x-1/2 z-30 w-14 h-14 lg:w-[60px] lg:h-[60px] rounded-full ${badgeClass} flex items-center justify-center`}
    >
      <FallbackIcon />
    </div>
  );
}

/* ---------- Real Glowing UP 75-District Map ---------- */
function RealUPMapBadge({ onClick }) {
  const sources = ["/images/up-map-real.png", "/images/up-map-real.jpg"];
  const [idx, setIdx] = useState(0);
  const src = idx < sources.length ? safeImageUrl(sources[idx]) : null;

  if (!src) return null;

  return (
    <button
      type="button"
      onClick={onClick}
      title="Click to open interactive 3D UP 75-District Map"
      className="relative w-[clamp(146px,15vw,215px)] h-[clamp(112px,17vh,166px)] cursor-pointer focus:outline-none transition-transform duration-300 hover:scale-105"
    >
      <img
        src={src}
        alt="Uttar Pradesh 75 Districts Glowing Map"
        onError={() => setIdx((prev) => prev + 1)}
        className="w-full h-full object-contain drop-shadow-[0_0_20px_rgba(56,189,248,0.92)] select-none"
      />
    </button>
  );
}

/* ---------- Full-Bleed Card Image Loader ---------- */
function FullCardBackdrop({ sources, alt, posClass = "object-[50%_62%]" }) {
  const [idx, setIdx] = useState(0);
  const src = idx < sources.length ? safeImageUrl(sources[idx]) : null;

  if (!src) return null;

  return (
    <img
      src={src}
      alt={alt}
      onError={() => setIdx((prev) => prev + 1)}
      className={`absolute inset-0 w-full h-full object-cover ${posClass} pointer-events-none select-none`}
    />
  );
}

/* ---------- Brand Logo Loader (UP Map + Tricolour Swoosh) ---------- */
function BrandEmblem() {
  const sources = ["/images/odop-logo-up.png", "/images/odop-logo-up.jpg", "/images/odop-logo.png"];
  const [idx, setIdx] = useState(0);
  const src = idx < sources.length ? safeImageUrl(sources[idx]) : null;

  if (!src) {
    return <ShieldCheck className="w-9 h-9 text-amber-300 shrink-0" />;
  }

  return (
    <img
      src={src}
      alt="ODOP Bharat Emblem"
      onError={() => setIdx((prev) => prev + 1)}
      className="w-11 h-11 sm:w-12 sm:h-12 object-contain shrink-0 drop-shadow-[0_0_12px_rgba(125,211,252,0.75)]"
    />
  );
}

export default function HomeDashboard({
  user,
  districtsData,
  languages,
  backendOnline,
  onNavigate,
  onOpenAuth,
  onOpenAbout,
  onOpenContact,
  onLogout,
}) {
  const [heroBgIdx, setHeroBgIdx] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const districts = Array.isArray(districtsData?.districts) ? districtsData.districts : [];

  const liveStats = useMemo(() => {
    const districtCount = Number(districtsData?.total_districts) || districts.length || 75;
    const giSet = new Set();
    let exportSum = 0;
    let focusCount = 0;

    for (const d of districts) {
      if (Array.isArray(d.gi_tags)) {
        for (const tag of d.gi_tags) {
          if (tag) giSet.add(String(tag).trim().toLowerCase());
        }
      }
      exportSum += Number(d.fy24_25_export_inr_crore || 0);
      if (d.low_export_focus) focusCount += 1;
    }

    const giCount = Number(districtsData?.total_gi_tags) || giSet.size || 81;
    const exportCr = Math.round(exportSum) > 0 ? Math.round(exportSum) : 93000;
    const finalFocus = focusCount > 0 ? focusCount : 12;
    const langCount = Array.isArray(languages) && languages.length > 0 ? languages.length : 13;

    return { districtCount, giCount, exportCr, finalFocus, langCount };
  }, [districtsData, districts, languages]);

  const heroBgSources = ["/images/hero-bg.jpg", "/images/hero-bg.png"];
  const heroBgUrl = heroBgIdx < heroBgSources.length ? safeImageUrl(heroBgSources[heroBgIdx]) : null;

  const handleDashboardClick = () => {
    if (user?.role === "verifier") onNavigate("officer");
    else if (user?.role === "artisan") onNavigate("artisan");
    else onNavigate("market");
  };

  // Opens that exact portal's dedicated glowing form (or workspace if already signed in)
  const handlePortalAction = (portal) => {
    if (portal === "buyer") {
      if (user?.role === "buyer") onNavigate("market");
      else onOpenAuth("buyer", true);
      return;
    }
    if (portal === "artisan") {
      if (user?.role === "artisan") onNavigate("artisan");
      else onOpenAuth("artisan", true);
      return;
    }
    if (portal === "verifier") {
      if (user?.role === "verifier") onNavigate("officer");
      else onOpenAuth("verifier", true);
    }
  };

  const navItems = [
    { id: "home", label: "Home", Icon: NavHomeIcon, active: true, onClick: () => onNavigate("home") },
    { id: "about", label: "About ODOP", Icon: NavAboutIcon, active: false, onClick: onOpenAbout },
    { id: "map", label: "UP Map", Icon: NavMapPinIcon, active: false, onClick: () => onNavigate("map") },
    { id: "subsidies", label: "Schemes", Icon: NavSchemesIcon, active: false, onClick: () => onNavigate("subsidies") },
    { id: "dashboard", label: "Dashboard", Icon: NavDashboardIcon, active: false, onClick: handleDashboardClick },
    { id: "contact", label: "Contact", Icon: NavContactIcon, active: false, onClick: onOpenContact },
  ];

  const portalCards = [
    {
      id: "buyer",
      title: "Customer Portal",
      subtitle: "Discover & Buy Authentic ODOP Products from UP",
      glassClass: "odop-glass-customer",
      badgeClass: "odop-badge-customer",
      topTint: "from-[#0a3d91]/68 via-[#0b357d]/16 to-transparent",
      buttonClass:
        "bg-gradient-to-b from-[#eef8ff] via-[#cce7ff] to-[#99ceff] hover:from-white hover:to-[#b8deff] text-[#082257] shadow-[0_0_18px_rgba(125,211,252,0.88),inset_0_1px_1px_rgba(255,255,255,0.95)]",
      FallbackIcon: CustomerBadgeIcon,
      iconSources: ["/images/icon-customer.png", "/images/icon-customer.jpg"],
      images: ["/images/card-customer-bg.png", "/images/card-customer-bg.jpg", "/images/portal-customer.jpg"],
      posClass: "object-[50%_64%]",
      alt: "Authentic UP ODOP terracotta vase, Banarasi silk, wooden box and shopping bag",
    },
    {
      id: "artisan",
      title: "Artisan Portal",
      subtitle: "Showcase Your Craft & Expand Your Reach",
      glassClass: "odop-glass-artisan",
      badgeClass: "odop-badge-artisan",
      topTint: "from-[#3b1b08]/74 via-[#4a220a]/20 to-transparent",
      buttonClass:
        "bg-gradient-to-b from-[#fffbeb] via-[#fde68a] to-[#f7c552] hover:from-white hover:to-[#fde047] text-[#331403] shadow-[0_0_18px_rgba(252,211,77,0.9),inset_0_1px_1px_rgba(255,255,255,0.95)]",
      FallbackIcon: ArtisanBadgeIcon,
      iconSources: ["/images/icon-artisan.png", "/images/icon-artisan.jpg"],
      images: ["/images/card-artisan-bg.png", "/images/card-artisan-bg.jpg", "/images/portal-artisan-full.png"],
      posClass: "object-[50%_66%]",
      alt: "Uttar Pradesh potter shaping terracotta clay pot on wheel",
    },
    {
      id: "verifier",
      title: "Officer Portal",
      subtitle: "Track Progress & Manage ODOP Initiatives",
      glassClass: "odop-glass-officer",
      badgeClass: "odop-badge-officer",
      topTint: "from-[#043d34]/68 via-[#064e42]/16 to-transparent",
      buttonClass:
        "bg-gradient-to-b from-[#ecfdf5] via-[#a7f3d0] to-[#6ee7b7] hover:from-white hover:to-[#86efac] text-[#032e24] shadow-[0_0_18px_rgba(110,231,183,0.88),inset_0_1px_1px_rgba(255,255,255,0.95)]",
      FallbackIcon: OfficerBadgeIcon,
      iconSources: ["/images/icon-officer.png", "/images/icon-officer.jpg"],
      images: ["/images/card-officer-bg.png", "/images/card-officer-bg.jpg", "/images/portal-officer.jpg"],
      posClass: "object-[50%_58%]",
      alt: "District Officer ODOP analytics laptop and rising green growth chart",
    },
  ];

  return (
    <div className="relative odop-desktop-fit w-full odop-hero-bg text-white overflow-x-hidden flex flex-col">
      {/* Full Background Lucknow Heritage & Tricolour Wallpaper */}
      {heroBgUrl && (
        <img
          src={heroBgUrl}
          alt=""
          onError={() => setHeroBgIdx((prev) => prev + 1)}
          className="absolute inset-0 w-full h-full object-cover object-center opacity-92 pointer-events-none select-none"
        />
      )}

      {/* Atmospheric contrast veil */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#040d28]/52 via-[#07163b]/16 to-[#03091a]/62 pointer-events-none" />

      {/* Ultra-Dark Top Navigation Bar — Clear Dark Glass Buttons + Glowing White Active Home */}
      <header className="relative z-30 w-full border-b border-sky-300/20 bg-[#020818]/94 backdrop-blur-lg shadow-[0_8px_28px_rgba(0,0,0,0.8)] shrink-0">
        <div className="w-full px-3 sm:px-5 lg:px-7 py-2 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 lg:gap-5 min-w-0">
            <button
              type="button"
              onClick={() => onNavigate("home")}
              className="flex items-center gap-2 text-left shrink-0 focus:outline-none"
            >
              <BrandEmblem />
              <div className="min-w-0">
                <div className="text-lg sm:text-[23px] leading-none font-bold tracking-tight odop-wordmark-serif">
                  <span className="text-white">ODOP</span>{" "}
                  <span className="bg-gradient-to-r from-amber-300 via-yellow-400 to-orange-400 bg-clip-text text-transparent">
                    Bharat
                  </span>
                </div>
                <div className="text-[9px] sm:text-[10.5px] italic text-sky-100/90 mt-0.5 tracking-wide truncate">
                  One District • One Product • Global Pride
                </div>
              </div>
            </button>

            <div className="hidden lg:block h-8 w-px bg-white/30 shrink-0" />

            <nav className="hidden lg:flex items-center gap-2.5 xl:gap-3.5">
              {navItems.map(({ id, label, Icon, active, onClick }) => (
                <button
                  key={id}
                  type="button"
                  onClick={onClick}
                  className={`px-4 py-2 rounded-full text-[13px] xl:text-[14.5px] font-semibold flex items-center gap-2 whitespace-nowrap ${
                    active ? "odop-nav-pill-active" : "odop-nav-pill"
                  }`}
                >
                  <Icon active={active} />
                  <span>{label}</span>
                </button>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {user && (
              <button
                type="button"
                onClick={onLogout}
                title={`Signed in as ${user.full_name} (${user.role})`}
                className="hidden sm:flex px-3.5 py-2 rounded-full odop-nav-pill hover:!border-rose-400/70 hover:!text-rose-200 text-xs font-semibold items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" /> Logout
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden p-2 rounded-xl bg-[#081533] border border-sky-300/35 text-white"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile & Tablet Nav Drawer */}
      {mobileMenuOpen && (
        <div className="relative z-40 lg:hidden mx-4 mt-2 p-3 rounded-2xl odop-nav-mobile-shell grid grid-cols-2 sm:grid-cols-3 gap-2 shadow-2xl">
          {navItems.map(({ id, label, Icon, active, onClick }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onClick();
              }}
              className={`px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition ${
                active ? "odop-nav-pill-active" : "odop-nav-pill"
              }`}
            >
              <Icon active={active} /> {label}
            </button>
          ))}
          {user && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onLogout();
              }}
              className="col-span-2 sm:col-span-3 px-3 py-2 rounded-xl bg-rose-500/25 border border-rose-400/40 text-xs font-semibold text-white flex items-center justify-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" /> Logout ({user.role})
            </button>
          )}
        </div>
      )}

      {/* Main Responsive Stage */}
      <main className="relative z-20 flex-1 min-h-0 max-w-[1160px] w-full mx-auto px-4 sm:px-6 flex flex-col justify-between pt-2 lg:pt-1 pb-5 lg:pb-2.5 gap-6 lg:gap-0">
        {/* Hero Centerpiece (Larger ODOP Bharat title) + Left Real Glowing UP Map */}
        <div className="relative shrink-0 flex flex-col items-center text-center pt-0.5 pb-0.5 lg:pb-1">
          <div className="hidden lg:block absolute left-0 xl:left-2 top-1/2 -translate-y-1/2">
            <RealUPMapBadge onClick={() => onNavigate("map")} />
          </div>

          <h1 className="text-5xl sm:text-6xl lg:text-[clamp(3.3rem,8.4vh,5.4rem)] font-black tracking-tight odop-wordmark-serif leading-[1.02] drop-shadow-[0_8px_26px_rgba(0,0,0,0.82)]">
            <span className="text-white">ODOP</span>{" "}
            <span className="bg-gradient-to-b from-amber-200 via-amber-400 to-orange-500 bg-clip-text text-transparent">
              Bharat
            </span>
          </h1>

          <div className="mt-1.5 flex items-center justify-center gap-2 sm:gap-3 w-full max-w-xl">
            <span className="hidden sm:block h-px flex-1 bg-gradient-to-r from-transparent to-sky-200/75" />
            <span className="px-4 sm:px-5 py-0.5 rounded-full bg-[#051436]/82 border border-sky-200/50 text-xs sm:text-sm lg:text-[clamp(0.86rem,2vh,1.1rem)] font-semibold italic text-white backdrop-blur-md shadow">
              One District • One Product • Global Pride
            </span>
            <span className="hidden sm:block h-px flex-1 bg-gradient-to-l from-transparent to-sky-200/75" />
          </div>

          <p className="mt-1.5 text-xs sm:text-sm lg:text-[clamp(0.78rem,1.7vh,0.95rem)] font-medium text-sky-50/95 drop-shadow max-w-2xl px-2">
            Promoting Uttar Pradesh&apos;s Unique Products, Artisans and Heritage on a Global Platform
          </p>
        </div>

        {/* 3 Wide Full-Image Glowing Glass Box Portals with Top-Middle Floating Logos */}
        <div className="flex-1 min-h-0 flex items-center justify-center w-full pt-7 lg:pt-6 pb-1">
          <div className="w-full max-w-[1080px] mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-5 lg:gap-x-7 gap-y-11 lg:gap-y-0 place-items-center">
            {portalCards.map((card, index) => (
              <div
                key={card.id}
                className={`${index === 2 ? "sm:col-span-2 lg:col-span-1" : ""} relative odop-portal-wrap`}
              >
                <PortalTopBadge
                  sources={card.iconSources}
                  badgeClass={card.badgeClass}
                  alt={card.title}
                  FallbackIcon={card.FallbackIcon}
                />

                <div
                  className={`relative w-full h-full rounded-[24px] overflow-hidden ${card.glassClass} flex flex-col justify-between text-center pt-10 lg:pt-11 pb-3.5`}
                >
                  <FullCardBackdrop sources={card.images} alt={card.alt} posClass={card.posClass} />

                  <div className={`absolute inset-0 bg-gradient-to-b ${card.topTint} pointer-events-none z-10`} />
                  <div className="absolute inset-0 odop-glass-glare pointer-events-none z-10" />

                  <div className="relative z-20 px-5 flex flex-col items-center shrink-0">
                    <h2 className="text-xl lg:text-[1.42rem] font-extrabold text-white tracking-tight leading-tight drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)]">
                      {card.title}
                    </h2>
                    <p className="text-xs lg:text-[13px] text-white/95 mt-1 max-w-[260px] leading-snug drop-shadow-[0_1px_6px_rgba(0,0,0,0.8)]">
                      {card.subtitle}
                    </p>
                  </div>

                  <div className="relative z-20 flex justify-center px-5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handlePortalAction(card.id)}
                      className={`w-[76%] max-w-[235px] py-1.5 lg:py-2 px-5 rounded-full text-xs lg:text-[13.5px] font-bold flex items-center justify-center gap-1.5 transition ${card.buttonClass}`}
                    >
                      Click to Open <ArrowRight className="w-4 h-4" strokeWidth={2.6} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom Glassmorphic Stats Bar */}
        <div className="shrink-0 w-full max-w-[1080px] mx-auto mt-1">
          <div className="odop-stats-shell rounded-2xl px-4 sm:px-6 py-2 lg:py-2.5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 items-center">
            <div className="flex items-center justify-start gap-2.5 lg:border-r lg:border-white/25 lg:pr-3">
              <StatDistrictsIcon />
              <div className="leading-tight">
                <div className="text-sm sm:text-base font-extrabold text-white">{liveStats.districtCount}</div>
                <div className="text-[11px] text-sky-100/90">UP Districts</div>
              </div>
            </div>

            <div className="flex items-center justify-start gap-2.5 lg:border-r lg:border-white/25 lg:pr-3">
              <StatGiGemIcon />
              <div className="leading-tight">
                <div className="text-sm sm:text-base font-extrabold text-white">{liveStats.giCount}+</div>
                <div className="text-[11px] text-sky-100/90">GI Tags</div>
              </div>
            </div>

            <div className="flex items-center justify-start gap-2.5 lg:border-r lg:border-white/25 lg:pr-3">
              <StatExportStarIcon />
              <div className="leading-tight">
                <div className="text-sm sm:text-base font-extrabold text-white">
                  ₹{liveStats.exportCr.toLocaleString("en-IN")} Cr+
                </div>
                <div className="text-[11px] text-sky-100/90">ODOP Exports</div>
              </div>
            </div>

            <div className="flex items-center justify-start gap-2.5 lg:border-r lg:border-white/25 lg:pr-3">
              <StatFocusUsersIcon />
              <div className="leading-tight">
                <div className="text-xs sm:text-sm font-bold text-white">
                  {liveStats.finalFocus}+ Focus Districts
                </div>
              </div>
            </div>

            <div
              title={`${liveStats.langCount}-Language Encrypted Chat & Offline Voice`}
              className="col-span-2 sm:col-span-1 flex items-center justify-center sm:justify-start gap-2.5 pt-1 sm:pt-0 border-t border-white/15 sm:border-t-0"
            >
              <StatGlobeIcon />
              <div className="leading-tight">
                <div className="text-xs sm:text-sm font-bold text-white whitespace-nowrap">Global Pride</div>
              </div>
            </div>
          </div>

          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="text-sm sm:text-base text-sky-100/95 odop-script-tagline drop-shadow leading-none">
              Vocal for Local • Made in Uttar Pradesh
            </div>
            {!backendOnline && (
              <span className="text-[10.5px] px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-200">
                Preview Mode — start FastAPI backend for live data
              </span>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
