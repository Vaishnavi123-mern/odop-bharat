"""Idempotent, Safe MongoDB Showcase Seed Script for ODOP Bharat (8 Authentic UP GI/ODOP Crafts).

Safety Guarantees:
- Reads MONGO_URI and MONGO_DB_NAME from backend/.env via config.get_settings().
- Uses upsert=True with deterministic IDs (prd_odop_* / art_odop_*): re-running NEVER creates duplicates.
- NEVER deletes, modifies, or touches any existing users, officers, orders, or artisan products.
- Uses local Vercel-served WebP paths (/crafts/*.webp) validated by frontend safeImageUrl().

Usage:
    cd backend
    python seed_odop_showcase_products.py
"""

import asyncio
from datetime import datetime, timezone
from typing import Any, Dict, List

from motor.motor_asyncio import AsyncIOMotorClient

from config import get_settings


SHOWCASE_ARTISANS: List[Dict[str, Any]] = [
    {
        "_id": "art_odop_knp_01",
        "user_id": "usr_odop_knp_01",
        "display_name": "Kanpur Heritage Leatherworks",
        "district_id": "UP-KNP",
        "craft_category": "Leather",
        "kyc_verified": True,
        "export_ready": True,
    },
    {
        "_id": "art_odop_vns_02",
        "user_id": "usr_odop_vns_02",
        "display_name": "Kashi Handloom Weaver Collective",
        "district_id": "UP-VNS",
        "craft_category": "Textiles",
        "kyc_verified": True,
        "export_ready": True,
    },
    {
        "_id": "art_odop_mbd_03",
        "user_id": "usr_odop_mbd_03",
        "display_name": "Peetal Nagri Brass Guild",
        "district_id": "UP-MBD",
        "craft_category": "Metalware",
        "kyc_verified": True,
        "export_ready": True,
    },
    {
        "_id": "art_odop_lko_04",
        "user_id": "usr_odop_lko_04",
        "display_name": "Awadh Chikankari Artisans",
        "district_id": "UP-LKO",
        "craft_category": "Textiles",
        "kyc_verified": True,
        "export_ready": True,
    },
    {
        "_id": "art_odop_bdo_05",
        "user_id": "usr_odop_bdo_05",
        "display_name": "Bhadohi Master Loom Weavers",
        "district_id": "UP-BDO",
        "craft_category": "Carpets",
        "kyc_verified": True,
        "export_ready": True,
    },
    {
        "_id": "art_odop_knj_06",
        "user_id": "usr_odop_knj_06",
        "display_name": "Kannauj Royal Deg-Bhapka Perfumers",
        "district_id": "UP-KNJ",
        "craft_category": "Handicrafts",
        "kyc_verified": True,
        "export_ready": True,
    },
    {
        "_id": "art_odop_bsr_07",
        "user_id": "usr_odop_bsr_07",
        "display_name": "Khurja Glazed Ceramics Studio",
        "district_id": "UP-BSR",
        "craft_category": "Pottery & Terracotta",
        "kyc_verified": True,
        "export_ready": True,
    },
    {
        "_id": "art_odop_sre_08",
        "user_id": "usr_odop_sre_08",
        "display_name": "Saharanpur Sheesham Carvers",
        "district_id": "UP-SRE",
        "craft_category": "Woodcraft",
        "kyc_verified": True,
        "export_ready": True,
    },
]


