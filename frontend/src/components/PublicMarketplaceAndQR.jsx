import React, { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Eye, MessageSquare, QrCode, Search, ShieldAlert, ShoppingBag, Sparkles } from "lucide-react";
import { api } from "../api/client";
import { formatInr, safeImageUrl } from "../utils/security";

export default function PublicMarketplaceAndQR({
  user,
  selectedDistrictFilter,
  onClearDistrictFilter,
  onOpenAuth,
  onStartChatSuccess,
}) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("featured"); // "featured" | "price_asc" | "price_desc"
  const [detailProduct, setDetailProduct] = useState(null);

  const [qrInput, setQrInput] = useState("");
  const [qrResult, setQrResult] = useState(null);
  const [qrError, setQrError] = useState("");

  // Order / Chat quick state
  const [activeProduct, setActiveProduct] = useState(null);
  const [actionMode, setActionMode] = useState(null); // "order" | "chat"
  const [qty, setQty] = useState(1);
  const [city, setCity] = useState("Kanpur");
  const [country, setCountry] = useState("India");
  const [chatMsg, setChatMsg] = useState("Hello! What is the price for a bulk order?");
  const [buyerLang, setBuyerLang] = useState("en");
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadProducts = async () => {
    setLoading(true);
    try {
      const list = await api.listPublicProducts(selectedDistrictFilter || "");
      setProducts(Array.isArray(list) ? list : []);
    } catch {
      setProducts([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, [selectedDistrictFilter]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = products;
    if (q) {
      list = list.filter((p) =>
        [p.title_en, p.title_hi, p.description_en, p.craft_category, p.district_id, p.artisan_name, p.gi_tag_name]
          .filter(Boolean)
          .some((field) => String(field).toLowerCase().includes(q))
      );
    }
    if (sortBy === "price_asc") {
      return [...list].sort((a, b) => Number(a.unit_price_inr || 0) - Number(b.unit_price_inr || 0));
    }
    if (sortBy === "price_desc") {
      return [...list].sort((a, b) => Number(b.unit_price_inr || 0) - Number(a.unit_price_inr || 0));
    }
    return list;
  }, [products, searchQuery, sortBy]);

  const handleVerifyQr = async (e) => {
    e.preventDefault();
    setQrError("");
    setQrResult(null);
    const val = qrInput.trim();
    if (!val) return;
    try {
      const res = val.includes(".")
        ? await api.verifyPassportQr(val)
        : await api.verifyPassportById(val);
      setQrResult(res);
    } catch (err) {
      setQrError(err.message);
    }
  };

  const handleActionSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth("buyer");
      return;
    }
    setSubmitting(true);
    setErrorMsg("");
    setStatusMsg("");
    try {
      if (actionMode === "order") {
        const res = await api.createDirectOrder({
          product_id: activeProduct.product_id,
          quantity: Number(qty),
          shipping_city: city,
          shipping_country: country,
        });
        setStatusMsg(
          `Order Confirmed (${res.order_id})! Total: ${formatInr(res.total_amount_inr)} — Aadhaar KYC Verified.`
        );
      } else if (actionMode === "chat") {
        const res = await api.createInquiry({
          product_id: activeProduct.product_id,
          initial_message: chatMsg,
          buyer_language: buyerLang,
          translation_mode: "smart_offline_first",
        });
        setStatusMsg("Encrypted 13-language chat started!");
        if (onStartChatSuccess) onStartChatSuccess(res.inquiry_id);
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Zero-Login Cryptographic QR Heritage Passport Scanner */}
      <div className="glass-card rounded-2xl p-6 border-emerald-500/30">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <QrCode className="w-5 h-5 text-emerald-400" />
              Zero-Login Cryptographic QR Heritage Passport Verifier
            </h2>
            <p className="text-xs text-slate-400">
              Anyone worldwide can verify an ODOP product&apos;s HMAC-SHA256 signature &amp; provenance without logging in.
            </p>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
            Zero-Login Public Trust
          </span>
        </div>

        <form onSubmit={handleVerifyQr} className="flex flex-wrap gap-3">
          <input
            type="text"
            value={qrInput}
            onChange={(e) => setQrInput(e.target.value)}
            placeholder="Enter Passport ID (e.g. psp_...) or signed QR payload..."
            className="flex-1 min-w-[260px] px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-400"
          />
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition"
          >
            Verify Authenticity
          </button>
        </form>

        {qrError && (
          <div className="mt-3 p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-sm flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" /> {qrError}
          </div>
        )}

        {qrResult && (() => {
          const rawStatus = String(qrResult.trust_status || qrResult.status || "").trim().toLowerCase();
          const isAuthentic = Boolean(qrResult.is_authentic ?? qrResult.authentic) && rawStatus !== "revoked" && rawStatus !== "invalid";
          const displayStatus = (rawStatus || (isAuthentic ? "verified" : "unverified / invalid")).toUpperCase();
          const displayArtisan = qrResult.artisan_display_name || qrResult.artisan_name || (isAuthentic ? "Verified UP Artisan" : "Unverified / Unknown");
          return (
            <div
              className={`mt-4 p-4 rounded-xl space-y-2 border ${
                isAuthentic
                  ? "bg-slate-900/90 border-emerald-500/40"
                  : "bg-rose-950/40 border-rose-500/50"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`text-sm font-bold flex items-center gap-1.5 ${
                    isAuthentic ? "text-emerald-300" : "text-rose-300"
                  }`}
                >
                  {isAuthentic ? <CheckCircle2 className="w-4 h-4" /> : <ShieldAlert className="w-4 h-4" />}
                  Trust Status: {displayStatus}
                </span>
                <span className="text-xs font-mono text-slate-400">{qrResult.passport_id || "UNKNOWN"}</span>
              </div>
              <div className="text-xs text-slate-300">
                District: <strong>{qrResult.district_id || "N/A"}</strong> • Artisan:{" "}
                <strong>{displayArtisan}</strong> • Authentic:{" "}
                <strong className={isAuthentic ? "text-emerald-300" : "text-rose-300"}>
                  {isAuthentic ? "Yes (Cryptographically Verified)" : "No (Counterfeit / Revoked / Invalid)"}
                </strong>
              </div>
              {qrResult.product_title_en && (
                <div className="text-xs text-amber-200">Product: {qrResult.product_title_en}</div>
              )}
              {!isAuthentic && (qrResult.revocation_reason || qrResult.message) && (
                <div className="text-xs text-rose-200">
                  Alert: {qrResult.revocation_reason || qrResult.message}
                </div>
              )}
            </div>
          );
        })()}
      </div>

      {/* Public Marketplace of ALL Verified Artisans (Flipkart/Amazon-Style Search + Sort) */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold text-white flex items-center gap-2">
              <ShoppingBag className="w-6 h-6 text-amber-400" />
              All-UP Verified Artisan Marketplace
            </h2>
            <p className="text-sm text-slate-400">
              Browse authentic crafts from every UP artisan directly — zero middlemen, encrypted 13-language chat &amp; Aadhaar-protected ordering.
            </p>
          </div>
          {selectedDistrictFilter && (
            <button
              type="button"
              onClick={onClearDistrictFilter}
              className="px-3 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-200 text-xs font-semibold"
            >
              Filter: {selectedDistrictFilter} ✕ Clear
            </button>
          )}
        </div>

        {/* Search & Price Sort Bar */}
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Banarasi silk, Kanpur leather, brassware, district, or artisan..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-400"
            />
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
          >
            <option value="featured">Sort: Featured</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
        </div>

        {loading ? (
          <div className="text-sm text-slate-400 py-8 text-center">Loading authentic UP crafts...</div>
        ) : filteredProducts.length === 0 ? (
          <div className="glass-card rounded-2xl p-8 text-center space-y-2">
            <Sparkles className="w-8 h-8 text-amber-400 mx-auto" />
            <div className="text-white font-semibold">No products matched your search or filter yet.</div>
            <p className="text-xs text-slate-400">
              Register as an Artisan to publish your first ODOP craft using the Seller Studio!
            </p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredProducts.map((p) => {
              const img = safeImageUrl(p.image_urls?.[0]);
              return (
                <div key={p.product_id} className="glass-card rounded-2xl overflow-hidden flex flex-col justify-between">
                  <div>
                    <div
                      onClick={() => setDetailProduct(p)}
                      className="h-44 bg-gradient-to-br from-slate-800 to-slate-900 flex items-center justify-center relative cursor-pointer"
                    >
                      {img ? (
                        <img src={img} alt={p.title_en} className="w-full h-full object-cover" loading="lazy" />
                      ) : (
                        <div className="text-center px-4">
                          <div className="text-xs font-mono text-amber-400">{p.district_id}</div>
                          <div className="text-sm font-semibold text-slate-200 mt-1">{p.craft_category}</div>
                        </div>
                      )}
                      {p.gi_tag_name && (
                        <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-950/90 text-emerald-300 border border-emerald-500/40">
                          GI: {p.gi_tag_name}
                        </span>
                      )}
                      <span className="absolute bottom-2 right-2 px-2 py-1 rounded-lg bg-black/70 text-[10px] text-slate-200 flex items-center gap-1">
                        <Eye className="w-3 h-3" /> Details
                      </span>
                    </div>

                    <div className="p-4 space-y-2">
                      <div className="text-xs text-amber-400 font-medium">
                        {p.district_id} • {p.artisan_name}
                      </div>
                      <h3
                        onClick={() => setDetailProduct(p)}
                        className="text-base font-bold text-white line-clamp-2 cursor-pointer hover:text-amber-300"
                      >
                        {p.title_en}
                      </h3>
                      {p.title_hi && <p className="text-xs text-slate-400 line-clamp-1">{p.title_hi}</p>}
                      <p className="text-xs text-slate-300 line-clamp-2">{p.description_en}</p>
                      <div className="flex items-center justify-between pt-2">
                        <span className="text-lg font-bold text-emerald-300">{formatInr(p.unit_price_inr)}</span>
                        <span className="text-xs text-slate-400">Min Qty: {p.min_order_qty}</span>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 pt-0 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveProduct(p);
                        setActionMode("order");
                        setQty(p.min_order_qty || 1);
                        setStatusMsg("");
                        setErrorMsg("");
                      }}
                      className="py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition"
                    >
                      Order Direct
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveProduct(p);
                        setActionMode("chat");
                        setStatusMsg("");
                        setErrorMsg("");
                      }}
                      className="py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-semibold flex items-center justify-center gap-1 transition"
                    >
                      <MessageSquare className="w-3.5 h-3.5" /> 13-Lang Chat
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Full Product Detail Modal (Flipkart/Amazon Product View) */}
      {detailProduct && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="glass-card rounded-2xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs text-amber-400 font-semibold">
                  {detailProduct.district_id} • {detailProduct.artisan_name}
                </div>
                <h3 className="text-xl font-bold text-white">{detailProduct.title_en}</h3>
                {detailProduct.title_hi && <p className="text-xs text-slate-400">{detailProduct.title_hi}</p>}
              </div>
              <button type="button" onClick={() => setDetailProduct(null)} className="text-slate-400 hover:text-white">
                ✕
              </button>
            </div>
            {safeImageUrl(detailProduct.image_urls?.[0]) && (
              <img
                src={safeImageUrl(detailProduct.image_urls[0])}
                alt={detailProduct.title_en}
                className="w-full h-56 object-cover rounded-xl border border-slate-700"
              />
            )}
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-900 border border-slate-800">
              <span className="text-2xl font-extrabold text-emerald-300">{formatInr(detailProduct.unit_price_inr)}</span>
              <span className="text-xs text-slate-300">
                Min Order Qty: <strong>{detailProduct.min_order_qty}</strong> • Category: <strong>{detailProduct.craft_category}</strong>
              </span>
            </div>
            <p className="text-sm text-slate-200 leading-relaxed">{detailProduct.description_en}</p>
            {detailProduct.description_hi && (
              <p className="text-xs text-slate-400 leading-relaxed">{detailProduct.description_hi}</p>
            )}
            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  const p = detailProduct;
                  setDetailProduct(null);
                  setActiveProduct(p);
                  setActionMode("order");
                  setQty(p.min_order_qty || 1);
                  setStatusMsg("");
                  setErrorMsg("");
                }}
                className="py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
              >
                Order Direct Now
              </button>
              <button
                type="button"
                onClick={() => {
                  const p = detailProduct;
                  setDetailProduct(null);
                  setActiveProduct(p);
                  setActionMode("chat");
                  setStatusMsg("");
                  setErrorMsg("");
                }}
                className="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white border border-slate-600 font-semibold text-sm"
              >
                Chat in 13 Languages
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Order / Start Chat Modal */}
      {activeProduct && actionMode && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="glass-card rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-white">
                  {actionMode === "order" ? "Place KYC-Protected Direct Order" : "Start Encrypted 13-Lang Chat"}
                </h3>
                <p className="text-xs text-slate-400">{activeProduct.title_en}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveProduct(null);
                  setActionMode(null);
                }}
                className="text-slate-400 hover:text-white text-sm"
              >
                ✕
              </button>
            </div>

            {!user || user.role !== "buyer" ? (
              <div className="space-y-3">
                <p className="text-sm text-amber-200">
                  {user
                    ? `You are signed in as ${user.role}. Switch to a Customer/Buyer account to place orders or start buyer inquiries.`
                    : `Please login as a Customer/Buyer first to place orders or chat directly with ${activeProduct.artisan_name}.`}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setActiveProduct(null);
                    setActionMode(null);
                    onOpenAuth("buyer");
                  }}
                  className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-sm"
                >
                  Login / Register as Customer
                </button>
              </div>
            ) : (
              <form onSubmit={handleActionSubmit} className="space-y-3">
                {actionMode === "order" ? (
                  <>
                    <div>
                      <label className="text-xs text-slate-400">Quantity (Min {activeProduct.min_order_qty})</label>
                      <input
                        type="number"
                        min={activeProduct.min_order_qty || 1}
                        max={500}
                        value={qty}
                        onChange={(e) => setQty(e.target.value)}
                        className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-xs text-slate-400">Shipping City</label>
                        <input
                          type="text"
                          required
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
                        />
                      </div>
                      <div>
                        <label className="text-xs text-slate-400">Country</label>
                        <input
                          type="text"
                          required
                          value={country}
                          onChange={(e) => setCountry(e.target.value)}
                          className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
                        />
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <label className="text-xs text-slate-400">Your Incoming Language (Auto-Translated)</label>
                      <select
                        value={buyerLang}
                        onChange={(e) => setBuyerLang(e.target.value)}
                        className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
                      >
                        <option value="en">English (Global)</option>
                        <option value="hi">हिन्दी (Hindi)</option>
                        <option value="gu">ગુજરાતી (Gujarati)</option>
                        <option value="mr">मराठी (Marathi)</option>
                        <option value="ta">தமிழ் (Tamil)</option>
                        <option value="te">తెలుగు (Telugu)</option>
                        <option value="bn">বাংলা (Bengali)</option>
                        <option value="pa">ਪੰਜਾਬੀ (Punjabi)</option>
                        <option value="fr">Français (French)</option>
                        <option value="de">Deutsch (German)</option>
                        <option value="es">Español (Spanish)</option>
                        <option value="ja">日本語 (Japanese)</option>
                        <option value="ar">العربية (Arabic)</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs text-slate-400">Message to {activeProduct.artisan_name}</label>
                      <textarea
                        rows={3}
                        required
                        value={chatMsg}
                        onChange={(e) => setChatMsg(e.target.value)}
                        className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
                      />
                    </div>
                  </>
                )}

                {errorMsg && <div className="text-xs text-rose-300 bg-rose-500/15 p-2.5 rounded-lg">{errorMsg}</div>}
                {statusMsg && <div className="text-xs text-emerald-300 bg-emerald-500/15 p-2.5 rounded-lg">{statusMsg}</div>}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-bold text-sm"
                >
                  {submitting ? "Processing..." : actionMode === "order" ? "Confirm Order" : "Send Encrypted Message"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
