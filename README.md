# ODOP Bharat — Uttar Pradesh One District, One Product Heritage Marketplace

**Live Production App:** [https://odop-bharat.vercel.app](https://odop-bharat.vercel.app)  
**Built for:** Hack Uttar Pradesh 2026 (*ODOP & Cultural Heritage Tech*)  
**Team SigmaShield:** Piyush Tripathi (Backend & Security Architecture) & Vaishnavi Tripathi (Frontend & UI/UX) — Kanpur, UP

## What ODOP Bharat Solves
Uttar Pradesh's **75 districts** and **81+ GI-tagged crafts** (₹93,000 Cr+ ODOP exports) suffer from middlemen taking 30–50% margins and counterfeit handicrafts eroding buyer trust. **ODOP Bharat** connects verified UP artisans directly to domestic and global buyers with **0% platform commission**, cryptographic QR provenance, Government Escrow → DBT settlements, and District DIC Officer governance.

## Three Role-Isolated Portals
1. **Customer Marketplace (`buyer`):**
   - 75-District Interactive 3D UP Map, Hindi/English toggle, Voice Search, District Craft Stories, and CraftAI (13 languages).
   - Server-synced Profile & EXIF-stripped WebP Avatar (`user_avatars`), Saved Addresses, Persistent Cart & Wishlist, Aadhaar Verhoeff KYC Vault.
   - Red-team hardened Checkout (**COD + Google Pay / UPI + Razorpay Test Mode**), 4-stage Live Order Tracking, Cancel/7-Day Return, Verified-Purchase Reviews, and **CSP-safe Printable GST Tax Invoice** with 16-char server-signed Integrity Hash.
2. **Artisan Seller Studio (`artisan`):**
   - Offline Voice-First AI Catalog Generator, Product & Batch Lifecycle Management, Cryptographic GI Certificates.
   - **HMAC-SHA256 QR Packing Seal** generation on order dispatch + Official **GST Tax Invoice** printing.
   - **AES-256-GCM Encrypted Bank/IFSC & UPI Payout Profile**, **3-Box Earnings Ledger** (*In Govt Escrow*, *Ready for DBT*, *Settled with PFMS UTR*), ODOP Margin Money & MDA Subsidy Calculators, 13-Language Encrypted Buyer Chat, and Direct Officer Support Tickets & Notices.
3. **UP District DIC Officer Governance Console (`verifier`, Login-Only):**
   - **District KPI Summary Bar** (District GMV, 5% Govt GST Ledger, Escrow Held, 0% Commission DBT Settled).
   - GI Batch Verification Queue & **1-Click QR Passport Revocation**.
   - **Escrow & 0% Commission DBT Payout Desk** (Sandbox PFMS UTR) + **Return/Refund Dispute Resolution** (mutually exclusive atomic `settled` vs `refunded` lock).
   - Artisan Support Ticket Desk, District Sarkari Notices, Blocked-Device Unblock Appeals, and **SHA-256 Tamper-Evident Audit Chain** Verification & Checkpointing.

## Zero-Trust Security Architecture (80+ Hardened API Endpoints)
- **Identity & Auth:** Argon2id password hashing, mandatory Email OTP MFA (Brevo HTTPS API), JWT `jti` revocation, and device-abuse lockout with officer appeals.
- **Financial Integrity:** Zero client-price trust (`Decimal` → integer `amount_paise`), Pydantic `extra="forbid"`, domain-separated HMAC-SHA256 single-use payment intents, atomic `settled` vs `refunded` locks, and AES-256-GCM bank account encryption.
- **Anti-IDOR & Provenance:** Strict `district_id` and `user_id` ownership checks with 404 masking, `Cache-Control: no-store`, strict CSP (`script-src 'self'`), TrustedHost DNS-rebinding defense, and immutable SHA-256 hash-chained audit logs.

## Tech Stack (100% Free-Tier Production Architecture)
- **Frontend:** React 18, Vite 5, Tailwind CSS, Lucide Icons — deployed on **Vercel**
- **Backend:** FastAPI, Motor (Async MongoDB), Pydantic v2, Cryptography (`AESGCM`), Pillow — deployed on **Render**
- **Database & Mail:** MongoDB Atlas M0 + Brevo HTTPS Transactional OTP API