SHOWCASE_PRODUCTS: List[Dict[str, Any]] = [
    {
        "_id": "prd_odop_knp_01",
        "artisan_id": "art_odop_knp_01",
        "artisan_name": "Kanpur Heritage Leatherworks",
        "district_id": "UP-KNP",
        "title_en": "Kanpur Full-Grain Leather Boots",
        "title_hi": "कानपुर फुल-ग्रेन लेदर बूट्स",
        "craft_category": "Kanpur Leather",
        "gi_tag_name": "Kanpur Saddlery & Leather Craft",
        "description_en": "Hand-stitched Goodyear-welted full-grain leather boots crafted directly by Kanpur Nagar master cobblers with zero middlemen.",
        "description_hi": "कानपुर नगर के कुशल कारीगरों द्वारा हाथ से सिले गए असली फुल-ग्रेन चमड़े के बूट्स।",
        "materials": ["Full-Grain Buffalo Leather", "Cork Footbed", "Brass Eyelets"],
        "unit_price_inr": 2499.0,
        "min_order_qty": 1,
        "image_urls": ["/crafts/kanpur-leather-boots.webp"],
        "status": "active",
    },
    {
        "_id": "prd_odop_vns_02",
        "artisan_id": "art_odop_vns_02",
        "artisan_name": "Kashi Handloom Weaver Collective",
        "district_id": "UP-VNS",
        "title_en": "Banarasi Katan Silk Saree (Gold Zari)",
        "title_hi": "बनारसी कतान सिल्क साड़ी (गोल्ड ज़री)",
        "craft_category": "Banarasi Silk Saree",
        "gi_tag_name": "Banaras Brocades and Sarees",
        "description_en": "Authentic handloom Katan mulberry silk saree woven with intricate Kadwa gold zari motifs in Varanasi.",
        "description_hi": "वाराणसी के हैंडलूम पर शुद्ध कतान सिल्क और असली ज़री से बुनी गई पारंपरिक बनारसी साड़ी।",
        "materials": ["Pure Katan Mulberry Silk", "Tested Gold Zari"],
        "unit_price_inr": 8999.0,
        "min_order_qty": 1,
        "image_urls": ["/crafts/banarasi-silk-saree.webp"],
        "status": "active",
    },
    {
        "_id": "prd_odop_mbd_03",
        "artisan_id": "art_odop_mbd_03",
        "artisan_name": "Peetal Nagri Brass Guild",
        "district_id": "UP-MBD",
        "title_en": "Moradabad Hand-Engraved Brass Urli",
        "title_hi": "मुरादाबाद नक्काशीदार पीतल उरली",
        "craft_category": "Brassware",
        "gi_tag_name": "Moradabad Metal Craft",
        "description_en": "Heavy-gauge solid brass decorative urli bowl featuring traditional floral Nakshi hand engraving from Peetal Nagri.",
        "description_hi": "पीतल नगरी मुरादाबाद के शिल्पकारों द्वारा हाथ से नक्काशी की गई ठोस पीतल की सजावटी उरली।",
        "materials": ["Solid Pure Brass", "Hand-Chiseled Nakshi Finish"],
        "unit_price_inr": 3250.0,
        "min_order_qty": 1,
        "image_urls": ["/crafts/moradabad-brass-urli.webp"],
        "status": "active",
    },
    {
        "_id": "prd_odop_lko_04",
        "artisan_id": "art_odop_lko_04",
        "artisan_name": "Awadh Chikankari Artisans",
        "district_id": "UP-LKO",
        "title_en": "Lucknow Hand-Embroidered Chikankari Kurta",
        "title_hi": "लखनऊ हस्तनिर्मित चिकनकारी कुर्ता",
        "craft_category": "Chikankari",
        "gi_tag_name": "Lucknow Chikan Craft",
        "description_en": "Breathable fine cotton-georgette kurta featuring authentic Bakhiya, Phanda, and Jaali hand Chikankari stitches from Lucknow.",
        "description_hi": "लखनऊ की पारंपरिक बखिया और जाली कढ़ाई से सजा मुलायम चिकनकारी कुर्ता।",
        "materials": ["Fine Cotton Georgette", "Mercerized Cotton Thread"],
        "unit_price_inr": 1899.0,
        "min_order_qty": 1,
        "image_urls": ["/crafts/lucknow-chikankari-kurta.webp"],
        "status": "active",
    },
    {
        "_id": "prd_odop_bdo_05",
        "artisan_id": "art_odop_bdo_05",
        "artisan_name": "Bhadohi Master Loom Weavers",
        "district_id": "UP-BDO",
        "title_en": "Bhadohi Hand-Knotted Wool Carpet (4x6 ft)",
        "title_hi": "भदोही हस्तनिर्मित ऊनी कालीन (4x6 फीट)",
        "craft_category": "Carpets",
        "gi_tag_name": "Handmade Carpet of Bhadohi",
        "description_en": "Heirloom Persian-medallion hand-knotted wool carpet woven by generational artisans in India's Carpet City, Bhadohi.",
        "description_hi": "कालीन नगरी भदोही के पारंपरिक बुनकरों द्वारा हाथ से बुना गया शुद्ध ऊनी कालीन।",
        "materials": ["100% New Zealand & Indian Wool", "Cotton Warp"],
        "unit_price_inr": 6450.0,
        "min_order_qty": 1,
        "image_urls": ["/crafts/bhadohi-handloom-carpet.webp"],
        "status": "active",
    },
    {
        "_id": "prd_odop_knj_06",
        "artisan_id": "art_odop_knj_06",
        "artisan_name": "Kannauj Royal Deg-Bhapka Perfumers",
        "district_id": "UP-KNJ",
        "title_en": "Kannauj Pure Mitti & Sandalwood Attar (12ml)",
        "title_hi": "कन्नौज शुद्ध मिट्टी एवं चंदन इत्र (12ml)",
        "craft_category": "Attar",
        "gi_tag_name": "Kannauj Perfume",
        "description_en": "100% alcohol-free natural attar hydro-distilled in traditional copper deg-bhapka stills on a pure Mysore sandalwood base.",
        "description_hi": "पारंपरिक तांबे की देग-भपका विधि से तैयार 100% शुद्ध और अल्कोहल-मुक्त कन्नौज इत्र।",
        "materials": ["Baked Earth Essence", "Pure Sandalwood Oil", "Cut-Crystal Flacon"],
        "unit_price_inr": 899.0,
        "min_order_qty": 1,
        "image_urls": ["/crafts/kannauj-attar.webp"],
        "status": "active",
    },
    {
        "_id": "prd_odop_bsr_07",
        "artisan_id": "art_odop_bsr_07",
        "artisan_name": "Khurja Glazed Ceramics Studio",
        "district_id": "UP-BSR",
        "title_en": "Khurja Hand-Painted Blue Floral Ceramic Vase",
        "title_hi": "खुर्जा हस्तचित्रित ब्लू सिरेमिक फूलदान",
        "craft_category": "Pottery",
        "gi_tag_name": "Khurja Pottery",
        "description_en": "High-fired stoneware vase hand-painted with signature cobalt-blue and gold Mughal floral motifs from Khurja, Bulandshahr.",
        "description_hi": "खुर्जा (बुलंदशहर) के कुम्हारों द्वारा हाथ से चित्रित कोबाल्ट-ब्लू ग्लेज़्ड सिरेमिक फूलदान।",
        "materials": ["High-Fired Ceramic Clay", "Lead-Free Mineral Glaze"],
        "unit_price_inr": 949.0,
        "min_order_qty": 1,
        "image_urls": ["/crafts/khurja-pottery.webp"],
        "status": "active",
    },
    {
        "_id": "prd_odop_sre_08",
        "artisan_id": "art_odop_sre_08",
        "artisan_name": "Saharanpur Sheesham Carvers",
        "district_id": "UP-SRE",
        "title_en": "Saharanpur Carved Sheesham Jewelry Box",
        "title_hi": "सहारनपुर नक्काशीदार शीशम ज्वेलरी बॉक्स",
        "craft_category": "Woodcraft",
        "gi_tag_name": "Saharanpur Wood Craft",
        "description_en": "Seasoned Indian rosewood (Sheesham) keepsake box with deep floral hand carving and fine brass tarkashi inlay.",
        "description_hi": "सहारनपुर के शिल्पकारों द्वारा शीशम की लकड़ी पर बारीक नक्काशी और पीतल जड़ाई से बना बॉक्स।",
        "materials": ["Seasoned Sheesham Wood", "Solid Brass Inlay & Clasp"],
        "unit_price_inr": 1499.0,
        "min_order_qty": 1,
        "image_urls": ["/crafts/saharanpur-woodcraft.webp"],
        "status": "active",
    },
]


