"""Official Uttar Pradesh ODOP 75-District Spatial, GI Tag & Export Catalog (Immutable Runtime Access).

Pure Python data module (no fragile relative JSON paths across Windows/Linux/Render).
Sources: UP ODOP Portal, PIB Dec 2025 (81 UP GI Tags), UP Export Promotion Council FY24-25.
"""

from typing import Any, Dict, List, Optional


UP_MACRO_STATS: Dict[str, Any] = {
    "total_districts": 75,
    "total_gi_tags": 81,
    "gi_rank_india": 1,
    "up_total_exports_cr_fy25": 186000,
    "odop_exports_cr_fy25": 93000,
    "low_export_focus_districts_count": 12,
    "data_reference": "UP ODOP & Export Promotion FY 2024-25 / PIB Dec 2025",
}


SUPPORTED_CHAT_LANGUAGES: Dict[str, Dict[str, str]] = {
    "en": {"name_en": "English", "native_name": "English"},
    "hi": {"name_en": "Hindi", "native_name": "हिन्दी"},
    "gu": {"name_en": "Gujarati", "native_name": "ગુજરાતી"},
    "mr": {"name_en": "Marathi", "native_name": "मराठी"},
    "ta": {"name_en": "Tamil", "native_name": "தமிழ்"},
    "te": {"name_en": "Telugu", "native_name": "తెలుగు"},
    "bn": {"name_en": "Bengali", "native_name": "বাংলা"},
    "pa": {"name_en": "Punjabi", "native_name": "ਪੰਜਾਬੀ"},
    "fr": {"name_en": "French", "native_name": "Français"},
    "de": {"name_en": "German", "native_name": "Deutsch"},
    "es": {"name_en": "Spanish", "native_name": "Español"},
    "ja": {"name_en": "Japanese", "native_name": "日本語"},
    "ar": {"name_en": "Arabic", "native_name": "العربية"},
}


LOW_EXPORT_FOCUS_IDS = frozenset(
    {
        "UP-SLN", "UP-MAU", "UP-KSH", "UP-BLP", "UP-BST", "UP-MNP",
        "UP-BLA", "UP-SHV", "UP-JLN", "UP-BND", "UP-KSM", "UP-AZM",
    }
)


def _d(
    district_id: str,
    name_en: str,
    name_hi: str,
    odop_en: str,
    odop_hi: str,
    category: str,
    lat: float,
    lng: float,
    fy25_export_cr: float,
    gi_tags: Optional[List[str]] = None,
) -> Dict[str, Any]:
    is_low = district_id in LOW_EXPORT_FOCUS_IDS
    if fy25_export_cr >= 2500:
        tier = "leader"
    elif is_low or fy25_export_cr < 10:
        tier = "low_export_focus"
    else:
        tier = "emerging"
    return {
        "district_id": district_id,
        "name_en": name_en,
        "name_hi": name_hi,
        "odop_product_en": odop_en,
        "odop_product_hi": odop_hi,
        "craft_category": category,
        "gi_tags": tuple(gi_tags or ()),
        "lat": lat,
        "lng": lng,
        "fy25_export_cr": fy25_export_cr,
        "is_low_export_focus": is_low,
        "export_tier": tier,
    }


