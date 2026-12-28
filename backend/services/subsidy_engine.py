"""Deterministic UP ODOP Financial Subsidy Calculators (Margin Money & MDA — Level-3 Hardened).

Hardened with:
- Exact continuous official UP ODOP Margin Money 4-slab formula (ZERO cliff at ₹1.5 Cr):
    * Up to ₹25L: 25% (max ₹6.25L)
    * ₹25L–₹50L: 20% (min ₹6.25L, max ₹10L)
    * ₹50L–₹150L: ₹10L + 10% of (cost - ₹50L) (smoothly ₹10L -> ₹20L)
    * Above ₹150L: flat ₹20L cap
- Strict Decimal arithmetic (ROUND_HALF_UP), NaN/Infinity/bool/enum/negative guards.
"""

import math
from decimal import Decimal, ROUND_HALF_UP
from typing import Any, Dict, List, Literal, Optional
from data.up_odop_catalog import get_district_by_id


BeneficiaryCategory = Literal["general", "sc_st_obc_women_minority_divyang"]
FairType = Literal["domestic", "international"]

_VALID_CATEGORIES = frozenset({"general", "sc_st_obc_women_minority_divyang"})
_VALID_FAIR_TYPES = frozenset({"domestic", "international"})
_TWO_PLACES = Decimal("0.01")


def _to_inr(value: float, field_name: str, allow_zero: bool = True) -> Decimal:
    if isinstance(value, bool) or not isinstance(value, (int, float, Decimal)):
        raise ValueError(f"{field_name} must be a valid finite number")
    f_val = float(value)
    if not math.isfinite(f_val):
        raise ValueError(f"{field_name} must be finite (NaN/Infinity rejected)")
    if f_val < 0 or (not allow_zero and f_val == 0):
        raise ValueError(f"{field_name} must be positive")
    return Decimal(str(f_val)).quantize(_TWO_PLACES, rounding=ROUND_HALF_UP)


def _money(val: Decimal) -> float:
    return float(val.quantize(_TWO_PLACES, rounding=ROUND_HALF_UP))


def calculate_margin_money(
    project_cost_inr: float,
    beneficiary_category: BeneficiaryCategory = "general",
    district_id: Optional[str] = None,
) -> Dict[str, Any]:
    """Calculates UP ODOP Margin Money subsidy using continuous official 4-tier slabs."""
    if beneficiary_category not in _VALID_CATEGORIES:
        raise ValueError(f"Invalid beneficiary_category: '{beneficiary_category}'")

    cost = _to_inr(project_cost_inr, "project_cost_inr", allow_zero=False)

    if cost <= Decimal("2500000"):
        slab_code = "SLAB_1_UP_TO_25L"
        slab_rate_pct = 25.0
        subsidy = min(cost * Decimal("0.25"), Decimal("625000"))
    elif cost <= Decimal("5000000"):
        slab_code = "SLAB_2_25L_TO_50L"
        slab_rate_pct = 20.0
        subsidy = max(Decimal("625000"), min(cost * Decimal("0.20"), Decimal("1000000")))
    elif cost <= Decimal("15000000"):
        slab_code = "SLAB_3_50L_TO_150L"
        slab_rate_pct = 10.0
        subsidy = min(Decimal("1000000") + (cost - Decimal("5000000")) * Decimal("0.10"), Decimal("2000000"))
    else:
        slab_code = "SLAB_4_ABOVE_150L"
        slab_rate_pct = 10.0
        subsidy = Decimal("2000000")

    subsidy = subsidy.quantize(_TWO_PLACES, rounding=ROUND_HALF_UP)
    own_pct = Decimal("10") if beneficiary_category == "general" else Decimal("5")
    beneficiary_contribution = (cost * own_pct / Decimal("100")).quantize(_TWO_PLACES, rounding=ROUND_HALF_UP)
    bank_loan = max(Decimal("0"), cost - beneficiary_contribution)
    net_effective_loan = max(Decimal("0"), bank_loan - subsidy)

    district = get_district_by_id(district_id) if district_id else None
    district_label = f"{district['name_en']} ({district['odop_product_en']})" if district else "Uttar Pradesh ODOP"

    cost_f = _money(cost)
    sub_f = _money(subsidy)
    own_f = _money(beneficiary_contribution)
    net_f = _money(net_effective_loan)

    return {
        "scheme": "UP ODOP Margin Money Scheme",
        "district": district_label,
        "project_cost_inr": cost_f,
        "beneficiary_category": beneficiary_category,
        "slab_code": slab_code,
        "slab_rate_pct": slab_rate_pct,
        "margin_money_subsidy_inr": sub_f,
        "beneficiary_contribution_pct": float(own_pct),
        "beneficiary_contribution_inr": own_f,
        "initial_bank_loan_inr": _money(bank_loan),
        "net_effective_loan_after_subsidy_inr": net_f,
        "lock_in_period_years": 2,
        "explanation_en": (
            f"For a ₹{cost_f:,.0f} project under {district_label}, you qualify for "
            f"₹{sub_f:,.0f} Margin Money subsidy ({slab_code}). Your own contribution is "
            f"₹{own_f:,.0f} ({float(own_pct):.0f}%), reducing effective loan burden to ₹{net_f:,.0f}."
        ),
        "explanation_hi": (
            f"{district_label} के ₹{cost_f:,.0f} प्रोजेक्ट पर आपको ₹{sub_f:,.0f} की मार्जिन मनी सब्सिडी मिलेगी। "
            f"आपका स्वयं का अंशदान ₹{own_f:,.0f} ({float(own_pct):.0f}%) रहेगा और सब्सिडी के बाद "
            f"प्रभावी बैंक लोन लगभग ₹{net_f:,.0f} रह जाएगा।"
        ),
        "required_documents": [
            "Aadhaar & PAN Card (Individual / Enterprise)",
            "UP ODOP Craft / MSME Udyam Registration",
            "Detailed Project Report (DPR) & Bank Loan Sanction",
            "Caste / Women / Divyang Certificate (if claiming 5% contribution)",
        ],
    }


