/**
 * Frontend Zero-Trust Security Utilities (Hardened):
 * - Prototype-pollution-safe JSON parser (strips __proto__, constructor, prototype).
 * - Session-scoped auth storage (sessionStorage only, auto-wiped on tab close / 401 / idle timeout).
 * - Strict URL sanitizer blocking javascript:, data:, and insecure schemes.
 * - BiDi Trojan-Source & control-character input sanitizer.
 * - CSPRNG Idempotency-Key generator for replay-safe orders (CSPRNG only).
 * - Privacy-safe SHA-256 hardware/browser device fingerprint for Cursor-style anti-farming defense.
 * - Client-side UIDAI Verhoeff pre-check (in-memory only, zero persistence).
 */

const SESSION_KEY = "odop_bharat_session_v1";
const FORBIDDEN_JSON_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const BIDI_AND_CTRL_RE = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g;

let _cachedDeviceFingerprint = null;

export async function getDeviceFingerprint() {
  if (_cachedDeviceFingerprint) return _cachedDeviceFingerprint;
  const nav = typeof navigator !== "undefined" ? navigator : {};
  const scr = typeof screen !== "undefined" ? screen : {};
  const tz =
    typeof Intl !== "undefined" && Intl.DateTimeFormat
      ? Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
      : "UTC";
  const traits = [
    nav.userAgent || "ua",
    nav.language || "en",
    String(nav.hardwareConcurrency || 0),
    String(nav.maxTouchPoints || 0),
    `${scr.width || 0}x${scr.height || 0}x${scr.colorDepth || 0}`,
    tz,
  ].join("|");

  if (typeof crypto !== "undefined" && crypto.subtle && typeof TextEncoder !== "undefined") {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(traits));
    const hex = Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
    _cachedDeviceFingerprint = `dev_${hex.slice(0, 32)}`;
    return _cachedDeviceFingerprint;
  }

  // Deterministic non-PII fallback if WebCrypto subtle is unavailable (e.g. non-secure LAN HTTP)
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < traits.length; i += 1) {
    const ch = traits.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b) >>> 0;
  }
  _cachedDeviceFingerprint = `dev_${h1.toString(16).padStart(8, "0")}${h2.toString(16).padStart(8, "0")}`;
  return _cachedDeviceFingerprint;
}

export function safeJsonParse(rawText) {
  if (typeof rawText !== "string" || !rawText.trim()) return null;
  return JSON.parse(rawText, (key, value) => {
    if (FORBIDDEN_JSON_KEYS.has(key)) return undefined;
    return value;
  });
}

export function sanitizeTextInput(value, maxLen = 1000) {
  return String(value || "").replace(BIDI_AND_CTRL_RE, "").trim().slice(0, maxLen);
}

export function validateApiBaseUrl(rawUrl) {
  const fallback = "http://127.0.0.1:8000";
  if (typeof rawUrl !== "string" || !rawUrl.trim()) return fallback;
  try {
    const parsed = new URL(rawUrl.trim());
    const isLocal = parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost";
    if (parsed.protocol === "https:" || (parsed.protocol === "http:" && isLocal)) {
      return parsed.origin;
    }
  } catch {
    return fallback;
  }
  return fallback;
}

export function loadSession() {
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = safeJsonParse(raw);
    if (!parsed || typeof parsed.access_token !== "string" || !parsed.user?.role) {
      window.sessionStorage.removeItem(SESSION_KEY);
      return null;
    }
    return {
      access_token: parsed.access_token,
      user: {
        id: String(parsed.user.id || ""),
        full_name: String(parsed.user.full_name || ""),
        email: String(parsed.user.email || ""),
        role: String(parsed.user.role || ""),
        district_id: parsed.user.district_id ? String(parsed.user.district_id) : null,
      },
    };
  } catch {
    return null;
  }
}

export function saveSession(authResponse) {
  if (!authResponse?.access_token || !authResponse?.user) return;
  const safeObj = {
    access_token: String(authResponse.access_token),
    user: {
      id: String(authResponse.user.id || ""),
      full_name: String(authResponse.user.full_name || ""),
      email: String(authResponse.user.email || ""),
      role: String(authResponse.user.role || ""),
      district_id: authResponse.user.district_id ? String(authResponse.user.district_id) : null,
    },
  };
  try {
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(safeObj));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function clearSession() {
  try {
    window.sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore
  }
}

export function safeImageUrl(url) {
  if (typeof url !== "string") return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:") return parsed.href;
  } catch {
    return null;
  }
  return null;
}

export function newIdempotencyKey() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `odop_${crypto.randomUUID().replace(/-/g, "")}`;
  }
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    return `odop_${hex}`;
  }
  throw new Error("Cryptographically secure random generator is unavailable in this browser.");
}

export function formatInr(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return "₹0";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(num);
}

// Official UIDAI Verhoeff tables for instant client-side typo check (backend enforces authoritatively)
const _D = Object.freeze([
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
]);
const _P = Object.freeze([
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
  [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
  [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
]);

export function checkVerhoeffClient(rawInput) {
  const digits = String(rawInput || "").replace(/[\s-]+/g, "");
  if (!/^[2-9][0-9]{11}$/.test(digits)) return false;
  if (new Set(digits).size === 1) return false;
  let c = 0;
  for (let i = 0; i < digits.length; i += 1) {
    const ch = digits.charCodeAt(digits.length - 1 - i) - 48;
    c = _D[c][_P[i % 8][ch]];
  }
  return c === 0;
}
