import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";

import ErrorBoundary from "./ErrorBoundary";

const CustomerMarketplaceModals = lazy(() => import("./CustomerMarketplaceModals"));
import {
  AlertCircle,
  ArrowRight,
  Award,
  BadgeCheck,
  Box,
  Camera,
  Check,
  ChevronDown,
  Clock,
  Compass,
  Crown,
  Droplets,
  Flame,
  Flower2,
  Footprints,
  Grid2X2,
  Calculator,
  Heart,
  Home,
  IndianRupee,
  LayoutGrid,
  Loader2,
  Store,
  Lock,
  LogOut,
  Map as MapIcon,
  MapPin,
  MessageSquare,
  Mic,
  Package,
  PackageCheck,
  Play,
  QrCode,
  RefreshCw,
  Search,
  SearchX,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Tag,
  User,
  X,
} from "lucide-react";
import { api } from "../api/client";
import { formatInr, safeImageUrl, safeJsonParse, sanitizeTextInput } from "../utils/security";

// ==================== CONSTANTS ====================
const CATEGORIES = [
  { id: "all", labelEn: "All Crafts", labelHi: "सभी शिल्प", icon: LayoutGrid, color: "text-cyan-400" },
  { id: "silk", labelEn: "Silk & Sarees", labelHi: "रेशम व साड़ी", icon: Sparkles, color: "text-pink-400" },
  { id: "leather", labelEn: "Kanpur Leather", labelHi: "कानपुर लेदर", icon: Footprints, color: "text-amber-500" },
  { id: "brass", labelEn: "Brassware", labelHi: "पीतल शिल्प", icon: Crown, color: "text-yellow-400" },
  { id: "chikankari", labelEn: "Chikankari", labelHi: "चिकनकारी", icon: Flower2, color: "text-sky-300" },
  { id: "carpet", labelEn: "Carpets", labelHi: "कालीन", icon: Grid2X2, color: "text-orange-400" },
  { id: "pottery", labelEn: "Pottery", labelHi: "मिट्टी शिल्प", icon: Flame, color: "text-amber-400" },
  { id: "wood", labelEn: "Woodcraft", labelHi: "काष्ठ कला", icon: Box, color: "text-yellow-600" },
  { id: "attar", labelEn: "Attar", labelHi: "इत्र", icon: Droplets, color: "text-amber-300" },
  { id: "gi", labelEn: "GI Specials", labelHi: "GI विशेष", icon: Award, color: "text-emerald-400" },
  { id: "under999", labelEn: "Under ₹999", labelHi: "₹999 से कम", icon: Tag, color: "text-yellow-400" },
  { id: "focus", labelEn: "Focus Districts", labelHi: "फोकस जिले", icon: MapPin, color: "text-amber-400" },
];

const ORDER_STEPS = [
  { key: "confirmed_pending_dispatch", label: "Order Confirmed", sub: "Verified by ODOP Bharat" },
  { key: "packed", label: "Packed & QR Sealed", sub: "HMAC-SHA256 Anti-Fraud Seal" },
  { key: "shipped", label: "Shipped", sub: "In transit from UP cluster" },
  { key: "delivered", label: "Delivered", sub: "Handed to customer" },
];

const STEP_INDEX = {
  confirmed_pending_dispatch: 0,
  packed: 1,
  shipped: 2,
  delivered: 3,
};

const I18N = {
  en: {
    searchPlaceholder: "Search 75 districts, Banarasi saree, Kanpur leather, gifts...",
    heroGold: "GI HERITAGE",
    heroCyan: "MEGA SALE",
    b1: "Direct from 75 UP Districts",
    b2: "0% Middlemen",
    b3: "Verified Cryptographic QR Passports",
    shopGi: "Shop GI Collection",
    explore75: "Explore 75 Districts",
    storiesPill: "District Craft Stories",
    qrCardTitle: "Verify QR Passport in 1 Click",
    qrCardBtn: "Scan Artisan ID",
    dealsTitle: "Top Artisan Crafts Live",
    dealsSub: "Direct from verified UP clusters",
  },
  hi: {
    searchPlaceholder: "75 जिले, बनारसी साड़ी, कानपुर लेदर, उपहार खोजें...",
    heroGold: "जीआई विरासत",
    heroCyan: "महा सेल",
    b1: "सीधे उत्तर प्रदेश के 75 जिलों से",
    b2: "0% बिचौलिए — सीधे कारीगर से",
    b3: "प्रमाणित क्रिप्टोग्राफिक QR पासपोर्ट",
    shopGi: "GI कलेक्शन देखें",
    explore75: "75 जिले एक्सप्लोर करें",
    storiesPill: "जिला शिल्प कहानियाँ",
    qrCardTitle: "1 क्लिक में QR पासपोर्ट जाँचें",
    qrCardBtn: "कारीगर ID स्कैन करें",
    dealsTitle: "शीर्ष कारीगर उत्पाद",
    dealsSub: "सीधे प्रमाणित यूपी क्लस्टर से",
  },
};

const ALLOWED_AVATAR_MIMES = new Set(["image/png", "image/jpeg", "image/webp"]);
const SAFE_DATA_IMG_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

