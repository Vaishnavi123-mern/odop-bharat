import React, { useEffect, useState } from "react";
import { Calculator, CheckCircle2, Lock, ShieldCheck } from "lucide-react";
import { api } from "../api/client";
import { checkVerhoeffClient, formatInr } from "../utils/security";

export default function SubsidyAndAadhaarPanel({ user, districts }) {
  // Aadhaar KYC Vault State (never persisted to storage, wiped on submit & unmount)
  const [kycStatus, setKycStatus] = useState(null);
  const [aadhaarInput, setAadhaarInput] = useState("");
  const [consent, setConsent] = useState(false);
  const [kycMsg, setKycMsg] = useState("");
  const [kycErr, setKycErr] = useState("");
  const [kycBusy, setKycBusy] = useState(false);

  // Margin Money Calculator
  const [projectCost, setProjectCost] = useState(2500000);
  const [category, setCategory] = useState("general");
  const [districtId, setDistrictId] = useState("UP-KNP");
  const [mmResult, setMmResult] = useState(null);

  // MDA Calculator
  const [fairType, setFairType] = useState("international");
  const [stallRent, setStallRent] = useState(200000);
  const [airfare, setAirfare] = useState(120000);
  const [publicity, setPublicity] = useState(30000);
  const [mdaResult, setMdaResult] = useState(null);

  useEffect(() => {
    if (!user) {
      setKycStatus(null);
      setAadhaarInput("");
      return;
    }
    api
      .getKycStatus()
      .then((res) => setKycStatus(res))
      .catch(() => setKycStatus(null));

    return () => {
      setAadhaarInput("");
    };
  }, [user]);

  const handleVerifyAadhaar = async (e) => {
    e.preventDefault();
    setKycErr("");
    setKycMsg("");
    setKycBusy(true);
    try {
      const res = await api.verifyAadhaar({
        aadhaar_number: aadhaarInput,
        consent_given: consent,
      });
      setAadhaarInput(""); // Immediate memory wipe
      setKycStatus(res);
      setKycMsg(`Verified & Sealed in Envelope AES-256-GCM Vault (${res.masked_aadhaar})`);
    } catch (err) {
      setKycErr(err.message);
    } finally {
      setKycBusy(false);
    }
  };

  const handleCalcMM = async (e) => {
    e.preventDefault();
    try {
      const res = await api.calcMarginMoney({
        project_cost_inr: Number(projectCost),
        beneficiary_category: category,
        district_id: districtId,
      });
      setMmResult(res);
    } catch (err) {
      setMmResult({ error: err.message });
    }
  };

  const handleCalcMDA = async (e) => {
    e.preventDefault();
    try {
      const res = await api.calcMda({
        fair_type: fairType,
        stall_rent_inr: Number(stallRent),
        airfare_inr: Number(airfare),
        publicity_inr: Number(publicity),
        fairs_attended_this_year: 0,
      });
      setMdaResult(res);
    } catch (err) {
      setMdaResult({ error: err.message });
    }
  };

  const verhoeffLiveOk = aadhaarInput.replace(/[\s-]+/g, "").length === 12 ? checkVerhoeffClient(aadhaarInput) : null;

  return (
    <div className="space-y-8">
      {/* UIDAI-Style Aadhaar KYC Vault */}
      {user && user.role !== "verifier" && (
        <div className="glass-card rounded-2xl p-6 border-amber-500/30 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-amber-400" />
                Anti-Fraud UIDAI Verhoeff Aadhaar KYC Vault
              </h2>
              <p className="text-xs text-slate-400">
                Required before placing orders to block fake/fraud bookings. Sealed with Envelope AES-256-GCM — zero plaintext stored.
              </p>
            </div>
            {kycStatus?.kyc_verified && (
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Verified ({kycStatus.masked_aadhaar})
              </span>
            )}
          </div>

          {!kycStatus?.kyc_verified ? (
            <form onSubmit={handleVerifyAadhaar} autoComplete="off" className="space-y-3 max-w-lg">
              <div>
                <label className="text-xs text-slate-300 flex items-center justify-between">
                  <span>12-Digit Aadhaar Number (Masked Input)</span>
                  {verhoeffLiveOk === true && <span className="text-emerald-400">✓ Valid UIDAI Verhoeff Checksum</span>}
                  {verhoeffLiveOk === false && <span className="text-rose-400">✕ Invalid Verhoeff Checksum</span>}
                </label>
                <input
                  type="password"
                  name="aadhaar_vault_ephemeral"
                  autoComplete="new-password"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  data-lpignore="true"
                  data-1p-ignore="true"
                  inputMode="numeric"
                  maxLength={14}
                  required
                  value={aadhaarInput}
                  onChange={(e) => setAadhaarInput(e.target.value)}
                  placeholder="Enter 12-digit Aadhaar (never stored in plaintext)"
                  className="w-full mt-1 px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
                />
              </div>
              <label className="flex items-start gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  required
                  className="mt-0.5 accent-amber-500"
                />
                <span>
                  I give explicit consent to verify my Aadhaar format (UIDAI Verhoeff) and store only an Envelope AES-256-GCM encrypted vault token for anti-fraud order protection.
                </span>
              </label>
              {kycErr && <div className="text-xs text-rose-300 bg-rose-500/15 p-2.5 rounded-lg">{kycErr}</div>}
              {kycMsg && <div className="text-xs text-emerald-300 bg-emerald-500/15 p-2.5 rounded-lg">{kycMsg}</div>}
              <button
                type="submit"
                disabled={kycBusy || !consent}
                className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-bold text-sm flex items-center gap-2"
              >
                <Lock className="w-4 h-4" />
                {kycBusy ? "Sealing into Vault..." : "Verify & Seal in Aadhaar Vault"}
              </button>
            </form>
          ) : (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200">
              Vault Reference: <strong className="font-mono">{kycStatus.vault_ref_id}</strong> • Masked:{" "}
              <strong>{kycStatus.masked_aadhaar}</strong> • Encryption: <strong>ENVELOPE-AES-256-GCM</strong>
            </div>
          )}
        </div>
      )}

      {/* Official UP ODOP Subsidy Calculators */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Margin Money */}
        <div className="glass-card rounded-2xl p-6 space-y-4">
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <Calculator className="w-5 h-5 text-emerald-400" />
            UP ODOP Margin Money Subsidy Calculator
          </h3>
          <form onSubmit={handleCalcMM} className="space-y-3">
            <div>
              <label className="text-xs text-slate-400">Project Cost (INR)</label>
              <input
                type="number"
                min={50000}
                max={500000000}
                value={projectCost}
                onChange={(e) => setProjectCost(e.target.value)}
                className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-400">Beneficiary Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
                >
                  <option value="general">General (10% Own)</option>
                  <option value="sc_st_obc_women_minority_divyang">SC/ST/OBC/Women/Minority (5%)</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-400">UP District</label>
                <select
                  value={districtId}
                  onChange={(e) => setDistrictId(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
                >
                  {(districts || []).map((d) => (
                    <option key={d.district_id} value={d.district_id}>
                      {d.name_en} ({d.district_id})
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm">
              Calculate Exact Margin Money
            </button>
          </form>

          {mmResult?.error && <div className="text-xs text-rose-300 bg-rose-500/15 p-2.5 rounded-lg">{mmResult.error}</div>}
          {mmResult && !mmResult.error && (
            <div className="p-4 rounded-xl bg-slate-900/90 border border-emerald-500/30 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-400">UP Govt Subsidy Grant:</span>
                <strong className="text-emerald-300 text-base">{formatInr(mmResult.margin_money_subsidy_inr)}</strong>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Beneficiary Contribution:</span>
                <span className="text-white">{formatInr(mmResult.beneficiary_contribution_inr)}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Net Effective Loan:</span>
                <span className="text-amber-300">{formatInr(mmResult.net_effective_loan_after_subsidy_inr)}</span>
              </div>
              <p className="text-xs text-slate-300 pt-1 border-t border-slate-800">{mmResult.explanation_hi}</p>
            </div>
          )}
        </div>

        {/* MDA Trade Fair Grant */}
        <div className="glass-card rounded-2xl p-6 space-y-4">
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <Calculator className="w-5 h-5 text-amber-400" />
            UP ODOP MDA Export Fair Grant Calculator
          </h3>
          <form onSubmit={handleCalcMDA} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-400">Fair Type</label>
                <select
                  value={fairType}
                  onChange={(e) => setFairType(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
                >
                  <option value="international">International Fair</option>
                  <option value="domestic">Domestic Fair</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-400">Stall Rent (INR)</label>
                <input
                  type="number"
                  min={0}
                  value={stallRent}
                  onChange={(e) => setStallRent(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-400">Airfare (INR)</label>
                <input
                  type="number"
                  min={0}
                  value={airfare}
                  onChange={(e) => setAirfare(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400">Publicity (INR)</label>
                <input
                  type="number"
                  min={0}
                  value={publicity}
                  onChange={(e) => setPublicity(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
                />
              </div>
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm">
              Calculate Exact MDA Grant
            </button>
          </form>

          {mdaResult?.error && <div className="text-xs text-rose-300 bg-rose-500/15 p-2.5 rounded-lg">{mdaResult.error}</div>}
          {mdaResult && !mdaResult.error && (
            <div className="p-4 rounded-xl bg-slate-900/90 border border-amber-500/30 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-400">Approved MDA Grant:</span>
                <strong className="text-amber-300 text-base">{formatInr(mdaResult.total_mda_grant_inr)}</strong>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Estimated Out-of-Pocket:</span>
                <span className="text-white">{formatInr(mdaResult.estimated_out_of_pocket_inr)}</span>
              </div>
              <p className="text-xs text-slate-300 pt-1 border-t border-slate-800">{mdaResult.explanation_hi}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
