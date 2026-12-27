# ODOP Bharat — AI Onboarding, Cryptographic Provenance & 3D Spatial Intelligence

**Hack Uttar Pradesh 2026** | **Track:** ODOP & Cultural Heritage Tech  
**Squad:** Team SigmaShield — **Piyush Tripathi** (Backend & Architecture), **Vaishnavi Tripathi** (Frontend & UI) • Kanpur, UP

---

## Overview
**ODOP Bharat** is a complementary technology layer for Uttar Pradesh's 75-district **One District One Product (ODOP)** ecosystem. Rather than cloning existing portals (`odopup.in` / `ODOPMart`), it connects an artisan's first product photograph to a verifiable Digital Product Passport and B2B buyer discovery:

1. **Artisan Voice & Photo Studio:** Hindi/dialect voice + photo AI catalog drafting with Pydantic validation, manual fallback, and mandatory artisan approval.
2. **Cryptographic Provenance & Trust Timeline:** Canonical UTF-8 sorted-JSON **SHA-256 + HMAC (`v1`)** Digital Product Passports minted via atomic multi-document verifier approval (`verifier_user_id != artisan.user_id`), with zero-PII public QR verification and revocation support.
3. **3D UP Spatial Craft Twin:** Interactive Three.js 75-district Uttar Pradesh map (DataMeet Census-aligned GeoJSON) showing sourced ODOP/GI/export layers and live sanitized platform activity via WebSockets.
4. **Fair B2B Allocator & Scheme Awareness:** Capacity-reserved B2B order splitting (weighted by capacity, workload, consent, and per-artisan caps) plus separate rule-versioned Hindi estimators for UP Margin Money and MDA schemes.

---

## Architecture & Tech Stack
- **Backend:** Python FastAPI (Async), Pydantic v2, WebSockets (`/ws/live-map`), Argon2 (`argon2-cffi`), Short-Lived HS256 JWT (`PyJWT`) + Explicit Revocation, Idempotency Keys
- **Database:** MongoDB Atlas — **15 Indexed Collections** (`users`, `revoked_tokens`, `artisans`, `products`, `product_batches`, `verification_records`, `passports`, `scan_events`, `audit_events`, `audit_checkpoints`, `inquiries`, `orders`, `bulk_orders`, `order_allocations`, `idempotency_keys`)
- **Frontend:** React 18, Vite, Tailwind CSS, Three.js, `html5-qrcode`
- **Storage & AI:** Cloudinary Signed Storage (`public-catalog/` vs `private-evidence/`), Provider-Abstracted Gemini Multimodal (with manual fallback)

---

## Current Repository Structure (Stage 1 Foundation)
```text
odop-bharat/
├── .gitignore
├── README.md
├── docs/
│   └── ODOP_Bharat_Stage1_Proposal.pdf
├── backend/
│   ├── __init__.py
│   ├── requirements.txt
│   ├── .env.example
│   ├── config.py
│   └── db/
│       ├── __init__.py
│       ├── mongo.py
│       └── indexes.py
└── frontend/
    ├── .env.example
    └── package.json
```

---

## Execution Roadmap
- **Stage 1 (Dec 26–31):** Technical proposal, hardened repository scaffold, async MongoDB transaction layer & 15 indexed collections.
- **Stage 2 Sprint (Jan 01–08):**
  - **P0 (Core Prototype):** Auth + RBAC, AI Studio (manual fallback), Verifier atomic approval, Batch QR Passport + Provenance Timeline, Zero-Login Scanner, Buyer Inquiry.
  - **P1 (Differentiators):** Three.js 3D UP Craft Twin + live WS platform events, Fair B2B Allocator, separate Margin Money & MDA Hindi estimators.
  - **P2 (Future Roadmap):** Unit-level serialized QR, ONDC / GeM-ODOP Bazaar exploration, national 770+ district ODOP/DEH expansion.
