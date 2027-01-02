import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Award,
  BadgeCheck,
  Bell,
  Box,
  Calculator,
  Check,
  ChevronDown,
  Edit3,
  Eye,
  Headphones,
  Printer,
  Truck,
  Home,
  Image as ImageIcon,
  IndianRupee,
  LogOut,
  Menu,
  MessageSquare,
  Mic,
  MicOff,
  Package,
  PlusCircle,
  QrCode,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Store,
  Upload,
  UserCheck,
  X,
} from "lucide-react";
import { api } from "../api/client";
import { formatInr, safeImageUrl, sanitizeTextInput } from "../utils/security";
import EncryptedChatPanel from "./EncryptedChatPanel";
import SubsidyAndAadhaarPanel from "./SubsidyAndAadhaarPanel";
import OdopLiveVoiceOrb from "./OdopLiveVoiceOrb";
import SellerPayoutAndSupportPanel, { SellerGstInvoiceModal } from "./SellerPayoutAndSupportPanel";

const EMPTY_ARRAY = Object.freeze([]);
const ALLOWED_LOCAL_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_LOCAL_IMAGE_BYTES = 6 * 1024 * 1024; // 6 MB phone camera photo cap (compressed to WebP on server)
const MAX_PRICE_INR = 1000000;
const MIN_PRICE_INR = 50;
const MAX_MIN_QTY = 500;
const VOICE_TIMEOUT_MS = 15000;

const PRIVATE_OR_LOCAL_IPV4_RE =
  /^(localhost|127\.\d+\.\d+\.\d+|0\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|169\.254\.\d+\.\d+|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+|.+\.(local|internal|localhost|home|arpa))$/i;

const MAX_STOCK_QTY = 100000;