function safeStorageGet(storage, key, fallback) {
  try {
    const raw = storage.getItem(key);
    if (!raw) return fallback;
    const parsed = safeJsonParse(raw);
    return parsed !== null && parsed !== undefined ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function safeStorageSet(storage, key, value) {
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

const PRODUCT_ID_RE = /^[A-Za-z0-9_-]{6,64}$/;

function safeAvatarDataUrl(raw) {
  return typeof raw === "string" && SAFE_DATA_IMG_RE.test(raw) ? raw : "";
}

function sanitizeCartList(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const clean = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const pid = typeof item.product_id === "string" ? item.product_id.trim() : "";
    if (!PRODUCT_ID_RE.test(pid) || seen.has(pid)) continue;
    const qtyNum = Number(item.qty);
    if (!Number.isFinite(qtyNum) || qtyNum < 1) continue;
    seen.add(pid);
    clean.push({
      product_id: pid,
      qty: Math.min(500, Math.max(1, Math.floor(qtyNum))),
      snapshot: item.snapshot && typeof item.snapshot === "object" ? item.snapshot : null,
    });
    if (clean.length >= 25) break;
  }
  return clean;
}

function sanitizeWishlistList(raw) {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(raw.filter((id) => typeof id === "string" && PRODUCT_ID_RE.test(id.trim())).map((id) => id.trim()))
  ).slice(0, 50);
}

function sanitizeAddressList(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((a) => a && typeof a === "object" && typeof a.city === "string" && typeof a.line === "string")
    .slice(0, 10)
    .map((a) => ({
      id: typeof a.id === "string" ? a.id.slice(0, 40) : `addr_${Date.now()}`,
      label: sanitizeTextInput(a.label, 30) || "Home",
      line: sanitizeTextInput(a.line, 180),
      city: sanitizeTextInput(a.city, 60),
      pin: sanitizeTextInput(a.pin, 12),
    }));
}

export default function CustomerMarketplaceDashboard({
  user,
  districtsData,
  languages = [],
  selectedDistrictFilter = "",
  onClearDistrictFilter,
  onNavigate,
  onOpenAuth,
  onLogout,
  onStartChatSuccess,
}) {
  // ==================== LIVE BACKEND STATE (ZERO FAKE DATA) ====================
  const [products, setProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [productsError, setProductsError] = useState("");

  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  const [kycStatus, setKycStatus] = useState(null);
  const [aadhaarInput, setAadhaarInput] = useState("");
  const [kycConsent, setKycConsent] = useState(false);
  const [kycSubmitting, setKycSubmitting] = useState(false);

  // ==================== UI & FILTER STATE ====================
  const [lang, setLang] = useState("en");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [districtFilter, setDistrictFilter] = useState(selectedDistrictFilter || "all");
  const [sortBy, setSortBy] = useState("popular");
  const [priceRange, setPriceRange] = useState("any");
  const [giOnly, setGiOnly] = useState(false);
  const [focusOnly, setFocusOnly] = useState(false);

  const userScope = user?.id ? String(user.id) : "guest";
  const [logoFailed, setLogoFailed] = useState(false);

  const hydratedScopeRef = useRef(userScope);

  // Scoped + sanitized client-side state (PII addresses & avatar strictly in sessionStorage)
  const [cart, setCart] = useState(() =>
    sanitizeCartList(safeStorageGet(window.localStorage, `odop_cart_${userScope}`, []))
  );
  const [wishlistIds, setWishlistIds] = useState(() =>
    sanitizeWishlistList(safeStorageGet(window.localStorage, `odop_wishlist_${userScope}`, []))
  );
  const [savedAddresses, setSavedAddresses] = useState(() =>
    sanitizeAddressList(safeStorageGet(window.sessionStorage, `odop_addresses_${userScope}`, []))
  );
  const [avatarPreview, setAvatarPreview] = useState(() =>
    safeAvatarDataUrl(safeStorageGet(window.sessionStorage, `odop_avatar_${userScope}`, ""))
  );

  // Modals & Drawers
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [ordersModalOpen, setOrdersModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileTab, setProfileTab] = useState("settings"); // "settings" | "addresses" | "kyc"
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState(null);
  const [failedStoryIds, setFailedStoryIds] = useState(() => new Set());
  const [activeStory, setActiveStory] = useState(null);
  const [craftAiOpen, setCraftAiOpen] = useState(false);
  const [wishlistModalOpen, setWishlistModalOpen] = useState(false);

  // Checkout / Order placement state
  const [checkoutCity, setCheckoutCity] = useState("Lucknow");
  const [checkoutCountry, setCheckoutCountry] = useState("India");
  const [checkoutNotes, setCheckoutNotes] = useState("");
  const [placingOrder, setPlacingOrder] = useState(false);
  const [checkoutPaymentMode, setCheckoutPaymentMode] = useState("cod"); // "cod" | "gpay_upi_test" | "razorpay_test"
  const [checkoutUpiVpa, setCheckoutUpiVpa] = useState("");
  const [pendingPaymentIntents, setPendingPaymentIntents] = useState([]);
  const [confirmingPayment, setConfirmingPayment] = useState(false);
  const [activeInvoice, setActiveInvoice] = useState(null);
  const [invoiceLoadingId, setInvoiceLoadingId] = useState("");

  // New Address Form
  const [newAddrLabel, setNewAddrLabel] = useState("Home");
  const [newAddrCity, setNewAddrCity] = useState("");
  const [newAddrLine, setNewAddrLine] = useState("");
  const [newAddrPin, setNewAddrPin] = useState("");

  // QR Passport Verifier state
  const [qrInput, setQrInput] = useState("");
  const [qrResult, setQrResult] = useState(null);
  const [qrLoading, setQrLoading] = useState(false);
  const [qrError, setQrError] = useState("");

  // B2B Bulk Order state
  const [bulkDistrict, setBulkDistrict] = useState("UP-VNS");
  const [bulkCategory, setBulkCategory] = useState("Banarasi Silk");
  const [bulkQty, setBulkQty] = useState(25);
  const [bulkMaxPrice, setBulkMaxPrice] = useState(2500);
  const [bulkDays, setBulkDays] = useState(21);
  const [bulkPrioritizeLowExport, setBulkPrioritizeLowExport] = useState(true);
  const [bulkResult, setBulkResult] = useState(null);
  const [bulkSubmitting, setBulkSubmitting] = useState(false);

  // Chat Inquiry quick state
  const [chatMsg, setChatMsg] = useState("");
  const [startingChat, setStartingChat] = useState(false);

  // MongoDB-Synced Live Order Tracking, Cancel/Return & Product Reviews state
  const [trackingByOrder, setTrackingByOrder] = useState({});
  const [trackingLoadingId, setTrackingLoadingId] = useState("");
  const [orderActionLoadingId, setOrderActionLoadingId] = useState("");
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [quickViewReviews, setQuickViewReviews] = useState(null);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  // CraftAI Helper state
  const [aiQuery, setAiQuery] = useState("");
  const [aiMessages, setAiMessages] = useState([
    {
      role: "ai",
      text: "Namaste! Ask me about live ODOP products, GI passport verification, Aadhaar KYC, or any of Uttar Pradesh's 75 districts.",
    },
  ]);

  // Toast notification
  const [toast, setToast] = useState(null);
  const [flashSeconds, setFlashSeconds] = useState(2 * 3600 + 14 * 60 + 38);

  const searchInputRef = useRef(null);
  const profileWrapRef = useRef(null);
  const productsSectionRef = useRef(null);
  const toastTimerRef = useRef(null);
  const recognitionRef = useRef(null);
  const isMountedRef = useRef(true);
  const cartRef = useRef(cart);
  useEffect(() => {
    cartRef.current = cart;
  }, [cart]);
  const [isListening, setIsListening] = useState(false);

  const notify = useCallback((text, tone = "cyan") => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ text, tone });
    toastTimerRef.current = setTimeout(() => setToast(null), 3200);
  }, []);

  const handleVoiceSearch = useCallback(() => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      notify("Voice search is not supported in this browser. Try Chrome or Edge.", "amber");
      return;
    }
    if (isListening && recognitionRef.current) {
      try { recognitionRef.current.abort(); } catch {}
      recognitionRef.current = null;
      setIsListening(false);
      return;
    }
    // Abort any dangling previous instance before starting a fresh session
    if (recognitionRef.current) {
      try { recognitionRef.current.abort(); } catch {}
      recognitionRef.current = null;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = lang === "hi" ? "hi-IN" : "en-IN";
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onstart = () => {
        if (!isMountedRef.current) return;
        setIsListening(true);
        notify(lang === "hi" ? "सुन रहे हैं... शिल्प या जिले का नाम बोलें" : "Listening... say a craft or UP district name", "cyan");
      };
      rec.onresult = (event) => {
        if (!isMountedRef.current) return;
        const spoken = event.results?.[0]?.[0]?.transcript || "";
        const clean = sanitizeTextInput(spoken, 120);
        if (clean) {
          setSearchQuery(clean);
          notify(`Searching: "${clean}"`, "emerald");
        }
      };
      rec.onerror = () => {
        if (!isMountedRef.current) return;
        recognitionRef.current = null;
        setIsListening(false);
        notify("Could not capture voice. Check microphone permission.", "amber");
      };
      rec.onend = () => {
        recognitionRef.current = null;
        if (isMountedRef.current) setIsListening(false);
      };
      recognitionRef.current = rec;
      rec.start();
    } catch {
      recognitionRef.current = null;
      setIsListening(false);
      notify("Unable to start voice search.", "amber");
    }
  }, [isListening, lang, notify]);

  const t = I18N[lang];
  const districts = useMemo(() => districtsData?.districts || [], [districtsData]);
  const focusDistrictSet = useMemo(
    () => new Set(districts.filter((d) => d.low_export_focus).map((d) => d.district_id)),
    [districts]
  );

  // Auto-live District Craft Stories: binds real MongoDB product photos & prioritizes districts with live crafts
  const districtStoryItems = useMemo(() => {
    const coverByDistrict = new Map();
    const countByDistrict = new Map();
    for (const p of products || []) {
      const did = p?.district_id;
      if (!did) continue;
      countByDistrict.set(did, (countByDistrict.get(did) || 0) + 1);
      if (!coverByDistrict.has(did)) {
        const img = safeImageUrl(p?.image_urls?.[0]);
        if (img) coverByDistrict.set(did, img);
      }
    }
    const enriched = districts.map((d) => ({
      ...d,
      _coverImage: coverByDistrict.get(d.district_id) || "",
      _liveCount: countByDistrict.get(d.district_id) || 0,
    }));
    enriched.sort((a, b) => {
      const aHasImg = a._coverImage ? 1 : 0;
      const bHasImg = b._coverImage ? 1 : 0;
      if (aHasImg !== bHasImg) return bHasImg - aHasImg;
      if (a._liveCount !== b._liveCount) return b._liveCount - a._liveCount;
      return 0;
    });
    return enriched;
  }, [districts, products]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (recognitionRef.current) {
        try { recognitionRef.current.abort(); } catch {}
        recognitionRef.current = null;
      }
    };
  }, []);

  // Sync external district filter (from 3D UP Map)
  useEffect(() => {
    if (selectedDistrictFilter) {
      setDistrictFilter(selectedDistrictFilter);
    }
  }, [selectedDistrictFilter]);

  // Reload user-scoped client state when active user changes — hydratedScopeRef blocks stale-state write race!
  useEffect(() => {
    if (hydratedScopeRef.current === userScope) return;
    hydratedScopeRef.current = userScope;
    setCart(sanitizeCartList(safeStorageGet(window.localStorage, `odop_cart_${userScope}`, [])));
    setWishlistIds(sanitizeWishlistList(safeStorageGet(window.localStorage, `odop_wishlist_${userScope}`, [])));
    setSavedAddresses(sanitizeAddressList(safeStorageGet(window.sessionStorage, `odop_addresses_${userScope}`, [])));
    setAvatarPreview(safeAvatarDataUrl(safeStorageGet(window.sessionStorage, `odop_avatar_${userScope}`, "")));
    setPendingPaymentIntents([]);
    setActiveInvoice(null);
    setCheckoutUpiVpa("");
    setCheckoutPaymentMode("cod");
    setTrackingByOrder({});
  }, [userScope]);

  useEffect(() => {
    if (hydratedScopeRef.current !== userScope) return;
    safeStorageSet(window.localStorage, `odop_cart_${userScope}`, cart);
  }, [cart, userScope]);
  useEffect(() => {
    if (hydratedScopeRef.current !== userScope) return;
    safeStorageSet(window.localStorage, `odop_wishlist_${userScope}`, wishlistIds);
  }, [wishlistIds, userScope]);
  useEffect(() => {
    if (hydratedScopeRef.current !== userScope) return;
    safeStorageSet(window.sessionStorage, `odop_addresses_${userScope}`, savedAddresses);
  }, [savedAddresses, userScope]);

  // Wipe sensitive Aadhaar input from memory whenever profile modal closes or tab leaves KYC
  useEffect(() => {
    if (!profileModalOpen || profileTab !== "kyc") {
      setAadhaarInput("");
      setKycConsent(false);
    }
  }, [profileModalOpen, profileTab]);

  // Sync default B2B bulk district with live districts list
  useEffect(() => {
    if (districts.length > 0 && !districts.some((d) => d.district_id === bulkDistrict)) {
      setBulkDistrict(districts[0].district_id);
    }
  }, [districts, bulkDistrict]);

  // ==================== FETCH LIVE PRODUCTS FROM FASTAPI + MONGODB ====================
  const fetchReqIdRef = useRef(0);
  const fetchLiveProducts = useCallback(async () => {
    const reqId = ++fetchReqIdRef.current;
    setLoadingProducts(true);
    setProductsError("");
    try {
      const apiDistrict = districtFilter && districtFilter !== "all" ? districtFilter : "";
      const list = await api.listPublicProducts(apiDistrict);
      if (reqId !== fetchReqIdRef.current) return;
      setProducts(Array.isArray(list) ? list : []);
    } catch (err) {
      if (reqId !== fetchReqIdRef.current) return;
      setProducts([]);
      setProductsError(err.message || "Could not load live products from backend.");
    } finally {
      if (reqId === fetchReqIdRef.current) setLoadingProducts(false);
    }
  }, [districtFilter]);

  useEffect(() => {
    fetchLiveProducts();
  }, [fetchLiveProducts]);

  // ==================== FETCH LIVE ORDERS & KYC WHEN LOGGED IN ====================
  const fetchLiveOrders = useCallback(async () => {
    if (!user || user.role !== "buyer") {
      setOrders([]);
      return;
    }
    setLoadingOrders(true);
    try {
      const data = await api.listMyOrders();
      setOrders(Array.isArray(data) ? data : []);
    } catch {
      setOrders([]);
    } finally {
      setLoadingOrders(false);
    }
  }, [user]);

  const fetchLiveKyc = useCallback(async () => {
    if (!user) {
      setKycStatus(null);
      return;
    }
    try {
      const res = await api.getKycStatus();
      setKycStatus(res);
    } catch {
      setKycStatus(null);
    }
  }, [user]);

  // Hydrate MongoDB-persisted Profile/Avatar, Addresses, Cart & Wishlist on login
  const fetchCustomerSync = useCallback(async () => {
    if (!user) return;
    try {
      const prof = await api.getCustomerProfile();
      if (prof?.avatar_url) {
        const safeUrl = safeAvatarDataUrl(prof.avatar_url);
        if (safeUrl) {
          setAvatarPreview(safeUrl);
          safeStorageSet(window.sessionStorage, `odop_avatar_${userScope}`, safeUrl);
        }
      }
    } catch {}
    try {
      const addrs = await api.listCustomerAddresses();
      if (Array.isArray(addrs)) {
        const mapped = addrs.slice(0, 10).map((a) => ({
          id: String(a.address_id || a.id || ""),
          label: sanitizeTextInput(a.label || "Home", 30) || "Home",
          line: sanitizeTextInput(a.street_line || "", 180),
          city: sanitizeTextInput(a.city || "", 60),
          pin: String(a.pincode || "").replace(/\D/g, "").slice(0, 6),
        })).filter((a) => a.id && a.line && a.city);
        setSavedAddresses(mapped);
        if (mapped[0]?.city) setCheckoutCity(mapped[0].city);
      }
    } catch {}
    if (user.role === "buyer") {
      try {
        const cartRes = await api.getCustomerCart();
        if (Array.isArray(cartRes?.items)) {
          const mappedCart = cartRes.items
            .map((it) => ({
              product_id: String(it.product_id || ""),
              qty: Math.min(500, Math.max(1, Math.floor(Number(it.quantity || 1)))),
            }))
            .filter((it) => it.product_id);
          setCart(mappedCart);
        }
      } catch {}
      try {
        const wlRes = await api.getCustomerWishlist();
        if (Array.isArray(wlRes)) {
          setWishlistIds(
            wlRes
              .map((w) => String(typeof w === "string" ? w : w?.product_id || ""))
              .filter(Boolean)
              .slice(0, 50)
          );
        }
      } catch {}
    }
  }, [user, userScope]);

  useEffect(() => {
    fetchLiveOrders();
    fetchLiveKyc();
    fetchCustomerSync();
  }, [fetchLiveOrders, fetchLiveKyc, fetchCustomerSync]);

  // Load live verified reviews whenever QuickView opens
  useEffect(() => {
    if (!quickViewProduct?.product_id) {
      setQuickViewReviews(null);
      setReviewComment("");
      setReviewRating(5);
      return;
    }
    let cancelled = false;
    setLoadingReviews(true);
    api
      .listProductReviews(quickViewProduct.product_id)
      .then((res) => {
        if (!cancelled) setQuickViewReviews(res || { avg_rating: 0, review_count: 0, reviews: [] });
      })
      .catch(() => {
        if (!cancelled) setQuickViewReviews({ avg_rating: 0, review_count: 0, reviews: [] });
      })
      .finally(() => {
        if (!cancelled) setLoadingReviews(false);
      });
    return () => {
      cancelled = true;
    };
  }, [quickViewProduct?.product_id]);

  // Keyboard Ctrl+K shortcut & outside click for profile dropdown
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === "Escape") {
        setProfileMenuOpen(false);
        setCartOpen(false);
        setQrModalOpen(false);
        setOrdersModalOpen(false);
        setProfileModalOpen(false);
        setBulkModalOpen(false);
        setQuickViewProduct(null);
        setActiveStory(null);
        setCraftAiOpen(false);
        setWishlistModalOpen(false);
        setActiveInvoice(null);
      }
    };
    const onClickOutside = (e) => {
      if (profileWrapRef.current && !profileWrapRef.current.contains(e.target)) {
        setProfileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClickOutside);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClickOutside);
    };
  }, []);

  // Countdown tick
  useEffect(() => {
    const id = setInterval(() => {
      setFlashSeconds((s) => (s > 0 ? s - 1 : 2 * 3600 + 14 * 60 + 38));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const formattedTimer = useMemo(() => {
    const h = String(Math.floor(flashSeconds / 3600)).padStart(2, "0");
    const m = String(Math.floor((flashSeconds % 3600) / 60)).padStart(2, "0");
    const s = String(flashSeconds % 60).padStart(2, "0");
    return `${h}:${m}:${s}`;
  }, [flashSeconds]);

  // ==================== FILTERED LIVE PRODUCTS ====================
  const filteredProducts = useMemo(() => {
    let list = [...products];
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter((p) =>
        [p.title_en, p.title_hi, p.artisan_name, p.district_id, p.craft_category, p.gi_tag_name, p.description_en]
          .filter(Boolean)
          .some((val) => String(val).toLowerCase().includes(q))
      );
    }
    if (activeCategory !== "all") {
      if (activeCategory === "gi") {
        list = list.filter((p) => Boolean(p.gi_tag_name));
      } else if (activeCategory === "under999") {
        list = list.filter((p) => Number(p.unit_price_inr || 0) <= 999);
      } else if (activeCategory === "focus") {
        list = list.filter((p) => focusDistrictSet.has(p.district_id));
      } else {
        list = list.filter((p) =>
          `${p.craft_category || ""} ${p.title_en || ""} ${p.gi_tag_name || ""}`
            .toLowerCase()
            .includes(activeCategory)
        );
      }
    }
    if (priceRange === "under-2500") list = list.filter((p) => Number(p.unit_price_inr) <= 2500);
    if (priceRange === "2500-6000")
      list = list.filter((p) => Number(p.unit_price_inr) > 2500 && Number(p.unit_price_inr) <= 6000);
    if (priceRange === "above-6000") list = list.filter((p) => Number(p.unit_price_inr) > 6000);
    if (giOnly) list = list.filter((p) => Boolean(p.gi_tag_name));
    if (focusOnly) list = list.filter((p) => focusDistrictSet.has(p.district_id));

    if (sortBy === "price-asc") list.sort((a, b) => Number(a.unit_price_inr) - Number(b.unit_price_inr));
    if (sortBy === "price-desc") list.sort((a, b) => Number(b.unit_price_inr) - Number(a.unit_price_inr));
    return list;
  }, [products, searchQuery, activeCategory, priceRange, giOnly, focusOnly, sortBy, focusDistrictSet]);

  // ==================== CART & WISHLIST HANDLERS ====================
  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.qty, 0), [cart]);

  const cartDetails = useMemo(
    () =>
      cart
        .map((c) => {
          const prod = products.find((p) => p.product_id === c.product_id) || c.snapshot;
          return prod ? { ...c, product: prod } : null;
        })
        .filter(Boolean),
    [cart, products]
  );

  const cartSubtotal = useMemo(
    () => cartDetails.reduce((sum, item) => sum + Number(item.product.unit_price_inr || 0) * item.qty, 0),
    [cartDetails]
  );

  const addToCart = (product, customQty = null) => {
    const minQty = Math.max(1, Number(product.min_order_qty || 1));
    const hasStockInfo = product.stock_qty !== undefined && product.stock_qty !== null;
    const maxQty = hasStockInfo
      ? Math.min(500, Math.max(0, Math.floor(Number(product.stock_qty))))
      : 500;
    if (hasStockInfo && maxQty <= 0) {
      notify(`"${product.title_en}" is currently out of stock.`, "amber");
      return;
    }
    const clampedMax = Math.max(minQty, maxQty);
    const parsedCustom =
      customQty !== null && Number.isFinite(Number(customQty))
        ? Math.max(minQty, Math.min(clampedMax, Math.floor(Number(customQty))))
        : null;
    const prevCart = cartRef.current || cart;
    const idx = prevCart.findIndex((x) => x.product_id === product.product_id);
    const nextQty =
      idx > -1
        ? Math.min(clampedMax, prevCart[idx].qty + (parsedCustom ?? 1))
        : parsedCustom ?? minQty;
    const nextCart =
      idx > -1
        ? prevCart.map((x, i) => (i === idx ? { ...x, qty: nextQty } : x))
        : [...prevCart, { product_id: product.product_id, qty: nextQty, snapshot: product }];
    cartRef.current = nextCart;
    setCart(nextCart);
    if (user?.role === "buyer") {
      api.upsertCustomerCartItem({ product_id: product.product_id, quantity: nextQty }).catch(() => {});
    }
    notify(`Added ${parsedCustom ? `${parsedCustom} × ` : ""}"${product.title_en}" to cart`, "emerald");
  };

  const handleOpenBulkForProduct = (product) => {
    if (product?.district_id) setBulkDistrict(product.district_id);
    if (product?.craft_category) setBulkCategory(product.craft_category);
    setQuickViewProduct(null);
    setBulkModalOpen(true);
  };

  const updateCartQty = (productId, delta) => {
    let targetQty = 0;
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product_id !== productId) return item;
          targetQty = Math.min(500, item.qty + delta);
          return { ...item, qty: targetQty };
        })
        .filter((item) => item.qty > 0)
    );
    if (user?.role === "buyer") {
      if (targetQty > 0) {
        api.upsertCustomerCartItem({ product_id: productId, quantity: targetQty }).catch(() => {});
      } else {
        api.removeCustomerCartItem(productId).catch(() => {});
      }
    }
  };

  const toggleWishlist = (productId) => {
    const exists = wishlistIds.includes(productId);
    setWishlistIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
    if (user?.role === "buyer") {
      (exists ? api.removeCustomerWishlist(productId) : api.addCustomerWishlist(productId)).catch(() => {});
    }
  };

  // ==================== LIVE BACKEND CHECKOUT + HARDENED PAYMENT INTENTS ====================
  const handleCheckoutAll = async (e) => {
    e.preventDefault();
    if (placingOrder) return;
    if (!user) {
      setCartOpen(false);
      onOpenAuth("buyer", false);
      return;
    }
    if (user.role !== "buyer") {
      notify("Only Buyer accounts can place customer orders.", "amber");
      return;
    }
    if (!cartDetails.length) return;

    const cleanCity = sanitizeTextInput(checkoutCity, 80).replace(/^\$+/, "");
    const cleanCountry = sanitizeTextInput(checkoutCountry, 60).replace(/^\$+/, "");
    if (cleanCity.length < 2 || cleanCountry.length < 2) {
      notify("Enter a valid shipping city and country (min 2 characters).", "amber");
      return;
    }
    const cleanNotes = sanitizeTextInput(checkoutNotes, 300) || undefined;
    const cleanUpiVpa = sanitizeTextInput(checkoutUpiVpa, 100).trim();
    if (checkoutPaymentMode === "gpay_upi_test" && cleanUpiVpa) {
      const vpaOk = /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9]{2,32}$/.test(cleanUpiVpa);
      if (!vpaOk) {
        notify("Enter a valid UPI ID (e.g. yourname@okaxis) or leave it blank.", "amber");
        return;
      }
    }

    setPlacingOrder(true);
    let succeededCount = 0;
    const createdIntents = [];
    try {
      for (const item of cartDetails) {
        const minQty = Math.max(1, Math.floor(Number(item.product.min_order_qty || 1)));
        const safeQty = Math.min(500, Math.max(minQty, Math.floor(Number(item.qty || 1))));
        // Keep POST /api/orders/direct payload 100% strict (extra="forbid" compatible)
        const created = await api.createDirectOrder({
          product_id: item.product.product_id,
          quantity: safeQty,
          shipping_city: cleanCity,
          shipping_country: cleanCountry,
          notes: cleanNotes,
        });
        succeededCount += 1;
        setCart((prev) => prev.filter((c) => c.product_id !== item.product.product_id));
        api.removeCustomerCartItem(item.product.product_id).catch(() => {});

        const createdOrderId = created?.order_id || created?.id;
        if (createdOrderId) {
          const intentPayload = {
            order_id: createdOrderId,
            payment_mode: checkoutPaymentMode,
          };
          if (checkoutPaymentMode === "gpay_upi_test" && cleanUpiVpa) {
            intentPayload.upi_vpa = cleanUpiVpa;
          }
          const intentRes = await api.createPaymentIntent(intentPayload);
          if (intentRes?.requires_confirmation && intentRes?.intent_id) {
            createdIntents.push({
              ...intentRes,
              product_title: item.product.title_en,
              upi_vpa: cleanUpiVpa || undefined,
            });
          }
        }
      }

      setCartOpen(false);
      await fetchLiveOrders();
      if (createdIntents.length > 0) {
        setPendingPaymentIntents(createdIntents);
        notify(`Order created! Complete ${checkoutPaymentMode === "gpay_upi_test" ? "Google Pay / UPI" : "Razorpay"} test payment.`, "cyan");
      } else {
        setOrdersModalOpen(true);
        notify(`${succeededCount} COD order(s) placed! Pay on delivery & download GST Invoice.`, "emerald");
      }
    } catch (err) {
      if (succeededCount > 0) await fetchLiveOrders();
      if (createdIntents.length > 0) setPendingPaymentIntents(createdIntents);
      if (String(err.message || "").toLowerCase().includes("aadhaar kyc")) {
        setCartOpen(false);
        setProfileTab("kyc");
        setProfileModalOpen(true);
      }
      const prefix = succeededCount > 0 ? `${succeededCount} placed; remaining failed: ` : "";
      notify(prefix + (err.message || "Checkout failed."), "rose");
    } finally {
      setPlacingOrder(false);
    }
  };

  const handleConfirmPendingPayments = async () => {
    if (confirmingPayment || pendingPaymentIntents.length === 0) return;
    setConfirmingPayment(true);
    let confirmedCount = 0;
    try {
      for (const intent of pendingPaymentIntents) {
        const payload = {
          intent_id: intent.intent_id,
          order_id: intent.order_id,
          signature: intent.signature,
        };
        if (intent.upi_vpa) payload.upi_vpa = intent.upi_vpa;
        await api.confirmPaymentIntent(payload);
        confirmedCount += 1;
        // Immediately drop confirmed intent to prevent accidental replay
        setPendingPaymentIntents((prev) => prev.filter((it) => it.intent_id !== intent.intent_id));
      }
      await fetchLiveOrders();
      setOrdersModalOpen(true);
      notify(`${confirmedCount} payment(s) verified (Test Mode)! GST Invoice ready.`, "emerald");
    } catch (err) {
      if (confirmedCount > 0) await fetchLiveOrders();
      notify(err.message || "Payment verification failed.", "rose");
    } finally {
      setConfirmingPayment(false);
    }
  };

  const handleOpenInvoice = async (orderId) => {
    if (!orderId || invoiceLoadingId) return;
    setInvoiceLoadingId(orderId);
    try {
      const inv = await api.getOrderInvoice(orderId);
      setActiveInvoice(inv);
    } catch (err) {
      notify(err.message || "Could not load GST Tax Invoice.", "rose");
    } finally {
      setInvoiceLoadingId("");
    }
  };

  const handleResumeOrderPayment = async (ord) => {
    if (!ord?.order_id || confirmingPayment) return;
    const mode = ["gpay_upi_test", "upi_test", "razorpay_test"].includes(ord.payment_mode)
      ? ord.payment_mode
      : "gpay_upi_test";
    try {
      const intentRes = await api.createPaymentIntent({
        order_id: ord.order_id,
        payment_mode: mode,
      });
      if (intentRes?.requires_confirmation && intentRes?.intent_id) {
        setOrdersModalOpen(false);
        setPendingPaymentIntents([{ ...intentRes, product_title: ord.product_title }]);
      }
    } catch (err) {
      notify(err.message || "Could not start payment for this order.", "rose");
    }
  };

  // ==================== LIVE QR PASSPORT VERIFY ====================
  const handleVerifyQr = async (e) => {
    e.preventDefault();
    const val = qrInput.trim();
    if (!val) return;
    if (val.length > 2048) {
      setQrError("Passport ID or QR token is too long (max 2048 characters).");
      return;
    }
    setQrLoading(true);
    setQrError("");
    setQrResult(null);
    try {
      const res = val.includes(".")
        ? await api.verifyPassportQr(val)
        : await api.verifyPassportById(val);
      setQrResult(res);
    } catch (err) {
      setQrError(err.message || "Verification failed.");
    } finally {
      setQrLoading(false);
    }
  };

  // ==================== LIVE AADHAAR KYC VERIFY ====================
  const handleVerifyAadhaar = async (e) => {
    e.preventDefault();
    if (!kycConsent) {
      notify("Please accept UIDAI KYC consent first.", "amber");
      return;
    }
    const cleanAadhaar = aadhaarInput.replace(/\s+/g, "");
    if (!/^\d{12}$/.test(cleanAadhaar)) {
      notify("Enter a valid 12-digit Aadhaar number.", "amber");
      return;
    }
    setKycSubmitting(true);
    try {
      await api.verifyAadhaar({
        aadhaar_number: cleanAadhaar,
        consent_given: true,
      });
      setAadhaarInput("");
      await fetchLiveKyc();
      notify("Aadhaar KYC verified! You can now place live orders.", "emerald");
    } catch (err) {
      notify(err.message || "Aadhaar verification failed.", "rose");
    } finally {
      setKycSubmitting(false);
    }
  };

  // ==================== LIVE 13-LANG ARTISAN CHAT START ====================
  const handleStartArtisanChat = async (product) => {
    if (!user) {
      onOpenAuth("buyer", false);
      return;
    }
    if (user.role !== "buyer") {
      notify("Only Buyer accounts can start new product inquiries.", "amber");
      return;
    }
    setStartingChat(true);
    try {
      const res = await api.createInquiry({
        product_id: product.product_id,
        initial_message:
          sanitizeTextInput(chatMsg, 500) ||
          `Namaste! I am interested in ${product.title_en}. Is it available for delivery?`,
        buyer_language: lang === "hi" ? "hi" : "en",
      });
      setQuickViewProduct(null);
      setChatMsg("");
      notify("Encrypted 13-Lang chat started with artisan!", "emerald");
      if (onStartChatSuccess) onStartChatSuccess(res.inquiry_id);
    } catch (err) {
      notify(err.message || "Could not start artisan chat.", "rose");
    } finally {
      setStartingChat(false);
    }
  };

  // ==================== LIVE B2B BULK ORDER ====================
  const handleCreateBulkOrder = async (e) => {
    e.preventDefault();
    if (!user) {
      setBulkModalOpen(false);
      onOpenAuth("buyer", false);
      return;
    }
    if (user.role !== "buyer") {
      notify("Only Buyer accounts can submit B2B bulk orders.", "amber");
      return;
    }
    setBulkSubmitting(true);
    setBulkResult(null);
    try {
      const cleanCat = sanitizeTextInput(bulkCategory, 60).replace(/^\$+/, "");
      if (cleanCat.length < 2) {
        notify("Craft category must be at least 2 characters.", "amber");
        setBulkSubmitting(false);
        return;
      }
      const rawQty = Number(bulkQty);
      const rawPrice = Number(bulkMaxPrice);
      const rawDays = Number(bulkDays);
      const safeQty = Number.isFinite(rawQty) ? Math.min(50000, Math.max(20, Math.floor(rawQty))) : 20;
      const safePrice = Number.isFinite(rawPrice) ? Math.min(1000000, Math.max(1, rawPrice)) : 100;
      const safeDays = Number.isFinite(rawDays) ? Math.min(180, Math.max(7, Math.floor(rawDays))) : 21;
      const res = await api.createBulkOrder({
        district_id: bulkDistrict,
        craft_category: cleanCat,
        total_quantity: safeQty,
        max_unit_price_inr: safePrice,
        delivery_deadline_days: safeDays,
        prioritize_low_export_districts: bulkPrioritizeLowExport,
      });
      setBulkResult(res);
      notify("Fair B2B Bulk Order allocated across artisans!", "emerald");
    } catch (err) {
      notify(err.message || "Bulk allocation failed.", "rose");
    } finally {
      setBulkSubmitting(false);
    }
  };

  // ==================== PROFILE AVATAR & ADDRESSES ====================
  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!ALLOWED_AVATAR_MIMES.has(file.type)) {
      notify("Only PNG, JPEG, or WebP images are allowed (SVG blocked for security).", "amber");
      return;
    }
    if (file.size <= 0 || file.size > 1.5 * 1024 * 1024) {
      notify("Please select a valid image smaller than 1.5 MB.", "amber");
      return;
    }
    if (user) {
      setAvatarBusy(true);
      try {
        const res = await api.uploadCustomerAvatar(file);
        const safeUrl = safeAvatarDataUrl(String(res?.avatar_url || ""));
        if (safeUrl) {
          setAvatarPreview(safeUrl);
          safeStorageSet(window.sessionStorage, `odop_avatar_${userScope}`, safeUrl);
          notify("Profile photo saved securely to your account!", "emerald");
          return;
        }
      } catch (err) {
        notify(err.message || "Avatar upload failed.", "rose");
        return;
      } finally {
        setAvatarBusy(false);
      }
    }
    const reader = new FileReader();
    reader.onerror = () => {
      notify("Could not read the selected image file.", "rose");
    };
    reader.onload = () => {
      const safeUrl = safeAvatarDataUrl(String(reader.result || ""));
      if (!safeUrl) {
        notify("Invalid image format.", "rose");
        return;
      }
      setAvatarPreview(safeUrl);
      safeStorageSet(window.sessionStorage, `odop_avatar_${userScope}`, safeUrl);
      notify("Profile photo updated for this session!", "emerald");
    };
    reader.readAsDataURL(file);
  };

  const handleDeleteAvatar = async () => {
    if (avatarBusy) return;
    setAvatarBusy(true);
    try {
      if (user) await api.deleteCustomerAvatar();
      setAvatarPreview("");
      try { window.sessionStorage.removeItem(`odop_avatar_${userScope}`); } catch {}
      notify("Profile photo removed.", "cyan");
    } catch (err) {
      notify(err.message || "Could not remove photo.", "rose");
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleAddAddress = async (e) => {
    e.preventDefault();
    const cleanLabel = sanitizeTextInput(newAddrLabel, 30).replace(/^\$+/, "") || "Home";
    const cleanCity = sanitizeTextInput(newAddrCity, 60).replace(/^\$+/, "");
    const cleanLine = sanitizeTextInput(newAddrLine, 180).replace(/^\$+/, "");
    const cleanPin = newAddrPin.replace(/\D/g, "").slice(0, 6);
    if (cleanLabel.length < 2 || cleanCity.length < 2 || cleanLine.length < 5) {
      notify("Enter a valid label, street address (min 5 chars), and city.", "amber");
      return;
    }
    if (cleanPin.length !== 6) {
      notify("Enter a valid 6-digit PIN code.", "amber");
      return;
    }
    if (savedAddresses.length >= 10) {
      notify("Maximum 10 saved addresses allowed. Delete an old one first.", "amber");
      return;
    }
    if (user) {
      try {
        const res = await api.createCustomerAddress({
          label: cleanLabel,
          recipient_name: sanitizeTextInput(user.full_name || "Customer", 80) || "Customer",
          street_line: cleanLine,
          city: cleanCity,
          state: "Uttar Pradesh",
          country: "India",
          pincode: cleanPin,
          is_default: savedAddresses.length === 0,
        });
        const entry = {
          id: String(res?.address_id || `addr_${Date.now()}`),
          label: res?.label || cleanLabel,
          line: res?.street_line || cleanLine,
          city: res?.city || cleanCity,
          pin: res?.pincode || cleanPin,
        };
        setSavedAddresses((prev) => [entry, ...prev].slice(0, 10));
        setCheckoutCity(entry.city);
        setNewAddrLine("");
        setNewAddrCity("");
        setNewAddrPin("");
        notify("Delivery address saved to your account!", "emerald");
        return;
      } catch (err) {
        notify(err.message || "Could not save address.", "rose");
        return;
      }
    }
    const entry = { id: `addr_${Date.now()}`, label: cleanLabel, line: cleanLine, city: cleanCity, pin: cleanPin };
    setSavedAddresses((prev) => [entry, ...prev].slice(0, 10));
    setCheckoutCity(entry.city);
    setNewAddrLine("");
    setNewAddrCity("");
    setNewAddrPin("");
    notify("Delivery address saved for this session!", "emerald");
  };

  const handleDeleteAddress = async (addrId) => {
    setSavedAddresses((prev) => prev.filter((x) => x.id !== addrId));
    if (user && !String(addrId).startsWith("addr_")) {
      try {
        await api.deleteCustomerAddress(addrId);
        notify("Address deleted.", "cyan");
      } catch (err) {
        notify(err.message || "Could not delete address from server.", "amber");
      }
    }
  };

  // ==================== LIVE ORDER TRACKING, CANCEL & RETURN ====================
  const handleFetchOrderTracking = async (orderId) => {
    if (!user || user.role !== "buyer") return;
    if (trackingByOrder[orderId]) {
      // Toggle close
      setTrackingByOrder((prev) => {
        const next = { ...prev };
        delete next[orderId];
        return next;
      });
      return;
    }
    setTrackingLoadingId(orderId);
    try {
      const res = await api.getOrderTracking(orderId);
      setTrackingByOrder((prev) => ({ ...prev, [orderId]: res }));
    } catch (err) {
      notify(err.message || "Could not load live tracking details.", "rose");
    } finally {
      setTrackingLoadingId("");
    }
  };

  const handleOrderAction = async (orderId, actionType, rawReason) => {
    const cleanReason = sanitizeTextInput(rawReason, 300);
    if (cleanReason.length < 5) {
      notify("Please enter a brief reason (minimum 5 characters).", "amber");
      return false;
    }
    setOrderActionLoadingId(orderId);
    try {
      if (actionType === "cancel") {
        await api.cancelOrder(orderId, cleanReason);
        notify("Order cancelled successfully.", "amber");
      } else {
        await api.requestOrderReturn(orderId, cleanReason);
        notify("Return request submitted to ODOP support.", "cyan");
      }
      await fetchLiveOrders();
      const fresh = await api.getOrderTracking(orderId).catch(() => null);
      if (fresh) {
        setTrackingByOrder((prev) => ({ ...prev, [orderId]: fresh }));
      }
      return true;
    } catch (err) {
      notify(err.message || `Could not ${actionType} order.`, "rose");
      return false;
    } finally {
      setOrderActionLoadingId("");
    }
  };

  // ==================== LIVE VERIFIED PRODUCT REVIEWS ====================
  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!user || user.role !== "buyer" || !quickViewProduct?.product_id) {
      notify("Sign in with a Buyer account to post a verified review.", "amber");
      return;
    }
    const cleanComment = sanitizeTextInput(reviewComment, 600);
    if (cleanComment.length < 3) {
      notify("Review comment must be at least 3 characters.", "amber");
      return;
    }
    const safeRating = Math.min(5, Math.max(1, Math.floor(Number(reviewRating) || 5)));
    setSubmittingReview(true);
    try {
      await api.createProductReview(quickViewProduct.product_id, {
        rating: safeRating,
        comment: cleanComment,
      });
      setReviewComment("");
      setReviewRating(5);
      const updated = await api.listProductReviews(quickViewProduct.product_id);
      setQuickViewReviews(updated);
      notify("Verified buyer review posted!", "emerald");
    } catch (err) {
      notify(err.message || "Could not post review (only delivered buyers can review).", "rose");
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleAskCraftAi = (e) => {
    e.preventDefault();
    const q = aiQuery.trim();
    if (!q) return;
    const lower = q.toLowerCase();
    let answer = `Currently ${products.length} live ODOP crafts are listed from ${districts.length || 75} UP districts.`;
    if (lower.includes("kyc") || lower.includes("aadhaar")) {
      answer =
        "ODOP Bharat uses UIDAI Verhoeff Aadhaar KYC Vault before placing orders to stop fake bookings. Open Profile → Aadhaar KYC to verify in 10 seconds.";
    } else if (lower.includes("qr") || lower.includes("verify") || lower.includes("passport")) {
      answer =
        "Tap QR Verify in the top bar and paste any Passport ID or HMAC-SHA256 QR token to verify authenticity directly against MongoDB.";
    } else if (lower.includes("order") || lower.includes("track")) {
      answer = `You have ${orders.length} live order(s). Open Orders to see the 4-stage tracker (Confirmed → Packed & QR Sealed → Shipped → Delivered).`;
    } else if (products.length > 0) {
      const match = products.find((p) =>
        `${p.title_en} ${p.district_id} ${p.craft_category}`.toLowerCase().includes(lower)
      );
      if (match) {
        answer = `Found live craft: ${match.title_en} by ${match.artisan_name} (${match.district_id}) at ${formatInr(match.unit_price_inr)}.`;
      }
    }
    setAiMessages((prev) => [...prev.slice(-38), { role: "user", text: q }, { role: "ai", text: answer }]);
    setAiQuery("");
  };

  const resetFilters = () => {
    setSearchQuery("");
    setActiveCategory("all");
    setDistrictFilter("all");
    setSortBy("popular");
    setPriceRange("any");
    setGiOnly(false);
    setFocusOnly(false);
    if (onClearDistrictFilter) onClearDistrictFilter();
  };

  const hasActiveFilter =
    Boolean(searchQuery) ||
    activeCategory !== "all" ||
    districtFilter !== "all" ||
    priceRange !== "any" ||
    giOnly ||
    focusOnly;

  // ==================== RENDER ====================
  return (
    <div
      className="min-h-screen text-slate-100 antialiased"
      style={{
        backgroundColor: "#070e1d",
        backgroundImage:
          "radial-gradient(ellipse 65% 42% at 22% 0%, rgba(16,78,139,0.28) 0%, transparent 68%), radial-gradient(ellipse 50% 35% at 88% 12%, rgba(20,148,168,0.16) 0%, transparent 65%)",
      }}
    >
      {/* ==================== STICKY TOP HEADER ==================== */}
      <header className="sticky top-0 z-40 bg-[#091223]/95 backdrop-blur-xl border-b border-slate-800/80">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-7">
          <div className="flex items-center justify-between gap-1.5 sm:gap-2.5 lg:gap-4 py-2 sm:py-2.5 lg:py-3">
            {/* Brand Logo — navigates cleanly back to Home */}
            <button
              type="button"
              onClick={() => (onNavigate ? onNavigate("home") : resetFilters())}
              title="Back to ODOP Bharat Home"
              className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 text-left group min-w-0"
            >
              <div className="w-8 h-8 sm:w-11 sm:h-11 rounded-full bg-gradient-to-br from-amber-400/20 to-cyan-500/20 border border-cyan-400/40 flex items-center justify-center overflow-hidden shrink-0">
                {!logoFailed ? (
                  <img
                    src="/images/odop-logo-up.png"
                    alt="ODOP Bharat"
                    onError={() => setLogoFailed(true)}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400" />
                )}
              </div>
              <div className="leading-tight">
                <div className="font-extrabold text-[13px] sm:text-[19px] tracking-[0.03em] sm:tracking-[0.06em] text-white whitespace-nowrap">
                  ODOP BHARAT
                </div>
                <div className="hidden sm:block text-[10.5px] font-semibold tracking-[0.14em] text-cyan-400 uppercase mt-0.5">
                  MARKETPLACE • {districts.length || 75} DISTRICTS
                </div>
              </div>
            </button>

            {/* Center Search Pill (Desktop) */}
            <div className="hidden md:flex flex-1 max-w-[500px] mx-2">
              <div className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-[#0b162a]/95 border border-cyan-400/55 shadow-[0_0_18px_rgba(52,203,230,0.18)] focus-within:border-cyan-300">
                <Search className="w-4 h-4 text-cyan-400 shrink-0" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  className="w-full bg-transparent text-[13.5px] text-slate-100 placeholder-slate-400 focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="text-slate-400 hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
                <kbd className="hidden xl:inline-flex px-1.5 py-0.5 text-[11px] text-slate-300 bg-slate-800 border border-slate-600/60 rounded">
                  Ctrl+K
                </kbd>
                <button
                  type="button"
                  onClick={handleVoiceSearch}
                  title={isListening ? "Stop voice search" : "Voice search (EN / हिंदी)"}
                  className={`p-1 rounded-lg transition ${
                    isListening
                      ? "bg-rose-500/25 text-rose-300 animate-pulse ring-1 ring-rose-400"
                      : "text-slate-300 hover:text-cyan-300"
                  }`}
                >
                  <Mic className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setCraftAiOpen(true)}
                  className="text-cyan-400 hover:text-cyan-200 p-0.5"
                >
                  <Sparkles className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Right Controls */}
            <div className="flex items-center gap-1 sm:gap-2 shrink-0">
              {/* EN / हिंदी Toggle */}
              <button
                type="button"
                onClick={() => setLang((l) => (l === "en" ? "hi" : "en"))}
                className="inline-flex items-center gap-0.5 sm:gap-1 px-1.5 sm:px-2.5 py-1.5 sm:py-2 rounded-lg text-[10.5px] sm:text-[12px] font-semibold bg-[#142036]/80 border border-slate-600/40 hover:border-cyan-400/50 transition"
              >
                <span className={lang === "en" ? "text-cyan-300" : "text-slate-400"}>EN</span>
                <span className="text-slate-500">/</span>
                <span className={lang === "hi" ? "text-cyan-300" : "text-slate-400"}>हिं</span>
              </button>

              {/* Home Back Button (on mobile, tapping brand logo navigates Home cleanly) */}
              <button
                type="button"
                onClick={() => onNavigate && onNavigate("home")}
                title="ODOP Bharat Home"
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-[13px] font-medium text-slate-200 bg-[#142036]/80 border border-slate-600/40 hover:border-cyan-400/50 transition"
              >
                <Home className="w-4 h-4 text-cyan-300" />
                <span className="hidden xl:inline">Home</span>
              </button>

              {/* 3D UP Map Button */}
              <button
                type="button"
                onClick={() => onNavigate && onNavigate("map")}
                className="hidden lg:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-[13px] font-medium text-slate-200 bg-[#142036]/80 border border-slate-600/40 hover:border-cyan-400/50 transition"
              >
                <MapIcon className="w-4 h-4 text-slate-300" />
                <span>UP Map</span>
              </button>

              {/* QR Verify Button */}
              <button
                type="button"
                onClick={() => setQrModalOpen(true)}
                className="inline-flex items-center gap-1.5 p-1.5 sm:px-3 sm:py-2 rounded-lg text-[12.5px] sm:text-[13px] font-semibold text-emerald-200 bg-emerald-500/15 border border-emerald-400/60 shadow-[0_0_14px_rgba(16,185,129,0.2)] hover:bg-emerald-500/25 transition"
              >
                <QrCode className="w-4 h-4 text-emerald-400" />
                <span className="hidden sm:inline">QR Verify</span>
              </button>

              {/* Orders Button */}
              <button
                type="button"
                onClick={() => {
                  if (!user) return onOpenAuth("buyer", false);
                  fetchLiveOrders();
                  setOrdersModalOpen(true);
                }}
                className="hidden xl:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-[13px] font-medium text-slate-200 bg-[#142036]/80 border border-slate-600/40 hover:border-cyan-400/50 transition"
              >
                <Package className="w-4 h-4 text-slate-300" />
                <span>Orders</span>
              </button>

              {/* Wishlist */}
              <button
                type="button"
                onClick={() => setWishlistModalOpen(true)}
                className="relative p-1.5 sm:p-2 rounded-lg text-slate-200 bg-[#142036]/80 border border-slate-600/40 hover:text-rose-300 transition"
                title="Wishlist"
              >
                <Heart className="w-[18px] h-[18px]" />
                {wishlistIds.length > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-cyan-400 text-[#07101f] text-[10px] font-extrabold flex items-center justify-center">
                    {wishlistIds.length}
                  </span>
                )}
              </button>

              {/* Cart */}
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className="relative p-1.5 sm:p-2 rounded-lg text-slate-200 bg-[#142036]/80 border border-slate-600/40 hover:text-cyan-300 transition"
                title="Shopping Cart"
              >
                <ShoppingCart className="w-[18px] h-[18px]" />
                {cartCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[19px] h-[19px] px-1 rounded-full bg-emerald-400 text-[#051811] text-[11px] font-extrabold flex items-center justify-center shadow-[0_0_8px_rgba(52,211,153,0.75)]">
                    {cartCount}
                  </span>
                )}
              </button>

              {/* User Profile Dropdown or Login Button */}
              {user ? (
                <div className="relative" ref={profileWrapRef}>
                  <button
                    type="button"
                    onClick={() => setProfileMenuOpen((v) => !v)}
                    className="flex items-center gap-2 pl-1.5 pr-2 py-1 rounded-xl hover:bg-slate-800/70 transition text-left"
                  >
                    <div className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-full overflow-hidden ring-1 ring-cyan-400/50 bg-slate-800 flex items-center justify-center shrink-0">
                      {avatarPreview ? (
                        <img src={avatarPreview} alt={user.full_name} className="w-full h-full object-cover" />
                      ) : (
                        <User className="w-4 h-4 text-cyan-300" />
                      )}
                      <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-[#091223]" />
                    </div>
                    <div className="hidden sm:block leading-tight">
                      <div className="flex items-center gap-1">
                        <span className="text-[13px] font-semibold text-white max-w-[95px] truncate">
                          {user.full_name?.split(" ")[0] || "Customer"}
                        </span>
                        <ChevronDown className="w-3 h-3 text-slate-400" />
                      </div>
                      <div className="text-[10px] text-slate-300 bg-slate-800/90 border border-slate-700 px-1.5 py-[1px] rounded-md mt-0.5 whitespace-nowrap">
                        {lang === "hi" ? "नमस्ते" : "Namaste"}, {user.full_name?.split(" ")[0]}
                      </div>
                    </div>
                  </button>

                  {profileMenuOpen && (
                    <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-[#0e1b31] border border-cyan-400/35 shadow-2xl p-2 z-50">
                      <div className="px-3 py-2 border-b border-slate-800 mb-1">
                        <div className="text-xs font-bold text-white truncate">{user.full_name}</div>
                        <div className="text-[11px] text-slate-400 truncate">{user.email}</div>
                        <div className="mt-1 inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
                          <ShieldCheck className="w-3 h-3" />
                          {kycStatus?.kyc_verified ? "Aadhaar KYC Verified" : "KYC Pending"}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          setProfileTab("settings");
                          setProfileModalOpen(true);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-200 hover:bg-slate-800 transition text-left"
                      >
                        <Camera className="w-4 h-4 text-cyan-400" />
                        <span>Profile &amp; Photo Settings</span>
                      </button>
                      {user.role === "artisan" && (
                        <button
                          type="button"
                          onClick={() => {
                            setProfileMenuOpen(false);
                            if (onNavigate) onNavigate("artisan");
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-amber-300 hover:bg-amber-500/15 transition text-left"
                        >
                          <Store className="w-4 h-4 text-amber-400" />
                          <span>Return to Seller Studio</span>
                        </button>
                      )}
                      {user.role === "verifier" && (
                        <button
                          type="button"
                          onClick={() => {
                            setProfileMenuOpen(false);
                            if (onNavigate) onNavigate("officer");
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-cyan-300 hover:bg-cyan-500/15 transition text-left"
                        >
                          <ShieldCheck className="w-4 h-4 text-cyan-400" />
                          <span>Return to Officer Console</span>
                        </button>
                      )}
                      {user.role === "buyer" && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setProfileMenuOpen(false);
                              fetchLiveOrders();
                              setOrdersModalOpen(true);
                            }}
                            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-200 hover:bg-slate-800 transition text-left"
                          >
                            <PackageCheck className="w-4 h-4 text-emerald-400" />
                            <span>My Orders &amp; Live Tracking</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setProfileMenuOpen(false);
                              setProfileTab("addresses");
                              setProfileModalOpen(true);
                            }}
                            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-200 hover:bg-slate-800 transition text-left"
                          >
                            <MapPin className="w-4 h-4 text-sky-400" />
                            <span>Saved Addresses</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setProfileMenuOpen(false);
                              setProfileTab("kyc");
                              setProfileModalOpen(true);
                            }}
                            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-200 hover:bg-slate-800 transition text-left"
                          >
                            <ShieldCheck className="w-4 h-4 text-amber-400" />
                            <span>Aadhaar KYC Vault</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setProfileMenuOpen(false);
                              if (onNavigate) onNavigate("subsidies");
                            }}
                            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-200 hover:bg-slate-800 transition text-left"
                          >
                            <Calculator className="w-4 h-4 text-emerald-400" />
                            <span>Subsidies &amp; Full KYC Page</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setProfileMenuOpen(false);
                              if (onNavigate) onNavigate("chat");
                            }}
                            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-200 hover:bg-slate-800 transition text-left"
                          >
                            <MessageSquare className="w-4 h-4 text-amber-300" />
                            <span>Artisan 13-Lang Chat</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setProfileMenuOpen(false);
                              setBulkModalOpen(true);
                            }}
                            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-200 hover:bg-slate-800 transition text-left"
                          >
                            <Box className="w-4 h-4 text-indigo-400" />
                            <span>Fair B2B Bulk Order</span>
                          </button>
                        </>
                      )}
                      <div className="my-1 border-t border-slate-800" />
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          try {
                            window.sessionStorage.removeItem(`odop_addresses_${userScope}`);
                            window.sessionStorage.removeItem(`odop_avatar_${userScope}`);
                          } catch {}
                          setSavedAddresses([]);
                          setAvatarPreview("");
                          if (onLogout) onLogout();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-300 hover:bg-rose-500/15 transition text-left"
                      >
                        <LogOut className="w-4 h-4 text-rose-400" />
                        <span>Logout</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenAuth("buyer", false)}
                  className="px-3.5 py-2 rounded-xl bg-gradient-to-b from-[#f5b942] to-[#df9521] text-[#0b1120] text-xs font-bold inline-flex items-center gap-1.5 shadow-[0_4px_14px_rgba(245,185,66,0.3)]"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Login</span>
                </button>
              )}
            </div>
          </div>

          {/* Mobile Search Bar */}
          <div className="md:hidden pb-2.5">
            <div className="w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-[#0b162a]/95 border border-cyan-400/50">
              <Search className="w-4 h-4 text-cyan-400 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full bg-transparent text-[13px] text-slate-100 placeholder-slate-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleVoiceSearch}
                title={isListening ? "Stop voice search" : "Voice search (EN / हिंदी)"}
                className={`p-1 rounded-lg transition ${
                  isListening
                    ? "bg-rose-500/25 text-rose-300 animate-pulse ring-1 ring-rose-400"
                    : "text-slate-300 hover:text-cyan-300"
                }`}
              >
                <Mic className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => setCraftAiOpen(true)} className="text-cyan-400 p-0.5">
                <Sparkles className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* ==================== CRAFT CATEGORY STRIP ==================== */}
        <div className="bg-[#101b2e]/95 border-t border-slate-800/80">
          <div className="max-w-[1440px] mx-auto px-2 sm:px-5 lg:px-7">
            <div className="flex items-center gap-0.5 sm:gap-1 overflow-x-auto no-scrollbar">
              {CATEGORIES.map((cat) => {
                const Icon = cat.icon;
                const active = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setActiveCategory(cat.id);
                      if (cat.id !== "all" && productsSectionRef.current) {
                        productsSectionRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
                      }
                    }}
                    className={`relative shrink-0 flex items-center gap-1.5 px-2.5 py-2.5 text-[12px] font-medium whitespace-nowrap transition ${
                      active
                        ? "text-white bg-cyan-400/10"
                        : "text-slate-300 hover:text-white hover:bg-white/5"
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 ${active ? "text-cyan-300" : cat.color}`} />
                    <span>{lang === "hi" ? cat.labelHi : cat.labelEn}</span>
                    {active && (
                      <span className="absolute left-0 right-0 bottom-0 h-[2.5px] bg-gradient-to-r from-cyan-400 to-sky-400 shadow-[0_0_10px_rgba(34,211,238,0.85)]" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </header>

      {/* ==================== MAIN CONTENT (pb-28 prevents CraftAI overlap!) ==================== */}
      <main className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-7 pt-4 pb-28 space-y-4">
        {/* LIVE 75-DISTRICT CRAFT STORIES STRIP (AUTO-POPULATED FROM LIVE MONGODB PHOTOS) */}
        <section className="flex items-center gap-3 sm:gap-4 overflow-x-auto no-scrollbar py-1">
          <button
            type="button"
            onClick={() => (districtStoryItems[0] || districts[0]) && setActiveStory(districtStoryItems[0] || districts[0])}
            className="shrink-0 flex items-center gap-2 px-3.5 py-2 rounded-full text-[13px] font-semibold text-slate-100 bg-[#0f2038]/90 border border-amber-400/45 shadow-[0_0_16px_rgba(52,203,230,0.12)] hover:border-cyan-400/70 transition"
          >
            <span className="w-6 h-6 rounded-md bg-cyan-400/15 border border-cyan-400/45 flex items-center justify-center text-cyan-300">
              <Play className="w-3.5 h-3.5 fill-cyan-300" />
            </span>
            <span className="whitespace-nowrap">{t.storiesPill}</span>
          </button>

          <div className="flex items-center gap-3.5 sm:gap-4">
            {districtStoryItems.slice(0, 12).map((d, idx) => {
              const hasGi = (Array.isArray(d.gi_tags) && d.gi_tags.length > 0) || Boolean(d.gi_tag);
              const showStoryImg = Boolean(d._coverImage) && !failedStoryIds.has(d.district_id);
              const storyLabel = lang === "hi" && d.name_hi ? d.name_hi : d.name_en || d.name || d.district_id;
              const ringClass = showStoryImg
                ? idx % 2 === 0
                  ? "from-cyan-400 via-sky-500 to-amber-400 shadow-[0_0_14px_rgba(34,211,238,0.28)]"
                  : "from-amber-400 via-orange-500 to-cyan-400 shadow-[0_0_14px_rgba(245,185,66,0.24)]"
                : idx % 3 === 0
                ? "from-cyan-400 to-sky-600"
                : idx % 3 === 1
                ? "from-amber-400 to-orange-600"
                : "from-slate-400 to-slate-600";
              return (
                <button
                  key={d.district_id}
                  type="button"
                  onClick={() => setActiveStory(d)}
                  className="group flex flex-col items-center gap-1.5 shrink-0"
                >
                  <div className={`relative p-[2.5px] rounded-full bg-gradient-to-br ${ringClass} group-hover:scale-105 transition`}>
                    <div className="w-[54px] h-[54px] sm:w-[58px] sm:h-[58px] rounded-full bg-[#0b162a] border-2 border-[#081022] overflow-hidden flex flex-col items-center justify-center text-center">
                      {showStoryImg ? (
                        <img
                          src={d._coverImage}
                          alt={storyLabel}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedStoryIds((prev) => {
                              const next = new Set(prev);
                              next.add(d.district_id);
                              return next;
                            })
                          }
                          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                        />
                      ) : (
                        <div className="flex flex-col items-center justify-center px-1">
                          <span className="text-[10px] font-extrabold text-cyan-300 leading-none">
                            {d.district_id.replace("UP-", "")}
                          </span>
                          <span className="text-[8.5px] text-amber-300/90 mt-0.5 truncate max-w-[44px]">
                            {hasGi ? "GI" : "ODOP"}
                          </span>
                        </div>
                      )}
                    </div>
                    {showStoryImg && (
                      <span
                        className={`absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-[1px] rounded-full text-[8px] font-extrabold tracking-wide border shadow ${
                          hasGi
                            ? "bg-[#071426] border-amber-400/70 text-amber-300"
                            : "bg-[#071426] border-cyan-400/70 text-cyan-300"
                        }`}
                      >
                        {hasGi ? "GI" : "LIVE"}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] font-medium text-slate-300 group-hover:text-cyan-300 max-w-[68px] truncate">
                    {storyLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* HERO BENTO GRID (Compact height so product cards stay visible above the fold on laptops) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
          {/* Left Mega Banner */}
          <div className="lg:col-span-9 rounded-2xl relative overflow-hidden min-h-[188px] sm:min-h-[205px] flex items-center bg-[#091529] border border-sky-400/35 shadow-[0_0_28px_rgba(14,165,233,0.16)]">
            {/* Right-Side ODOP Craft Showcase Visual (Banarasi Silk + Kanpur Leather + Moradabad Brass) */}
            <img
              src="/images/odop-hero-showcase.webp"
              alt="ODOP Heritage Crafts Showcase"
              className="hidden md:block absolute right-0 top-0 h-full w-[56%] object-cover object-right pointer-events-none select-none"
            />
            {/* Tight Dark-Left Gradient Blend so the Banarasi Saree stays 100% sharp & bright */}
            <div className="hidden md:block absolute inset-0 bg-gradient-to-r from-[#091529] from-32% via-[#091529]/70 via-40% to-transparent to-48% pointer-events-none" />

            <div className="relative z-10 p-4 sm:p-5 lg:px-6 lg:py-4 max-w-[460px]">
              <h1 className="font-extrabold text-[22px] sm:text-[26px] xl:text-[31px] leading-[1.08] tracking-tight">
                <span className="text-[#f4b63f]">{t.heroGold}</span>{" "}
                <span className="text-[#34cbe6]">{t.heroCyan}</span>
              </h1>
              <ul className="mt-2.5 space-y-1 text-[13px] sm:text-[13.5px] text-slate-200 font-medium">
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-300 shrink-0" />
                  <span>{t.b1}</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-300 shrink-0" />
                  <span>{t.b2}</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 shrink-0" />
                  <span>{t.b3}</span>
                </li>
              </ul>
              <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setGiOnly(true);
                    productsSectionRef.current?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="px-4 py-2 rounded-xl bg-gradient-to-b from-[#f5b942] to-[#df9521] text-[#0b1120] font-bold text-[12.5px] inline-flex items-center gap-1.5 shadow-[0_4px_14px_rgba(245,185,66,0.3)] hover:brightness-105 transition"
                >
                  <span>{t.shopGi}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate && onNavigate("map")}
                  className="px-4 py-2 rounded-xl bg-gradient-to-b from-[#43d7f0] to-[#1fb8d6] text-[#081322] font-bold text-[12.5px] shadow-[0_4px_14px_rgba(52,203,230,0.3)] hover:brightness-105 transition"
                >
                  {t.explore75}
                </button>
              </div>
            </div>
          </div>

          {/* Right Stacked Bento Column */}
          <div className="lg:col-span-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
            {/* Verify QR Passport Card */}
            <div className="rounded-2xl p-3.5 bg-gradient-to-br from-[#102036] via-[#102b3e] to-[#113544] border border-sky-400/30 flex items-center justify-between min-h-[96px]">
              <div className="max-w-[68%]">
                <h2 className="font-bold text-[14px] leading-snug text-white">{t.qrCardTitle}</h2>
                <button
                  type="button"
                  onClick={() => setQrModalOpen(true)}
                  className="mt-2 px-3 py-1 rounded-lg text-[11.5px] font-semibold text-cyan-200 bg-slate-900/65 border border-cyan-400/40 hover:bg-cyan-500/20 transition"
                >
                  {t.qrCardBtn}
                </button>
              </div>
              <div className="w-12 h-12 rounded-xl bg-cyan-400/15 border border-cyan-300/40 flex items-center justify-center shadow-[0_0_20px_rgba(34,211,238,0.3)] shrink-0">
                <QrCode className="w-7 h-7 text-cyan-300" />
              </div>
            </div>

            {/* Live Artisan Highlights Card */}
            <div className="rounded-2xl p-3.5 bg-gradient-to-br from-[#111c30] to-[#152236] border border-slate-700/70 flex items-center justify-between gap-2 min-h-[96px]">
              <div className="min-w-0">
                <h2 className="font-bold text-[14px] leading-snug text-white">{t.dealsTitle}</h2>
                <p className="mt-0.5 text-[11px] text-slate-300">{t.dealsSub}</p>
                <button
                  type="button"
                  onClick={() => setBulkModalOpen(true)}
                  className="mt-1.5 text-[11px] font-semibold text-amber-300 hover:text-amber-200 inline-flex items-center gap-1"
                >
                  <span>B2B Fair Bulk Order</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {products.slice(0, 2).map((p) => {
                  const thumb = safeImageUrl(p.image_urls?.[0]);
                  return (
                    <button
                      key={p.product_id}
                      type="button"
                      onClick={() => setQuickViewProduct(p)}
                      className="w-[52px] h-[64px] rounded-lg overflow-hidden bg-slate-900 border border-slate-600/60 hover:border-cyan-400 transition flex items-center justify-center"
                    >
                      {thumb ? (
                        <img src={thumb} alt={p.title_en} className="w-full h-full object-cover" />
                      ) : (
                        <Award className="w-5 h-5 text-amber-400" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* FILTER BAR & LIVE COUNTDOWN */}
        <section ref={productsSectionRef} className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar max-w-full pb-0.5">
            {/* District Select (All 75 Live Districts) */}
            <div className="relative shrink-0">
              <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={districtFilter}
                onChange={(e) => setDistrictFilter(e.target.value)}
                className="pl-8 pr-7 py-1.5 rounded-full text-[12.5px] font-medium bg-[#121c2e] border border-slate-700 text-slate-200 appearance-none cursor-pointer focus:outline-none focus:border-cyan-400"
              >
                <option value="all">All Districts ({districts.length || 75})</option>
                {districts.map((d) => (
                  <option key={d.district_id} value={d.district_id}>
                    {lang === "hi" && d.name_hi ? d.name_hi : d.name_en || d.name} ({d.district_id})
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* Sort Select */}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="px-3.5 py-1.5 rounded-full text-[12.5px] font-medium bg-[#121c2e] border border-slate-700 text-slate-200 cursor-pointer focus:outline-none focus:border-cyan-400 shrink-0"
            >
              <option value="popular">Sort: Latest Live</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>

            {/* Price Select */}
            <div className="relative shrink-0">
              <IndianRupee className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={priceRange}
                onChange={(e) => setPriceRange(e.target.value)}
                className="pl-7 pr-6 py-1.5 rounded-full text-[12.5px] font-medium bg-[#121c2e] border border-slate-700 text-slate-200 appearance-none cursor-pointer focus:outline-none"
              >
                <option value="any">Price: Any</option>
                <option value="under-2500">Under ₹2,500</option>
                <option value="2500-6000">₹2,500 – ₹6,000</option>
                <option value="above-6000">Above ₹6,000</option>
              </select>
            </div>

            {/* GI Verified Only */}
            <button
              type="button"
              onClick={() => setGiOnly((v) => !v)}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[12.5px] font-semibold border transition ${
                giOnly
                  ? "bg-emerald-500/20 border-emerald-400/70 text-emerald-200 shadow-[0_0_12px_rgba(16,185,129,0.2)]"
                  : "bg-[#121c2e] border-slate-700 text-slate-300"
              }`}
            >
              <BadgeCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>GI Verified Only</span>
            </button>

            {/* Focus Districts Toggle */}
            <button
              type="button"
              onClick={() => setFocusOnly((v) => !v)}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[12.5px] font-medium border transition ${
                focusOnly
                  ? "bg-amber-500/20 border-amber-400/70 text-amber-200"
                  : "bg-[#121c2e] border-slate-700 text-slate-300"
              }`}
            >
              <Compass className="w-3.5 h-3.5 text-amber-400" />
              <span>Low-Export Focus</span>
            </button>

            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetFilters}
                className="shrink-0 px-3 py-1.5 rounded-full text-[12px] font-semibold text-cyan-300 bg-cyan-500/10 border border-cyan-400/35 hover:bg-cyan-500/20"
              >
                Reset
              </button>
            )}
          </div>

          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[12.5px] font-semibold text-emerald-200 bg-emerald-500/15 border border-emerald-400/55 shrink-0">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Live MongoDB Catalog</span>
            <span className="text-emerald-400/60">•</span>
            <Clock className="w-3.5 h-3.5 text-emerald-300" />
            <span className="font-mono font-bold text-white">{formattedTimer}</span>
          </div>
        </section>

        {/* ==================== LIVE PRODUCT GRID (2-Col Mobile → 5-Col Desktop) ==================== */}
        <section>
          {loadingProducts ? (
            <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className="rounded-2xl bg-[#131f33]/80 border border-slate-800 h-72 animate-pulse"
                />
              ))}
            </div>
          ) : productsError ? (
            <div className="rounded-2xl bg-rose-500/10 border border-rose-500/35 p-6 text-center space-y-2">
              <AlertCircle className="w-8 h-8 text-rose-400 mx-auto" />
              <div className="font-semibold text-white">{productsError}</div>
              <button
                type="button"
                onClick={fetchLiveProducts}
                className="px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Retry Live Fetch
              </button>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="rounded-2xl bg-slate-900/60 border border-slate-800 p-10 text-center space-y-2">
              <SearchX className="w-10 h-10 text-slate-500 mx-auto" />
              <h3 className="text-base font-bold text-white">No live ODOP products found</h3>
              <p className="text-xs text-slate-400">
                Try clearing filters, or add products from the Artisan Seller Studio.
              </p>
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-2 px-4 py-2 rounded-xl bg-cyan-400 text-slate-950 text-xs font-bold"
                >
                  Show All Live Crafts
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-4">
              {filteredProducts.map((p) => {
                const imgUrl = safeImageUrl(p.image_urls?.[0]);
                const wished = wishlistIds.includes(p.product_id);
                const title = lang === "hi" && p.title_hi ? p.title_hi : p.title_en;
                return (
                  <article
                    key={p.product_id}
                    className="rounded-2xl overflow-hidden flex flex-col bg-gradient-to-b from-[#131f33] to-[#0e1829] border border-slate-700/60 hover:border-cyan-400/55 hover:-translate-y-1 transition-all duration-200 shadow-lg"
                  >
                    {/* Image Box */}
                    <div
                      onClick={() => setQuickViewProduct(p)}
                      className="relative aspect-[16/10] bg-[#0a1324] overflow-hidden cursor-pointer group flex items-center justify-center"
                    >
                      {imgUrl ? (
                        <img
                          src={imgUrl}
                          alt={title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="flex flex-col items-center gap-1 text-slate-500">
                          <Sparkles className="w-7 h-7 text-cyan-400/50" />
                          <span className="text-[10px]">{p.district_id}</span>
                        </div>
                      )}

                      {p.gi_tag_name && (
                        <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#0c3144]/85 text-cyan-200 border border-cyan-400/50 backdrop-blur">
                          <Award className="w-3 h-3 text-amber-400" />
                          GI Craft
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleWishlist(p.product_id);
                        }}
                        className="absolute top-2 right-2 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#0b1528]/80 border border-slate-500/40 flex items-center justify-center hover:border-rose-400 transition"
                      >
                        <Heart
                          className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${
                            wished ? "text-rose-400 fill-rose-400" : "text-slate-200"
                          }`}
                        />
                      </button>

                      <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-[#0a1222]/85 border border-slate-600/50 text-[10px] font-bold text-cyan-200">
                        {p.district_id}
                      </span>
                    </div>

                    {/* Card Details */}
                    <div className="p-2.5 sm:p-3.5 flex flex-col flex-1 justify-between">
                      <div onClick={() => setQuickViewProduct(p)} className="cursor-pointer">
                        {/* ✓ GI Verified + Artisan Name */}
                        <div className="flex items-center justify-between gap-1.5 mb-1.5">
                          <span className="inline-flex items-center gap-1 px-1.5 py-[2px] rounded-md bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-[10px] font-semibold shrink-0">
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                            <span>{p.gi_tag_name ? "GI Verified" : "ODOP Direct"}</span>
                          </span>
                          <span
                            className="text-[10px] text-cyan-300/90 truncate font-medium"
                            title={p.artisan_name}
                          >
                            {p.artisan_name}
                          </span>
                        </div>

                        <h3 className="font-bold text-[13.5px] sm:text-[15px] text-white leading-snug hover:text-cyan-300 truncate">
                          {title}
                        </h3>
                        <p className="text-[10.5px] sm:text-[11.5px] text-slate-400 mt-0.5 truncate">
                          {p.craft_category} • Min Qty {p.min_order_qty || 1}
                        </p>

                        <div className="flex items-baseline gap-1.5 mt-2">
                          <span className="font-extrabold text-[15px] sm:text-[17px] text-[#f4b63f]">
                            {formatInr(p.unit_price_inr)}
                          </span>
                          <span className="text-[10px] text-emerald-300 font-semibold">0% Middlemen</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-2 mt-3">
                        <button
                          type="button"
                          onClick={() => addToCart(p)}
                          className="py-1.5 sm:py-2 px-2 rounded-lg text-[11.5px] sm:text-[12px] font-semibold bg-[#0c1d32] border border-sky-400/45 text-sky-300 hover:bg-sky-500/20 inline-flex items-center justify-center gap-1.5 transition"
                        >
                          <ShoppingCart className="w-3.5 h-3.5" />
                          <span>Add to Cart</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            addToCart(p);
                            setCartOpen(true);
                          }}
                          className="py-1.5 sm:py-2 px-2 rounded-lg text-[11.5px] sm:text-[12px] font-bold bg-gradient-to-b from-[#f5b942] to-[#df9521] text-[#0b1120] hover:brightness-105 transition"
                        >
                          Buy Now
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* ==================== FLOATING CRAFTAI BUTTON (ZERO OVERLAP) ==================== */}
      <button
        type="button"
        onClick={() => setCraftAiOpen(true)}
        className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-[13px] font-semibold text-cyan-100 bg-[#0d2238]/95 border border-cyan-400/60 shadow-[0_8px_28px_rgba(0,0,0,0.6),0_0_24px_rgba(52,203,230,0.28)] hover:border-cyan-300 transition"
      >
        <Sparkles className="w-4 h-4 text-cyan-300" />
        <span>CraftAI</span>
        <span className="text-cyan-400/70">•</span>
        <span>{languages.length || 13} Lang</span>
      </button>

      {/* TOAST */}
      {toast && (
        <div className="fixed bottom-16 right-4 sm:right-5 z-50 px-4 py-2.5 rounded-xl bg-[#0d1c33]/95 border border-cyan-400/60 text-xs font-medium text-white shadow-2xl">
          {toast.text}
        </div>
      )}

      {/* LAZY-LOADED MODALS & DRAWERS (Code-split chunk for fast initial load) */}
      {(cartOpen ||
        ordersModalOpen ||
        profileModalOpen ||
        qrModalOpen ||
        Boolean(quickViewProduct) ||
        Boolean(activeStory) ||
        bulkModalOpen ||
        wishlistModalOpen ||
        craftAiOpen ||
        pendingPaymentIntents.length > 0 ||
        Boolean(activeInvoice)) && (
        <ErrorBoundary>
          <Suspense
            fallback={
              <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[120] px-4 py-2 rounded-full bg-[#0e1b31]/95 border border-cyan-400/40 text-xs text-cyan-200 shadow-2xl flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-400" />
                <span>Loading panel...</span>
              </div>
            }
          >
            <CustomerMarketplaceModals
            user={user}
            lang={lang}
            products={products}
            districts={districts}
            languages={languages}
            ORDER_STEPS={ORDER_STEPS}
            STEP_INDEX={STEP_INDEX}
            cartOpen={cartOpen}
            setCartOpen={setCartOpen}
            cartCount={cartCount}
            cartDetails={cartDetails}
            cartSubtotal={cartSubtotal}
            updateCartQty={updateCartQty}
            checkoutCity={checkoutCity}
            setCheckoutCity={setCheckoutCity}
            checkoutCountry={checkoutCountry}
            setCheckoutCountry={setCheckoutCountry}
            checkoutNotes={checkoutNotes}
            setCheckoutNotes={setCheckoutNotes}
            placingOrder={placingOrder}
            handleCheckoutAll={handleCheckoutAll}
            ordersModalOpen={ordersModalOpen}
            setOrdersModalOpen={setOrdersModalOpen}
            fetchLiveOrders={fetchLiveOrders}
            loadingOrders={loadingOrders}
            orders={orders}
            profileModalOpen={profileModalOpen}
            setProfileModalOpen={setProfileModalOpen}
            profileTab={profileTab}
            setProfileTab={setProfileTab}
            avatarPreview={avatarPreview}
            handleAvatarUpload={handleAvatarUpload}
            savedAddresses={savedAddresses}
            setSavedAddresses={setSavedAddresses}
            newAddrLabel={newAddrLabel}
            setNewAddrLabel={setNewAddrLabel}
            newAddrCity={newAddrCity}
            setNewAddrCity={setNewAddrCity}
            newAddrLine={newAddrLine}
            setNewAddrLine={setNewAddrLine}
            newAddrPin={newAddrPin}
            setNewAddrPin={setNewAddrPin}
            handleAddAddress={handleAddAddress}
            kycStatus={kycStatus}
            aadhaarInput={aadhaarInput}
            setAadhaarInput={setAadhaarInput}
            kycConsent={kycConsent}
            setKycConsent={setKycConsent}
            kycSubmitting={kycSubmitting}
            handleVerifyAadhaar={handleVerifyAadhaar}
            qrModalOpen={qrModalOpen}
            setQrModalOpen={setQrModalOpen}
            qrInput={qrInput}
            setQrInput={setQrInput}
            qrLoading={qrLoading}
            qrError={qrError}
            qrResult={qrResult}
            handleVerifyQr={handleVerifyQr}
            quickViewProduct={quickViewProduct}
            setQuickViewProduct={setQuickViewProduct}
            chatMsg={chatMsg}
            setChatMsg={setChatMsg}
            startingChat={startingChat}
            handleStartArtisanChat={handleStartArtisanChat}
            addToCart={addToCart}
            activeStory={activeStory}
            setActiveStory={setActiveStory}
            setDistrictFilter={setDistrictFilter}
            bulkModalOpen={bulkModalOpen}
            setBulkModalOpen={setBulkModalOpen}
            bulkDistrict={bulkDistrict}
            setBulkDistrict={setBulkDistrict}
            bulkCategory={bulkCategory}
            setBulkCategory={setBulkCategory}
            bulkQty={bulkQty}
            setBulkQty={setBulkQty}
            bulkMaxPrice={bulkMaxPrice}
            setBulkMaxPrice={setBulkMaxPrice}
            bulkDays={bulkDays}
            setBulkDays={setBulkDays}
            bulkPrioritizeLowExport={bulkPrioritizeLowExport}
            setBulkPrioritizeLowExport={setBulkPrioritizeLowExport}
            bulkSubmitting={bulkSubmitting}
            bulkResult={bulkResult}
            handleCreateBulkOrder={handleCreateBulkOrder}
            wishlistModalOpen={wishlistModalOpen}
            setWishlistModalOpen={setWishlistModalOpen}
            wishlistIds={wishlistIds}
            craftAiOpen={craftAiOpen}
            setCraftAiOpen={setCraftAiOpen}
            aiMessages={aiMessages}
            aiQuery={aiQuery}
            setAiQuery={setAiQuery}
            handleAskCraftAi={handleAskCraftAi}
            avatarBusy={avatarBusy}
            handleDeleteAvatar={handleDeleteAvatar}
            handleDeleteAddress={handleDeleteAddress}
            trackingByOrder={trackingByOrder}
            trackingLoadingId={trackingLoadingId}
            orderActionLoadingId={orderActionLoadingId}
            handleFetchOrderTracking={handleFetchOrderTracking}
            handleOrderAction={handleOrderAction}
            quickViewReviews={quickViewReviews}
            loadingReviews={loadingReviews}
            reviewRating={reviewRating}
            setReviewRating={setReviewRating}
            reviewComment={reviewComment}
            setReviewComment={setReviewComment}
            submittingReview={submittingReview}
            handleSubmitReview={handleSubmitReview}
            productsSectionRef={productsSectionRef}
            checkoutPaymentMode={checkoutPaymentMode}
            setCheckoutPaymentMode={setCheckoutPaymentMode}
            checkoutUpiVpa={checkoutUpiVpa}
            setCheckoutUpiVpa={setCheckoutUpiVpa}
            pendingPaymentIntents={pendingPaymentIntents}
            setPendingPaymentIntents={setPendingPaymentIntents}
            confirmingPayment={confirmingPayment}
            handleConfirmPendingPayments={handleConfirmPendingPayments}
            activeInvoice={activeInvoice}
            setActiveInvoice={setActiveInvoice}
            invoiceLoadingId={invoiceLoadingId}
            handleOpenInvoice={handleOpenInvoice}
            handleResumeOrderPayment={handleResumeOrderPayment}
            handleOpenBulkForProduct={handleOpenBulkForProduct}
            />
          </Suspense>
        </ErrorBoundary>
      )}
    </div>
  );
}