UP_DISTRICTS: List[Dict[str, Any]] = [
    _d("UP-AGR", "Agra", "आगरा", "Leather Products & Marble Inlay", "चमड़ा उत्पाद एवं संगमरमर पच्चीकारी", "Leather", 27.1767, 78.0081, 6120.0, ["Agra Durrie", "Agra Leather Footwear"]),
    _d("UP-ALG", "Aligarh", "अलीगढ़", "Locks & Hardware", "ताले एवं हार्डवेयर", "Metalware", 27.8974, 78.0880, 3450.0, ["Aligarh Tala"]),
    _d("UP-AMB", "Ambedkar Nagar", "अम्बेडकर नगर", "Textile Products", "वस्त्र उत्पाद", "Textiles", 26.4071, 82.5361, 145.0, []),
    _d("UP-AMT", "Amethi", "अमेठी", "Moonj Products", "मूंज उत्पाद", "Handicrafts", 26.1541, 81.8142, 32.0, ["Amethi Moonj Craft"]),
    _d("UP-AMR", "Amroha", "अमरोहा", "Musical Instruments (Dholak)", "वाद्य यंत्र (ढोलक)", "Woodcraft", 28.9044, 78.4673, 420.0, ["Amroha Dholak"]),
    _d("UP-AUR", "Auraiya", "औरैया", "Food Processing (Desi Ghee)", "खाद्य प्रसंस्करण (देसी घी)", "Food Processing", 26.4652, 79.5091, 68.0, []),
    _d("UP-AYO", "Ayodhya", "अयोध्या", "Jaggery (Gud)", "गुड़ उत्पाद", "Food Processing", 26.7922, 82.1998, 210.0, []),
    _d("UP-AZM", "Azamgarh", "आजमगढ़", "Black Pottery", "काली मिट्टी की कलाकृतियाँ", "Pottery & Terracotta", 26.0739, 83.1859, 6.8, ["Nizamabad Black Clay Pottery"]),
    _d("UP-BGP", "Baghpat", "बागपत", "Home Furnishings", "होम फर्निशिंग", "Textiles", 28.9428, 77.2276, 510.0, ["Baghpat Home Furnishings"]),
    _d("UP-BHR", "Bahraich", "बहराइच", "Wheat Stalk Handicrafts", "गेहूं के डंठल की कलाकृतियाँ", "Handicrafts", 27.5705, 81.5977, 28.0, []),
    _d("UP-BLA", "Ballia", "बलिया", "Bindi Craft", "बिंदी उत्पाद", "Handicrafts", 25.7582, 84.1487, 4.5, []),
    _d("UP-BLP", "Balrampur", "बलरामपुर", "Food Processing (Pulses)", "खाद्य प्रसंस्करण (दाल)", "Food Processing", 27.4310, 82.1811, 5.2, []),
    _d("UP-BND", "Banda", "बांदा", "Shazar Stone Craft", "शजर पत्थर शिल्प", "Jewellery & Stone", 25.4763, 80.3395, 6.1, ["Banda Shazar Patthar Craft"]),
    _d("UP-BBK", "Barabanki", "बाराबंकी", "Handloom Textile Products", "हथकरघा वस्त्र उत्पाद", "Textiles", 26.9240, 81.1904, 380.0, ["Barabanki Handloom Product"]),
    _d("UP-BRL", "Bareilly", "बरेली", "Zari-Zardozi & Bamboo Craft", "जरी-जरदोजी एवं बांस शिल्प", "Textiles", 28.3670, 79.4304, 1290.0, ["Bareilly Cane and Bamboo Craft", "Bareilly Zari Zardozi"]),
    _d("UP-BST", "Basti", "बस्ती", "Woodcraft", "काष्ठ शिल्प", "Woodcraft", 26.8140, 82.7630, 5.9, []),
    _d("UP-BDO", "Bhadohi", "भदोही", "Handmade Carpets (Dari)", "हस्तनिर्मित कालीन (दरी)", "Carpets", 25.3948, 82.5708, 4850.0, ["Handmade Carpet of Bhadohi"]),
    _d("UP-BJN", "Bijnor", "बिजनौर", "Woodcraft", "काष्ठ शिल्प", "Woodcraft", 29.3724, 78.1358, 390.0, ["Nagina Wood Craft"]),
    _d("UP-BDN", "Budaun", "बदायूँ", "Zari-Zardozi", "जरी-जरदोजी", "Textiles", 28.0337, 79.1205, 195.0, []),
    _d("UP-BSR", "Bulandshahr", "बुलंदशहर", "Ceramic Pottery (Khurja)", "सिरेमिक पॉटरी (खुर्जा)", "Pottery & Terracotta", 28.4070, 77.8498, 890.0, ["Khurja Pottery"]),
    _d("UP-CND", "Chandauli", "चंदौली", "Zari-Zardozi & Black Rice", "जरी-जरदोजी एवं काला चावल", "Textiles", 25.2605, 83.2645, 74.0, ["Chandauli Adamchini Rice"]),
    _d("UP-CTR", "Chitrakoot", "चित्रकूट", "Wooden Toys", "लकड़ी के खिलौने", "Woodcraft", 25.2000, 80.9000, 19.0, []),
    _d("UP-DEO", "Deoria", "देवरिया", "Decorative Products", "सजावटी उत्पाद", "Handicrafts", 26.5024, 83.7791, 42.0, []),
    _d("UP-ETH", "Etah", "एटा", "Ankle Bells & Brass Bells (Ghungroo)", "घुंघरू एवं घंटी उत्पाद", "Metalware", 27.5588, 78.6626, 260.0, ["Jalesar Dhatu Shilp"]),
    _d("UP-ETW", "Etawah", "इटावा", "Textile Products", "वस्त्र उत्पाद", "Textiles", 26.7856, 79.0215, 225.0, []),
    _d("UP-FRK", "Farrukhabad", "फर्रुखाबाद", "Block Printing (Textiles)", "वस्त्र छपाई (ब्लॉक प्रिंटिंग)", "Textiles", 27.3906, 79.5800, 410.0, ["Farrukhabad Cotton Print"]),
    _d("UP-FTP", "Fatehpur", "फतेहपुर", "Bedsheets & Iron Fabrication", "बेडशीट एवं आयरन फैब्रिकेशन", "Textiles", 25.9280, 80.8130, 88.0, []),
    _d("UP-FZD", "Firozabad", "फिरोजाबाद", "Glassware & Bangles", "कांच उत्पाद एवं चूड़ियाँ", "Glassware", 27.1591, 78.3957, 2950.0, ["Firozabad Glass"]),
    _d("UP-GBN", "Gautam Buddha Nagar", "गौतम बुद्ध नगर", "Readymade Garments", "रेडीमेड गारमेंट्स", "Textiles", 28.4744, 77.5040, 22400.0, []),
    _d("UP-GZB", "Ghaziabad", "गाजियाबाद", "Engineering Goods", "इंजीनियरिंग उत्पाद", "Metalware", 28.6692, 77.4538, 12800.0, []),
    _d("UP-GZP", "Ghazipur", "गाजीपुर", "Jute Wall Hanging", "जूट वॉल हैंगिंग", "Handicrafts", 25.5878, 83.5783, 65.0, ["Ghazipur Wall Hanging"]),
    _d("UP-GND", "Gonda", "गोंडा", "Food Processing (Pulses)", "खाद्य प्रसंस्करण (दाल)", "Food Processing", 27.1340, 81.9619, 44.0, []),
    _d("UP-GKP", "Gorakhpur", "गोरखपुर", "Terracotta Craft", "टेराकोटा शिल्प", "Pottery & Terracotta", 26.7606, 83.3732, 340.0, ["Gorakhpur Terracotta"]),
    _d("UP-HMR", "Hamirpur", "हमीरपुर", "Handmade Shoes (Juti)", "हस्तनिर्मित जूती", "Leather", 25.9570, 80.1504, 24.0, []),
    _d("UP-HPR", "Hapur", "हापुड़", "Home Furnishings", "होम फर्निशिंग", "Textiles", 28.7306, 77.7759, 640.0, ["Pilkhuwa Hand Block Print Textile"]),
    _d("UP-HRD", "Hardoi", "हरदोई", "Handloom Craft", "हथकरघा शिल्प", "Textiles", 27.3943, 80.1311, 95.0, []),
    _d("UP-HTR", "Hathras", "हाथरस", "Hing (Asafoetida)", "हींग प्रसंस्करण", "Food Processing", 27.5951, 78.0507, 460.0, ["Hathras Hing"]),
    _d("UP-JLN", "Jalaun", "जालौन", "Handmade Paper Art", "हस्तनिर्मित कागज कला", "Handicrafts", 26.1445, 79.3368, 7.2, ["Kalpi Handmade Paper"]),
    _d("UP-JNP", "Jaunpur", "जौनपुर", "Woolen Carpets (Dari)", "ऊनी कालीन (दरी)", "Carpets", 25.7464, 82.6837, 155.0, ["Jaunpur Imarti"]),
    _d("UP-JHS", "Jhansi", "झांसी", "Soft Toys", "सॉफ्ट टॉयज", "Handicrafts", 25.4484, 78.5685, 115.0, []),
    _d("UP-KNJ", "Kannauj", "कन्नौज", "Perfume (Attar)", "इत्र (अत्तर)", "Handicrafts", 27.0514, 79.9137, 680.0, ["Kannauj Perfume"]),
    _d("UP-KND", "Kanpur Dehat", "कानपुर देहात", "Aluminium Utensils", "एल्यूमिनियम बर्तन", "Metalware", 26.4148, 79.9477, 290.0, []),
    _d("UP-KNP", "Kanpur Nagar", "कानपुर नगर", "Leather Products", "चमड़ा उत्पाद", "Leather", 26.4499, 80.3319, 10401.0, ["Kanpur Saddlery"]),
    _d("UP-KSG", "Kasganj", "कासगंज", "Zari-Zardozi", "जरी-जरदोजी", "Textiles", 27.8065, 78.6458, 120.0, []),
    _d("UP-KSM", "Kaushambi", "कौशाम्बी", "Food Processing (Banana)", "खाद्य प्रसंस्करण (केला)", "Food Processing", 25.5317, 81.3752, 4.9, []),
    _d("UP-KSH", "Kushinagar", "कुशीनगर", "Banana Fiber Products", "केला रेशा उत्पाद", "Handicrafts", 26.7399, 83.8869, 5.6, []),
    _d("UP-LKP", "Lakhimpur Kheri", "लखीमपुर खीरी", "Tribal Craft", "जनजातीय शिल्प", "Handicrafts", 27.9462, 80.7787, 36.0, []),
    _d("UP-LLT", "Lalitpur", "ललितपुर", "Zari Silk Sarees", "जरी सिल्क साड़ी", "Textiles", 24.6912, 78.4138, 48.0, []),
    _d("UP-LKO", "Lucknow", "लखनऊ", "Chikankari & Zari-Zardozi", "चिकनकारी एवं जरी-जरदोजी", "Textiles", 26.8467, 80.9462, 3180.0, ["Lucknow Chikan Craft", "Lucknow Zardozi", "Malihabadi Dusseheri Mango"]),
    _d("UP-MRJ", "Maharajganj", "महराजगंज", "Furniture & Woodcraft", "फर्नीचर एवं काष्ठ शिल्प", "Woodcraft", 27.1444, 83.5621, 52.0, []),
    _d("UP-MHB", "Mahoba", "महोबा", "Gaura Stone Craft", "गौरा पत्थर शिल्प", "Jewellery & Stone", 25.2921, 79.8724, 29.0, ["Mahoba Gaura Patthar Hastashilp", "Mahoba Desawari Pan"]),
    _d("UP-MNP", "Mainpuri", "मैनपुरी", "Tarkashi Art", "तारकशी कला", "Woodcraft", 27.2352, 79.0281, 6.4, ["Mainpuri Tarkashi"]),
    _d("UP-MTR", "Mathura", "मथुरा", "Sanitary Fittings & Thakurji Poshaak", "सैनिटरी फिटिंग एवं ठाकुरजी पोशाक", "Metalware", 27.4924, 77.6737, 820.0, ["Mathura Sanjhi Craft"]),
    _d("UP-MAU", "Mau", "मऊ", "Powerloom Textile", "पावरलूम वस्त्र", "Textiles", 25.9417, 83.5611, 7.8, ["Mau Saree"]),
    _d("UP-MRT", "Meerut", "मेरठ", "Sports Goods", "खेल का सामान", "Handicrafts", 28.9845, 77.7064, 4120.0, ["Meerut Scissors"]),
    _d("UP-MZP", "Mirzapur", "मिर्जापुर", "Handmade Carpets & Brassware", "हस्तनिर्मित कालीन एवं पीतल बर्तन", "Carpets", 25.1337, 82.5644, 2640.0, ["Mirzapur Handmade Dari", "Mirzapur Pital Bartan"]),
    _d("UP-MBD", "Moradabad", "मुरादाबाद", "Metal Craft (Brassware)", "धातु शिल्प (पीतल नगरी)", "Metalware", 28.8386, 78.7733, 10391.0, ["Moradabad Metal Craft"]),
    _d("UP-MZN", "Muzaffarnagar", "मुजफ्फरनगर", "Jaggery Products", "गुड़ उत्पाद", "Food Processing", 29.4727, 77.7085, 730.0, ["Muzaffarnagar Gur"]),
    _d("UP-PLB", "Pilibhit", "पीलीभीत", "Flute (Bansuri)", "बांसुरी शिल्प", "Woodcraft", 28.6331, 79.8044, 82.0, ["Pilibhit Bansuri"]),
    _d("UP-PRG", "Pratapgarh", "प्रतापगढ़", "Food Processing (Amla)", "खाद्य प्रसंस्करण (आंवला)", "Food Processing", 25.8971, 81.9453, 130.0, ["Pratapgarh Aonla"]),
    _d("UP-PRY", "Prayagraj", "प्रयागराज", "Moonj Products", "मूंज उत्पाद", "Handicrafts", 25.4358, 81.8463, 240.0, ["Allahabad Surkha Guava", "Prayagraj Moonj Craft"]),
    _d("UP-RBL", "Rae Bareli", "रायबरेली", "Woodwork", "काष्ठ कला", "Woodcraft", 26.2345, 81.2409, 76.0, []),
    _d("UP-RMP", "Rampur", "रामपुर", "Patchwork & Zari Applique", "पैचवर्क एवं जरी एप्लिक", "Textiles", 28.7983, 79.0220, 490.0, ["Rampur Patchwork"]),
    _d("UP-SRE", "Saharanpur", "सहारनपुर", "Wood Carving", "काष्ठ नक्काशी", "Woodcraft", 29.9680, 77.5552, 2380.0, ["Saharanpur Wood Craft"]),
    _d("UP-SBL", "Sambhal", "संभल", "Horn & Bone Handicraft", "सींग एवं हड्डी शिल्प", "Handicrafts", 28.5855, 78.5718, 920.0, ["Sambhal Horn Craft"]),
    _d("UP-SKN", "Sant Kabir Nagar", "संत कबीर नगर", "Brassware (Bakhira)", "पीतल बर्तन (बखिरा)", "Metalware", 26.7833, 83.0667, 64.0, ["Bakhira Brassware"]),
    _d("UP-SJP", "Shahjahanpur", "शाहजहांपुर", "Zari-Zardozi", "जरी-जरदोजी", "Textiles", 27.8837, 79.9122, 310.0, []),
    _d("UP-SML", "Shamli", "शामली", "Iron Art & Rim-Axle", "लोहा कला एवं रिम-धुरा", "Metalware", 29.4502, 77.3133, 415.0, []),
    _d("UP-SHV", "Shravasti", "श्रावस्ती", "Tribal Craft", "जनजातीय शिल्प", "Handicrafts", 27.5015, 81.8832, 3.8, []),
    _d("UP-SDN", "Siddharthnagar", "सिद्धार्थनगर", "Kala Namak Rice", "काला नमक चावल", "Food Processing", 27.2784, 83.0956, 165.0, ["Kalanamak Rice"]),
    _d("UP-STP", "Sitapur", "सीतापुर", "Dari (Cotton Rugs)", "दरी (सूती कालीन)", "Carpets", 27.5680, 80.6790, 540.0, []),
    _d("UP-SNB", "Sonbhadra", "सोनभद्र", "Carpets", "कालीन शिल्प", "Carpets", 24.6850, 83.0684, 185.0, []),
    _d("UP-SLN", "Sultanpur", "सुल्तानपुर", "Moonj Products", "मूंज उत्पाद", "Handicrafts", 26.2648, 82.0727, 6.5, ["Sultanpur Moonj Craft"]),
    _d("UP-UNO", "Unnao", "उन्नाव", "Zari-Zardozi & Leather", "जरी-जरदोजी एवं चमड़ा", "Leather", 26.5393, 80.4878, 1980.0, []),
    _d("UP-VNS", "Varanasi", "वाराणसी", "Banarasi Silk Saree", "बनारसी सिल्क साड़ी", "Textiles", 25.3176, 82.9739, 3690.0, ["Banaras Brocades and Sarees", "Varanasi Wooden Lacquerware & Toys", "Varanasi Soft Stone Jali Work", "Banaras Gulabi Meenakari Craft", "Banaras Metal Repousse Craft"]),
]