async def seed() -> None:
    settings = get_settings()
    client = AsyncIOMotorClient(settings.MONGO_URI, serverSelectionTimeoutMS=10000)
    db = client[settings.MONGO_DB_NAME]
    now = datetime.now(timezone.utc)

    art_upserted = 0
    for art in SHOWCASE_ARTISANS:
        doc = {**art, "updated_at": now}
        res = await db["artisans"].update_one(
            {"_id": art["_id"]},
            {"$set": doc, "$setOnInsert": {"created_at": now}},
            upsert=True,
        )
        if res.upserted_id or res.modified_count:
            art_upserted += 1

    prd_upserted = 0
    for prd in SHOWCASE_PRODUCTS:
        doc = {**prd, "updated_at": now}
        res = await db["products"].update_one(
            {"_id": prd["_id"]},
            {"$set": doc, "$setOnInsert": {"created_at": now}},
            upsert=True,
        )
        if res.upserted_id or res.modified_count:
            prd_upserted += 1

    total_active = await db["products"].count_documents({"status": "active"})
    print(f"[OK] Seeded/updated {art_upserted} showcase artisans and {prd_upserted} ODOP products.")
    print(f"[OK] Total active products in '{settings.MONGO_DB_NAME}.products': {total_active}")
    client.close()


if __name__ == "__main__":
    asyncio.run(seed())
