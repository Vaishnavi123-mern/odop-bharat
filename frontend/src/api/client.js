/**
 * Zero-Trust API Client for ODOP Bharat FastAPI Backend (v0.4.3).
 * - Enforces HTTPS / localhost allowlist on API_BASE_URL (blocks endpoint hijacking).
 * - Enforces 20s AbortController timeout & no-referrer / credentials: omit.
 * - Parses JSON with prototype-pollution reviver (safeJsonParse).
 * - Attaches X-Device-ID fingerprint on Auth & Help Center appeal requests.
 * - Attaches Bearer JWT from sessionStorage only.
 * - Automatically sends cryptographic Idempotency-Key on order & decision writes.
 * - Auto-wipes session on 401 Unauthorized & freezes API surface against monkey-patching.
 */

import {
  clearSession,
  getDeviceFingerprint,
  loadSession,
  newIdempotencyKey,
  safeJsonParse,
  validateApiBaseUrl,
} from "../utils/security";

export const API_BASE_URL = validateApiBaseUrl(import.meta.env.VITE_API_BASE_URL);

let onUnauthorizedCallback = null;

export function setUnauthorizedHandler(fn) {
  onUnauthorizedCallback = fn;
}

function requireValidId(rawId, label) {
  const clean = typeof rawId === "string" ? rawId.trim() : "";
  if (!/^[A-Za-z0-9_-]{4,64}$/.test(clean)) {
    throw new Error(`Invalid ${label}.`);
  }
  return encodeURIComponent(clean);
}