_DISTRICT_BY_ID: Dict[str, Dict[str, Any]] = {d["district_id"]: d for d in UP_DISTRICTS}


def _clone_district(d: Dict[str, Any]) -> Dict[str, Any]:
    """Returns a fresh defensive copy so callers can never mutate global catalog state."""
    copy_d = dict(d)
    copy_d["gi_tags"] = list(d["gi_tags"])
    return copy_d


def get_district_by_id(district_id: str) -> Optional[Dict[str, Any]]:
    if not district_id:
        return None
    found = _DISTRICT_BY_ID.get(district_id.strip().upper())
    return _clone_district(found) if found else None


def list_districts(
    craft_category: Optional[str] = None,
    low_export_only: bool = False,
    search: Optional[str] = None,
) -> List[Dict[str, Any]]:
    results = UP_DISTRICTS
    if craft_category:
        cat_l = craft_category.strip().lower()
        results = [d for d in results if d["craft_category"].lower() == cat_l]
    if low_export_only:
        results = [d for d in results if d["is_low_export_focus"]]
    if search:
        q = search.strip().lower()[:80]
        results = [
            d
            for d in results
            if q in d["name_en"].lower()
            or q in d["name_hi"].lower()
            or q in d["odop_product_en"].lower()
            or q in d["district_id"].lower()
            or any(q in g.lower() for g in d["gi_tags"])
        ]
    return [_clone_district(d) for d in results]