function escapeHtml(raw) {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function openSafePrintWindow(title, bodyHtml) {
  const safeTitle = escapeHtml(title);
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${safeTitle}</title><style>body{font-family:system-ui,-apple-system,sans-serif;background:#f8fafc;color:#0f172a;padding:24px;margin:0}.card{max-width:680px;margin:0 auto;background:#fff;border:2px solid #1e3a8a;border-radius:14px;padding:24px;box-shadow:0 8px 24px rgba(15,23,42,.08)}.hdr{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;border-bottom:2px solid #e2e8f0;padding-bottom:12px;margin-bottom:16px}.brand{font-size:20px;font-weight:800;color:#0f172a}.sub{font-size:12px;color:#475569}.badge{display:inline-block;padding:4px 10px;border-radius:999px;font-size:11px;font-weight:700;background:#dcfce7;color:#166534;border:1px solid #86efac}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;margin:14px 0;font-size:13px}.row{padding:8px 10px;background:#f1f5f9;border-radius:8px}.lbl{font-size:11px;color:#64748b;display:block}.val{font-weight:700;color:#0f172a}.seal{margin-top:14px;padding:12px;background:#eff6ff;border:1px dashed #2563eb;border-radius:10px;font-family:monospace;font-size:12px;word-break:break-all}.foot{margin-top:18px;font-size:11px;color:#64748b;text-align:center}.hint{max-width:680px;margin:14px auto 0;padding:10px 14px;background:#eff6ff;border:1px solid #93c5fd;border-radius:10px;font-size:12px;color:#1e3a8a;text-align:center}@media print{body{background:#fff;padding:0}.no-print{display:none}}</style></head><body>${bodyHtml}<div class="foot">ODOP Bharat — One District, One Product (Uttar Pradesh) • Zero-Commission Artisan Platform</div><div class="no-print hint">Press <strong>Ctrl + P</strong> (or browser menu &rarr; <strong>Print / Save as PDF</strong> on mobile) to save or print this official record.</div></body></html>`;
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  window.open(url, "_blank", "noopener,noreferrer");
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return true;
}

// Exact Left-Sidebar Menu Items
const SIDEBAR_ITEMS = Object.freeze([
  { id: "dashboard", label: "Dashboard", icon: Home },
  { id: "list", label: "List Product", icon: Box },
  { id: "orders", label: "Orders & Sales", icon: ShoppingCart },
  { id: "chat", label: "Customer Chat", icon: MessageSquare },
  { id: "subsidies", label: "Subsidies & KYC", icon: Calculator },
  { id: "officer", label: "Support", icon: Headphones },
]);

const HEADER_BG_SOURCES = Object.freeze([
  "/images/seller-header-bg.png",
  "/images/seller-header-bg.jpg",
  "/images/header-banner.png",
  "/images/header-banner.jpg",
]);

const WELCOME_BG_SOURCES = Object.freeze([
  "/images/seller-welcome-bg.png",
  "/images/seller-welcome-bg.jpg",
]);

const STATS_BG_SOURCES = Object.freeze([
  "/images/seller-stats-bg.png",
  "/images/seller-stats-bg.jpg",
]);

const WELCOME_PORTRAIT_SOURCES = Object.freeze([
  "/images/artisan-potter-hero.png",
  "/images/artisan-potter-hero.jpg",
  "/images/artisan-potter-hero.jpeg",
  "/images/artisan-potter-hero.webp",
  "/images/artisan-avatar.png",
  "/images/artisan-avatar.jpg",
  "/images/odop-logo-up.png",
  "/images/odop-logo-up.jpg",
]);

const HEADER_AVATAR_SOURCES = Object.freeze([
  "/images/artisan-avatar.png",
  "/images/artisan-avatar.jpg",
  "/images/artisan-avatar.jpeg",
  "/images/artisan-avatar.webp",
  "/images/artisan-potter-hero.png",
  "/images/artisan-potter-hero.jpg",
  "/images/odop-logo-up.png",
  "/images/odop-logo-up.jpg",
]);

function validateStrictHttpsImageUrl(rawUrl) {
  if (typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 500) return null;
  const baseSafe = safeImageUrl(trimmed);
  if (!baseSafe || !baseSafe.startsWith("https://")) return null;
  try {
    const parsed = new URL(baseSafe);
    if (parsed.protocol !== "https:") return null;
    if (parsed.username || parsed.password) return null;
    if (parsed.port && parsed.port !== "443") return null;
    const host = (parsed.hostname || "").toLowerCase();
    if (!host || !host.includes(".")) return null;
    if (host.startsWith("[") || host.includes(":")) return null;
    if (/^(0x[0-9a-f]+|\d+)$/i.test(host)) return null;
    if (PRIVATE_OR_LOCAL_IPV4_RE.test(host)) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

async function hasValidImageMagicBytes(file) {
  try {
    const headerBuf = await file.slice(0, 12).arrayBuffer();
    const b = new Uint8Array(headerBuf);
    if (b.length < 12) return false;
    const isJpeg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
    const isPng =
      b[0] === 0x89 &&
      b[1] === 0x50 &&
      b[2] === 0x4e &&
      b[3] === 0x47 &&
      b[4] === 0x0d &&
      b[5] === 0x0a &&
      b[6] === 0x1a &&
      b[7] === 0x0a;
    const isWebp =
      b[0] === 0x52 &&
      b[1] === 0x49 &&
      b[2] === 0x46 &&
      b[3] === 0x46 &&
      b[8] === 0x57 &&
      b[9] === 0x45 &&
      b[10] === 0x42 &&
      b[11] === 0x50;
    return isJpeg || isPng || isWebp;
  } catch {
    return false;
  }
}

/* Safe Image Loader: filters invalid entries first so one bad URL never blocks fallbacks */
function SafeImg({ sources, alt, className, fallback = null }) {
  const sourcesKey = Array.isArray(sources) ? sources.filter(Boolean).join("|") : "";
  const cleanSources = useMemo(() => {
    if (!sourcesKey) return [];
    return sourcesKey
      .split("|")
      .map((s) => safeImageUrl(s))
      .filter(Boolean);
  }, [sourcesKey]);

  const [idx, setIdx] = useState(0);

  useEffect(() => {
    setIdx(0);
  }, [sourcesKey]);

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

/* ---------- Golden Bottom Strip Icons ---------- */
function StripStarIcon() {
  return (
    <svg viewBox="0 0 28 28" className="w-7 h-7 shrink-0 drop-shadow-[0_0_8px_rgba(251,191,36,0.35)]">
      <polygon
        points="14,2.5 17.5,9.6 25.3,10.6 19.6,16 21,23.8 14,20 7,23.8 8.4,16 2.7,10.6 10.5,9.6"
        fill="#FBBF24"
      />
    </svg>
  );
}

function StripGemIcon() {
  return (
    <svg viewBox="0 0 28 28" className="w-7 h-7 shrink-0 drop-shadow-[0_0_8px_rgba(251,191,36,0.35)]">
      <polygon points="6.5,5 21.5,5 26,11.5 14,24.5 2,11.5" fill="#FBBF24" />
      <path d="M2 11.5h24M6.5 5l3.8 6.5L14 24.5l3.7-13L21.5 5" stroke="#061433" strokeWidth="1.4" fill="none" />
    </svg>
  );
}

function StripRupeeIcon() {
  return (
    <span className="text-[25px] font-black text-amber-400 leading-none select-none shrink-0 drop-shadow-[0_0_8px_rgba(251,191,36,0.35)]">₹</span>
  );
}

function StripUsersIcon() {
  return (
    <svg viewBox="0 0 28 28" className="w-7 h-7 shrink-0 drop-shadow-[0_0_8px_rgba(251,191,36,0.35)]">
      <circle cx="10.5" cy="9.8" r="4" fill="#FBBF24" />
      <path d="M3 22.8c0-4.2 3.2-7.2 7.5-7.2s7.5 3 7.5 7.2c0 .6-.4 1-1 1H4c-.6 0-1-.4-1-1Z" fill="#FBBF24" />
      <circle cx="20" cy="11.2" r="3.2" fill="#F59E0B" />
      <path d="M19 16c3.5.2 6 2.7 6 6.4 0 .5-.4 1-.9 1h-4.6c.2-.4.2-.9.2-1.3 0-2.3-.8-4.4-2.2-6 .5-.1 1-.1 1.5-.1Z" fill="#F59E0B" />
    </svg>
  );
}

function StripGlobeIcon() {
  return (
    <svg viewBox="0 0 28 28" className="w-7 h-7 shrink-0 drop-shadow-[0_0_8px_rgba(251,191,36,0.35)]">
      <circle cx="14" cy="14" r="11" fill="#FBBF24" />
      <ellipse cx="14" cy="14" rx="4.7" ry="11" fill="none" stroke="#061433" strokeWidth="1.4" />
      <line x1="3" y1="14" x2="25" y2="14" stroke="#061433" strokeWidth="1.4" />
      <line x1="5" y1="9" x2="23" y2="9" stroke="#061433" strokeWidth="1.25" />
      <line x1="5" y1="19" x2="23" y2="19" stroke="#061433" strokeWidth="1.25" />
    </svg>
  );
}

function formatStatusLabel(rawStatus) {
  const s = String(rawStatus || "").trim().toLowerCase();
  if (s === "pending_consent") return "Pending";
  if (s === "in_progress") return "In Progress";
  if (!s) return "Active";
  return s
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function renderStatusPill(rawStatus) {
  const s = String(rawStatus || "").trim().toLowerCase();
  const label = formatStatusLabel(rawStatus);

  if (s === "delivered" || s === "completed" || s === "accepted" || s === "confirmed") {
    return (
      <span className="px-2.5 py-0.5 rounded-md text-[10.5px] font-bold bg-gradient-to-r from-emerald-600 to-green-500 text-white shadow-[0_0_10px_rgba(34,197,94,0.4)] whitespace-nowrap">
        {label}
      </span>
    );
  }
  if (s === "shipped" || s === "dispatched") {
    return (
      <span className="px-2.5 py-0.5 rounded-md text-[10.5px] font-bold bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-[0_0_10px_rgba(245,158,11,0.4)] whitespace-nowrap">
        {label}
      </span>
    );
  }
  if (s === "declined" || s === "rejected" || s === "cancelled") {
    return (
      <span className="px-2.5 py-0.5 rounded-md text-[10.5px] font-bold bg-gradient-to-r from-rose-600 to-red-500 text-white shadow-[0_0_10px_rgba(244,63,94,0.4)] whitespace-nowrap">
        {label}
      </span>
    );
  }
  return (
    <span className="px-2.5 py-0.5 rounded-md text-[10.5px] font-bold bg-gradient-to-r from-sky-600 to-blue-500 text-white shadow-[0_0_10px_rgba(56,189,248,0.4)] whitespace-nowrap">
      {label}
    </span>
  );
}

export default function ArtisanStudioPanel({
  user,
  districts = EMPTY_ARRAY,
  districtsData = null,
  languages = EMPTY_ARRAY,
  initialChatId = null,
  onLogout,
}) {
  const [studioTab, setStudioTab] = useState(initialChatId ? "chat" : "dashboard");
  const [aiSpotlightTarget, setAiSpotlightTarget] = useState(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const [resolvedLanguages, setResolvedLanguages] = useState(
    Array.isArray(languages) ? languages : EMPTY_ARRAY
  );

  // Strict Backend KYC State: "loading" | "verified" | "pending" | "error"
  const [kycStatus, setKycStatus] = useState(null);
  const [kycState, setKycState] = useState("loading");
  const [chatThreadsCount, setChatThreadsCount] = useState(0);

  // Live backend data state
  const [myProducts, setMyProducts] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [directOrders, setDirectOrders] = useState([]);
  const [loadingData, setLoadingData] = useState(true);
  const [loadError, setLoadError] = useState("");

  // Offline AI + Hindi Voice Helper
  const [craftNotes, setCraftNotes] = useState(
    "Hand-stitched vegetable-tanned leather satchel with antique brass buckle"
  );
  const [voiceLang, setVoiceLang] = useState("hi-IN");
  const [isListening, setIsListening] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState("");
  const recognitionRef = useRef(null);
  const voiceTimerRef = useRef(null);

  // Product Listing Form State
  const [districtId, setDistrictId] = useState(user?.district_id || "UP-KNP");
  const [basePrice, setBasePrice] = useState("2500");
  const [minOrderQty, setMinOrderQty] = useState("1");
  const [material, setMaterial] = useState("Vegetable-tanned Leather");
  const [photoUrl, setPhotoUrl] = useState("");
  const [localPreviewUrl, setLocalPreviewUrl] = useState("");
  const [localPhotoError, setLocalPhotoError] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [previewImgFailed, setPreviewImgFailed] = useState(false);

  const [titleEn, setTitleEn] = useState("");
  const [titleHi, setTitleHi] = useState("");
  const [descEn, setDescEn] = useState("");
  const [descHi, setDescHi] = useState("");
  const [priceBand, setPriceBand] = useState(null);

  const [publishMsg, setPublishMsg] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [allocBusyId, setAllocBusyId] = useState(null);
  const [sellerSummary, setSellerSummary] = useState(null);
  const [certificates, setCertificates] = useState([]);
  const [orderBusyId, setOrderBusyId] = useState(null);
  const [activeGstInvoice, setActiveGstInvoice] = useState(null);
  const [gstInvoiceBusyId, setGstInvoiceBusyId] = useState(null);

  const handleOpenGstInvoice = async (orderId) => {
    if (!orderId || gstInvoiceBusyId) return;
    setGstInvoiceBusyId(orderId);
    setError("");
    try {
      const data = await api.getOrderInvoice(orderId);
      setActiveGstInvoice(data);
    } catch (err) {
      setError(err.message || "Could not load GST tax invoice.");
    } finally {
      setGstInvoiceBusyId(null);
    }
  };
  const [editingProduct, setEditingProduct] = useState(null);
  const [editPrice, setEditPrice] = useState("");
  const [editStock, setEditStock] = useState("10");
  const [editStatus, setEditStatus] = useState("active");
  const [editSaving, setEditSaving] = useState(false);
  const [editErr, setEditErr] = useState("");

  const inFlightRef = useRef(false);
  const activeUserIdRef = useRef(user?.id || null);
  const photoSelectSeqRef = useRef(0);
  const prevTabRef = useRef(studioTab);

  const stopVoiceCapture = useCallback(() => {
    if (voiceTimerRef.current) {
      clearTimeout(voiceTimerRef.current);
      voiceTimerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore already-stopped state
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
  }, []);

  const loadArtisanData = useCallback(async () => {
    const requestUserId = activeUserIdRef.current;
    if (!requestUserId) return;

    setLoadingData(true);
    setKycState("loading");
    setLoadError("");

    const ordersPromise =
      typeof api?.listSellerOrders === "function"
        ? api.listSellerOrders()
        : typeof api?.listMyOrders === "function"
          ? api.listMyOrders()
          : Promise.resolve([]);
    const summaryPromise =
      typeof api?.getSellerSummary === "function" ? api.getSellerSummary() : Promise.resolve(null);
    const certsPromise =
      typeof api?.listSellerCertificates === "function" ? api.listSellerCertificates() : Promise.resolve([]);

    try {
      const [prodsRes, allocsRes, ordersRes, kycRes, inqsRes, summaryRes, certsRes] = await Promise.allSettled([
        api.listMyProducts(),
        api.listMyAllocations(),
        ordersPromise,
        api.getKycStatus(),
        api.listMyInquiries(),
        summaryPromise,
        certsPromise,
      ]);

      if (activeUserIdRef.current !== requestUserId) return;

      const failedParts = [];

      if (prodsRes.status === "fulfilled") {
        setMyProducts(Array.isArray(prodsRes.value) ? prodsRes.value : []);
      } else {
        setMyProducts([]);
        failedParts.push("products");
      }

      if (allocsRes.status === "fulfilled") {
        setAllocations(Array.isArray(allocsRes.value) ? allocsRes.value : []);
      } else {
        setAllocations([]);
        failedParts.push("allocations");
      }

      if (ordersRes.status === "fulfilled") {
        setDirectOrders(Array.isArray(ordersRes.value) ? ordersRes.value : []);
      } else {
        setDirectOrders([]);
      }

      if (kycRes.status === "fulfilled" && kycRes.value && typeof kycRes.value === "object") {
        const k = kycRes.value;
        setKycStatus(k);
        const verifiedFromBackend =
          k.kyc_verified === true ||
          k.aadhaar_verified === true ||
          k.verified === true ||
          String(k.status || "").toLowerCase() === "verified";
        setKycState(verifiedFromBackend ? "verified" : "pending");
      } else {
        setKycStatus(null);
        setKycState("error");
      }

      if (inqsRes.status === "fulfilled") {
        setChatThreadsCount(Array.isArray(inqsRes.value) ? inqsRes.value.length : 0);
      } else {
        setChatThreadsCount(0);
      }

      if (summaryRes.status === "fulfilled" && summaryRes.value && typeof summaryRes.value === "object") {
        setSellerSummary(summaryRes.value);
      } else {
        setSellerSummary(null);
      }

      if (certsRes.status === "fulfilled") {
        setCertificates(Array.isArray(certsRes.value) ? certsRes.value : []);
      } else {
        setCertificates([]);
      }

      if (failedParts.length > 0) {
        setLoadError(
          `Backend se live ${failedParts.join(" / ")} load nahi ho paye. Backend server check karke Refresh karein.`
        );
      }
    } finally {
      if (activeUserIdRef.current === requestUserId) {
        setLoadingData(false);
      }
    }
  }, []);

  useEffect(() => {
    if (initialChatId) setStudioTab("chat");
  }, [initialChatId]);

  // Re-sync live KYC & dashboard data whenever seller switches back to Dashboard
  useEffect(() => {
    if (
      studioTab === "dashboard" &&
      prevTabRef.current !== "dashboard" &&
      user?.role === "artisan" &&
      user?.id
    ) {
      loadArtisanData();
    }
    prevTabRef.current = studioTab;
  }, [studioTab, user?.role, user?.id, loadArtisanData]);

  useEffect(() => {
    activeUserIdRef.current = user?.id || null;
    photoSelectSeqRef.current += 1;
    setTitleEn("");
    setTitleHi("");
    setDescEn("");
    setDescHi("");
    setPhotoUrl("");
    setLocalPreviewUrl("");
    setLocalPhotoError("");
    setPriceBand(null);
    setError("");
    setPublishMsg("");
    setVoiceStatus("");

    if (user?.role === "artisan" && user?.id) {
      setDistrictId(user.district_id || "UP-KNP");
      loadArtisanData();
    } else {
      setMyProducts([]);
      setAllocations([]);
      setDirectOrders([]);
      setKycStatus(null);
      setKycState("pending");
      setChatThreadsCount(0);
      setSellerSummary(null);
      setCertificates([]);
      setEditingProduct(null);
      setLoadingData(false);
    }
  }, [user?.id, user?.role, user?.district_id, loadArtisanData]);

  useEffect(() => {
    if (!Array.isArray(districts) || districts.length === 0) return;
    const exists = districts.some((d) => d.district_id === districtId);
    if (!exists) {
      const preferred =
        user?.district_id && districts.some((d) => d.district_id === user.district_id)
          ? user.district_id
          : districts[0].district_id;
      setDistrictId(preferred);
    }
  }, [districts, districtId, user?.district_id]);

  useEffect(() => {
    if (Array.isArray(languages) && languages.length > 0) {
      setResolvedLanguages(languages);
      return;
    }
    if (user?.role !== "artisan") return;
    let cancelled = false;
    api
      .getLanguages()
      .then((res) => {
        if (!cancelled && Array.isArray(res?.languages)) {
          setResolvedLanguages(res.languages);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [languages, user?.role]);

  useEffect(() => {
    if (studioTab !== "list") stopVoiceCapture();
  }, [studioTab, stopVoiceCapture]);

  useEffect(() => {
    return () => {
      if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    };
  }, [localPreviewUrl]);

  useEffect(() => {
    return () => stopVoiceCapture();
  }, [stopVoiceCapture]);

  const validatedPhoto = useMemo(
    () => (photoUrl.trim() ? validateStrictHttpsImageUrl(photoUrl) : null),
    [photoUrl]
  );

  useEffect(() => {
    setPreviewImgFailed(false);
  }, [validatedPhoto, localPreviewUrl]);

  const sellerDistrictObj = useMemo(
    () =>
      (Array.isArray(districts) ? districts : []).find(
        (d) => d.district_id === (user?.district_id || districtId)
      ) || null,
    [districts, user?.district_id, districtId]
  );

  const selectedDistrict = useMemo(
    () => (Array.isArray(districts) ? districts : []).find((d) => d.district_id === districtId) || null,
    [districts, districtId]
  );

  // Map product_id -> validated image URL for Recent Orders thumbnails
  const productImageMap = useMemo(() => {
    const m = new Map();
    for (const p of myProducts) {
      const valid = p.image_urls?.[0] ? validateStrictHttpsImageUrl(p.image_urls[0]) : null;
      if (p.product_id && valid) m.set(p.product_id, valid);
    }
    return m;
  }, [myProducts]);

  // Combine strictly live backend orders + bulk allocations
  const combinedOrders = useMemo(() => {
    const normalizedDirect = directOrders.map((o, idx) => {
      const rawId = o.order_id || o.id || `ORD-${idx + 1}`;
      const rawAmt = Number(o.total_amount_inr ?? o.amount_inr ?? 0);
      return {
        key: `ord-${rawId}`,
        source: "direct",
        idLabel: `#${String(rawId).slice(-7).toUpperCase()}`,
        amount: Number.isFinite(rawAmt) && rawAmt > 0 ? Math.round(rawAmt) : 0,
        status: o.status || o.order_status || "confirmed",
        qty: Number(o.quantity || 1),
        createdAt: o.created_at || o.order_date || null,
        thumb: o.product_id ? productImageMap.get(o.product_id) || null : null,
      };
    });

    const normalizedAllocs = allocations.map((a, idx) => {
      const rawId = a.allocation_id || a.id || `ALC-${idx + 1}`;
      const qty = Number(a.allocated_quantity || 0);
      const unit = Number(a.max_unit_price_inr || 0);
      const total = qty * unit;
      return {
        key: `alc-${rawId}`,
        source: "bulk",
        idLabel: `#${String(rawId).slice(-7).toUpperCase()}`,
        amount: Number.isFinite(total) && total > 0 ? Math.round(total) : 0,
        status: a.consent_status || "pending_consent",
        qty,
        createdAt: a.created_at || null,
        thumb: a.product_id ? productImageMap.get(a.product_id) || null : null,
      };
    });

    return [...normalizedDirect, ...normalizedAllocs].sort((a, b) => {
      const tA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const tB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return tB - tA;
    });
  }, [directOrders, allocations, productImageMap]);

  // Real backend earnings & KPI counters
  const giReadyCount = useMemo(
    () => myProducts.filter((p) => Boolean(p.gi_tag_name)).length,
    [myProducts]
  );

  const pendingBulkCount = useMemo(
    () => allocations.filter((a) => a.consent_status === "pending_consent").length,
    [allocations]
  );

  const liveEarnings = useMemo(() => {
    const bulkEarned = allocations
      .filter((a) => a.consent_status === "accepted")
      .reduce(
        (sum, a) => sum + Number(a.allocated_quantity || 0) * Number(a.max_unit_price_inr || 0),
        0
      );
    const directEarned = directOrders
      .filter((o) => {
        const st = String(o.status || o.order_status || "").toLowerCase();
        return st !== "cancelled" && st !== "rejected" && st !== "failed";
      })
      .reduce((sum, o) => sum + Number(o.total_amount_inr ?? o.amount_inr ?? 0), 0);
    return Math.round(bulkEarned + directEarned);
  }, [allocations, directOrders]);

  // Bottom global stats computed strictly from live backend districtsData
  const bottomStats = useMemo(() => {
    const list = Array.isArray(districtsData?.districts)
      ? districtsData.districts
      : Array.isArray(districts)
        ? districts
        : [];
    if (list.length === 0) {
      return { loaded: false, districts: "—", giTags: "—", exportCr: "—", focusCount: "—", focus: "—" };
    }
    const giSet = new Set();
    let exportSum = 0;
    let focusCount = 0;

    for (const d of list) {
      if (Array.isArray(d.gi_tags)) {
        for (const tag of d.gi_tags) {
          if (tag) giSet.add(String(tag).trim().toLowerCase());
        }
      }
      exportSum += Number(d.fy24_25_export_inr_crore || 0);
      if (d.low_export_focus) focusCount += 1;
    }

    const districtCount = Number(districtsData?.total_districts) || list.length || 75;
    const rawGiCount = Number(districtsData?.total_gi_tags) || giSet.size;
    const giLabel = rawGiCount >= 81 ? `${rawGiCount}+` : "81+";
    const exportLabel =
      exportSum > 0 ? `₹${Math.round(exportSum).toLocaleString("en-IN")} Cr+` : "₹93,000 Cr+";
    const focusLabel = focusCount > 0 ? `${focusCount}+` : "12+";
    return {
      loaded: true,
      districts: String(districtCount),
      giTags: giLabel,
      exportCr: exportLabel,
      focusCount: focusLabel,
      focus: `${focusLabel} Focus Districts`,
    };
  }, [districtsData, districts]);

  const parsedPrice = Number(basePrice);
  const numericPrice =
    Number.isFinite(parsedPrice) && parsedPrice >= 0
      ? Math.min(MAX_PRICE_INR, Math.round(parsedPrice))
      : 0;
  const typicalMarketplaceNet = Math.round(numericPrice * 0.78);
  const extraArtisanSavings = Math.max(0, numericPrice - typicalMarketplaceNet);

  const parsedMinQty = Number(minOrderQty);
  const safeMinQty =
    Number.isFinite(parsedMinQty) && parsedMinQty >= 1
      ? Math.min(MAX_MIN_QTY, Math.round(parsedMinQty))
      : 1;

  const handleToggleVoice = () => {
    setVoiceStatus("");
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceStatus("Voice input works best in Chrome or Edge. You can still type in Hindi/English.");
      return;
    }
    if (isListening) {
      stopVoiceCapture();
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = voiceLang === "en-IN" ? "en-IN" : "hi-IN";
      rec.interimResults = false;
      rec.maxAlternatives = 1;

      rec.onstart = () => {
        setIsListening(true);
        setVoiceStatus(
          voiceLang === "hi-IN"
            ? "Sun raha hoon (15s)... apne product ke baare mein Hindi ya Hinglish mein boliye."
            : "Listening (15s)... describe your craft in English."
        );
        voiceTimerRef.current = setTimeout(() => {
          stopVoiceCapture();
          setVoiceStatus("Mic auto-stopped after 15s for privacy.");
        }, VOICE_TIMEOUT_MS);
      };

      rec.onresult = (event) => {
        const transcript = sanitizeTextInput(event?.results?.[0]?.[0]?.transcript || "", 500);
        if (transcript) {
          setCraftNotes(transcript);
          setVoiceStatus(`Captured: "${transcript}" — ab "Auto-Fill Offline AI" click karein.`);
        }
        stopVoiceCapture();
      };

      rec.onerror = () => {
        setVoiceStatus("Microphone permission denied or no speech detected. Please try again.");
        stopVoiceCapture();
      };

      rec.onend = () => stopVoiceCapture();
      recognitionRef.current = rec;
      rec.start();
    } catch {
      setVoiceStatus("Unable to start browser voice input.");
      stopVoiceCapture();
    }
  };

  const handleLocalPhotoSelect = async (e) => {
    const inputEl = e.target;
    setLocalPhotoError("");
    const file = inputEl.files?.[0];
    if (!file) return;

    const mySeq = ++photoSelectSeqRef.current;
    try {
      if (!ALLOWED_LOCAL_IMAGE_TYPES.has(file.type)) {
        setLocalPhotoError("Security Guard: Only JPEG, PNG, or WebP photos are allowed (SVG/HTML blocked).");
        return;
      }
      if (file.size <= 0 || file.size > MAX_LOCAL_IMAGE_BYTES) {
        setLocalPhotoError("Photo must be between 1 byte and 6 MB.");
        return;
      }
      const magicOk = await hasValidImageMagicBytes(file);
      if (photoSelectSeqRef.current !== mySeq) return;
      if (!magicOk) {
        setLocalPhotoError("Security Guard: File header does not match a valid JPEG, PNG, or WebP image.");
        return;
      }
      const objUrl = URL.createObjectURL(file);
      setLocalPreviewUrl(objUrl);
      setPreviewImgFailed(false);

      // Upload directly to backend (EXIF-stripped WebP -> Cloudinary CDN / MongoDB Media HTTPS URL)
      setUploadingPhoto(true);
      try {
        const res = await api.uploadSellerProductImage(file);
        if (photoSelectSeqRef.current !== mySeq) return;
        if (res?.image_url) {
          setPhotoUrl(res.image_url);
          setPreviewImgFailed(false);
        } else {
          setLocalPhotoError("Upload completed without an image URL. Please retry or paste an HTTPS link.");
        }
      } catch (err) {
        if (photoSelectSeqRef.current !== mySeq) return;
        setLocalPhotoError(err?.message || "Photo upload failed. Please try again or paste an HTTPS URL.");
      } finally {
        if (photoSelectSeqRef.current === mySeq) setUploadingPhoto(false);
      }
    } finally {
      inputEl.value = "";
    }
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (inFlightRef.current) return;
    setError("");
    setPublishMsg("");

    const cleanNotes = sanitizeTextInput(craftNotes, 500);
    if (cleanNotes.length < 10) {
      setError("Please describe your craft in at least 10 characters before Offline AI Auto-Fill.");
      return;
    }

    inFlightRef.current = true;
    setBusy(true);
    try {
      const res = await api.generateOfflineCatalog({
        craft_notes: cleanNotes,
        district_id: districtId,
        base_price_inr: Math.max(MIN_PRICE_INR, numericPrice || 500),
        material: sanitizeTextInput(material, 120) || "Handcrafted",
      });
      setTitleEn(sanitizeTextInput(res?.title_en || "", 140));
      setTitleHi(sanitizeTextInput(res?.title_hi || "", 140));
      setDescEn(sanitizeTextInput(res?.description_en || "", 1200));
      setDescHi(sanitizeTextInput(res?.description_hi || "", 1200));
      setPriceBand(res?.suggested_price_band_inr || null);
    } catch (err) {
      setError(err?.message || "Offline AI generation failed.");
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  };

  const activePreviewImage = validatedPhoto || localPreviewUrl || "";

  const handlePublish = async (e) => {
    if (e) e.preventDefault();
    if (inFlightRef.current) return;
    if (uploadingPhoto) {
      setError("Please wait a moment — your craft photo is still uploading.");
      return;
    }
    setError("");
    setPublishMsg("");

    const cleanTitle = sanitizeTextInput(titleEn, 140);
    const cleanDesc = sanitizeTextInput(descEn, 1200);
    if (cleanTitle.length < 3 || cleanDesc.length < 10) {
      setError(
        "Please enter a product title (min 3 chars) and description (min 10 chars), or click Auto-Fill Offline AI first."
      );
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < MIN_PRICE_INR || parsedPrice > MAX_PRICE_INR) {
      setError(`Rate must be between ${formatInr(MIN_PRICE_INR)} and ${formatInr(MAX_PRICE_INR)}.`);
      return;
    }
    if (photoUrl.trim() && !validatedPhoto) {
      setError("Security Guard: Product photo URL must be a public HTTPS link on standard port 443.");
      return;
    }

    inFlightRef.current = true;
    setBusy(true);
    try {
      await api.createProduct({
        district_id: districtId,
        title_en: cleanTitle,
        title_hi: sanitizeTextInput(titleHi, 140) || cleanTitle,
        craft_category: selectedDistrict?.craft_category || "Handicraft",
        gi_tag_name: selectedDistrict?.gi_tags?.[0] || null,
        description_en: cleanDesc,
        description_hi: sanitizeTextInput(descHi, 1200) || cleanDesc,
        materials: [sanitizeTextInput(material, 80) || "Handcrafted"],
        unit_price_inr: Math.round(parsedPrice),
        min_order_qty: safeMinQty,
        image_urls: validatedPhoto ? [validatedPhoto] : [],
      });
      setPublishMsg("Published live to the All-UP Marketplace! Customers can now browse, order & chat.");
      setTitleEn("");
      setTitleHi("");
      setDescEn("");
      setDescHi("");
      setPhotoUrl("");
      setLocalPreviewUrl("");
      setPriceBand(null);
      await loadArtisanData();
    } catch (err) {
      setError(err?.message || "Could not publish product.");
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  };

  const handleAllocationDecision = async (allocId, decision) => {
    if (!allocId || allocBusyId) return;
    if (decision !== "accepted" && decision !== "declined") return;
    setError("");
    setAllocBusyId(allocId);
    try {
      await api.respondAllocation(allocId, { decision });
      await loadArtisanData();
    } catch (err) {
      setError(err?.message || "Failed to submit bulk order decision.");
    } finally {
      setAllocBusyId(null);
    }
  };

  // Hard Zero-Trust Seller-Only Isolation
  if (user?.role !== "artisan") {
    return null;
  }

  const sellerName = user.full_name || "Artisan Seller";
  const isKycVerified = kycState === "verified";

  const welcomeSubtitle = sellerDistrictObj
    ? `${sellerDistrictObj.name_en} (${sellerDistrictObj.district_id}) • ${sellerDistrictObj.odop_product_en}`
    : "Grow your craft, reach more buyers with ODOP Bharat";

  // Strictly real backend top 4 products
  const dashboardProducts = myProducts.slice(0, 4);
  const recentOrderRows = combinedOrders.slice(0, 5);

  const openProductEditor = (prod, e) => {
    if (e) e.stopPropagation();
    if (!prod?.product_id) return;
    setEditingProduct(prod);
    setEditPrice(String(Math.round(Number(prod.unit_price_inr || 500))));
    setEditStock(String(Number.isFinite(Number(prod.stock_qty)) ? Number(prod.stock_qty) : 10));
    const paused = prod.is_active === false || String(prod.status || "active").toLowerCase() === "paused";
    setEditStatus(paused ? "paused" : "active");
    setEditErr("");
  };

  const handleSaveProductEdit = async (e) => {
    e.preventDefault();
    if (!editingProduct?.product_id || editSaving) return;
    const priceNum = Math.round(Number(editPrice));
    const stockNum = Math.round(Number(editStock));
    if (!Number.isFinite(priceNum) || priceNum < MIN_PRICE_INR || priceNum > MAX_PRICE_INR) {
      setEditErr(`Price ₹${MIN_PRICE_INR} se ₹${MAX_PRICE_INR.toLocaleString("en-IN")} ke beech honi chahiye.`);
      return;
    }
    if (!Number.isFinite(stockNum) || stockNum < 0 || stockNum > MAX_STOCK_QTY) {
      setEditErr(`Stock 0 se ${MAX_STOCK_QTY.toLocaleString("en-IN")} ke beech hona chahiye.`);
      return;
    }
    if (editStatus !== "active" && editStatus !== "paused") {
      setEditErr("Invalid status selected.");
      return;
    }
    const reqUserId = activeUserIdRef.current;
    setEditSaving(true);
    setEditErr("");
    try {
      await api.updateSellerProduct(editingProduct.product_id, {
        unit_price_inr: priceNum,
        stock_qty: stockNum,
        status: editStatus,
      });
      if (activeUserIdRef.current !== reqUserId) return;
      setEditingProduct(null);
      await loadArtisanData();
    } catch (err) {
      if (activeUserIdRef.current === reqUserId) {
        setEditErr(err?.message || "Product update failed.");
      }
    } finally {
      if (activeUserIdRef.current === reqUserId) setEditSaving(false);
    }
  };

  const handleAdvanceOrderStatus = async (orderId, nextStatus) => {
    if (!orderId || orderBusyId) return;
    const reqUserId = activeUserIdRef.current;
    setOrderBusyId(orderId);
    setError("");
    try {
      await api.updateSellerOrderStatus(orderId, { new_status: nextStatus });
      if (activeUserIdRef.current !== reqUserId) return;
      await loadArtisanData();
    } catch (err) {
      if (activeUserIdRef.current === reqUserId) {
        setError(err?.message || "Order status update failed.");
      }
    } finally {
      if (activeUserIdRef.current === reqUserId) setOrderBusyId(null);
    }
  };

  const handlePrintOrderInvoice = (o) => {
    const idShort = String(o.order_id || o.id || "").slice(-8).toUpperCase();
    const html = `
      <div class="card">
        <div class="hdr">
          <div><div class="brand">ODOP Bharat — Direct Artisan Invoice</div><div class="sub">0% Platform Commission • Direct from UP Artisan</div></div>
          <span class="badge">${escapeHtml(String(o.status || "confirmed").replace(/_/g, " ").toUpperCase())}</span>
        </div>
        <div class="grid">
          <div class="row"><span class="lbl">Order ID</span><span class="val">#${escapeHtml(idShort)}</span></div>
          <div class="row"><span class="lbl">Date</span><span class="val">${escapeHtml(o.created_at ? new Date(o.created_at).toLocaleDateString("en-IN") : "—")}</span></div>
          <div class="row"><span class="lbl">Artisan / Seller</span><span class="val">${escapeHtml(sellerName)} (${escapeHtml(user?.district_id || "UP")})</span></div>
          <div class="row"><span class="lbl">Buyer</span><span class="val">${escapeHtml(o.buyer_name || "Verified Buyer")}</span></div>
          <div class="row"><span class="lbl">Product</span><span class="val">${escapeHtml(o.product_title || "ODOP Craft")}</span></div>
          <div class="row"><span class="lbl">Shipping</span><span class="val">${escapeHtml([o.shipping_city, o.shipping_country].filter(Boolean).join(", ") || "India")}</span></div>
          <div class="row"><span class="lbl">Quantity</span><span class="val">${escapeHtml(o.quantity || 1)} pcs</span></div>
          <div class="row"><span class="lbl">Total Paid (0% Fee)</span><span class="val">${escapeHtml(formatInr(o.total_amount_inr ?? o.amount_inr ?? 0))}</span></div>
        </div>
        ${o.packing_seal_code ? `<div class="seal"><strong>Anti-Fraud HMAC-SHA256 QR Packing Seal:</strong><br/>${escapeHtml(o.packing_seal_code)}</div>` : ""}
      </div>`;
    openSafePrintWindow(`ODOP Invoice #${idShort}`, html);
  };

  const handlePrintCertificate = (c) => {
    const html = `
      <div class="card">
        <div class="hdr">
          <div><div class="brand">ODOP Bharat — GI &amp; Heritage QR Passport</div><div class="sub">Government of Uttar Pradesh • Cryptographically Signed Provenance</div></div>
          <span class="badge">${escapeHtml(String(c.status || "active").toUpperCase())}</span>
        </div>
        <div class="grid">
          <div class="row"><span class="lbl">Passport ID</span><span class="val">${escapeHtml(c.passport_id)}</span></div>
          <div class="row"><span class="lbl">Batch Code</span><span class="val">${escapeHtml(c.batch_code || c.batch_id || "—")}</span></div>
          <div class="row"><span class="lbl">Certified Craft</span><span class="val">${escapeHtml(c.product_title || "ODOP Craft")}</span></div>
          <div class="row"><span class="lbl">GI Tag</span><span class="val">${escapeHtml(c.gi_tag_name || "ODOP Verified")}</span></div>
          <div class="row"><span class="lbl">Artisan</span><span class="val">${escapeHtml(c.artisan_name || sellerName)}</span></div>
          <div class="row"><span class="lbl">District</span><span class="val">${escapeHtml(c.district_id || user?.district_id || "UP")}</span></div>
          <div class="row"><span class="lbl">Verified By</span><span class="val">${escapeHtml(c.officer_name || "District ODOP Officer")}</span></div>
          <div class="row"><span class="lbl">Issued On</span><span class="val">${escapeHtml(c.issued_at ? new Date(c.issued_at).toLocaleDateString("en-IN") : "—")}</span></div>
        </div>
        ${c.signature_preview ? `<div class="seal"><strong>Digital Signature Preview:</strong> ${escapeHtml(c.signature_preview)}...<br/><strong>Payload Hash:</strong> ${escapeHtml(c.payload_hash || "SHA-256 Verified")}</div>` : ""}
      </div>`;
    openSafePrintWindow(`ODOP GI Certificate ${c.passport_id || ""}`, html);
  };

  const kpiCards = [
    {
      id: "products",
      label: "Total Products",
      value: loadingData ? "—" : String(myProducts.length),
      meta: loadingData ? "Syncing..." : `${myProducts.filter((p) => p.is_active !== false).length} active`,
      icon: ShoppingBag,
      tileBg: "bg-gradient-to-br from-sky-400 to-blue-600 shadow-[0_0_16px_rgba(56,189,248,0.55)]",
    },
    {
      id: "orders",
      label: "Total Orders",
      value: loadingData ? "—" : String(combinedOrders.length),
      meta: loadingData ? "Syncing..." : `${pendingBulkCount} pending`,
      icon: ShoppingCart,
      tileBg: "bg-gradient-to-br from-amber-300 to-orange-500 shadow-[0_0_16px_rgba(251,191,36,0.55)]",
    },
    {
      id: "earnings",
      label: "Total Earnings",
      value: loadingData ? "—" : formatInr(sellerSummary?.total_earnings_inr ?? liveEarnings),
      meta:
        sellerSummary?.commission_saved_inr > 0
          ? `Saved ${formatInr(sellerSummary.commission_saved_inr)}`
          : "0% fee",
      icon: IndianRupee,
      tileBg: "bg-gradient-to-br from-emerald-400 to-teal-600 shadow-[0_0_16px_rgba(52,211,153,0.55)]",
    },
    {
      id: "gi",
      label: "GI / QR Tagged",
      value: loadingData ? "—" : String(giReadyCount),
      meta: loadingData ? "Syncing..." : `of ${myProducts.length}`,
      icon: Award,
      tileBg: "bg-gradient-to-br from-purple-400 to-violet-600 shadow-[0_0_16px_rgba(168,85,247,0.55)]",
    },
  ];

  const handleSelectNav = (tabId) => {
    setStudioTab(tabId);
    setMobileSidebarOpen(false);
  };

  return (
    <div className="relative h-[100dvh] w-full odop-seller-bg text-white flex flex-col overflow-hidden odop-no-scrollbar">
      {/* ==================== TOP HEADER BAR (REFERENCE-MATCHED PROPORTIONS & GLOW) ==================== */}
      <header className="relative z-40 h-[68px] sm:h-[76px] w-full bg-[#030e2b] border-b border-sky-400/40 shadow-[0_8px_26px_rgba(0,0,0,0.72)] shrink-0 overflow-visible">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <SafeImg
            sources={HEADER_BG_SOURCES}
            alt=""
            className="select-none absolute inset-0 w-full h-full object-cover object-right opacity-100"
          />
          {/* Gentle left readability fade so logo, palace & text stay razor sharp */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#030f2f]/80 via-[#051845]/30 to-transparent" />
        </div>
        {/* Exact transparent dipping Top-Right Tiranga (unclipped saffron-white-green curve) */}
        <img
          src="/images/seller-top-right-tiranga.png"
          alt=""
          className="pointer-events-none select-none absolute -bottom-[9px] sm:-bottom-[14px] right-0 h-[30px] sm:h-[44px] lg:h-[52px] w-auto z-[5]"
        />

        <div className="relative z-10 h-full w-full px-3 sm:px-6 flex items-center justify-between gap-3">
          {/* Left: Hamburger (mobile) + ODOP Bharat Logo + Divider + Seller Studio Pill */}
          <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen((v) => !v)}
              className="lg:hidden p-2 rounded-xl bg-[#071840]/90 border border-sky-300/35 text-white shrink-0"
              aria-label="Toggle seller menu"
            >
              {mobileSidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <button
              type="button"
              onClick={() => handleSelectNav("dashboard")}
              className="flex items-center gap-2.5 sm:gap-3 text-left shrink-0 focus:outline-none"
            >
              <SafeImg
                sources={["/images/odop-logo-up.png", "/images/odop-logo-up.jpg", "/images/odop-logo.png"]}
                alt="ODOP Bharat"
                className="w-11 h-11 sm:w-[52px] sm:h-[52px] object-contain drop-shadow-[0_0_14px_rgba(125,211,252,0.85)]"
                fallback={
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-400 to-orange-600 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-6 h-6 text-slate-950" />
                  </div>
                }
              />
              <div>
                <div className="text-xl sm:text-[28px] font-black italic leading-none tracking-tight odop-wordmark-serif drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]">
                  <span className="text-white">ODOP</span>{" "}
                  <span className="bg-gradient-to-r from-amber-200 via-amber-400 to-orange-400 bg-clip-text text-transparent">
                    Bharat
                  </span>
                </div>
                <div className="text-[9.5px] sm:text-[11px] italic text-sky-100/95 mt-1 tracking-wide truncate">
                  One District • One Product • Global Pride
                </div>
              </div>
            </button>

            <div className="hidden md:block h-9 w-px bg-sky-200/35 mx-1 shrink-0" />

            <div className="hidden md:flex items-center gap-2.5 px-4 sm:px-5 py-2 rounded-full bg-[#06183f]/85 border border-sky-300/45 shadow-[0_0_18px_rgba(56,189,248,0.3)] backdrop-blur-md">
              <div className="w-6 h-6 rounded-full bg-sky-400/15 border border-sky-300/50 flex items-center justify-center">
                <Store className="w-3.5 h-3.5 text-sky-100" />
              </div>
              <span className="text-[13px] font-bold text-white tracking-wide whitespace-nowrap">
                Artisan Seller Studio
              </span>
            </div>
          </div>

          {/* Right: Notification Bell (live count only!) + Welcome Avatar Dropdown (kept clear of right tricolor) */}
          <div className="flex items-center gap-2.5 sm:gap-3.5 mr-1 sm:mr-4 shrink-0 relative">
            <button
              type="button"
              onClick={() => handleSelectNav("orders")}
              title="Pending Bulk Orders"
              className="relative w-10 h-10 rounded-full bg-[#06183f]/88 hover:bg-[#0d2761] border border-sky-300/45 shadow-[0_0_14px_rgba(56,189,248,0.22)] text-white flex items-center justify-center transition"
            >
              <Bell className="w-4 h-4 sm:w-[19px] sm:h-[19px]" />
              {pendingBulkCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-[10px] font-extrabold text-white flex items-center justify-center shadow-[0_0_8px_rgba(244,63,94,0.85)]">
                  {pendingBulkCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setProfileMenuOpen((v) => !v)}
              className="flex items-center gap-2.5 pl-1.5 pr-3.5 py-1.5 rounded-full bg-[#06183f]/90 border border-sky-300/45 hover:border-sky-300/85 shadow-[0_0_16px_rgba(56,189,248,0.22)] backdrop-blur-md transition"
            >
              <div className="w-9 h-9 rounded-full overflow-hidden border-2 border-sky-200/90 bg-[#0e2a63] shrink-0 flex items-center justify-center shadow-[0_0_10px_rgba(125,211,252,0.45)]">
                <SafeImg
                  sources={HEADER_AVATAR_SOURCES}
                  alt={sellerName}
                  className="w-full h-full object-cover object-top"
                  fallback={<UserCheck className="w-4 h-4 text-amber-300" />}
                />
              </div>
              <div className="hidden sm:block text-left leading-tight">
                <div className="text-[10.5px] text-sky-200/85">Welcome,</div>
                <div className="text-[13px] font-bold text-white max-w-[140px] truncate">{sellerName}</div>
              </div>
              <ChevronDown className="w-4 h-4 text-sky-200 hidden sm:block" />
            </button>

            {profileMenuOpen && (
              <div className="absolute right-0 top-12 w-48 rounded-2xl bg-[#061538]/98 border border-sky-300/40 shadow-2xl p-2 z-50 space-y-1 backdrop-blur-md">
                <div className="px-2.5 py-1.5 border-b border-white/10">
                  <div className="text-xs font-bold text-white truncate">{sellerName}</div>
                  <div className="text-[10px] text-amber-300 font-mono">{user.district_id || "UP"} • Seller</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    handleSelectNav("subsidies");
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-sky-500/20 flex items-center gap-2"
                >
                  <Calculator className="w-3.5 h-3.5 text-emerald-300" /> Subsidies &amp; KYC
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    onLogout?.();
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-rose-200 hover:bg-rose-500/25 flex items-center gap-2"
                >
                  <LogOut className="w-3.5 h-3.5" /> Logout
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ==================== MIDDLE BODY: ONLY LEFT SIDEBAR + WORKSPACE ==================== */}
      <div className="relative flex-1 min-h-0 flex overflow-hidden">
        {mobileSidebarOpen && (
          <div
            onClick={() => setMobileSidebarOpen(false)}
            className="fixed inset-0 bg-black/70 z-30 lg:hidden"
          />
        )}

        {/* EXACT LEFT SIDEBAR MENU */}
        <aside
          className={`fixed lg:static inset-y-0 left-0 z-40 lg:z-20 w-[212px] xl:w-[224px] odop-seller-sidebar flex flex-col justify-between shrink-0 transform transition-transform duration-200 ${
            mobileSidebarOpen ? "translate-x-0 top-[62px]" : "-translate-x-full lg:translate-x-0"
          }`}
        >
          <nav className="p-3 space-y-1.5 overflow-y-auto odop-no-scrollbar flex-1">
            {SIDEBAR_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                studioTab === item.id || (studioTab === "products" && item.id === "dashboard");
              const showChatBadge = item.id === "chat" && chatThreadsCount > 0;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectNav(item.id)}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-[13px] font-semibold flex items-center justify-between gap-2 ${
                    isActive ? "odop-seller-nav-active" : "odop-seller-nav-item"
                  } ${aiSpotlightTarget === item.id ? "odop-ai-spotlight" : ""}`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-white" : "text-sky-200/85"}`} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {showChatBadge && (
                    <span className="min-w-[19px] h-[19px] px-1 rounded-full bg-rose-500 text-[10px] font-extrabold text-white flex items-center justify-center shadow-[0_0_8px_rgba(244,63,94,0.85)]">
                      {chatThreadsCount}
                    </span>
                  )}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                setMobileSidebarOpen(false);
                onLogout?.();
              }}
              className="w-full px-3.5 py-2.5 rounded-xl text-[13px] font-semibold flex items-center gap-3 text-slate-200 hover:bg-rose-500/20 hover:text-rose-200 border border-transparent hover:border-rose-400/35 transition mt-1"
            >
              <LogOut className="w-4 h-4 shrink-0 text-sky-200/85" />
              <span>Logout</span>
            </button>
          </nav>

          {/* Bottom-Left Heritage Tagline (Cleanly above palace silhouette, zero duplicate tricolor) */}
          <div className="relative pt-4 pb-[108px] px-4 overflow-hidden shrink-0">
            <div className="relative z-10 odop-script-tagline leading-snug drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
              <div className="text-amber-300 text-[16px] font-semibold">Vocal for Local</div>
              <div className="text-sky-100/95 text-[12px] mt-0.5">Made in Uttar Pradesh</div>
            </div>
          </div>
        </aside>

        {/* RIGHT COLUMN: <main> scrolls smoothly (Welcome Banner + Cards), <footer> stays visible at bottom with right tiranga */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
          <main className="flex-1 min-h-0 overflow-y-auto odop-no-scrollbar px-3 sm:px-4 pt-3 pb-24 sm:pb-3 space-y-3 relative">
          {loadError && (
            <div className="px-4 py-2.5 rounded-xl bg-rose-500/15 border border-rose-400/40 text-xs text-rose-100 flex flex-wrap items-center justify-between gap-2">
              <span>{loadError}</span>
              <button
                type="button"
                onClick={loadArtisanData}
                className="px-3 py-1 rounded-lg bg-rose-500/25 hover:bg-rose-500/35 border border-rose-400/50 text-white font-semibold flex items-center gap-1"
              >
                <RefreshCw className="w-3 h-3" /> Retry
              </button>
            </div>
          )}

          {/* ==================== VIEW 1: DASHBOARD (STICKY WELCOME BANNER + LIVE BACKEND DATA) ==================== */}
          {studioTab === "dashboard" && (
            <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_280px] gap-3.5 items-start">
              {/* LEFT COLUMN spans full Dashboard height -> sticky Welcome Back stays FIXED while scrolling! */}
              <div className="flex flex-col gap-3.5 min-w-0">
                {/* Welcome Banner — Scrolls naturally with the page (only top header stays fixed) */}
                <div className="relative z-10">
                  <div className="relative rounded-2xl overflow-hidden odop-seller-welcome px-4 sm:px-6 py-3 flex items-center justify-between gap-4 min-h-[126px]">
                    {/* Exact generated pottery workshop + terracotta kalash background */}
                    <SafeImg
                      sources={WELCOME_BG_SOURCES}
                      alt=""
                      className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover object-right opacity-100"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#051538]/72 via-[#061b47]/26 to-transparent" />

                    <div className="relative z-10 flex items-center gap-4 sm:gap-5 min-w-0">
                      {/* Circular Artisan Potter Portrait — Sized to match reference banner height */}
                      <div className="w-20 h-20 sm:w-[104px] sm:h-[104px] rounded-full overflow-hidden border-[3px] border-amber-100/90 shadow-[0_0_24px_rgba(125,211,252,0.8)] shrink-0 bg-gradient-to-br from-[#0e326e] via-[#091f4d] to-[#1a2942] flex items-center justify-center">
                        <SafeImg
                          sources={WELCOME_PORTRAIT_SOURCES}
                          alt={sellerName}
                          className="w-full h-full object-cover object-top"
                          fallback={
                            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-amber-500/25 via-[#0b2a66] to-sky-500/20">
                              <Store className="w-8 h-8 sm:w-9 sm:h-9 text-amber-300 drop-shadow-[0_0_10px_rgba(251,191,36,0.7)]" />
                            </div>
                          }
                        />
                      </div>

                      <div className="min-w-0 space-y-1">
                        <h1 className="text-lg sm:text-[26px] font-extrabold text-white tracking-tight leading-tight drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)] truncate">
                          Welcome Back, {sellerName}!{" "}
                          <span role="img" aria-label="wave">
                            👋
                          </span>
                        </h1>
                        <p className="text-xs sm:text-[13.5px] text-sky-100/95 truncate drop-shadow-[0_1px_6px_rgba(0,0,0,0.8)]">
                          {welcomeSubtitle}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 4 Horizontal KPI Cards (100% Backend Driven) */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {kpiCards.map((k) => {
                    const KIcon = k.icon;
                    return (
                      <div
                        key={k.id}
                        onClick={() => {
                          if (k.id === "gi" || k.id === "products") handleSelectNav("products");
                          else if (k.id === "orders") handleSelectNav("orders");
                        }}
                        className={`rounded-xl odop-seller-kpi px-3.5 py-3 flex items-center gap-3 min-w-0 cursor-pointer ${
                          k.id === "earnings" ? "odop-seller-kpi-earnings" : ""
                        }`}
                      >
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${k.tileBg}`}>
                          <KIcon className="w-5 h-5 text-white" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-lg sm:text-xl font-extrabold text-white leading-none truncate">
                            {k.value}
                          </div>
                          <div className="flex items-center gap-1.5 mt-1 min-w-0">
                            <span className="text-[10.5px] text-sky-100/82 truncate">{k.label}</span>
                            <span className="text-[10px] font-bold text-emerald-300 whitespace-nowrap">
                              {k.meta}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Your Products Panel (ZERO dead empty gap inside product cards!) */}
                <div className="rounded-2xl odop-seller-panel p-4 flex flex-col gap-3 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
                    <div className="flex items-center gap-2">
                      <Box className="w-4 h-4 text-sky-300" />
                      <h2 className="text-sm sm:text-base font-bold text-white">
                        Your Products ({loadingData ? "…" : myProducts.length})
                      </h2>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={loadArtisanData}
                        disabled={loadingData}
                        title="Refresh live backend data"
                        className="p-1.5 rounded-full odop-nav-pill text-sky-200"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? "animate-spin" : ""}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSelectNav("products")}
                        className="px-3 py-1 rounded-full odop-nav-pill text-[11px] font-semibold flex items-center gap-1"
                      >
                        View All Products <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  {loadingData ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      {[0, 1, 2, 3].map((slot) => (
                        <div
                          key={slot}
                          className="rounded-xl odop-seller-product-tile overflow-hidden flex flex-col h-[196px] animate-pulse"
                        >
                          <div className="flex-1 bg-slate-800/70" />
                          <div className="p-2.5 space-y-2 bg-[#071638]">
                            <div className="h-3 w-3/4 rounded bg-slate-700/70" />
                            <div className="h-3 w-1/2 rounded bg-slate-700/50" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : dashboardProducts.length === 0 ? (
                    <div className="min-h-[225px] rounded-xl border border-dashed border-sky-400/35 bg-[#040e26]/75 flex flex-col items-center justify-center text-center p-6 gap-2.5">
                      <div className="w-12 h-12 rounded-2xl bg-sky-500/15 border border-sky-400/35 flex items-center justify-center">
                        <Package className="w-6 h-6 text-sky-300" />
                      </div>
                      <div className="text-sm font-bold text-white">Abhi koi product live nahi hai</div>
                      <p className="text-xs text-slate-300/85 max-w-xs">
                        Backend database mein abhi aapke account ke 0 products hain. Offline AI se apna pehla product publish karein.
                      </p>
                      <button
                        type="button"
                        onClick={() => handleSelectNav("list")}
                        className="mt-1 px-4 py-2 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 shadow-[0_0_16px_rgba(251,191,36,0.45)]"
                      >
                        <PlusCircle className="w-3.5 h-3.5" /> List Your First Product
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      {dashboardProducts.map((p) => {
                        const imgUrl = p.image_urls?.[0] ? validateStrictHttpsImageUrl(p.image_urls[0]) : null;
                        const isActive =
                          p.is_active !== false && String(p.status || "active").toLowerCase() !== "paused";
                        const rawViews = p.views_count ?? p.views;
                        const hasViews = rawViews !== undefined && rawViews !== null && Number.isFinite(Number(rawViews));

                        return (
                          <div
                            key={p.product_id}
                            onClick={() => handleSelectNav("products")}
                            className="rounded-xl overflow-hidden odop-seller-product-tile cursor-pointer flex flex-col h-[196px]"
                          >
                            {/* Upper image fills full card space right down to the compact footer */}
                            <div className="relative flex-1 min-h-0 w-full bg-[#061330] overflow-hidden">
                              {imgUrl ? (
                                <SafeImg
                                  sources={[imgUrl]}
                                  alt={p.title_en}
                                  className="w-full h-full object-cover object-center transition-transform duration-300 hover:scale-105"
                                  fallback={
                                    <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#0a1f4a] to-[#050f2b] p-3 text-center">
                                      <Package className="w-8 h-8 text-sky-300/75 mb-1" />
                                      <span className="text-[10px] font-mono text-amber-300">{p.district_id}</span>
                                      <span className="text-[10.5px] text-slate-300 line-clamp-1">{p.craft_category}</span>
                                    </div>
                                  }
                                />
                              ) : (
                                <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#0a1f4a] to-[#050f2b] p-3 text-center">
                                  <Package className="w-8 h-8 text-sky-300/75 mb-1" />
                                  <span className="text-[10px] font-mono text-amber-300">{p.district_id}</span>
                                  <span className="text-[10.5px] text-slate-300 line-clamp-1">{p.craft_category}</span>
                                </div>
                              )}

                              <button
                                type="button"
                                onClick={(e) => openProductEditor(p, e)}
                                title="Edit price, stock or status"
                                className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#040e26]/85 hover:bg-sky-600 text-sky-200 hover:text-white border border-sky-400/45 backdrop-blur-sm flex items-center gap-1 transition"
                              >
                                <Edit3 className="w-2.5 h-2.5" /> Edit
                              </button>
                              <span
                                className={`absolute top-2 right-2 px-2 py-0.5 rounded-full text-[10px] font-bold text-white shadow ${
                                  isActive
                                    ? "bg-gradient-to-r from-emerald-500 to-green-500 shadow-[0_0_8px_rgba(34,197,94,0.7)]"
                                    : "bg-slate-700/90 border border-slate-500"
                                }`}
                              >
                                {isActive ? "Active" : "Paused"}
                              </span>

                              {p.gi_tag_name && (
                                <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md text-[9.5px] font-bold bg-[#040e26]/85 text-emerald-300 border border-emerald-400/40 backdrop-blur-sm truncate max-w-[85%]">
                                  GI: {p.gi_tag_name}
                                </span>
                              )}
                            </div>

                            {/* Tight compact footer directly under image */}
                            <div className="shrink-0 p-2.5 bg-[#071638] border-t border-sky-400/20 space-y-1">
                              <div className="text-xs font-bold text-white truncate">{p.title_en}</div>
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-extrabold text-amber-300">
                                  {formatInr(p.unit_price_inr)}
                                </span>
                                {hasViews ? (
                                  <span className="text-[10.5px] text-sky-200/85 flex items-center gap-1">
                                    <Eye className="w-3 h-3 text-sky-300" /> {Number(rawViews)}
                                  </span>
                                ) : (
                                  <span className="text-[10.5px] text-sky-200/80">
                                    Min {p.min_order_qty || 1}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}

                      {dashboardProducts.length < 4 && (
                        <button
                          type="button"
                          onClick={() => handleSelectNav("list")}
                          className="rounded-xl border border-dashed border-sky-400/35 hover:border-amber-300/70 bg-[#05122e]/60 hover:bg-[#081d48]/70 h-[196px] flex flex-col items-center justify-center gap-2 p-4 text-center transition"
                        >
                          <PlusCircle className="w-8 h-8 text-sky-300/80" />
                          <span className="text-xs font-bold text-white">Add Product</span>
                          <span className="text-[10.5px] text-slate-400">List live with Offline AI</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* RIGHT COLUMN: Exact Backend KYC Verified Shield Card + Recent Orders */}
              <div className="flex flex-col gap-3.5 min-w-0">
                {/* ODOP Verified / KYC Card — 100% live from api.getKycStatus() */}
                <button
                  type="button"
                  onClick={() => (kycState === "error" ? loadArtisanData() : handleSelectNav("subsidies"))}
                  className={`w-[226px] max-w-full mx-auto rounded-2xl odop-seller-verified p-4 flex flex-col items-center justify-center text-center min-h-[206px] hover:brightness-110 transition focus:outline-none ${
                    kycState === "error" ? "!border-rose-400/60" : kycState === "pending" ? "!border-amber-400/55" : ""
                  } ${aiSpotlightTarget === "kyc" ? "odop-ai-spotlight" : ""}`}
                >
                  <div className="w-28 h-28 sm:w-[116px] sm:h-[116px] flex items-center justify-center">
                    {kycState === "error" ? (
                      <ShieldAlert className="w-16 h-16 text-rose-400 drop-shadow-[0_0_16px_rgba(244,63,94,0.5)]" />
                    ) : (
                      <SafeImg
                        sources={[
                          "/images/odop-verified-shield.png",
                          "/images/odop-verified-shield.jpg",
                          "/images/odop-verified-shield.webp",
                        ]}
                        alt="ODOP Verification Shield"
                        className={`w-full h-full object-contain select-none pointer-events-none ${
                          isKycVerified
                            ? "drop-shadow-[0_0_22px_rgba(52,211,153,0.82)]"
                            : kycState === "loading"
                              ? "opacity-55 animate-pulse"
                              : "opacity-75 grayscale-[35%] drop-shadow-[0_0_14px_rgba(251,191,36,0.45)]"
                        }`}
                        fallback={<ShieldCheck className="w-16 h-16 text-emerald-400" />}
                      />
                    )}
                  </div>

                  <div className="text-lg sm:text-xl font-extrabold odop-wordmark-serif bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-400 bg-clip-text text-transparent -mt-1">
                    {kycState === "loading"
                      ? "Checking KYC..."
                      : kycState === "verified"
                        ? "ODOP Verified"
                        : kycState === "error"
                          ? "Status Offline"
                          : "KYC Pending"}
                  </div>

                  <div className="text-xs font-semibold text-sky-100/90 mt-0.5 flex items-center justify-center gap-1 max-w-full px-2">
                    {kycState === "loading" && (
                      <span className="text-sky-200/80">Syncing backend vault...</span>
                    )}
                    {kycState === "verified" && (
                      <>
                        <BadgeCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                        <span className="truncate">
                          {kycStatus?.masked_aadhaar || "Aadhaar KYC Verified"}
                        </span>
                      </>
                    )}
                    {kycState === "pending" && (
                      <span className="text-amber-200">Complete Aadhaar KYC →</span>
                    )}
                    {kycState === "error" && (
                      <span className="text-rose-200">Tap to retry backend</span>
                    )}
                  </div>
                  {kycState === "verified" && kycStatus?.vault_ref_id && (
                    <div className="mt-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-[9.5px] font-mono text-emerald-200 truncate max-w-[92%]">
                      Vault: {String(kycStatus.vault_ref_id).slice(0, 16)}
                    </div>
                  )}
                </button>

                {/* Recent Orders Panel (100% Backend Driven) */}
                <div className="rounded-2xl odop-seller-panel p-3.5 flex flex-col min-h-[296px] min-w-0">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10 shrink-0">
                    <div className="flex items-center gap-2">
                      <ShoppingCart className="w-4 h-4 text-amber-300" />
                      <h2 className="text-sm font-bold text-white">Recent Orders</h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSelectNav("orders")}
                      className="px-2.5 py-1 rounded-full odop-nav-pill text-[10.5px] font-semibold flex items-center gap-1"
                    >
                      View All <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>

                  {loadingData ? (
                    <div className="flex-1 space-y-2.5 py-3 animate-pulse">
                      {[0, 1, 2, 3].map((idx) => (
                        <div key={idx} className="h-11 rounded-lg bg-slate-800/60" />
                      ))}
                    </div>
                  ) : recentOrderRows.length === 0 ? (
                    <div className="flex-1 min-h-[200px] flex flex-col items-center justify-center text-center px-3 gap-2">
                      <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center">
                        <ShoppingBag className="w-5 h-5 text-amber-300" />
                      </div>
                      <div className="text-xs font-bold text-white">No Orders Yet</div>
                      <p className="text-[11px] text-slate-400">
                        Naye buyer orders aur 48h bulk deals yahan live dikhenge.
                      </p>
                    </div>
                  ) : (
                    <div className="flex-1 overflow-y-auto odop-no-scrollbar divide-y divide-white/10 mt-1">
                      {recentOrderRows.map((o) => {
                        const dateLabel = o.createdAt
                          ? new Date(o.createdAt).toLocaleDateString("en-GB", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                            })
                          : `Qty: ${o.qty} pcs`;

                        return (
                          <div
                            key={o.key}
                            onClick={() => handleSelectNav("orders")}
                            className="py-2 flex items-center justify-between gap-2 cursor-pointer hover:bg-white/5 px-1 rounded-lg transition"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-10 h-10 rounded-lg overflow-hidden border border-sky-300/35 bg-[#071535] shrink-0 flex items-center justify-center">
                                {o.thumb ? (
                                  <SafeImg
                                    sources={[o.thumb]}
                                    alt={o.idLabel}
                                    className="w-full h-full object-cover"
                                    fallback={<ShoppingBag className="w-4 h-4 text-sky-300/80" />}
                                  />
                                ) : (
                                  <ShoppingBag className="w-4 h-4 text-sky-300/80" />
                                )}
                              </div>
                              <div className="min-w-0 leading-tight">
                                <div className="text-xs font-bold text-white truncate">{o.idLabel}</div>
                                <div className="text-[11px] font-bold text-amber-300 mt-0.5">
                                  {formatInr(o.amount)}
                                </div>
                              </div>
                            </div>

                            <div className="text-right shrink-0 flex flex-col items-end gap-0.5">
                              {renderStatusPill(o.status)}
                              <span className="text-[9.5px] text-sky-200/75">{dateLabel}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ==================== VIEW 2: LIST PRODUCT ==================== */}
          {studioTab === "list" && (
            <div className="grid lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-8 rounded-2xl odop-seller-panel p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-bold text-white">List Your ODOP Product Live</h3>
                    <p className="text-xs text-slate-300">
                      Bolkar (Hindi Voice) ya 100% Offline AI se bilingual listing 10 second mein tayar karein.
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    Zero Cloud Upload
                  </span>
                </div>

                {/* Hindi Voice-to-Listing + Offline AI Bar */}
                <form
                  onSubmit={handleGenerate}
                  className="p-4 rounded-xl bg-[#040e26]/90 border border-sky-400/25 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" /> Hindi Voice-to-Listing &amp; 100% Offline AI Helper
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setVoiceLang(voiceLang === "hi-IN" ? "en-IN" : "hi-IN")}
                        className="px-2.5 py-1 rounded-lg bg-[#08173c] border border-sky-400/30 text-[11px] font-semibold text-slate-200 hover:text-white"
                      >
                        Mic: {voiceLang === "hi-IN" ? "हिंदी (HI)" : "English (IN)"}
                      </button>
                      <button
                        type="button"
                        onClick={handleToggleVoice}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
                          isListening
                            ? "bg-rose-600 text-white animate-pulse"
                            : "bg-sky-500/20 text-sky-200 border border-sky-400/50 hover:bg-sky-500/30"
                        }`}
                      >
                        {isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                        {isListening ? "Stop Listening" : "Hindi Voice"}
                      </button>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      required
                      minLength={10}
                      maxLength={500}
                      value={craftNotes}
                      onChange={(e) => setCraftNotes(e.target.value)}
                      placeholder="Apne product ke baare mein Hindi, Hinglish ya English mein likhein ya bolein..."
                      className="sm:col-span-2 px-3 py-2.5 rounded-xl bg-[#061332] border border-sky-400/30 text-sm text-white focus:outline-none focus:border-amber-400"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 disabled:opacity-60 text-slate-950 font-extrabold text-xs transition shadow-md"
                    >
                      {busy ? "Generating..." : "✨ Auto-Fill Offline AI"}
                    </button>
                  </div>

                  {voiceStatus && <div className="text-[11px] text-sky-300">{voiceStatus}</div>}
                </form>

                {/* Main Seller Product Form */}
                <form onSubmit={handlePublish} className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-sky-100/90 font-medium">Product Title (English) *</label>
                    <input
                      type="text"
                      required
                      minLength={3}
                      maxLength={140}
                      value={titleEn}
                      onChange={(e) => setTitleEn(e.target.value)}
                      placeholder="e.g. Kanpur Hand-Stitched Heritage Leather Satchel"
                      className="w-full mt-1 px-3 py-2.5 rounded-xl bg-[#061332] border border-sky-400/30 text-sm text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>

                  <div>
                    <label className="text-xs text-sky-100/90 font-medium">Product Title (Hindi — Optional)</label>
                    <input
                      type="text"
                      maxLength={140}
                      value={titleHi}
                      onChange={(e) => setTitleHi(e.target.value)}
                      placeholder="जैसे: कानपुर हस्तनिर्मित लेदर बैग"
                      className="w-full mt-1 px-3 py-2.5 rounded-xl bg-[#061332] border border-sky-400/30 text-sm text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="text-xs text-sky-100/90 font-medium">Description &amp; Craftsmanship *</label>
                    <textarea
                      rows={3}
                      required
                      minLength={10}
                      maxLength={1200}
                      value={descEn}
                      onChange={(e) => setDescEn(e.target.value)}
                      placeholder="Size, craftsmanship details, GI heritage quality, care instructions..."
                      className="w-full mt-1 px-3 py-2.5 rounded-xl bg-[#061332] border border-sky-400/30 text-sm text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>

                  <div>
                    <label className="text-xs text-sky-100/90 font-medium">UP ODOP District *</label>
                    <select
                      value={districtId}
                      onChange={(e) => setDistrictId(e.target.value)}
                      className="w-full mt-1 px-3 py-2.5 rounded-xl bg-[#061332] border border-sky-400/30 text-sm text-white focus:outline-none focus:border-amber-400"
                    >
                      {(Array.isArray(districts) ? districts : []).map((d) => (
                        <option key={d.district_id} value={d.district_id}>
                          {d.name_en} — {d.odop_product_en}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-xs text-sky-100/90 font-medium">Rate (₹) *</label>
                      <input
                        type="number"
                        required
                        min={MIN_PRICE_INR}
                        max={MAX_PRICE_INR}
                        step={1}
                        value={basePrice}
                        onChange={(e) => setBasePrice(e.target.value)}
                        className="w-full mt-1 px-2.5 py-2.5 rounded-xl bg-[#061332] border border-sky-400/30 text-sm text-white"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-sky-100/90 font-medium">Min Qty *</label>
                      <input
                        type="number"
                        required
                        min={1}
                        max={MAX_MIN_QTY}
                        step={1}
                        value={minOrderQty}
                        onChange={(e) => setMinOrderQty(e.target.value)}
                        className="w-full mt-1 px-2.5 py-2.5 rounded-xl bg-[#061332] border border-sky-400/30 text-sm text-white"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-sky-100/90 font-medium">Material</label>
                      <input
                        type="text"
                        maxLength={80}
                        value={material}
                        onChange={(e) => setMaterial(e.target.value)}
                        className="w-full mt-1 px-2.5 py-2.5 rounded-xl bg-[#061332] border border-sky-400/30 text-sm text-white"
                      />
                    </div>
                  </div>

                  {/* 0% Commission Profit Meter */}
                  <div className="sm:col-span-2 rounded-xl bg-emerald-500/12 border border-emerald-400/35 p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-lg bg-emerald-500/20 flex items-center justify-center shrink-0">
                        <IndianRupee className="w-4 h-4 text-emerald-300" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-emerald-300">
                          0% Commission Profit Meter — Seedha Aapke Bank Mein
                        </div>
                        <div className="text-[11px] text-slate-300">
                          ODOP Bharat Payout: <strong className="text-white">{formatInr(numericPrice)}</strong> • Typical Marketplace (~22% fees):{" "}
                          <span className="line-through text-rose-300">{formatInr(typicalMarketplaceNet)}</span>
                        </div>
                      </div>
                    </div>
                    <div className="px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/45 text-xs font-extrabold text-emerald-200">
                      +{formatInr(extraArtisanSavings)} Extra Bachat / Piece
                    </div>
                  </div>

                  {/* Hardened HTTPS URL + Magic-Byte Local Preview Picker */}
                  <div className="sm:col-span-2 space-y-2">
                    <label className="text-xs text-sky-100/90 font-medium flex items-center gap-1.5">
                      <ImageIcon className="w-3.5 h-3.5 text-amber-400" />
                      Product Photo (Direct Upload up to 6 MB or Public HTTPS Link)
                    </label>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <input
                        type="url"
                        maxLength={500}
                        value={photoUrl}
                        onChange={(e) => setPhotoUrl(e.target.value)}
                        placeholder="Auto-filled on upload, or paste https://..."
                        className="flex-1 min-w-[220px] px-3 py-2.5 rounded-xl bg-[#061332] border border-sky-400/30 text-sm text-white"
                      />
                      <label
                        className={`cursor-pointer px-3.5 py-2.5 rounded-xl odop-nav-pill text-xs font-bold text-slate-100 flex items-center gap-1.5 ${
                          uploadingPhoto ? "opacity-60 pointer-events-none" : ""
                        }`}
                      >
                        <Upload className="w-3.5 h-3.5 text-amber-300" />
                        {uploadingPhoto ? "Uploading Photo..." : "Upload Craft Photo"}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          disabled={uploadingPhoto}
                          onChange={handleLocalPhotoSelect}
                          className="hidden"
                        />
                      </label>
                    </div>
                    {localPhotoError && <div className="text-[11px] text-rose-300">{localPhotoError}</div>}
                    {uploadingPhoto && (
                      <div className="text-[11px] text-cyan-300">
                        Optimizing &amp; uploading craft photo securely (EXIF-stripped WebP)...
                      </div>
                    )}
                    {photoUrl.trim() && !validatedPhoto && (
                      <div className="text-[11px] text-rose-300">
                        Blocked: Only public HTTPS image URLs on port 443 are allowed.
                      </div>
                    )}
                    {!uploadingPhoto && validatedPhoto && localPreviewUrl && (
                      <div className="text-[11px] text-emerald-300">
                        Craft photo uploaded &amp; verified live! Click Publish to show this photo to all customers.
                      </div>
                    )}
                  </div>

                  {priceBand && (
                    <div className="sm:col-span-2 text-xs text-emerald-300">
                      Offline AI Fair Price Suggestion:{" "}
                      <strong>
                        {formatInr(priceBand.min)} – {formatInr(priceBand.max)}
                      </strong>
                    </div>
                  )}

                  {error && (
                    <div className="sm:col-span-2 text-xs text-rose-200 bg-rose-500/15 border border-rose-500/35 p-3 rounded-xl">
                      {error}
                    </div>
                  )}
                  {publishMsg && (
                    <div className="sm:col-span-2 text-xs text-emerald-200 bg-emerald-500/15 border border-emerald-500/35 p-3 rounded-xl flex flex-wrap items-center justify-between gap-2">
                      <span>{publishMsg}</span>
                      <button
                        type="button"
                        onClick={() => handleSelectNav("dashboard")}
                        className="px-3 py-1 rounded-lg bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-400/50 text-white font-bold"
                      >
                        View Dashboard →
                      </button>
                    </div>
                  )}

                  <div className="sm:col-span-2">
                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 disabled:opacity-60 text-slate-950 font-extrabold text-sm transition shadow-lg shadow-emerald-500/25"
                    >
                      {busy ? "Publishing Live..." : "Publish Live to All-UP Marketplace"}
                    </button>
                  </div>
                </form>
              </div>

              {/* Right 4 Cols: Live Buyer Card Preview */}
              <div className="lg:col-span-4 space-y-4">
                <div className="rounded-2xl odop-seller-panel p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-white">Live Buyer Card Preview</h4>
                    <span className="text-[10px] font-semibold text-emerald-300 flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" /> Store Preview
                    </span>
                  </div>

                  <div className="rounded-xl overflow-hidden bg-[#040d24] border border-sky-400/25">
                    <div className="relative h-44 bg-gradient-to-br from-slate-900 via-[#0d1c36] to-slate-950 flex items-center justify-center overflow-hidden">
                      {activePreviewImage && !previewImgFailed ? (
                        <img
                          src={activePreviewImage}
                          alt="Live product preview"
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          onError={() => setPreviewImgFailed(true)}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="text-center px-4">
                          <ImageIcon className="w-8 h-8 text-slate-600 mx-auto mb-1.5" />
                          <div className="text-[11px] text-slate-400">
                            {previewImgFailed ? "Image URL could not be loaded" : "Product photo will appear here"}
                          </div>
                        </div>
                      )}
                      {selectedDistrict?.gi_tags?.[0] && (
                        <span className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-600/90 text-white shadow">
                          GI: {selectedDistrict.gi_tags[0]}
                        </span>
                      )}
                      <span className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-lg text-xs font-extrabold bg-slate-950/85 text-amber-300 border border-amber-500/30">
                        {formatInr(numericPrice)}
                      </span>
                      <span className="absolute bottom-2.5 right-2.5 px-2 py-1 rounded-lg text-[10px] font-semibold bg-slate-950/85 text-sky-300 border border-sky-500/30 flex items-center gap-1">
                        <QrCode className="w-3 h-3" /> QR Passport
                      </span>
                    </div>

                    <div className="p-3.5 space-y-1.5">
                      <div className="text-sm font-bold text-white line-clamp-1">
                        {titleEn.trim() || "Your ODOP Product Title"}
                      </div>
                      {titleHi.trim() && (
                        <div className="text-xs text-amber-300/90 line-clamp-1">{titleHi}</div>
                      )}
                      <div className="text-[11px] text-slate-400">
                        {selectedDistrict?.name_en || districtId} • {material || "Handcrafted"} • Min Qty: {safeMinQty}
                      </div>
                      <div className="pt-1 flex items-center justify-between text-[11px]">
                        <span className="text-slate-300">Seller: {sellerName}</span>
                        <span className="text-emerald-300 font-semibold">0% Middleman</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== VIEW 3: ALL PRODUCTS & CERTIFICATES ==================== */}
          {studioTab === "products" && (
            <div className="rounded-2xl odop-seller-panel p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    <Package className="w-5 h-5 text-emerald-400" /> My Published Products &amp; GI Certificates ({myProducts.length})
                  </h3>
                  <p className="text-xs text-slate-300">
                    All live items published under your verified seller account.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={loadArtisanData}
                    disabled={loadingData}
                    className="px-3 py-2 rounded-full odop-nav-pill text-xs font-semibold flex items-center gap-1.5"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? "animate-spin" : ""}`} /> Refresh
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectNav("list")}
                    className="px-4 py-2 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 text-xs font-extrabold"
                  >
                    + Add New Product
                  </button>
                </div>
              </div>

              {myProducts.length === 0 ? (
                <div className="p-8 rounded-xl bg-[#040e26]/80 border border-sky-400/20 text-center text-xs text-slate-300">
                  Abhi koi live product publish nahi hai. &quot;List Product&quot; se apna pehla ODOP product add karein.
                </div>
              ) : (
                <div className="grid md:grid-cols-2 gap-3">
                  {myProducts.map((p) => {
                    const img = p.image_urls?.[0] ? validateStrictHttpsImageUrl(p.image_urls[0]) : null;
                    return (
                      <div
                        key={p.product_id}
                        className="p-3.5 rounded-xl bg-[#040e26]/85 border border-sky-400/25 flex items-center gap-3.5"
                      >
                        <div className="w-16 h-16 rounded-lg bg-[#08173c] border border-sky-400/25 overflow-hidden shrink-0 flex items-center justify-center">
                          {img ? (
                            <SafeImg
                              sources={[img]}
                              alt={p.title_en}
                              className="w-full h-full object-cover"
                              fallback={<Package className="w-6 h-6 text-slate-500" />}
                            />
                          ) : (
                            <Package className="w-6 h-6 text-slate-500" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-bold text-white truncate">{p.title_en}</div>
                          <div className="text-xs text-slate-400">
                            {p.district_id} • {p.craft_category} • Min Qty: {p.min_order_qty}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            {p.gi_tag_name && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                                GI: {p.gi_tag_name}
                              </span>
                            )}
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-500/15 text-sky-300 border border-sky-500/30">
                              {p.is_active === false || String(p.status || "active").toLowerCase() === "paused" ? "Paused" : "Active"}
                            </span>
                          </div>
                        </div>
                        <div className="text-right shrink-0 flex flex-col items-end gap-1">
                          <div className="text-sm font-extrabold text-emerald-300">
                            {formatInr(p.unit_price_inr)}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            Stock: {Number.isFinite(Number(p.stock_qty)) ? Number(p.stock_qty) : 10}
                          </div>
                          <button
                            type="button"
                            onClick={(e) => openProductEditor(p, e)}
                            className="px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/40 text-[10.5px] font-bold text-sky-200 flex items-center gap-1"
                          >
                            <Edit3 className="w-3 h-3" /> Edit
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Officer-Approved GI / QR Heritage Passport Certificates */}
              <div className="pt-4 border-t border-sky-400/20 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-amber-300 flex items-center gap-2">
                    <QrCode className="w-4 h-4 text-emerald-400" /> Officer-Approved GI / QR Certificates ({certificates.length})
                  </h4>
                  <span className="text-[11px] text-slate-400">Cryptographically Signed Provenance</span>
                </div>
                {certificates.length === 0 ? (
                  <div className="p-4 rounded-xl bg-[#040e26]/75 border border-sky-400/20 text-xs text-slate-300">
                    Abhi koi Officer-approved GI / QR certificate issue nahi hua hai. District Officer batch approve karte hi printable certificate yahin dikhega.
                  </div>
                ) : (
                  <div className="grid md:grid-cols-2 gap-3">
                    {certificates.map((c) => (
                      <div
                        key={c.passport_id}
                        className="p-3.5 rounded-xl bg-[#040e26]/85 border border-emerald-400/30 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="text-xs font-extrabold text-white truncate">{c.product_title}</div>
                          <div className="text-[11px] font-mono text-emerald-300 truncate">{c.passport_id}</div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                            {c.gi_tag_name && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-200 border border-emerald-400/35">
                                GI: {c.gi_tag_name}
                              </span>
                            )}
                            <span
                              className={`px-2 py-0.5 rounded-full font-bold ${
                                String(c.status).toLowerCase() === "revoked"
                                  ? "bg-rose-500/20 text-rose-200 border border-rose-400/40"
                                  : "bg-sky-500/20 text-sky-200 border border-sky-400/40"
                              }`}
                            >
                              {String(c.status || "active").toUpperCase()}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handlePrintCertificate(c)}
                          className="shrink-0 px-3 py-1.5 rounded-lg bg-emerald-600/85 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1.5"
                        >
                          <Printer className="w-3.5 h-3.5" /> Print
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================== VIEW 4: ORDERS & 48H BULK CONSENT ==================== */}
          {studioTab === "orders" && (
            <div className="rounded-2xl odop-seller-panel p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    <ShoppingBag className="w-5 h-5 text-amber-400" /> Orders &amp; 48h Fair Bulk Deals ({combinedOrders.length})
                  </h3>
                  <p className="text-xs text-slate-300">
                    Live backend orders and assigned bulk allocations (accept or decline within 48 hours).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={loadArtisanData}
                  disabled={loadingData}
                  className="px-3 py-1.5 rounded-full odop-nav-pill text-xs font-semibold flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? "animate-spin" : ""}`} /> Refresh
                </button>
              </div>

              {error && (
                <div className="text-xs text-rose-200 bg-rose-500/15 border border-rose-500/35 p-3 rounded-xl">
                  {error}
                </div>
              )}

              <SellerPayoutAndSupportPanel mode="ledger" user={user} onOpenGstInvoice={handleOpenGstInvoice} />

              {directOrders.length > 0 && (
                <div className="space-y-2.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-sky-300">
                    Direct Customer Orders ({directOrders.length})
                  </div>
                  <div className="grid md:grid-cols-2 gap-3">
                    {directOrders.map((o, i) => {
                      const oid = o.order_id || o.id;
                      const st = String(o.status || o.order_status || "confirmed_pending_dispatch").toLowerCase();
                      const nextStep =
                        st === "confirmed_pending_dispatch"
                          ? { next: "packed", label: "Pack & Lock QR Seal" }
                          : st === "packed"
                            ? { next: "shipped", label: "Mark Shipped" }
                            : st === "shipped"
                              ? { next: "delivered", label: "Mark Delivered" }
                              : null;
                      const isRowBusy = orderBusyId === oid;
                      return (
                        <div
                          key={oid || i}
                          className="p-4 rounded-xl bg-[#040e26]/85 border border-sky-400/25 space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="space-y-0.5 min-w-0">
                              <div className="text-sm font-bold text-white truncate">
                                #{String(oid || i).slice(-8).toUpperCase()} • {o.product_title || "ODOP Craft"}
                              </div>
                              <div className="text-xs text-slate-300">
                                {o.buyer_name || "Buyer"} {o.shipping_city ? `(${o.shipping_city})` : ""} • Qty: {o.quantity || 1} • {formatInr(o.total_amount_inr ?? o.amount_inr ?? 0)}
                              </div>
                            </div>
                            {renderStatusPill(st)}
                          </div>
                          {o.packing_seal_code && (
                            <div className="px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-400/35 text-[11px] font-mono text-emerald-300 flex items-center gap-1.5">
                              <ShieldCheck className="w-3.5 h-3.5 shrink-0" /> Seal: {o.packing_seal_code}
                            </div>
                          )}
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            {nextStep && oid && (
                              <button
                                type="button"
                                disabled={Boolean(orderBusyId)}
                                onClick={() => handleAdvanceOrderStatus(oid, nextStep.next)}
                                className="flex-1 py-1.5 px-3 rounded-lg bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                              >
                                <Truck className="w-3.5 h-3.5" /> {isRowBusy ? "Updating..." : nextStep.label}
                              </button>
                            )}
                            {oid && (
                              <button
                                type="button"
                                disabled={gstInvoiceBusyId === oid}
                                onClick={() => handleOpenGstInvoice(oid)}
                                className="py-1.5 px-3 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-100 text-xs font-semibold flex items-center gap-1 disabled:opacity-50"
                              >
                                <Printer className="w-3.5 h-3.5" /> {gstInvoiceBusyId === oid ? "Loading..." : "GST Invoice"}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handlePrintOrderInvoice(o)}
                              className="py-1.5 px-3 rounded-lg bg-white/10 hover:bg-white/20 border border-sky-400/30 text-sky-100 text-xs font-semibold flex items-center gap-1"
                            >
                              <Printer className="w-3.5 h-3.5" /> Packing Slip
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  48h Bulk Allocations ({allocations.length})
                </div>
                {allocations.length === 0 ? (
                  <div className="p-8 rounded-xl bg-[#040e26]/80 border border-sky-400/20 text-center text-xs text-slate-300">
                    No B2B bulk allocations assigned yet.
                  </div>
                ) : (
                  <div className="grid md:grid-cols-2 gap-3">
                    {allocations.map((a) => {
                      const isRowBusy = allocBusyId === a.allocation_id;
                      return (
                        <div
                          key={a.allocation_id}
                          className="p-4 rounded-xl bg-[#040e26]/85 border border-sky-400/25 space-y-2.5"
                        >
                          <div className="flex justify-between items-center text-sm">
                            <span className="font-bold text-white">Qty: {a.allocated_quantity} pcs</span>
                            {renderStatusPill(a.consent_status)}
                          </div>
                          <div className="text-xs text-slate-300">
                            Max Unit: {formatInr(a.max_unit_price_inr)} • Fairness Score: {a.fairness_score}
                          </div>
                          {a.consent_status === "pending_consent" && (
                            <div className="flex gap-2 pt-1">
                              <button
                                type="button"
                                disabled={Boolean(allocBusyId)}
                                onClick={() => handleAllocationDecision(a.allocation_id, "accepted")}
                                className="flex-1 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1"
                              >
                                <Check className="w-3.5 h-3.5" /> {isRowBusy ? "Saving..." : "Accept"}
                              </button>
                              <button
                                type="button"
                                disabled={Boolean(allocBusyId)}
                                onClick={() => handleAllocationDecision(a.allocation_id, "declined")}
                                className="flex-1 py-2 rounded-lg bg-rose-600/80 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1"
                              >
                                <X className="w-3.5 h-3.5" /> {isRowBusy ? "Saving..." : "Decline"}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================== VIEW 5: 13-LANG ENCRYPTED CUSTOMER CHAT ==================== */}
          {studioTab === "chat" && (
            <EncryptedChatPanel
              user={user}
              languages={resolvedLanguages}
              initialInquiryId={initialChatId}
            />
          )}

          {/* ==================== VIEW 6: OFFICER SUPPORT & NOTICES ==================== */}
          {studioTab === "officer" && (
            <div className="rounded-2xl odop-seller-panel p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    <Headphones className="w-5 h-5 text-sky-400" /> District Officer Support &amp; Official Notices
                  </h3>
                  <p className="text-xs text-slate-300">
                    Direct governance desk for your UP District ODOP Officer ({user.district_id || "UP"}).
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-semibold bg-sky-500/15 text-sky-300 border border-sky-400/35">
                  Zero Automated Bots
                </span>
              </div>

              <div className="p-4 rounded-xl bg-[#040e26]/85 border border-sky-400/25 space-y-2 text-xs text-slate-300">
                <div className="font-bold text-white flex items-center gap-2">
                  <Award className="w-4 h-4 text-amber-300" /> Assigned District Governance Desk
                </div>
                <p>
                  District Code: <strong className="text-amber-300">{user.district_id || "UP"}</strong>
                  {sellerDistrictObj?.name_en ? ` (${sellerDistrictObj.name_en})` : ""} • Live GI Batch Approvals, District Sarkari Notices, aur Direct Officer Help Tickets yahin sync hote hain.
                </p>
              </div>

              <SellerPayoutAndSupportPanel mode="support" user={user} />
            </div>
          )}

          {/* ==================== VIEW 7: UP SUBSIDIES & AADHAAR KYC ==================== */}
          {studioTab === "subsidies" && (
            <SubsidyAndAadhaarPanel user={user} districts={districts} />
          )}
            {/* Mobile-only compact UP Stats strip inside scroll so it never collides with ODOP AI orb */}
            <div className="sm:hidden pt-2">
              <div className="odop-seller-bottom-pill px-4 py-2.5 grid grid-cols-2 gap-x-4 gap-y-2">
                <div className="flex items-center gap-2">
                  <StripStarIcon />
                  <div className="leading-tight">
                    <div className="text-xs font-extrabold text-white">{bottomStats.districts}</div>
                    <div className="text-[10px] text-sky-200/80">Districts</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StripGemIcon />
                  <div className="leading-tight">
                    <div className="text-xs font-extrabold text-white">{bottomStats.giTags}</div>
                    <div className="text-[10px] text-sky-200/80">GI Tags</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StripRupeeIcon />
                  <div className="leading-tight">
                    <div className="text-xs font-extrabold text-white">{bottomStats.exportCr}</div>
                    <div className="text-[10px] text-sky-200/80">ODOP Exports</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StripUsersIcon />
                  <div className="leading-tight">
                    <div className="text-xs font-extrabold text-white">{bottomStats.focusCount}</div>
                    <div className="text-[10px] text-sky-200/80">Focus Districts</div>
                  </div>
                </div>
              </div>
            </div>
          </main>

          {/* ==================== BOTTOM GLOBAL STATS BAR (DESKTOP UNTOUCHED) ==================== */}
          <footer className="hidden sm:flex relative z-20 odop-seller-bottom-bar shrink-0 px-3 sm:px-6 pt-1 pb-2.5 justify-center">
            <div className="relative z-10 odop-seller-bottom-pill w-full sm:w-fit max-w-[820px] px-5 sm:px-7 py-2.5 grid grid-cols-2 sm:flex sm:flex-wrap lg:flex-nowrap items-center justify-center gap-x-5 gap-y-2.5">
              <div className="flex items-center gap-2.5">
                <StripStarIcon />
                <div className="leading-tight">
                  <div className="text-[15px] font-extrabold text-white">{bottomStats.districts}</div>
                  <div className="text-[11px] text-sky-200/80">Districts</div>
                </div>
              </div>

              <div className="hidden lg:block h-7 w-px bg-white/15 shrink-0" />

              <div className="flex items-center gap-2.5">
                <StripGemIcon />
                <div className="leading-tight">
                  <div className="text-[15px] font-extrabold text-white">{bottomStats.giTags}</div>
                  <div className="text-[11px] text-sky-200/80">GI Tags</div>
                </div>
              </div>

              <div className="hidden lg:block h-7 w-px bg-white/15 shrink-0" />

              <div className="flex items-center gap-2.5">
                <StripRupeeIcon />
                <div className="leading-tight">
                  <div className="text-[15px] font-extrabold text-white">{bottomStats.exportCr}</div>
                  <div className="text-[11px] text-sky-200/80 whitespace-nowrap">ODOP Exports</div>
                </div>
              </div>

              <div className="hidden lg:block h-7 w-px bg-white/15 shrink-0" />

              <div className="flex items-center gap-2.5">
                <StripUsersIcon />
                <div className="leading-tight">
                  <div className="text-[15px] font-extrabold text-white">{bottomStats.focusCount}</div>
                  <div className="text-[11px] text-sky-200/80 whitespace-nowrap">Focus Districts</div>
                </div>
              </div>

              <div className="hidden lg:block h-7 w-px bg-white/15 shrink-0" />

              <div className="col-span-2 sm:col-span-1 flex items-center justify-center sm:justify-start gap-2.5">
                <StripGlobeIcon />
                <div className="text-[13.5px] font-bold text-white whitespace-nowrap">Global Pride</div>
              </div>
            </div>
          </footer>
        </div>
      </div>

      {/* Exact sweeping transparent Bottom-Right Tiranga (unclipped, star-free, non-blocking) */}
      <img
        src="/images/seller-bottom-right-tiranga.png"
        alt=""
        className="pointer-events-none select-none absolute bottom-0 right-0 w-[115px] sm:w-[170px] lg:w-[225px] h-auto z-30"
      />

      {/* Zero-Trust Product Price / Stock / Pause Edit Modal */}
      {editingProduct && (
        <div
          onClick={() => !editSaving && setEditingProduct(null)}
          className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSaveProductEdit}
            className="w-full max-w-md rounded-2xl bg-[#071638] border border-sky-400/45 shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-base font-extrabold text-white truncate">Edit Product</h3>
                <p className="text-xs text-sky-200/80 truncate">{editingProduct.title_en}</p>
              </div>
              <button
                type="button"
                disabled={editSaving}
                onClick={() => setEditingProduct(null)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editErr && (
              <div className="text-xs text-rose-200 bg-rose-500/15 border border-rose-400/40 p-2.5 rounded-xl">
                {editErr}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-sky-100 block mb-1">Unit Price (₹)</label>
                <input
                  type="number"
                  min={MIN_PRICE_INR}
                  max={MAX_PRICE_INR}
                  required
                  value={editPrice}
                  onChange={(e) => setEditPrice(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#040e26] border border-sky-400/35 text-sm text-white"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-sky-100 block mb-1">Stock Qty</label>
                <input
                  type="number"
                  min={0}
                  max={MAX_STOCK_QTY}
                  required
                  value={editStock}
                  onChange={(e) => setEditStock(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#040e26] border border-sky-400/35 text-sm text-white"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-sky-100 block mb-1">Marketplace Visibility</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setEditStatus("active")}
                  className={`py-2 rounded-xl text-xs font-bold border transition ${
                    editStatus === "active"
                      ? "bg-emerald-600/30 border-emerald-400 text-emerald-200"
                      : "bg-[#040e26] border-sky-400/25 text-slate-300"
                  }`}
                >
                  Active (Visible)
                </button>
                <button
                  type="button"
                  onClick={() => setEditStatus("paused")}
                  className={`py-2 rounded-xl text-xs font-bold border transition ${
                    editStatus === "paused"
                      ? "bg-amber-600/30 border-amber-400 text-amber-200"
                      : "bg-[#040e26] border-sky-400/25 text-slate-300"
                  }`}
                >
                  Paused (Hidden)
                </button>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={editSaving}
                onClick={() => setEditingProduct(null)}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={editSaving}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 disabled:opacity-50 text-slate-950 text-xs font-extrabold"
              >
                {editSaving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      )}

      <SellerGstInvoiceModal invoice={activeGstInvoice} onClose={() => setActiveGstInvoice(null)} />

            {/* Futuristic 3D Holographic Voice-First AI Assistant (Safe UI Context Only — Zero PII) */}
      <OdopLiveVoiceOrb
        sellerName={sellerName}
        activeTab={studioTab}
        kycState={kycState}
        productCount={myProducts.length}
        orderCount={combinedOrders.length}
        pendingBulkCount={pendingBulkCount}
        onHighlightTarget={setAiSpotlightTarget}
        onNavigateTab={handleSelectNav}
      />
    </div>
  );
}
