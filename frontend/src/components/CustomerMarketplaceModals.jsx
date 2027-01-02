import React, { useEffect, useState } from "react";
import {
  Award,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  MessageSquare,
  Minus,
  PackageCheck,
  Plus,
  QrCode,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Trash2,
  User,
  X,
  BadgeCheck,
  Loader2,
  Star,
  Truck,
  RotateCcw,
  Ban,
  CreditCard,
  FileText,
  Printer,
  Smartphone,
  Wallet,
  Lock,
  Zap,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { formatInr, safeImageUrl } from "../utils/security";

export default function CustomerMarketplaceModals({
  user,
  lang,
  products,
  districts,
  languages,
  ORDER_STEPS,
  STEP_INDEX,
  cartOpen,
  setCartOpen,
  cartCount,
  cartDetails,
  cartSubtotal,
  updateCartQty,
  checkoutCity,
  setCheckoutCity,
  checkoutCountry,
  setCheckoutCountry,
  checkoutNotes,
  setCheckoutNotes,
  placingOrder,
  handleCheckoutAll,
  ordersModalOpen,
  setOrdersModalOpen,
  fetchLiveOrders,
  loadingOrders,
  orders,
  profileModalOpen,
  setProfileModalOpen,
  profileTab,
  setProfileTab,
  avatarPreview,
  handleAvatarUpload,
  savedAddresses,
  setSavedAddresses,
  newAddrLabel,
  setNewAddrLabel,
  newAddrCity,
  setNewAddrCity,
  newAddrLine,
  setNewAddrLine,
  newAddrPin,
  setNewAddrPin,
  handleAddAddress,
  kycStatus,
  aadhaarInput,
  setAadhaarInput,
  kycConsent,
  setKycConsent,
  kycSubmitting,
  handleVerifyAadhaar,
  qrModalOpen,
  setQrModalOpen,
  qrInput,
  setQrInput,
  qrLoading,
  qrError,
  qrResult,
  handleVerifyQr,
  quickViewProduct,
  setQuickViewProduct,
  chatMsg,
  setChatMsg,
  startingChat,
  handleStartArtisanChat,
  addToCart,
  activeStory,
  setActiveStory,
  setDistrictFilter,
  bulkModalOpen,
  setBulkModalOpen,
  bulkDistrict,
  setBulkDistrict,
  bulkCategory,
  setBulkCategory,
  bulkQty,
  setBulkQty,
  bulkMaxPrice,
  setBulkMaxPrice,
  bulkDays,
  setBulkDays,
  bulkPrioritizeLowExport,
  setBulkPrioritizeLowExport,
  bulkSubmitting,
  bulkResult,
  handleCreateBulkOrder,
  wishlistModalOpen,
  setWishlistModalOpen,
  wishlistIds,
  craftAiOpen,
  setCraftAiOpen,
  aiMessages,
  aiQuery,
  setAiQuery,
  handleAskCraftAi,
  avatarBusy,
  handleDeleteAvatar,
  handleDeleteAddress,
  trackingByOrder,
  trackingLoadingId,
  orderActionLoadingId,
  handleFetchOrderTracking,
  handleOrderAction,
  quickViewReviews,
  loadingReviews,
  reviewRating,
  setReviewRating,
  reviewComment,
  setReviewComment,
  submittingReview,
  handleSubmitReview,
  productsSectionRef,
  checkoutPaymentMode = "cod",
  setCheckoutPaymentMode,
  checkoutUpiVpa = "",
  setCheckoutUpiVpa,
  pendingPaymentIntents = [],
  setPendingPaymentIntents,
  confirmingPayment = false,
  handleConfirmPendingPayments,
  activeInvoice = null,
  setActiveInvoice,
  invoiceLoadingId = "",
  handleOpenInvoice,
  handleResumeOrderPayment,
  handleOpenBulkForProduct,
}) {
  const [actionBox, setActionBox] = useState(null); // { orderId, type: "cancel" | "return", reason: "" }
  const [pdpImageIdx, setPdpImageIdx] = useState(0);
  const [pdpImgError, setPdpImgError] = useState(false);
  const [pdpFailedThumbs, setPdpFailedThumbs] = useState(() => new Set());
  const [cartFailedThumbs, setCartFailedThumbs] = useState(() => new Set());
  const [pdpZoom, setPdpZoom] = useState(false);
  const [pdpQty, setPdpQty] = useState(1);
  const [pdpChatOpen, setPdpChatOpen] = useState(false);

  const activePdpProductId = quickViewProduct?.product_id || null;
  const activePdpMinQty = Math.max(1, Number(quickViewProduct?.min_order_qty || 1));

  useEffect(() => {
    if (activePdpProductId) {
      setPdpImageIdx(0);
      setPdpImgError(false);
      setPdpFailedThumbs(new Set());
      setPdpZoom(false);
      setPdpQty(activePdpMinQty);
      setPdpChatOpen(false);
    }
  }, [activePdpProductId, activePdpMinQty]);
  return (
    <>
      {/* ==================== CENTERED 2-COLUMN ODOP EXPRESS CHECKOUT & CART MODAL ==================== */}
      {cartOpen && (() => {
        const estimatedGst = Math.round(cartSubtotal * 0.05);
        const estimatedTotal = Math.round(cartSubtotal * 1.05);
        return (
          <div
            onClick={() => setCartOpen(false)}
            className="fixed inset-0 z-50 bg-[#030814]/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-4xl max-h-[92vh] rounded-2xl sm:rounded-3xl bg-[#071122] border border-cyan-400/40 shadow-[0_0_55px_rgba(34,211,238,0.18)] flex flex-col overflow-hidden my-auto"
            >
              {/* Sticky Top Header */}
              <div className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 bg-[#0a162b]/95 border-b border-slate-800/90">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center text-cyan-300 shrink-0">
                    <ShoppingCart className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-extrabold text-base sm:text-lg text-white truncate">
                      Your ODOP Cart &amp; Express Checkout ({cartCount})
                    </h2>
                    <div className="flex items-center gap-1.5 text-[10.5px] text-emerald-300">
                      <Lock className="w-3 h-3 shrink-0" />
                      <span className="truncate">UP Govt Escrow Protected • 0% Middleman Commission</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCartOpen(false)}
                  aria-label="Close cart"
                  className="shrink-0 p-1.5 rounded-full bg-slate-900/90 border border-slate-700 hover:border-cyan-400/60 text-slate-300 hover:text-white transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Scrollable 2-Column Body */}
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  {/* LEFT COLUMN: CART ITEMS & HERITAGE TRUST (7 cols) */}
                  <div className="lg:col-span-7 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                        Selected Heritage Crafts ({cartDetails.length})
                      </h3>
                      {cartDetails.length > 0 && (
                        <span className="text-[11px] text-cyan-300 font-semibold">
                          Direct from UP Artisans
                        </span>
                      )}
                    </div>

                    {cartDetails.length === 0 ? (
                      <div className="rounded-2xl bg-[#0a162b]/90 border border-slate-800 p-8 text-center space-y-2.5">
                        <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 border border-cyan-400/30 flex items-center justify-center text-cyan-300 mx-auto">
                          <ShoppingCart className="w-6 h-6" />
                        </div>
                        <div className="text-sm font-bold text-white">Your ODOP cart is empty</div>
                        <p className="text-xs text-slate-400">
                          Explore authentic GI-verified crafts across 75 Uttar Pradesh districts.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {cartDetails.map((item) => {
                          const itemImg = safeImageUrl(item.product.image_urls?.[0]);
                          const showThumb = Boolean(itemImg) && !cartFailedThumbs.has(item.product_id);
                          const itemTitle =
                            lang === "hi" && item.product.title_hi
                              ? item.product.title_hi
                              : item.product.title_en;
                          const itemLineTotal = Number(item.product.unit_price_inr || 0) * item.qty;
                          return (
                            <div
                              key={item.product_id}
                              className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-[#0a162b]/95 border border-slate-800 hover:border-cyan-400/35 transition"
                            >
                              {/* Product Thumbnail */}
                              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-[#060f1f] border border-slate-800 overflow-hidden shrink-0 flex items-center justify-center">
                                {showThumb ? (
                                  <img
                                    src={itemImg}
                                    alt={itemTitle}
                                    referrerPolicy="no-referrer"
                                    onError={() =>
                                      setCartFailedThumbs((prev) => {
                                        const next = new Set(prev);
                                        next.add(item.product_id);
                                        return next;
                                      })
                                    }
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <Sparkles className="w-6 h-6 text-cyan-400/40" />
                                )}
                              </div>

                              {/* Item Info */}
                              <div className="flex-1 min-w-0 space-y-1">
                                <div className="text-xs sm:text-sm font-bold text-white truncate">
                                  {itemTitle}
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                                  <span className="text-cyan-300/90 font-medium truncate max-w-[160px]">
                                    {item.product.artisan_name}
                                  </span>
                                  {item.product.district_id && (
                                    <>
                                      <span className="text-slate-600">•</span>
                                      <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10px] text-slate-300">
                                        {item.product.district_id}
                                      </span>
                                    </>
                                  )}
                                  {item.product.gi_tag_name && (
                                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/35 text-[9.5px] font-bold text-emerald-300">
                                      GI
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 pt-0.5">
                                  <span className="text-xs sm:text-sm font-extrabold text-[#f5b942]">
                                    {formatInr(itemLineTotal)}
                                  </span>
                                  <span className="text-[10.5px] text-slate-400">
                                    ({formatInr(item.product.unit_price_inr)} × {item.qty})
                                  </span>
                                </div>
                              </div>

                              {/* Quantity Stepper & Remove */}
                              <div className="flex flex-col items-end gap-2 shrink-0">
                                <div className="inline-flex items-center rounded-xl bg-[#071122] border border-slate-700 overflow-hidden">
                                  <button
                                    type="button"
                                    onClick={() => updateCartQty(item.product_id, -1)}
                                    aria-label="Decrease quantity"
                                    className="px-2 py-1.5 text-slate-300 hover:bg-slate-800 hover:text-white transition"
                                  >
                                    <Minus className="w-3 h-3" />
                                  </button>
                                  <span className="px-2.5 py-1 text-xs font-extrabold text-white min-w-[26px] text-center">
                                    {item.qty}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => updateCartQty(item.product_id, 1)}
                                    aria-label="Increase quantity"
                                    className="px-2 py-1.5 text-slate-300 hover:bg-slate-800 hover:text-white transition"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => updateCartQty(item.product_id, -item.qty)}
                                  className="text-[10.5px] text-slate-400 hover:text-rose-400 inline-flex items-center gap-1 transition"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>Remove</span>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* UP Govt Escrow & Provenance Assurance Strip */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                      <div className="p-3 rounded-xl bg-[#0a162b]/80 border border-slate-800/90 flex items-start gap-2">
                        <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        <div>
                          <div className="text-[11px] font-bold text-white">UP Govt Escrow</div>
                          <div className="text-[10px] text-slate-400">0% commission DBT payout</div>
                        </div>
                      </div>
                      <div className="p-3 rounded-xl bg-[#0a162b]/80 border border-slate-800/90 flex items-start gap-2">
                        <FileText className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                        <div>
                          <div className="text-[11px] font-bold text-white">5% GI GST Invoice</div>
                          <div className="text-[10px] text-slate-400">Server-verified tax receipt</div>
                        </div>
                      </div>
                      <div className="p-3 rounded-xl bg-[#0a162b]/80 border border-slate-800/90 flex items-start gap-2">
                        <QrCode className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                        <div>
                          <div className="text-[11px] font-bold text-white">QR Passport</div>
                          <div className="text-[10px] text-slate-400">SHA-256 origin certificate</div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* RIGHT COLUMN: GLOWING CYAN DELIVERY & PAYMENT PANEL (5 cols) */}
                  <div className="lg:col-span-5">
                    <form
                      onSubmit={handleCheckoutAll}
                      className="rounded-2xl bg-[#0a162b]/95 border border-cyan-400/50 shadow-[0_0_30px_rgba(34,211,238,0.14)] p-4 sm:p-5 space-y-3.5"
                    >
                      <div className="flex items-center justify-between pb-2 border-b border-slate-800/90">
                        <span className="text-xs font-extrabold uppercase tracking-wider text-cyan-300">
                          Delivery &amp; Payment
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 font-bold">
                          Server-Verified GST
                        </span>
                      </div>

                      {/* Quick-Pick Saved Addresses */}
                      {Array.isArray(savedAddresses) && savedAddresses.length > 0 && (
                        <div className="space-y-1">
                          <div className="text-[10.5px] text-slate-400 font-medium">Saved Addresses</div>
                          <div className="flex flex-wrap gap-1.5">
                            {savedAddresses.slice(0, 3).map((addr, aIdx) => (
                              <button
                                key={addr.address_id || aIdx}
                                type="button"
                                onClick={() => {
                                  if (addr.city) setCheckoutCity(addr.city);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-[#071122] border border-slate-700 hover:border-cyan-400/60 text-[10.5px] text-slate-200 hover:text-cyan-300 transition"
                              >
                                {addr.label || "Saved"}: {addr.city}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Shipping Inputs */}
                      <div className="space-y-2">
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            required
                            maxLength={80}
                            value={checkoutCity}
                            onChange={(e) => setCheckoutCity(e.target.value)}
                            placeholder="Shipping City"
                            className="px-3 py-2 rounded-xl bg-[#071122] border border-slate-700 focus:border-cyan-400/70 focus:outline-none text-xs text-white"
                          />
                          <input
                            type="text"
                            required
                            maxLength={60}
                            value={checkoutCountry}
                            onChange={(e) => setCheckoutCountry(e.target.value)}
                            placeholder="Country"
                            className="px-3 py-2 rounded-xl bg-[#071122] border border-slate-700 focus:border-cyan-400/70 focus:outline-none text-xs text-white"
                          />
                        </div>
                        <input
                          type="text"
                          maxLength={300}
                          value={checkoutNotes}
                          onChange={(e) => setCheckoutNotes(e.target.value)}
                          placeholder="Delivery instructions (optional)"
                          className="w-full px-3 py-2 rounded-xl bg-[#071122] border border-slate-700 focus:border-cyan-400/70 focus:outline-none text-xs text-white"
                        />
                      </div>

                      {/* Payment Mode Selector: COD + Google Pay / UPI (Test) + Razorpay (Test) */}
                      <div className="space-y-2 pt-0.5">
                        <div className="flex items-center justify-between text-[11px] text-slate-300 font-semibold">
                          <span>Payment Method</span>
                          <span className="text-[10px] text-cyan-300">Encrypted Checkout</span>
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          {[
                            { id: "cod", label: "COD", sub: "Pay on Delivery", Icon: Wallet },
                            { id: "gpay_upi_test", label: "GPay / UPI", sub: "Test Mode", Icon: Smartphone },
                            { id: "razorpay_test", label: "Razorpay", sub: "Test Mode", Icon: CreditCard },
                          ].map(({ id, label, sub, Icon }) => {
                            const active = checkoutPaymentMode === id;
                            return (
                              <button
                                key={id}
                                type="button"
                                onClick={() => setCheckoutPaymentMode && setCheckoutPaymentMode(id)}
                                className={`p-2 rounded-xl border text-left transition ${
                                  active
                                    ? "bg-cyan-500/20 border-cyan-400 text-white shadow-[0_0_14px_rgba(34,211,238,0.2)]"
                                    : "bg-[#071122] border-slate-700/80 text-slate-300 hover:border-slate-500"
                                }`}
                              >
                                <Icon className={`w-3.5 h-3.5 mb-1 ${active ? "text-cyan-300" : "text-slate-400"}`} />
                                <div className="text-[11px] font-bold leading-tight">{label}</div>
                                <div className="text-[9.5px] text-slate-400 leading-tight">{sub}</div>
                              </button>
                            );
                          })}
                        </div>
                        {checkoutPaymentMode === "gpay_upi_test" && (
                          <input
                            type="text"
                            maxLength={100}
                            value={checkoutUpiVpa}
                            onChange={(e) => setCheckoutUpiVpa && setCheckoutUpiVpa(e.target.value)}
                            placeholder="Google Pay / UPI ID (optional, e.g. name@okaxis)"
                            className="w-full px-3 py-2 rounded-xl bg-[#071122] border border-cyan-500/50 text-xs text-white font-mono"
                          />
                        )}
                      </div>

                      {/* Order Summary Box */}
                      <div className="p-3 rounded-xl bg-[#071122] border border-slate-800 space-y-1.5 text-xs">
                        <div className="flex justify-between text-slate-400">
                          <span>Craft Subtotal</span>
                          <span className="text-slate-200">{formatInr(cartSubtotal)}</span>
                        </div>
                        <div className="flex justify-between text-slate-400">
                          <span>Govt GI GST (5% Server)</span>
                          <span className="text-slate-200">{formatInr(estimatedGst)}</span>
                        </div>
                        <div className="flex justify-between text-sm font-extrabold text-white pt-1.5 border-t border-slate-800">
                          <span>Total Payable</span>
                          <span className="text-[#f5b942]">{formatInr(estimatedTotal)}</span>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={placingOrder || cartDetails.length === 0}
                        className="w-full py-3 rounded-xl bg-gradient-to-b from-[#f7c14d] to-[#e0931d] hover:from-[#fbbf24] hover:to-[#d97706] text-[#09111f] font-extrabold text-sm shadow-[0_0_22px_rgba(245,185,66,0.32)] disabled:opacity-50 transition"
                      >
                        {placingOrder
                          ? "Securing Server Order..."
                          : checkoutPaymentMode === "cod"
                          ? "Place COD Order (KYC Verified)"
                          : checkoutPaymentMode === "gpay_upi_test"
                          ? "Continue to Google Pay / UPI (Test)"
                          : "Continue to Razorpay (Test)"}
                      </button>
                    </form>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ==================== FLIPKART/AMAZON-STYLE LIVE ORDER TRACKING MODAL ==================== */}
      {ordersModalOpen && (
        <div
          onClick={() => setOrdersModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl bg-[#0d192e] border border-cyan-400/35 overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <PackageCheck className="w-5 h-5 text-emerald-400" />
                <h2 className="font-bold text-base text-white">My Orders &amp; Live Shipment Tracking</h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={fetchLiveOrders}
                  className="p-1.5 rounded-lg bg-slate-800 text-cyan-300 hover:bg-slate-700"
                >
                  <RefreshCw className={`w-4 h-4 ${loadingOrders ? "animate-spin" : ""}`} />
                </button>
                <button type="button" onClick={() => setOrdersModalOpen(false)} className="text-slate-400 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {loadingOrders ? (
                <p className="text-center text-sm text-slate-400 py-8">Loading live orders from MongoDB...</p>
              ) : orders.length === 0 ? (
                <p className="text-center text-sm text-slate-400 py-8">
                  No orders placed yet. Place an order to track every stage live!
                </p>
              ) : (
                orders.map((ord) => {
                  const currentStep = STEP_INDEX[ord.status] ?? 0;
                  return (
                    <div
                      key={ord.order_id}
                      className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold text-white">{ord.product_title}</div>
                          <div className="text-[11px] text-slate-400">
                            Order <span className="font-mono text-cyan-300">{ord.order_id}</span> • Artisan:{" "}
                            {ord.artisan_name} • Qty: {ord.quantity}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-sm font-extrabold text-amber-400">
                            {formatInr(ord.total_amount_inr)}
                          </div>
                          <div className="text-[10.5px] text-slate-400">
                            To: {ord.shipping_city}, {ord.shipping_country}
                          </div>
                        </div>
                      </div>

                      {/* Flipkart-Style 4-Stage Visual Progress Stepper */}
                      <div className="grid grid-cols-4 gap-2 pt-2">
                        {ORDER_STEPS.map((st, idx) => {
                          const done = idx <= currentStep;
                          return (
                            <div key={st.key} className="space-y-1">
                              <div className="flex items-center gap-1.5">
                                <div
                                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                                    done
                                      ? "bg-emerald-400 text-slate-950"
                                      : "bg-slate-800 text-slate-500 border border-slate-700"
                                  }`}
                                >
                                  {done ? <Check className="w-3 h-3 stroke-[3]" /> : idx + 1}
                                </div>
                                <div
                                  className={`h-1 flex-1 rounded-full ${
                                    idx < currentStep ? "bg-emerald-400" : "bg-slate-800"
                                  }`}
                                />
                              </div>
                              <div className={`text-[11px] font-semibold ${done ? "text-emerald-300" : "text-slate-500"}`}>
                                {st.label}
                              </div>
                              <div className="text-[9.5px] text-slate-400 hidden sm:block">{st.sub}</div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Live Tracking Details, Payment Status, GST Invoice & Cancel / Return Actions */}
                      <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[10.5px] text-slate-400 capitalize">
                            Status: <strong className="text-slate-200">{String(ord.status || "confirmed").replace(/_/g, " ")}</strong>
                          </span>
                          {ord.payment_status && (
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                ord.payment_status === "paid" || ord.payment_status === "simulated_test_paid"
                                  ? "bg-emerald-500/15 text-emerald-300 border-emerald-400/40"
                                  : ord.payment_status === "pending_on_delivery"
                                  ? "bg-amber-500/15 text-amber-300 border-amber-400/40"
                                  : "bg-slate-800 text-slate-300 border-slate-700"
                              }`}
                            >
                              {ord.payment_status === "simulated_test_paid"
                                ? "Test Paid"
                                : ord.payment_status === "pending_on_delivery"
                                ? "COD • Pay on Delivery"
                                : String(ord.payment_status).replace(/_/g, " ")}
                            </span>
                          )}
                          {(() => {
                            const rawEs = String(ord.escrow_status || ord.settlement_status || "").toLowerCase();
                            const isPaidOnline = ord.payment_status === "simulated_test_paid" || ord.payment_status === "paid";
                            const es = ["escrow_held", "eligible_for_payout", "settled", "refunded"].includes(rawEs)
                              ? rawEs
                              : isPaidOnline
                              ? "escrow_held"
                              : "";
                            if (!es) return null;
                            const badgeCls =
                              es === "refunded"
                                ? "bg-sky-500/15 text-sky-300 border-sky-400/40"
                                : es === "settled"
                                ? "bg-emerald-500/15 text-emerald-300 border-emerald-400/40"
                                : "bg-cyan-500/15 text-cyan-200 border-cyan-400/40";
                            const label =
                              es === "refunded"
                                ? `Refund Approved${ord.refund_ref ? ` • ${ord.refund_ref}` : ""}`
                                : es === "settled"
                                ? `0% Fee DBT Settled${ord.pfms_utr ? ` • ${ord.pfms_utr}` : ""}`
                                : es === "eligible_for_payout"
                                ? "Delivered • DBT Payout Ready"
                                : "Govt Escrow Protected";
                            return (
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${badgeCls}`}
                              >
                                <ShieldCheck className="w-3 h-3" />
                                {label}
                              </span>
                            );
                          })()}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {ord.payment_status === "pending_payment" &&
                            !["cancelled", "return_requested", "returned"].includes(ord.status) && (
                              <button
                                type="button"
                                onClick={() => handleResumeOrderPayment && handleResumeOrderPayment(ord)}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-[11px] font-bold hover:bg-emerald-500/30 transition"
                              >
                                <Lock className="w-3.5 h-3.5" />
                                <span>Complete Payment</span>
                              </button>
                            )}
                          <button
                            type="button"
                            onClick={() => handleOpenInvoice && handleOpenInvoice(ord.order_id)}
                            disabled={invoiceLoadingId === ord.order_id}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/40 text-amber-200 text-[11px] font-semibold hover:bg-amber-500/25 transition"
                          >
                            {invoiceLoadingId === ord.order_id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <FileText className="w-3.5 h-3.5" />
                            )}
                            <span>GST Invoice</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleFetchOrderTracking(ord.order_id)}
                            disabled={trackingLoadingId === ord.order_id}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-400/40 text-cyan-200 text-[11px] font-semibold hover:bg-cyan-500/25 transition"
                          >
                            {trackingLoadingId === ord.order_id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Truck className="w-3.5 h-3.5" />
                            )}
                            <span>{trackingByOrder?.[ord.order_id] ? "Hide Live Tracking" : "Live Tracking & Actions"}</span>
                          </button>
                        </div>
                      </div>

                      {trackingByOrder?.[ord.order_id] && (() => {
                        const trk = trackingByOrder[ord.order_id];
                        const isBoxOpen = actionBox?.orderId === ord.order_id;
                        return (
                          <div className="mt-2 p-3 rounded-xl bg-slate-950/85 border border-cyan-500/25 space-y-2.5 text-xs">
                            <div className="flex flex-wrap items-center gap-2 justify-between">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                    trk.packing_seal_verified
                                      ? "bg-emerald-500/15 text-emerald-300 border-emerald-400/40"
                                      : "bg-slate-800 text-slate-400 border-slate-700"
                                  }`}
                                >
                                  <ShieldCheck className="w-3 h-3" />
                                  {trk.packing_seal_verified
                                    ? `Seal Verified${trk.packing_seal_code ? `: ${trk.packing_seal_code}` : ""}`
                                    : "Awaiting Artisan Packing Seal"}
                                </span>
                                {trk.courier_awb && (
                                  <span className="text-[10.5px] font-mono text-sky-300">
                                    AWB: {trk.courier_awb}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5">
                                {trk.can_cancel && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setActionBox({ orderId: ord.order_id, type: "cancel", reason: "" })
                                    }
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-500/15 border border-rose-400/40 text-rose-300 text-[10.5px] font-semibold hover:bg-rose-500/25"
                                  >
                                    <Ban className="w-3 h-3" /> Cancel Order
                                  </button>
                                )}
                                {trk.can_return && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setActionBox({ orderId: ord.order_id, type: "return", reason: "" })
                                    }
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/15 border border-amber-400/40 text-amber-300 text-[10.5px] font-semibold hover:bg-amber-500/25"
                                  >
                                    <RotateCcw className="w-3 h-3" /> Request Return
                                  </button>
                                )}
                              </div>
                            </div>

                            {Array.isArray(trk.timeline) && trk.timeline.length > 0 && (
                              <div className="space-y-1 pt-1 border-t border-slate-800">
                                {trk.timeline.map((step, sIdx) => (
                                  <div key={step.key || sIdx} className="flex items-center justify-between text-[11px]">
                                    <span className={step.completed ? "text-emerald-300 font-medium" : "text-slate-500"}>
                                      {step.completed ? "✓ " : "○ "}
                                      {step.label}
                                    </span>
                                    {step.timestamp && (
                                      <span className="text-[10px] text-slate-400 font-mono">
                                        {String(step.timestamp).slice(0, 16).replace("T", " ")}
                                      </span>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}

                            {isBoxOpen && (
                              <form
                                onSubmit={async (e) => {
                                  e.preventDefault();
                                  const ok = await handleOrderAction(ord.order_id, actionBox.type, actionBox.reason);
                                  if (ok) setActionBox(null);
                                }}
                                className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-800"
                              >
                                <input
                                  type="text"
                                  required
                                  maxLength={300}
                                  value={actionBox.reason}
                                  onChange={(e) => setActionBox((prev) => ({ ...prev, reason: e.target.value }))}
                                  placeholder={
                                    actionBox.type === "cancel"
                                      ? "Reason for cancellation (min 5 chars)..."
                                      : "Reason for return request (min 5 chars)..."
                                  }
                                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                                />
                                <div className="flex gap-1.5">
                                  <button
                                    type="submit"
                                    disabled={orderActionLoadingId === ord.order_id}
                                    className="px-3 py-1.5 rounded-lg bg-rose-500 text-white text-[11px] font-bold disabled:opacity-50"
                                  >
                                    {orderActionLoadingId === ord.order_id ? "Saving..." : "Confirm"}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setActionBox(null)}
                                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-[11px]"
                                  >
                                    Close
                                  </button>
                                </div>
                              </form>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== PROFILE SETTINGS, PHOTO UPLOAD, ADDRESSES & AADHAAR KYC ==================== */}
      {profileModalOpen && user && (
        <div
          onClick={() => setProfileModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-[#0d192e] border border-cyan-400/35 overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
              <h2 className="font-bold text-base text-white">Account &amp; Profile Settings</h2>
              <button type="button" onClick={() => setProfileModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex border-b border-slate-800 px-5 gap-4 text-xs font-semibold">
              {[
                { id: "settings", label: "Profile & Photo" },
                { id: "addresses", label: "Saved Addresses" },
                { id: "kyc", label: "Aadhaar KYC Vault" },
              ].map((tb) => (
                <button
                  key={tb.id}
                  type="button"
                  onClick={() => setProfileTab(tb.id)}
                  className={`py-3 border-b-2 transition ${
                    profileTab === tb.id
                      ? "border-cyan-400 text-cyan-300"
                      : "border-transparent text-slate-400 hover:text-white"
                  }`}
                >
                  {tb.label}
                </button>
              ))}
            </div>

            <div className="p-5 space-y-4">
              {profileTab === "settings" && (
                <div className="space-y-4">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-full overflow-hidden bg-slate-800 border-2 border-cyan-400/60 flex items-center justify-center shrink-0">
                      {avatarPreview ? (
                        <img src={avatarPreview} alt="Avatar" className="w-full h-full object-cover" />
                      ) : (
                        <User className="w-7 h-7 text-cyan-300" />
                      )}
                    </div>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/45 text-cyan-200 text-xs font-semibold cursor-pointer hover:bg-cyan-500/30">
                          <Camera className="w-3.5 h-3.5" />
                          <span>{avatarBusy ? "Uploading..." : "Upload Profile Photo"}</span>
                          <input type="file" disabled={avatarBusy} accept="image/png,image/jpeg,image/webp" onChange={handleAvatarUpload} className="hidden" />
                        </label>
                        {avatarPreview && (
                          <button
                            type="button"
                            disabled={avatarBusy}
                            onClick={handleDeleteAvatar}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/15 border border-rose-400/40 text-rose-300 text-xs font-semibold hover:bg-rose-500/25 disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Remove
                          </button>
                        )}
                      </div>
                      <p className="text-[10.5px] text-slate-400">Synced to MongoDB via POST /api/customer/avatar (EXIF-stripped WebP)</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="text-slate-400">Full Name</div>
                      <div className="font-bold text-white mt-0.5">{user.full_name}</div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="text-slate-400">Email</div>
                      <div className="font-bold text-white mt-0.5 truncate">{user.email}</div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="text-slate-400">Phone</div>
                      <div className="font-bold text-white mt-0.5">{user.phone || "Not provided"}</div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="text-slate-400">Role</div>
                      <div className="font-bold text-cyan-300 uppercase mt-0.5">{user.role}</div>
                    </div>
                  </div>
                </div>
              )}

              {profileTab === "addresses" && (
                <div className="space-y-3">
                  <form onSubmit={handleAddAddress} className="space-y-2 p-3 rounded-xl bg-slate-900/80 border border-slate-800">
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        maxLength={30}
                        value={newAddrLabel}
                        onChange={(e) => setNewAddrLabel(e.target.value)}
                        placeholder="Label (Home / Office)"
                        className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                      />
                      <input
                        type="text"
                        required
                        maxLength={60}
                        value={newAddrCity}
                        onChange={(e) => setNewAddrCity(e.target.value)}
                        placeholder="City (e.g. Lucknow)"
                        className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                      />
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        required
                        maxLength={180}
                        value={newAddrLine}
                        onChange={(e) => setNewAddrLine(e.target.value)}
                        placeholder="Full Street Address"
                        className="flex-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                      />
                      <input
                        type="text"
                        maxLength={6}
                        value={newAddrPin}
                        onChange={(e) => setNewAddrPin(e.target.value)}
                        placeholder="PIN"
                        className="w-24 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                      />
                    </div>
                    <button
                      type="submit"
                      className="px-3.5 py-1.5 rounded-lg bg-cyan-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Save Address
                    </button>
                  </form>

                  <div className="space-y-2 max-h-44 overflow-y-auto">
                    {savedAddresses.length === 0 ? (
                      <p className="text-xs text-slate-400 text-center py-4">No saved addresses yet.</p>
                    ) : (
                      savedAddresses.map((a) => (
                        <div
                          key={a.id}
                          className="flex items-center justify-between p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs"
                        >
                          <div>
                            <div className="font-bold text-white">{a.label}</div>
                            <div className="text-slate-300">
                              {a.line}, {a.city} {a.pin}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteAddress(a.id)}
                            className="text-rose-400 hover:text-rose-300 p-1"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {profileTab === "kyc" && (
                <div className="space-y-3">
                  {kycStatus?.kyc_verified ? (
                    <div className="p-4 rounded-xl bg-emerald-500/15 border border-emerald-400/50 text-xs space-y-1">
                      <div className="flex items-center gap-2 text-emerald-300 font-bold text-sm">
                        <CheckCircle2 className="w-4 h-4" /> Aadhaar KYC Vault Verified
                      </div>
                      <p className="text-slate-200">
                        Masked Reference: <span className="font-mono">{kycStatus.masked_aadhaar || "XXXX-XXXX-Verified"}</span>
                      </p>
                    </div>
                  ) : (
                    <form onSubmit={handleVerifyAadhaar} className="space-y-3 text-xs">
                      <p className="text-slate-300">
                        Required by ODOP Bharat backend before placing direct or bulk orders (AES-256-GCM encrypted).
                      </p>
                      <input
                        type="password"
                        inputMode="numeric"
                        autoComplete="off"
                        spellCheck={false}
                        maxLength={12}
                        required
                        value={aadhaarInput}
                        onChange={(e) => setAadhaarInput(e.target.value.replace(/\D/g, "").slice(0, 12))}
                        placeholder="Enter 12-digit Aadhaar Number"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white font-mono tracking-widest"
                      />
                      <label className="flex items-start gap-2 text-slate-300">
                        <input
                          type="checkbox"
                          checked={kycConsent}
                          onChange={(e) => setKycConsent(e.target.checked)}
                          className="mt-0.5"
                        />
                        <span>I consent to UIDAI Verhoeff Aadhaar KYC Vault verification for anti-fraud order protection.</span>
                      </label>
                      <button
                        type="submit"
                        disabled={kycSubmitting}
                        className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm disabled:opacity-50"
                      >
                        {kycSubmitting ? "Verifying..." : "Verify Aadhaar KYC"}
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== LIVE CRYPTOGRAPHIC QR PASSPORT MODAL ==================== */}
      {qrModalOpen && (
        <div
          onClick={() => setQrModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-[#0d192e] border border-emerald-400/40 overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <QrCode className="w-5 h-5 text-emerald-400" />
                <h2 className="font-bold text-base text-white">Live GI QR Passport Verifier</h2>
              </div>
              <button type="button" onClick={() => setQrModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleVerifyQr} className="p-5 space-y-4">
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={2048}
                  value={qrInput}
                  onChange={(e) => setQrInput(e.target.value)}
                  placeholder="Enter Passport ID or signed QR token..."
                  className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white font-mono"
                />
                <button
                  type="submit"
                  disabled={qrLoading}
                  className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs"
                >
                  {qrLoading ? "..." : "Verify"}
                </button>
              </div>
              {qrError && <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200">{qrError}</div>}
              {qrResult && (
                <div
                  className={`p-4 rounded-xl border text-xs space-y-1.5 ${
                    qrResult.authentic
                      ? "bg-emerald-500/15 border-emerald-400/50 text-emerald-100"
                      : "bg-rose-500/15 border-rose-400/50 text-rose-100"
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold text-sm">
                    {qrResult.authentic ? <ShieldCheck className="w-4 h-4 text-emerald-400" /> : <ShieldAlert className="w-4 h-4 text-rose-400" />}
                    <span>{qrResult.verification_code}</span>
                  </div>
                  {qrResult.passport_id && <div>Passport ID: <span className="font-mono">{qrResult.passport_id}</span></div>}
                  {qrResult.anomaly_warning && <div className="text-amber-300">{qrResult.anomaly_warning}</div>}
                </div>
              )}
            </form>
          </div>
        </div>
      )}

      {/* ==================== 3-COLUMN FULL PRODUCT DETAIL VIEW (PDP) + ARTISAN CHAT ==================== */}
      {quickViewProduct && (() => {
        const pdpImages = (Array.isArray(quickViewProduct.image_urls) ? quickViewProduct.image_urls : [])
          .map((u) => safeImageUrl(u))
          .filter(Boolean);
        const activeImg = pdpImages[pdpImageIdx] || pdpImages[0] || "";
        const matchedDistrict = (districts || []).find((d) => d.district_id === quickViewProduct.district_id);
        const districtLabel = matchedDistrict
          ? lang === "hi" && matchedDistrict.name_hi
            ? matchedDistrict.name_hi
            : matchedDistrict.name_en || matchedDistrict.name || quickViewProduct.district_id
          : quickViewProduct.district_id || "Uttar Pradesh";
        const pdpTitle =
          lang === "hi" && quickViewProduct.title_hi ? quickViewProduct.title_hi : quickViewProduct.title_en;
        const pdpDesc =
          lang === "hi" && quickViewProduct.description_hi
            ? quickViewProduct.description_hi
            : quickViewProduct.description_en;
        const minQty = Math.max(1, Number(quickViewProduct.min_order_qty || 1));
        const unitPrice = Number(quickViewProduct.unit_price_inr || 0);
        const lineTotal = unitPrice * pdpQty;
        const hasStockInfo = quickViewProduct.stock_qty !== undefined && quickViewProduct.stock_qty !== null;
        const stockCount = hasStockInfo ? Math.max(0, Math.floor(Number(quickViewProduct.stock_qty))) : 500;
        const inStock = !hasStockInfo || stockCount > 0;
        const maxQty = hasStockInfo ? Math.min(500, Math.max(minQty, stockCount)) : 500;
        const giTagName = quickViewProduct.gi_tag_name || quickViewProduct.gi_tag || "";
        const giLabel =
          giTagName ||
          (Array.isArray(matchedDistrict?.gi_tags) && matchedDistrict.gi_tags[0]) ||
          "UP ODOP Verified";

        return (
          <div
            onClick={() => setQuickViewProduct(null)}
            className="fixed inset-0 z-50 bg-[#030814]/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-6xl max-h-[94vh] rounded-2xl sm:rounded-3xl bg-[#071122] border border-cyan-400/40 shadow-[0_0_55px_rgba(34,211,238,0.18)] flex flex-col overflow-hidden my-auto"
            >
              {/* Sticky Top Breadcrumb & Close Bar */}
              <div className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 py-3 bg-[#0a162b]/95 border-b border-slate-800/90">
                <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-slate-400 min-w-0 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setQuickViewProduct(null)}
                    className="hover:text-cyan-300 transition shrink-0"
                  >
                    Home
                  </button>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                  <span className="text-slate-300 truncate max-w-[110px] sm:max-w-none">{districtLabel}</span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-600 shrink-0 hidden sm:inline" />
                  <span className="text-slate-300 truncate hidden sm:inline">
                    {quickViewProduct.craft_category || "ODOP Craft"}
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                  <span className="text-cyan-300 font-medium truncate">{pdpTitle}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setQuickViewProduct(null)}
                  aria-label="Close product details"
                  className="shrink-0 p-1.5 rounded-full bg-slate-900/90 border border-slate-700 hover:border-cyan-400/60 text-slate-300 hover:text-white transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Scrollable 3-Column PDP Body */}
              <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 overscroll-contain">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
                  {/* ==================== COLUMN 1: PRODUCT STUDIO GALLERY (5 cols) ==================== */}
                  <div className="lg:col-span-5 flex flex-col-reverse sm:flex-row gap-3">
                    {pdpImages.length > 1 && (
                      <div className="flex sm:flex-col gap-2 overflow-x-auto sm:overflow-y-auto sm:max-h-[420px] no-scrollbar shrink-0">
                        {pdpImages.map((imgUrl, idx) => {
                          if (pdpFailedThumbs.has(idx)) return null;
                          return (
                            <button
                              key={imgUrl + idx}
                              type="button"
                              onClick={() => {
                                setPdpImageIdx(idx);
                                setPdpImgError(false);
                                setPdpZoom(false);
                              }}
                              className={`w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden border-2 shrink-0 bg-[#081224] transition ${
                                idx === pdpImageIdx
                                  ? "border-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.45)]"
                                  : "border-slate-800 hover:border-slate-600 opacity-75 hover:opacity-100"
                              }`}
                            >
                              <img
                                src={imgUrl}
                                alt={`${pdpTitle} view ${idx + 1}`}
                                referrerPolicy="no-referrer"
                                onError={() =>
                                  setPdpFailedThumbs((prev) => {
                                    const next = new Set(prev);
                                    next.add(idx);
                                    return next;
                                  })
                                }
                                className="w-full h-full object-cover"
                              />
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <div className="flex-1 space-y-3">
                      <div className="relative aspect-square sm:aspect-[4/3] lg:aspect-square rounded-2xl bg-gradient-to-b from-[#0b1b33] via-[#071326] to-[#050c19] border border-cyan-400/30 shadow-[0_0_30px_rgba(34,211,238,0.12)] overflow-hidden flex items-center justify-center">
                        {activeImg && !pdpImgError ? (
                          <img
                            src={activeImg}
                            alt={pdpTitle}
                            referrerPolicy="no-referrer"
                            onError={() => {
                              setPdpImgError(true);
                              setPdpZoom(false);
                            }}
                            onClick={() => setPdpZoom((z) => !z)}
                            className={`w-full h-full object-cover transition-transform duration-300 ${
                              pdpZoom ? "scale-125 cursor-zoom-out" : "scale-100 cursor-zoom-in"
                            }`}
                          />
                        ) : (
                          <div className="flex flex-col items-center gap-2 text-cyan-400/40">
                            <Sparkles className="w-12 h-12" />
                            <span className="text-xs text-slate-500">Artisan Craft Showcase</span>
                          </div>
                        )}

                        {activeImg && !pdpImgError && (
                          <button
                            type="button"
                            onClick={() => setPdpZoom((z) => !z)}
                            className="absolute top-3 right-3 px-2.5 py-1.5 rounded-xl bg-[#071224]/85 backdrop-blur border border-slate-700/80 hover:border-cyan-400/60 text-slate-200 text-[11px] font-semibold inline-flex items-center gap-1.5 transition"
                          >
                            {pdpZoom ? <ZoomOut className="w-3.5 h-3.5 text-cyan-300" /> : <ZoomIn className="w-3.5 h-3.5 text-cyan-300" />}
                            <span>{pdpZoom ? "Reset" : "Zoom"}</span>
                          </button>
                        )}

                        <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-full bg-[#071224]/85 backdrop-blur border border-emerald-400/40 text-emerald-300 text-[10px] font-bold inline-flex items-center gap-1">
                          <ShieldCheck className="w-3 h-3" />
                          <span>{giTagName ? "GI Heritage Verified" : "ODOP UP Authentic"}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* ==================== COLUMN 2: CRAFT IDENTITY, DETAILS & REVIEWS (4 cols) ==================== */}
                  <div className="lg:col-span-4 space-y-4">
                    <div>
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/45 text-emerald-300 text-[10.5px] font-bold tracking-wider uppercase">
                        <BadgeCheck className="w-3.5 h-3.5" />
                        <span>
                          {giTagName ? "GI VERIFIED" : "ODOP VERIFIED"} • {districtLabel}
                        </span>
                      </span>
                      <h2 className="text-xl sm:text-2xl font-extrabold text-white leading-tight mt-2.5">
                        {pdpTitle}
                      </h2>
                      <div className="flex flex-wrap items-center gap-2 mt-2 text-xs">
                        {quickViewReviews?.review_count > 0 ? (
                          <span className="inline-flex items-center gap-1 text-amber-400 font-bold">
                            <span>{quickViewReviews.avg_rating}</span>
                            <Star className="w-3.5 h-3.5 fill-amber-400" />
                            <span className="text-slate-400 font-normal">
                              ({quickViewReviews.review_count} verified {quickViewReviews.review_count === 1 ? "review" : "reviews"})
                            </span>
                          </span>
                        ) : (
                          <span className="text-slate-400">New Verified ODOP Listing</span>
                        )}
                        <span className="text-slate-600">•</span>
                        <span className="inline-flex items-center gap-1 text-cyan-300 font-medium">
                          <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                          <span>Direct Artisan Provenance</span>
                        </span>
                      </div>
                    </div>

                    {/* Price Block */}
                    <div className="p-3.5 rounded-2xl bg-[#0b182e]/90 border border-slate-800/90 space-y-1">
                      <div className="flex items-baseline gap-2.5 flex-wrap">
                        <span className="text-3xl font-extrabold text-[#f5b942] tracking-tight">
                          {formatInr(unitPrice)}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-[10px] font-bold">
                          0% MIDDLEMEN
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400">
                        Inclusive of 5% GST • Govt Escrow & Direct Artisan DBT Payout
                      </p>
                      {minQty > 1 && (
                        <p className="text-[11px] text-cyan-300 font-semibold pt-0.5">
                          Minimum Order Quantity: {minQty} units
                        </p>
                      )}
                    </div>

                    {/* Craft Highlights */}
                    <div className="space-y-2 text-xs text-slate-200">
                      <div className="flex items-start gap-2">
                        <Award className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                        <span>
                          {quickViewProduct.gi_tag
                            ? `Authentic GI Certified Craft (${giTagName})`
                            : `Authentic ${districtLabel} ODOP Heritage Craft`}
                        </span>
                      </div>
                      <div className="flex items-start gap-2">
                        <PackageCheck className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                        <span>Handcrafted directly by {quickViewProduct.artisan_name || "UP Registered Artisan"}</span>
                      </div>
                      <div className="flex items-start gap-2">
                        <QrCode className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        <span>Includes Official Cryptographic QR Heritage Passport</span>
                      </div>
                    </div>

                    {/* About This Craft */}
                    <div className="space-y-1.5">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                        About This Craft
                      </h4>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {pdpDesc ||
                          `Handcrafted heritage ${quickViewProduct.craft_category || "ODOP"} piece from ${districtLabel}, Uttar Pradesh. Verified under the One District One Product initiative with full provenance tracking.`}
                      </p>
                    </div>

                    {/* 3 Metadata Cards */}
                    <div className="grid grid-cols-3 gap-2">
                      <div className="p-2.5 rounded-xl bg-[#0a162b] border border-slate-800">
                        <div className="text-[10px] text-slate-400">District</div>
                        <div className="text-xs font-bold text-white truncate mt-0.5" title={districtLabel}>
                          {districtLabel}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[#0a162b] border border-slate-800">
                        <div className="text-[10px] text-slate-400">Category</div>
                        <div
                          className="text-xs font-bold text-cyan-300 truncate mt-0.5"
                          title={quickViewProduct.craft_category}
                        >
                          {quickViewProduct.craft_category || "ODOP Craft"}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[#0a162b] border border-slate-800">
                        <div className="text-[10px] text-slate-400">GI Registry</div>
                        <div className="text-xs font-bold text-amber-300 truncate mt-0.5" title={giLabel}>
                          {giLabel}
                        </div>
                      </div>
                    </div>

                    {/* Verified Buyer Reviews (Live MongoDB GET/POST /api/products/{id}/reviews) */}
                    <div className="pt-3 border-t border-slate-800 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="text-xs font-bold text-white flex items-center gap-1.5">
                          <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                          <span>
                            Verified Buyer Reviews{" "}
                            {quickViewReviews?.review_count > 0
                              ? `(${quickViewReviews.avg_rating} ★ • ${quickViewReviews.review_count})`
                              : "(No reviews yet)"}
                          </span>
                        </div>
                        {loadingReviews && <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-400" />}
                      </div>

                      {quickViewReviews?.reviews?.length > 0 && (
                        <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
                          {quickViewReviews.reviews.slice(0, 5).map((rev, rIdx) => (
                            <div
                              key={rev.review_id || rIdx}
                              className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 text-[11px]"
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-cyan-200">{rev.buyer_name || "Verified Buyer"}</span>
                                <span className="text-amber-400 font-bold">
                                  {"★".repeat(Math.max(1, Math.min(5, Number(rev.rating || 5))))}
                                </span>
                              </div>
                              <p className="text-slate-300 mt-0.5">{rev.comment}</p>
                            </div>
                          ))}
                        </div>
                      )}

                      {user?.role === "buyer" && (
                        <form onSubmit={handleSubmitReview} className="flex gap-1.5 items-center">
                          <select
                            value={reviewRating}
                            onChange={(e) => setReviewRating(Number(e.target.value))}
                            className="px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-amber-300 font-bold"
                          >
                            {[5, 4, 3, 2, 1].map((n) => (
                              <option key={n} value={n}>
                                {n} ★
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            maxLength={600}
                            value={reviewComment}
                            onChange={(e) => setReviewComment(e.target.value)}
                            placeholder="Write a verified review (for delivered orders)..."
                            className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                          />
                          <button
                            type="submit"
                            disabled={submittingReview}
                            className="px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 text-[11px] font-bold disabled:opacity-50 shrink-0"
                          >
                            {submittingReview ? "..." : "Post"}
                          </button>
                        </form>
                      )}
                    </div>
                  </div>

                  {/* ==================== COLUMN 3: GLOWING CYAN BUY & TRUST BOX (3 cols) ==================== */}
                  <div className="lg:col-span-3">
                    <div className="rounded-2xl bg-[#0a162b]/95 border border-cyan-400/50 shadow-[0_0_28px_rgba(34,211,238,0.16)] p-4 space-y-4 lg:sticky lg:top-0">
                      {/* Verified Artisan Seller Header */}
                      <div className="pb-3 border-b border-slate-800/90 space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-sm text-white">
                            {quickViewProduct.artisan_name || "UP ODOP Artisan"}
                          </span>
                          <BadgeCheck className="w-4 h-4 text-cyan-400 shrink-0" />
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-cyan-300 font-medium">
                          <span>Verified Seller</span>
                          <span className="text-slate-600">•</span>
                          <span className="text-slate-400">{districtLabel}, UP</span>
                        </div>
                        <div className="text-[11px] text-emerald-300/90 flex items-center gap-1 pt-0.5">
                          <Lock className="w-3 h-3" />
                          <span>Protected by UP Govt Escrow</span>
                        </div>
                      </div>

                      {/* Stock Status */}
                      <div className="flex items-center gap-2 text-xs font-semibold">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            inStock ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" : "bg-rose-400"
                          }`}
                        />
                        <span className={inStock ? "text-emerald-300" : "text-rose-300"}>
                          {inStock ? "In Stock — Ships Direct from Artisan" : "Currently Out of Stock"}
                        </span>
                      </div>

                      {/* Quantity Selector */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-300">Quantity:</span>
                          <div className="inline-flex items-center rounded-xl bg-[#071122] border border-slate-700 overflow-hidden">
                            <button
                              type="button"
                              onClick={() => setPdpQty((q) => Math.max(minQty, q - 1))}
                              disabled={pdpQty <= minQty}
                              aria-label="Decrease quantity"
                              className="px-2.5 py-1.5 text-slate-300 hover:bg-slate-800 hover:text-white disabled:opacity-40 transition"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="px-3.5 py-1.5 text-xs font-extrabold text-white min-w-[36px] text-center">
                              {pdpQty}
                            </span>
                            <button
                              type="button"
                              onClick={() => setPdpQty((q) => Math.min(maxQty, q + 1))}
                              disabled={!inStock || pdpQty >= maxQty}
                              aria-label="Increase quantity"
                              className="px-2.5 py-1.5 text-slate-300 hover:bg-slate-800 hover:text-white disabled:opacity-40 transition"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        {pdpQty > 1 && (
                          <div className="flex items-center justify-between text-[11px] text-slate-400">
                            <span>Subtotal ({pdpQty} units)</span>
                            <span className="text-amber-300 font-bold">{formatInr(lineTotal)}</span>
                          </div>
                        )}
                      </div>

                      {/* Bulk B2B 48h Quote Trigger */}
                      <button
                        type="button"
                        onClick={() => {
                          if (handleOpenBulkForProduct) {
                            handleOpenBulkForProduct(quickViewProduct);
                          } else {
                            setQuickViewProduct(null);
                            setBulkModalOpen(true);
                          }
                        }}
                        className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl bg-[#071224] border border-slate-800 hover:border-cyan-400/50 text-left transition group"
                      >
                        <div>
                          <div className="text-xs font-semibold text-white group-hover:text-cyan-300 transition">
                            Bulk B2B 48h Quote
                          </div>
                          <div className="text-[10px] text-slate-400">Fair artisan cluster split</div>
                        </div>
                        <span className="w-9 h-5 rounded-full bg-cyan-500/25 border border-cyan-400/50 flex items-center justify-end px-0.5">
                          <span className="w-3.5 h-3.5 rounded-full bg-cyan-300 shadow" />
                        </span>
                      </button>

                      {/* Primary CTAs */}
                      <div className="space-y-2.5 pt-1">
                        <button
                          type="button"
                          disabled={!inStock}
                          onClick={() => {
                            addToCart(quickViewProduct, pdpQty);
                            setQuickViewProduct(null);
                          }}
                          className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#22d3ee] to-[#0ea5e9] hover:from-[#38bdf8] hover:to-[#0284c7] text-[#05101f] font-extrabold text-sm shadow-[0_0_20px_rgba(34,211,238,0.32)] inline-flex items-center justify-center gap-2 disabled:opacity-50 transition"
                        >
                          <ShoppingCart className="w-4 h-4" />
                          <span>Add to Cart</span>
                        </button>
                        <button
                          type="button"
                          disabled={!inStock}
                          onClick={() => {
                            addToCart(quickViewProduct, pdpQty);
                            setQuickViewProduct(null);
                            setCartOpen(true);
                          }}
                          className="w-full py-2.5 rounded-xl bg-gradient-to-b from-[#f7c14d] to-[#e0931d] hover:from-[#fbbf24] hover:to-[#d97706] text-[#09111f] font-extrabold text-sm shadow-[0_0_20px_rgba(245,185,66,0.32)] inline-flex items-center justify-center gap-2 disabled:opacity-50 transition"
                        >
                          <Zap className="w-4 h-4 fill-current" />
                          <span>Buy Now</span>
                        </button>
                      </div>

                      {/* Expandable 13-Language Artisan Chat */}
                      <div className="space-y-2">
                        <button
                          type="button"
                          onClick={() => setPdpChatOpen((open) => !open)}
                          className="w-full py-2.5 px-3 rounded-xl bg-emerald-500/10 border border-emerald-400/45 hover:bg-emerald-500/20 text-emerald-200 font-bold text-xs inline-flex items-center justify-center gap-2 transition"
                        >
                          <MessageSquare className="w-4 h-4" />
                          <span>Chat with Artisan (13 Languages)</span>
                        </button>

                        {pdpChatOpen && (
                          <div className="p-2.5 rounded-xl bg-[#071224] border border-emerald-400/35 space-y-2">
                            <input
                              type="text"
                              maxLength={500}
                              value={chatMsg}
                              onChange={(e) => setChatMsg(e.target.value)}
                              placeholder="Ask artisan about customization or delivery..."
                              className="w-full px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                            />
                            <button
                              type="button"
                              disabled={startingChat}
                              onClick={() => handleStartArtisanChat(quickViewProduct)}
                              className="w-full py-1.5 rounded-lg bg-cyan-500/25 border border-cyan-400/50 text-cyan-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              <span>{startingChat ? "Sending..." : "Send Auto-Translated Message"}</span>
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Cryptographic QR Passport Ready Card */}
                      <button
                        type="button"
                        onClick={() => {
                          setQuickViewProduct(null);
                          setQrModalOpen(true);
                        }}
                        className="w-full p-3 rounded-xl bg-[#071224] border border-slate-800 hover:border-cyan-400/55 flex items-center justify-between gap-2 text-left transition group"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center text-cyan-300 shrink-0">
                            <ShieldCheck className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold text-white leading-tight group-hover:text-cyan-300 transition">
                              Cryptographic QR Passport Ready
                            </div>
                            <div className="text-[10px] text-slate-400 mt-0.5">Verify SHA-256 provenance →</div>
                          </div>
                        </div>
                        <div className="w-10 h-10 rounded-lg bg-white/95 p-1 flex items-center justify-center shrink-0">
                          <QrCode className="w-full h-full text-slate-950" />
                        </div>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ==================== DISTRICT STORY MODAL (LIVE FROM 75 DISTRICTS) ==================== */}
      {activeStory && (() => {
        const storyName =
          lang === "hi" && activeStory.name_hi
            ? activeStory.name_hi
            : activeStory.name_en || activeStory.name || activeStory.district_id;
        const storyProduct =
          lang === "hi" && activeStory.odop_product_hi
            ? activeStory.odop_product_hi
            : activeStory.odop_product_en || activeStory.odop_product || "Heritage ODOP Craft";
        const storyGiTags = Array.isArray(activeStory.gi_tags)
          ? activeStory.gi_tags.filter(Boolean)
          : activeStory.gi_tag
          ? [activeStory.gi_tag]
          : [];
        return (
          <div
            onClick={() => setActiveStory(null)}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl bg-[#0d192e] border border-cyan-400/40 p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-cyan-500/20 text-cyan-200 border border-cyan-400/40">
                  {activeStory.district_id} • ODOP Story
                </span>
                <button type="button" onClick={() => setActiveStory(null)} className="text-slate-400 hover:text-white">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <h3 className="text-xl font-bold text-white">{storyName}</h3>
              <p className="text-sm font-semibold text-amber-300">{storyProduct}</p>
              {activeStory.craft_category && (
                <div className="text-xs text-slate-300">Category: {activeStory.craft_category}</div>
              )}
              {storyGiTags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {storyGiTags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-400/35"
                    >
                      <BadgeCheck className="w-3 h-3" /> {tag}
                    </span>
                  ))}
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  setDistrictFilter(activeStory.district_id);
                  setActiveStory(null);
                  if (productsSectionRef?.current) {
                    productsSectionRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
                  }
                }}
                className="w-full py-2.5 rounded-xl bg-gradient-to-b from-[#f5b942] to-[#df9521] text-[#0b1120] font-bold text-xs"
              >
                Show Live Crafts from {storyName}
              </button>
            </div>
          </div>
        );
      })()}

      {/* ==================== B2B FAIR BULK ORDER MODAL ==================== */}
      {bulkModalOpen && (
        <div
          onClick={() => setBulkModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-[#0d192e] border border-cyan-400/35 p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base text-white">Fair B2B Bulk Order Allocator</h2>
              <button type="button" onClick={() => setBulkModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateBulkOrder} className="space-y-3 text-xs">
              <select
                value={bulkDistrict}
                onChange={(e) => setBulkDistrict(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white"
              >
                {districts.map((d) => (
                  <option key={d.district_id} value={d.district_id}>
                    {lang === "hi" && d.name_hi ? d.name_hi : d.name_en || d.name} ({d.district_id})
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                maxLength={60}
                value={bulkCategory}
                onChange={(e) => setBulkCategory(e.target.value)}
                placeholder="Craft Category"
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  min={20}
                  max={50000}
                  value={bulkQty}
                  onChange={(e) => setBulkQty(e.target.value)}
                  placeholder="Qty"
                  className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white"
                />
                <input
                  type="number"
                  min={100}
                  value={bulkMaxPrice}
                  onChange={(e) => setBulkMaxPrice(e.target.value)}
                  placeholder="Max ₹"
                  className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white"
                />
                <input
                  type="number"
                  min={7}
                  max={180}
                  value={bulkDays}
                  onChange={(e) => setBulkDays(e.target.value)}
                  placeholder="Days"
                  className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white"
                />
              </div>
              <label className="flex items-center gap-2 text-slate-300">
                <input
                  type="checkbox"
                  checked={bulkPrioritizeLowExport}
                  onChange={(e) => setBulkPrioritizeLowExport(e.target.checked)}
                />
                <span>Prioritize 12 Low-Export Focus Districts</span>
              </label>
              <button
                type="submit"
                disabled={bulkSubmitting}
                className="w-full py-2.5 rounded-xl bg-gradient-to-b from-[#f5b942] to-[#df9521] text-[#0b1120] font-bold text-sm"
              >
                {bulkSubmitting ? "Allocating..." : "Allocate Fair Bulk Order"}
              </button>
            </form>
            {bulkResult && (
              <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-xs text-emerald-100">
                Allocated <strong>{bulkResult.allocated_quantity}</strong> units across{" "}
                <strong>{bulkResult.allocations?.length || 0}</strong> artisans (ID: {bulkResult.bulk_order_id}).
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== WISHLIST MODAL ==================== */}
      {wishlistModalOpen && (
        <div
          onClick={() => setWishlistModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-[#0d192e] border border-cyan-400/35 p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base text-white">Your Wishlist ({wishlistIds.length})</h2>
              <button type="button" onClick={() => setWishlistModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {products.filter((p) => wishlistIds.includes(p.product_id)).length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">No saved crafts yet.</p>
              ) : (
                products
                  .filter((p) => wishlistIds.includes(p.product_id))
                  .map((p) => (
                    <div
                      key={p.product_id}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs"
                    >
                      <div className="min-w-0 pr-2">
                        <div className="font-bold text-white truncate">{p.title_en}</div>
                        <div className="text-amber-400 font-bold">{formatInr(p.unit_price_inr)}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => addToCart(p)}
                        className="px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 font-bold shrink-0"
                      >
                        Add
                      </button>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== CRAFTAI DRAWER ==================== */}
      {craftAiOpen && (
        <div
          onClick={() => setCraftAiOpen(false)}
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex justify-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md h-full bg-[#0c172b] border-l border-cyan-400/35 flex flex-col"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-cyan-400" />
                <div>
                  <h2 className="font-bold text-sm text-white">CraftAI Shopping Helper</h2>
                  <p className="text-[11px] text-cyan-300">{languages.length || 13} Languages Supported</p>
                </div>
              </div>
              <button type="button" onClick={() => setCraftAiOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {aiMessages.map((m, idx) => (
                <div
                  key={idx}
                  className={`p-3 rounded-2xl text-xs leading-relaxed max-w-[88%] ${
                    m.role === "user"
                      ? "ml-auto bg-cyan-500/20 border border-cyan-400/40 text-cyan-50"
                      : "bg-slate-800/85 border border-slate-700 text-slate-200"
                  }`}
                >
                  {m.text}
                </div>
              ))}
            </div>
            <form onSubmit={handleAskCraftAi} className="p-4 border-t border-slate-800 flex gap-2">
              <input
                type="text"
                maxLength={250}
                  value={aiQuery}
                onChange={(e) => setAiQuery(e.target.value)}
                placeholder="Ask about products, KYC, orders, QR..."
                className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
              />
              <button type="submit" className="px-4 py-2 rounded-xl bg-cyan-400 text-slate-950 font-bold text-xs">
                Send
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ==================== GOOGLE PAY / UPI / RAZORPAY TEST PAYMENT MODAL ==================== */}
      {pendingPaymentIntents.length > 0 && (
        <div className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#0d192e] border border-cyan-400/45 overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Lock className="w-5 h-5 text-emerald-400" />
                <div>
                  <h2 className="font-bold text-sm text-white">
                    {pendingPaymentIntents[0]?.payment_mode === "gpay_upi_test"
                      ? "Google Pay / UPI Checkout"
                      : "Razorpay Secure Checkout"}
                  </h2>
                  <p className="text-[10.5px] text-amber-300 font-semibold">
                    SANDBOX / TEST MODE • Server HMAC-Signed Intent
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={confirmingPayment}
                onClick={() => setPendingPaymentIntents && setPendingPaymentIntents([])}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/35 text-[11px] text-amber-200 leading-relaxed">
                This checkout runs in verified <strong>Test Mode</strong> (no real bank debit). Exact amount in paise is
                computed on the backend with <code className="font-mono">Decimal</code> math and bound via single-use
                HMAC-SHA256.
              </div>

              <div className="space-y-2 max-h-56 overflow-y-auto">
                {pendingPaymentIntents.map((intent) => (
                  <div
                    key={intent.intent_id}
                    className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-white truncate">{intent.product_title || intent.order_id}</span>
                      <span className="font-extrabold text-amber-400 shrink-0">
                        {formatInr(intent.grand_total_inr)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[10.5px] text-slate-400">
                      <span>Subtotal {formatInr(intent.subtotal_inr)} + 5% GST {formatInr(intent.gst_inr)}</span>
                      <span className="font-mono text-cyan-300">{intent.intent_id}</span>
                    </div>
                    {intent.upi_deep_link && (
                      <div className="p-2 rounded-lg bg-slate-950 border border-slate-800 text-[10px] font-mono text-emerald-300 break-all">
                        UPI Test Deep Link: {intent.upi_deep_link}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  disabled={confirmingPayment}
                  onClick={handleConfirmPendingPayments}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {confirmingPayment ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Verifying HMAC Signature...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4" />
                      <span>Verify &amp; Complete Test Payment</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  disabled={confirmingPayment}
                  onClick={() => {
                    setPendingPaymentIntents && setPendingPaymentIntents([]);
                    setOrdersModalOpen(true);
                  }}
                  className="w-full py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold hover:bg-slate-700"
                >
                  Pay Later (View Order Status)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 100% CSP-SAFE PRINTABLE GST TAX INVOICE MODAL ==================== */}
      {activeInvoice && (
        <div
          onClick={() => setActiveInvoice && setActiveInvoice(null)}
          className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 print:static print:bg-white print:p-0"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white text-slate-900 shadow-2xl border border-slate-200 print:max-h-none print:shadow-none print:border-0 print:rounded-none"
          >
            {/* Action Bar (hidden in print/PDF) */}
            <div className="flex items-center justify-between px-5 py-3 bg-slate-900 text-white print:hidden">
              <div className="flex items-center gap-2 text-xs font-bold">
                <FileText className="w-4 h-4 text-amber-400" />
                <span>ODOP Bharat Official GST Tax Invoice</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 text-xs font-extrabold hover:bg-amber-300"
                >
                  <Printer className="w-3.5 h-3.5" /> Print / Save PDF
                </button>
                <button
                  type="button"
                  onClick={() => setActiveInvoice && setActiveInvoice(null)}
                  className="p-1 text-slate-300 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Printable Invoice Body */}
            <div className="p-6 space-y-5 text-xs">
              {["cancelled", "return_requested", "returned"].includes(activeInvoice.authenticity?.order_status) && (
                <div className="p-2.5 rounded-lg bg-rose-100 border border-rose-300 text-rose-900 font-bold text-center uppercase tracking-wider">
                  Order Status: {String(activeInvoice.authenticity?.order_status || "").replace(/_/g, " ")} — Not Valid for Dispatch
                </div>
              )}
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <div className="text-lg font-black tracking-tight text-slate-950">ODOP BHARAT • TAX INVOICE</div>
                  <div className="text-[11px] text-slate-600">
                    One District One Product — Uttar Pradesh Artisan Marketplace
                  </div>
                </div>
                <div className="text-right font-mono text-[11px] space-y-0.5">
                  <div className="font-bold text-slate-900">{activeInvoice.invoice_number}</div>
                  <div className="text-slate-600">Order: {activeInvoice.order_id}</div>
                  <div className="text-slate-500">
                    Issued: {String(activeInvoice.issued_at || "").slice(0, 19).replace("T", " ")} UTC
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Artisan / Seller</div>
                  <div className="font-bold text-slate-900">{activeInvoice.seller?.artisan_name}</div>
                  <div className="text-slate-600">
                    District: {activeInvoice.seller?.district_id} • {activeInvoice.seller?.state}
                  </div>
                  <div className="text-slate-500 font-mono">HSN: {activeInvoice.seller?.hsn_code}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Billed &amp; Shipped To</div>
                  <div className="font-bold text-slate-900">{activeInvoice.buyer?.name}</div>
                  <div className="text-slate-600">
                    {activeInvoice.buyer?.shipping_city}, {activeInvoice.buyer?.shipping_country}
                  </div>
                  <div className="text-emerald-700 font-semibold">
                    {activeInvoice.buyer?.kyc_verified ? "✓ Buyer KYC Verified (Aadhaar Redacted)" : "Standard Buyer"}
                  </div>
                </div>
              </div>

              {/* Line Item Table */}
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-[10.5px] uppercase text-slate-600">
                      <th className="py-2 px-3">Craft &amp; GI Tag</th>
                      <th className="py-2 px-3 text-right">Qty</th>
                      <th className="py-2 px-3 text-right">Unit Price</th>
                      <th className="py-2 px-3 text-right">Taxable Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-t border-slate-200">
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-900">{activeInvoice.line_item?.title}</div>
                        <div className="text-[10.5px] text-slate-600">
                          {activeInvoice.line_item?.craft_category}
                          {activeInvoice.line_item?.gi_tag_name ? ` • GI: ${activeInvoice.line_item.gi_tag_name}` : ""}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">{activeInvoice.line_item?.quantity}</td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        {formatInr(activeInvoice.line_item?.unit_price_inr)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold">
                        {formatInr(activeInvoice.line_item?.taxable_subtotal_inr)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* GST Breakdown & Payment Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1 text-[11px]">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Payment &amp; Seal</div>
                  <div>
                    Mode: <strong className="uppercase">{String(activeInvoice.payment?.payment_mode || "cod").replace(/_/g, " ")}</strong>
                  </div>
                  <div>
                    Status: <strong className="uppercase">{String(activeInvoice.payment?.payment_status || "").replace(/_/g, " ")}</strong>
                  </div>
                  {activeInvoice.payment?.payment_ref && (
                    <div className="font-mono text-[10.5px]">Ref: {activeInvoice.payment.payment_ref}</div>
                  )}
                  {activeInvoice.payment?.upi_vpa && (
                    <div className="font-mono text-[10.5px]">UPI: {activeInvoice.payment.upi_vpa}</div>
                  )}
                  <div className="font-mono text-[10.5px] text-emerald-700">
                    Packing Seal: {activeInvoice.authenticity?.packing_seal_code || "Pending Artisan Seal"}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 font-mono text-[11px]">
                  <div className="flex justify-between">
                    <span>Taxable Subtotal</span>
                    <span>{formatInr(activeInvoice.line_item?.taxable_subtotal_inr)}</span>
                  </div>
                  {String(activeInvoice.tax_summary?.tax_type || "").startsWith("IGST") ||
                  Number(activeInvoice.tax_summary?.igst_inr || 0) > 0 ? (
                    <div className="flex justify-between text-slate-600">
                      <span>IGST ({activeInvoice.tax_summary?.gst_rate_pct}%)</span>
                      <span>{formatInr(activeInvoice.tax_summary?.igst_inr)}</span>
                    </div>
                  ) : (
                    <>
                      <div className="flex justify-between text-slate-600">
                        <span>CGST (2.5%)</span>
                        <span>{formatInr(activeInvoice.tax_summary?.cgst_inr)}</span>
                      </div>
                      <div className="flex justify-between text-slate-600">
                        <span>SGST (2.5%)</span>
                        <span>{formatInr(activeInvoice.tax_summary?.sgst_inr)}</span>
                      </div>
                    </>
                  )}
                  <div className="flex justify-between pt-1.5 border-t border-slate-300 text-sm font-black text-slate-950">
                    <span>Grand Total</span>
                    <span>{formatInr(activeInvoice.tax_summary?.grand_total_inr)}</span>
                  </div>
                </div>
              </div>

              {/* Anti-Forgery Server-Signed Integrity Footer */}
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
                <span className="font-semibold text-emerald-900">
                  Tamper-Evident Server-Signed Invoice Integrity Hash (HMAC-SHA256):
                </span>
                <span className="font-mono font-black tracking-wider text-emerald-800 bg-white px-2 py-0.5 rounded border border-emerald-300">
                  {activeInvoice.authenticity?.invoice_integrity_hash}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