def calculate_mda_grant(
    fair_type: FairType,
    stall_rent_inr: float,
    airfare_inr: float = 0.0,
    publicity_inr: float = 0.0,
    fairs_attended_this_year: int = 0,
) -> Dict[str, Any]:
    """Calculates UP ODOP Marketing Development Assistance (MDA) reimbursement with Decimal precision."""
    if fair_type not in _VALID_FAIR_TYPES:
        raise ValueError(f"Invalid fair_type: '{fair_type}'")
    if isinstance(fairs_attended_this_year, bool) or not isinstance(fairs_attended_this_year, int) or fairs_attended_this_year < 0:
        raise ValueError("fairs_attended_this_year must be a non-negative integer")

    stall = _to_inr(stall_rent_inr, "stall_rent_inr", allow_zero=True)
    airfare = _to_inr(airfare_inr, "airfare_inr", allow_zero=True)
    publicity = _to_inr(publicity_inr, "publicity_inr", allow_zero=True)
    total_claimed = stall + airfare + publicity

    notes: List[str] = []
    eligible = True
    if fairs_attended_this_year >= 3:
        eligible = False
        notes.append("Annual limit reached: MDA typically supports up to 3 fairs per financial year.")

    if fair_type == "domestic":
        fair_cap = Decimal("50000")
        stall_grant = min(stall * Decimal("0.75"), fair_cap)
        travel_grant = Decimal("0")
        pub_grant = min(publicity * Decimal("0.75"), max(Decimal("0"), fair_cap - stall_grant))
        if airfare > 0:
            notes.append("Economy airfare reimbursement applies to international fairs only.")
    else:
        fair_cap = Decimal("250000")
        stall_grant = min(stall * Decimal("0.75"), Decimal("150000"))
        travel_grant = min(airfare * Decimal("0.75"), Decimal("100000"))
        remaining_cap = max(Decimal("0"), fair_cap - stall_grant - travel_grant)
        pub_grant = min(publicity * Decimal("0.75"), remaining_cap)

    total_grant = Decimal("0") if not eligible else min(stall_grant + travel_grant + pub_grant, fair_cap)
    out_of_pocket = max(Decimal("0"), total_claimed - total_grant)

    total_grant_f = _money(total_grant)
    total_claimed_f = _money(total_claimed)
    fair_cap_f = _money(fair_cap)

    return {
        "scheme": "UP ODOP Marketing Development Assistance (MDA)",
        "fair_type": fair_type,
        "eligible": eligible,
        "total_claimed_expenses_inr": total_claimed_f,
        "approved_stall_grant_inr": 0.0 if not eligible else _money(stall_grant),
        "approved_airfare_grant_inr": 0.0 if not eligible else _money(travel_grant),
        "approved_publicity_grant_inr": 0.0 if not eligible else _money(pub_grant),
        "total_mda_grant_inr": total_grant_f,
        "estimated_out_of_pocket_inr": _money(out_of_pocket),
        "max_fair_cap_inr": fair_cap_f,
        "notes": notes,
        "explanation_en": (
            f"For this {fair_type} trade fair, estimated MDA grant is ₹{total_grant_f:,.0f} "
            f"(capped at ₹{fair_cap_f:,.0f} per fair) out of ₹{total_claimed_f:,.0f} claimed expenses."
        ),
        "explanation_hi": (
            f"इस {fair_type} व्यापार मेले में ₹{total_claimed_f:,.0f} खर्च पर आपको लगभग "
            f"₹{total_grant_f:,.0f} की MDA सहायता मिल सकती है (प्रति मेला अधिकतम सीमा ₹{fair_cap_f:,.0f})।"
        ),
    }