async function apiRequest(
  path,
  { method = "GET", body = null, auth = false, idempotent = false, sendDeviceId = false } = {}
) {
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  const headers = { Accept: "application/json" };
  if (body !== null && !isFormData) {
    headers["Content-Type"] = "application/json";
  }
  if (auth) {
    const session = loadSession();
    if (session?.access_token) {
      headers.Authorization = `Bearer ${session.access_token}`;
    }
  }
  if (idempotent) {
    headers["Idempotency-Key"] = newIdempotencyKey();
  }
  if (sendDeviceId) {
    headers["X-Device-ID"] = await getDeviceFingerprint();
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);

  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== null ? (isFormData ? body : JSON.stringify(body)) : undefined,
      signal: controller.signal,
      credentials: "omit",
      referrerPolicy: "no-referrer",
    });

    const text = await res.text();
    let data = null;
    try {
      data = text ? safeJsonParse(text) : null;
    } catch {
      data = null;
    }

    if (res.status === 401 && auth) {
      clearSession();
      if (typeof onUnauthorizedCallback === "function") {
        onUnauthorizedCallback();
      }
    }

    if (!res.ok) {
      let msg = `Request failed (${res.status})`;
      if (data?.detail) {
        if (typeof data.detail === "string") {
          msg = data.detail;
        } else if (Array.isArray(data.detail) && data.detail[0]?.msg) {
          msg = data.detail.map((d) => d.msg).join(" | ");
        }
      }
      throw new Error(msg);
    }

    return data;
  } catch (err) {
    if (err.name === "AbortError") {
      throw new Error("Server timed out. Please check if backend is running.");
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export const api = Object.freeze({
  // Health & Public Spatial / Subsidies
  health: () => apiRequest("/api/health"),
  getDistricts: (lowExportOnly = false) =>
    apiRequest(`/api/spatial/districts?low_export_only=${lowExportOnly ? "true" : "false"}`),
  getDistrictDetail: (districtId) => apiRequest(`/api/spatial/districts/${encodeURIComponent(districtId)}`),
  getLanguages: () => apiRequest("/api/spatial/languages"),
  calcMarginMoney: (payload) => apiRequest("/api/subsidies/margin-money", { method: "POST", body: payload }),
  calcMda: (payload) => apiRequest("/api/subsidies/mda", { method: "POST", body: payload }),

  // Auth + Mandatory 2-Step Email OTP MFA + Device Anti-Abuse Header
  register: (payload) => apiRequest("/api/auth/register", { method: "POST", body: payload, sendDeviceId: true }),
  login: (payload) => apiRequest("/api/auth/login", { method: "POST", body: payload, sendDeviceId: true }),
  verifyOtp: (payload) => apiRequest("/api/auth/verify-otp", { method: "POST", body: payload, sendDeviceId: true }),
  resendOtp: (payload) => apiRequest("/api/auth/resend-otp", { method: "POST", body: payload, sendDeviceId: true }),
  logout: () => apiRequest("/api/auth/logout", { method: "POST", auth: true }),
  me: () => apiRequest("/api/auth/me", { auth: true }),

  // Help Center Blocked-Device Appeals & Officer Unblock Queue
  submitDeviceAppeal: (payload) =>
    apiRequest("/api/help/device-appeal", { method: "POST", body: payload, sendDeviceId: true }),
  listDeviceAppeals: () => apiRequest("/api/verifier/device-appeals", { auth: true }),
  decideDeviceAppeal: (appealId, payload) =>
    apiRequest(`/api/verifier/device-appeals/${encodeURIComponent(appealId)}/decide`, {
      method: "POST",
      body: payload,
      auth: true,
    }),

  // Aadhaar KYC Vault
  verifyAadhaar: (payload) => apiRequest("/api/kyc/aadhaar/verify", { method: "POST", body: payload, auth: true }),
  getKycStatus: () => apiRequest("/api/kyc/status", { auth: true }),

  // Public Marketplace & Products
  listPublicProducts: (districtId = "") =>
    apiRequest(`/api/products${districtId ? `?district_id=${encodeURIComponent(districtId)}` : ""}`),
  listMyProducts: () => apiRequest("/api/products/mine", { auth: true }),
  createProduct: (payload) => apiRequest("/api/products", { method: "POST", body: payload, auth: true }),

  // Zero-Login Cryptographic QR Passport
  verifyPassportById: (passportId) => apiRequest(`/api/passport/${encodeURIComponent(passportId)}`),
  verifyPassportQr: (qrPayload) =>
    apiRequest("/api/passport/verify", { method: "POST", body: { qr_token: qrPayload } }),

  // 100% Offline AI Craft Studio (Artisan)
  generateOfflineCatalog: (payload) =>
    apiRequest("/api/ai/catalog-generate", { method: "POST", body: { ...payload, mode: "offline" }, auth: true }),

  // Encrypted 13-Language Buyer <-> Artisan Chat
  createInquiry: (payload) => apiRequest("/api/inquiries", { method: "POST", body: payload, auth: true }),
  listMyInquiries: () => apiRequest("/api/inquiries/mine", { auth: true }),
  getInquiryThread: (id) => apiRequest(`/api/inquiries/${encodeURIComponent(id)}`, { auth: true }),
  sendInquiryMessage: (id, payload) =>
    apiRequest(`/api/inquiries/${encodeURIComponent(id)}/messages`, { method: "POST", body: payload, auth: true }),
  updateChatLanguage: (id, preferredLanguage) =>
    apiRequest(`/api/inquiries/${encodeURIComponent(id)}/language`, {
      method: "PATCH",
      body: { preferred_language: preferredLanguage },
      auth: true,
    }),

  // Commerce & Fair B2B Bulk Allocator (KYC-Gated + Idempotency-Key)
  createDirectOrder: (payload) =>
    apiRequest("/api/orders/direct", { method: "POST", body: payload, auth: true, idempotent: true }),
  listMyOrders: () => apiRequest("/api/orders/mine", { auth: true }),
  createBulkOrder: (payload) =>
    apiRequest("/api/orders/bulk", { method: "POST", body: payload, auth: true, idempotent: true }),
  listMyAllocations: () => apiRequest("/api/orders/allocations/mine", { auth: true }),
  respondAllocation: (allocId, payload) =>
    apiRequest(`/api/orders/allocations/${encodeURIComponent(allocId)}/consent`, {
      method: "POST",
      body: payload,
      auth: true,
    }),

  // Phase 2 Artisan Seller Studio V2 (Strict RBAC + Anti-IDOR + Audit Logged)
  getSellerSummary: () => apiRequest("/api/seller/dashboard-summary", { auth: true }),
  updateSellerProduct: (productId, payload) =>
    apiRequest(`/api/seller/products/${requireValidId(productId, "product ID")}`, {
      method: "PATCH",
      body: payload,
      auth: true,
    }),
  listSellerCertificates: () => apiRequest("/api/seller/certificates", { auth: true }),
  listSellerOrders: () => apiRequest("/api/seller/orders", { auth: true }),
  updateSellerOrderStatus: (orderId, payload) =>
    apiRequest(`/api/seller/orders/${requireValidId(orderId, "order ID")}/status`, {
      method: "PATCH",
      body: payload,
      auth: true,
      idempotent: true,
    }),

  // Artisan Batches & District Officer Verifier Console
  listMyBatches: () => apiRequest("/api/batches/mine", { auth: true }),
  createBatch: (payload) => apiRequest("/api/batches", { method: "POST", body: payload, auth: true }),
  submitBatch: (batchId, payload) =>
    apiRequest(`/api/batches/${encodeURIComponent(batchId)}/submit`, { method: "POST", body: payload, auth: true }),
  listVerifierQueue: () => apiRequest("/api/verifier/queue", { auth: true }),
  decideBatch: (batchId, payload) =>
    apiRequest(`/api/verifier/batches/${encodeURIComponent(batchId)}/decide`, {
      method: "POST",
      body: payload,
      auth: true,
      idempotent: true,
    }),
  verifyAuditChain: () => apiRequest("/api/verifier/audit/verify", { auth: true }),
  createAuditCheckpoint: () => apiRequest("/api/verifier/audit/checkpoint", { method: "POST", auth: true }),

  // Customer Profile, Avatar (EXIF-stripped WebP), & Saved Addresses (MongoDB Sync)
  getCustomerProfile: () => apiRequest("/api/customer/profile", { auth: true }),
  updateCustomerProfile: (payload) =>
    apiRequest("/api/customer/profile", { method: "PATCH", body: payload, auth: true }),
  uploadCustomerAvatar: (file) => {
    const fd = new FormData();
    fd.append("file", file);
    return apiRequest("/api/customer/avatar", { method: "POST", body: fd, auth: true });
  },
  uploadSellerProductImage: (file) => {
    const fd = new FormData();
    fd.append("file", file);
    return apiRequest("/api/seller/products/upload-image", { method: "POST", body: fd, auth: true });
  },
  deleteCustomerAvatar: () => apiRequest("/api/customer/avatar", { method: "DELETE", auth: true }),
  listCustomerAddresses: () => apiRequest("/api/customer/addresses", { auth: true }),
  createCustomerAddress: (payload) =>
    apiRequest("/api/customer/addresses", { method: "POST", body: payload, auth: true }),
  deleteCustomerAddress: (addressId) =>
    apiRequest(`/api/customer/addresses/${requireValidId(addressId, "address ID")}`, {
      method: "DELETE",
      auth: true,
    }),

  // Customer Persistent Cart & Wishlist (MongoDB Sync)
  getCustomerCart: () => apiRequest("/api/customer/cart", { auth: true }),
  upsertCustomerCartItem: (payload) =>
    apiRequest("/api/customer/cart/items", { method: "POST", body: payload, auth: true }),
  removeCustomerCartItem: (productId) =>
    apiRequest(`/api/customer/cart/items/${requireValidId(productId, "product ID")}`, {
      method: "DELETE",
      auth: true,
    }),
  clearCustomerCart: () => apiRequest("/api/customer/cart", { method: "DELETE", auth: true }),
  getCustomerWishlist: () => apiRequest("/api/customer/wishlist", { auth: true }),
  addCustomerWishlist: (productId) =>
    apiRequest(`/api/customer/wishlist/${requireValidId(productId, "product ID")}`, {
      method: "POST",
      auth: true,
    }),
  removeCustomerWishlist: (productId) =>
    apiRequest(`/api/customer/wishlist/${requireValidId(productId, "product ID")}`, {
      method: "DELETE",
      auth: true,
    }),

  // Verified Buyer Product Reviews & Flipkart-Style Live Order Tracking / Cancel / Return
  listProductReviews: (productId) =>
    apiRequest(`/api/products/${requireValidId(productId, "product ID")}/reviews`),
  createProductReview: (productId, payload) =>
    apiRequest(`/api/products/${requireValidId(productId, "product ID")}/reviews`, {
      method: "POST",
      body: payload,
      auth: true,
    }),
  getOrderTracking: (orderId) =>
    apiRequest(`/api/orders/${requireValidId(orderId, "order ID")}/tracking`, { auth: true }),
  cancelOrder: (orderId, reason) =>
    apiRequest(`/api/orders/${requireValidId(orderId, "order ID")}/cancel`, {
      method: "POST",
      body: { reason },
      auth: true,
      idempotent: true,
    }),
  requestOrderReturn: (orderId, reason) =>
    apiRequest(`/api/orders/${requireValidId(orderId, "order ID")}/return`, {
      method: "POST",
      body: { reason },
      auth: true,
      idempotent: true,
    }),

  // Hardened Checkout Payments (COD + Google Pay / UPI + Razorpay Test) & CSP-Safe GST Tax Invoice
  createPaymentIntent: (payload) =>
    apiRequest("/api/customer/payments/intent", {
      method: "POST",
      body: payload,
      auth: true,
      idempotent: true,
    }),
  confirmPaymentIntent: (payload) =>
    apiRequest("/api/customer/payments/confirm", {
      method: "POST",
      body: payload,
      auth: true,
      idempotent: true,
    }),
  getOrderInvoice: (orderId) =>
    apiRequest(`/api/customer/orders/${requireValidId(orderId, "order ID")}/invoice`, { auth: true }),

  // Phase 4: GI QR Passport Revoke + Seller Payout Profile & Ledger + Officer Escrow/DBT/Disputes + Support/Notices
  revokePassport: (passportId, reason) =>
    apiRequest(`/api/verifier/passports/${requireValidId(passportId, "passport ID")}/revoke`, {
      method: "POST",
      body: { reason },
      auth: true,
      idempotent: true,
    }),
  getSellerPayoutProfile: () =>
    apiRequest("/api/seller/payout-profile", { auth: true }),
  saveSellerPayoutProfile: (payload) =>
    apiRequest("/api/seller/payout-profile", {
      method: "PUT",
      body: payload,
      auth: true,
      idempotent: true,
    }),
  getSellerEarningsLedger: () =>
    apiRequest("/api/seller/earnings-ledger", { auth: true }),
  getOfficerGovernanceSummary: () =>
    apiRequest("/api/officer/governance/summary", { auth: true }),
  listOfficerEscrowQueue: () =>
    apiRequest("/api/officer/escrow/queue", { auth: true }),
  verifyArtisanPayoutProfile: (artisanId) =>
    apiRequest(`/api/officer/artisans/${requireValidId(artisanId, "artisan ID")}/verify-payout-profile`, {
      method: "POST",
      auth: true,
      idempotent: true,
    }),
  releaseOfficerDbtPayout: (orderId, payload) =>
    apiRequest(`/api/officer/escrow/${requireValidId(orderId, "order ID")}/release-dbt`, {
      method: "POST",
      body: payload,
      auth: true,
      idempotent: true,
    }),
  resolveOfficerDispute: (orderId, payload) =>
    apiRequest(`/api/officer/disputes/${requireValidId(orderId, "order ID")}/resolve`, {
      method: "POST",
      body: payload,
      auth: true,
      idempotent: true,
    }),
  listSupportTickets: (scope = "all") =>
    apiRequest(`/api/support/tickets?scope=${encodeURIComponent(scope === "mine" ? "mine" : "all")}`, { auth: true }),
  createSupportTicket: (payload) =>
    apiRequest("/api/support/tickets", {
      method: "POST",
      body: payload,
      auth: true,
      idempotent: true,
    }),
  replySupportTicket: (ticketId, payload) =>
    apiRequest(`/api/support/tickets/${requireValidId(ticketId, "ticket ID")}/reply`, {
      method: "POST",
      body: payload,
      auth: true,
      idempotent: true,
    }),
  listDistrictNotices: () =>
    apiRequest("/api/support/notices", { auth: true }),
  createDistrictNotice: (payload) =>
    apiRequest("/api/support/notices", {
      method: "POST",
      body: payload,
      auth: true,
      idempotent: true,
    }),
  // Phase 5: Universal Lookup, AI Tier-1 Concierge, Multi-Officer Load Balancer & 24/7 Security Sentinel
  officerLookup: (query) =>
    apiRequest(`/api/officer/lookup?q=${encodeURIComponent(String(query || "").trim().slice(0, 80))}`, { auth: true }),
  supportAiTriage: (payload) =>
    apiRequest("/api/support/ai-triage", {
      method: "POST",
      body: payload,
      auth: true,
    }),
  getOfficerTeamWorkload: () =>
    apiRequest("/api/officer/team/workload", { auth: true }),
  updateOfficerAvailability: (payload) =>
    apiRequest("/api/officer/profile/availability", {
      method: "PATCH",
      body: payload,
      auth: true,
    }),
  listSecurityIncidents: () =>
    apiRequest("/api/officer/security/incidents", { auth: true }),
  containSecurityIncident: (incidentId, payload = {}) =>
    apiRequest(`/api/officer/security/incidents/${requireValidId(incidentId, "incident ID")}/contain`, {
      method: "POST",
      body: payload,
      auth: true,
      sendDeviceId: true,
    }),
  containAllSecurityIncidents: () =>
    apiRequest("/api/officer/security/incidents/contain-all", {
      method: "POST",
      auth: true,
      sendDeviceId: true,
    }),
  simulateDemoThreat: () =>
    apiRequest("/api/officer/security/incidents/simulate-demo", {
      method: "POST",
      auth: true,
    }),
});
