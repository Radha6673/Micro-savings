"use client";

import { useCallback, useEffect, useState } from "react";
import confetti from "canvas-confetti";
import {
  AlertTriangle,
  ArrowDownLeft,
  CheckCircle2,
  Coins,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import { apiFetch } from "@/lib/api";
import { formatINR, formatShortDate } from "@/lib/format";

const BUY_PRESETS = [10, 50, 100, 500];

export default function PortfolioPage() {
  const [portfolio, setPortfolio] = useState(null);
  const [panNumber, setPanNumber] = useState("");
  const [fullName, setFullName] = useState("");
  const [buyAmounts, setBuyAmounts] = useState({
    gold_mf: "100",
    gold_digital: "100",
  });
  const [redeemUnits, setRedeemUnits] = useState({
    gold_mf: "",
    gold_digital: "",
  });
  const [digitalRiskAccepted, setDigitalRiskAccepted] = useState(false);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadPortfolio = useCallback(async () => {
    try {
      const data = await apiFetch("/holdings");
      setPortfolio(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPortfolio();
  }, [loadPortfolio]);

  async function handleVerifyKyc(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await apiFetch("/holdings/kyc/verify", {
        method: "POST",
        body: JSON.stringify({
          panNumber: panNumber.trim().toUpperCase(),
          ...(fullName.trim() ? { fullName: fullName.trim() } : {}),
        }),
      });
      setNotice("Sandbox KYC verified! You can now invest in Gold MF or Digital Gold.");
      await loadPortfolio();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleBuy(asset) {
    const amount = Number(buyAmounts[asset]);
    if (!amount || amount < 10) {
      setError("Minimum investment amount is ₹10.");
      return;
    }

    setError("");
    setNotice("");
    setBusy(true);
    try {
      const data = await apiFetch("/holdings/buy", {
        method: "POST",
        body: JSON.stringify({
          asset,
          amount,
          riskDisclosureAccepted: asset === "gold_digital" ? digitalRiskAccepted : true,
          idempotencyKey:
            typeof crypto !== "undefined" && crypto.randomUUID
              ? crypto.randomUUID()
              : `${Date.now()}-${Math.random()}`,
        }),
      });

      setPortfolio({
        kycStatus: data.kycStatus,
        assets: data.assets,
        holdings: data.holdings,
        totals: data.totals,
        orders: data.orders,
      });
      setNotice(
        `Invested ${formatINR(data.order.amountInr)} → allotted ${data.order.units} units/grams!`
      );
      confetti({
        particleCount: data.newlyUnlocked?.length ? 110 : 55,
        spread: 70,
        origin: { y: 0.65 },
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleRedeem(asset) {
    const units = Number(redeemUnits[asset]);
    if (!units || units <= 0) {
      setError("Enter valid units or grams to redeem.");
      return;
    }

    setError("");
    setNotice("");
    setBusy(true);
    try {
      const data = await apiFetch("/holdings/redeem", {
        method: "POST",
        body: JSON.stringify({
          asset,
          units,
          idempotencyKey:
            typeof crypto !== "undefined" && crypto.randomUUID
              ? crypto.randomUUID()
              : `${Date.now()}-${Math.random()}`,
        }),
      });

      setPortfolio({
        kycStatus: data.kycStatus,
        assets: data.assets,
        holdings: data.holdings,
        totals: data.totals,
        orders: data.orders,
      });
      setRedeemUnits((prev) => ({ ...prev, [asset]: "" }));
      setNotice(`Redeemed ${data.order.units} for ${formatINR(data.order.amountInr)}!`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const holdingByAsset = new Map(
    (portfolio?.holdings || []).map((h) => [h.asset, h])
  );

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold text-[#0B3C5D]">
              Investment Buckets & Holdings
            </h1>
            <p className="text-sm text-[#5F6C7B]">
              Allocate savings into SEBI-regulated Gold Mutual Funds or opt-in 24K
              Digital Gold (Sandbox Partner Adapter).
            </p>
          </div>
          {portfolio && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                portfolio.kycStatus === "verified"
                  ? "bg-[#1B7F79]/10 text-[#1B7F79]"
                  : "bg-[#E3A008]/15 text-[#0B3C5D]"
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              KYC: {portfolio.kycStatus.replace("_", " ")}
            </span>
          )}
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {notice && (
          <div className="flex items-center gap-2 rounded-xl border border-[#1B7F79]/30 bg-[#1B7F79]/10 px-4 py-3 text-sm font-medium text-[#0B3C5D]">
            <CheckCircle2 className="h-4 w-4 text-[#1B7F79]" />
            <span>{notice}</span>
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-[#5F6C7B]">
            Loading investment buckets...
          </div>
        ) : (
          <>
            {/* Portfolio Summary */}
            <section className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-2xl bg-[#0B3C5D] p-5 text-white shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                  Current Portfolio Value
                </p>
                <p className="mt-1 text-3xl font-extrabold">
                  {formatINR(portfolio?.totals?.currentValue || 0)}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <p className="text-xs font-semibold uppercase text-[#5F6C7B]">
                  Total Invested
                </p>
                <p className="mt-1 text-2xl font-extrabold text-[#0B3C5D]">
                  {formatINR(portfolio?.totals?.investedAmount || 0)}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <p className="text-xs font-semibold uppercase text-[#5F6C7B]">
                  Unrealized P&amp;L
                </p>
                <p
                  className={`mt-1 flex items-center gap-1.5 text-2xl font-extrabold ${
                    (portfolio?.totals?.unrealizedPnl || 0) >= 0
                      ? "text-[#1B7F79]"
                      : "text-[#B42318]"
                  }`}
                >
                  <TrendingUp className="h-5 w-5" />
                  {formatINR(portfolio?.totals?.unrealizedPnl || 0)}
                </p>
              </div>
            </section>

            {/* Sandbox KYC Gate */}
            {portfolio?.kycStatus !== "verified" && (
              <section className="rounded-2xl border border-[#E3A008]/40 bg-white p-6 shadow-xs">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#E3A008]" />
                  <div className="flex-1">
                    <h2 className="text-base font-bold text-[#0B3C5D]">
                      Complete KYC to Unlock Real-Asset Buckets
                    </h2>
                    <p className="mt-1 text-xs text-[#5F6C7B]">
                      SEBI &amp; PMLA rules require PAN verification before buying
                      Gold Mutual Funds or Digital Gold. Enter a valid PAN format
                      (e.g. <code>ABCDE1234F</code>) to verify in Sandbox mode.
                    </p>

                    <form
                      onSubmit={handleVerifyKyc}
                      className="mt-4 grid gap-3 sm:grid-cols-12"
                    >
                      <input
                        type="text"
                        required
                        maxLength={10}
                        placeholder="PAN (e.g. ABCDE1234F)"
                        value={panNumber}
                        onChange={(e) => setPanNumber(e.target.value.toUpperCase())}
                        className="rounded-xl border border-slate-300 px-3.5 py-2 font-mono text-sm uppercase focus:border-[#1B7F79] focus:outline-none sm:col-span-4"
                      />
                      <input
                        type="text"
                        placeholder="Full Name as on PAN (optional)"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#1B7F79] focus:outline-none sm:col-span-5"
                      />
                      <button
                        type="submit"
                        disabled={busy}
                        className="rounded-xl bg-[#0B3C5D] px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60 sm:col-span-3"
                      >
                        {busy ? "Verifying..." : "Verify KYC (Sandbox)"}
                      </button>
                    </form>
                  </div>
                </div>
              </section>
            )}

            {/* Asset Buckets */}
            <section className="grid gap-5 lg:grid-cols-2">
              {(portfolio?.assets || []).map((asset) => {
                const holding = holdingByAsset.get(asset.asset);
                const buyAmt = Number(buyAmounts[asset.asset] || 0);
                const gstPreview =
                  asset.gstRate > 0 && buyAmt > 0
                    ? Math.round((buyAmt - buyAmt / (1 + asset.gstRate)) * 100) / 100
                    : 0;

                return (
                  <div
                    key={asset.asset}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
                  >
                    <div>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              asset.regulated
                                ? "bg-[#1B7F79]/10 text-[#1B7F79]"
                                : "bg-[#E3A008]/15 text-[#0B3C5D]"
                            }`}
                          >
                            {asset.regulationLabel}
                          </span>
                          <h2 className="mt-2 text-lg font-bold text-[#0B3C5D]">
                            {asset.schemeName}
                          </h2>
                        </div>
                        <div className="text-right">
                          <p className="text-[11px] text-[#5F6C7B]">
                            Live {asset.regulated ? "NAV" : "Buy Rate"}
                          </p>
                          <p className="text-sm font-extrabold text-[#0B3C5D]">
                            {formatINR(asset.quote.buyPrice)} /{" "}
                            {asset.unitLabel === "grams" ? "g" : "unit"}
                          </p>
                        </div>
                      </div>

                      {/* Current Holding */}
                      <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-[#EEF4F8]/70 p-3 text-xs">
                        <div>
                          <p className="text-[#5F6C7B]">Owned</p>
                          <p className="font-bold text-[#0B3C5D]">
                            {holding?.units || 0} {asset.unitLabel}
                          </p>
                        </div>
                        <div>
                          <p className="text-[#5F6C7B]">Invested</p>
                          <p className="font-bold text-[#0B3C5D]">
                            {formatINR(holding?.investedAmount || 0)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[#5F6C7B]">Value</p>
                          <p className="font-bold text-[#1B7F79]">
                            {formatINR(holding?.currentValue || 0)}
                          </p>
                        </div>
                      </div>

                      {/* Buy Controls */}
                      <div className="mt-4 space-y-3">
                        <div className="grid grid-cols-4 gap-2">
                          {BUY_PRESETS.map((amt) => (
                            <button
                              key={amt}
                              type="button"
                              onClick={() =>
                                setBuyAmounts((prev) => ({
                                  ...prev,
                                  [asset.asset]: String(amt),
                                }))
                              }
                              className={`rounded-xl border py-1.5 text-xs font-bold transition ${
                                Number(buyAmounts[asset.asset]) === amt
                                  ? "border-[#1B7F79] bg-[#1B7F79]/10 text-[#1B7F79]"
                                  : "border-slate-200 text-[#0B3C5D]"
                              }`}
                            >
                              ₹{amt}
                            </button>
                          ))}
                        </div>

                        <div className="flex gap-2">
                          <input
                            type="number"
                            min={10}
                            max={100000}
                            value={buyAmounts[asset.asset]}
                            onChange={(e) =>
                              setBuyAmounts((prev) => ({
                                ...prev,
                                [asset.asset]: e.target.value,
                              }))
                            }
                            className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold focus:border-[#1B7F79] focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={
                              busy || portfolio?.kycStatus !== "verified"
                            }
                            onClick={() => handleBuy(asset.asset)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B7F79] px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50"
                          >
                            <Coins className="h-3.5 w-3.5" />
                            Invest Now
                          </button>
                        </div>

                        {asset.riskDisclosure && (
                          <div className="space-y-2 rounded-xl border border-[#E3A008]/35 bg-[#E3A008]/10 p-3 text-[11px] text-[#0B3C5D]">
                            <p className="flex items-start gap-1.5">
                              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B77900]" />
                              <span>
                                {asset.riskDisclosure}{" "}
                                {gstPreview > 0 &&
                                  `(Est. 3% GST: ${formatINR(gstPreview)})`}
                              </span>
                            </p>
                            <label className="flex items-center gap-2 font-semibold">
                              <input
                                type="checkbox"
                                checked={digitalRiskAccepted}
                                onChange={(e) =>
                                  setDigitalRiskAccepted(e.target.checked)
                                }
                                className="h-3.5 w-3.5 accent-[#1B7F79]"
                              />
                              <span>I understand and accept the Digital Gold risks</span>
                            </label>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Redeem Controls */}
                    {holding && holding.units > 0 && (
                      <div className="mt-5 border-t border-slate-100 pt-4">
                        <div className="mb-1.5 flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#5F6C7B]">
                            Redeem {asset.unitLabel}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setRedeemUnits((prev) => ({
                                ...prev,
                                [asset.asset]: String(holding.units),
                              }))
                            }
                            className="font-semibold text-[#1B7F79] hover:underline"
                          >
                            Max ({holding.units})
                          </button>
                        </div>
                        <div className="flex gap-2">
                          <input
                            type="number"
                            step="0.0001"
                            min="0.0001"
                            max={holding.units}
                            placeholder={`Units/${asset.unitLabel}`}
                            value={redeemUnits[asset.asset]}
                            onChange={(e) =>
                              setRedeemUnits((prev) => ({
                                ...prev,
                                [asset.asset]: e.target.value,
                              }))
                            }
                            className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold focus:border-[#0B3C5D] focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleRedeem(asset.asset)}
                            className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-[#0B3C5D] hover:bg-slate-50 disabled:opacity-50"
                          >
                            <ArrowDownLeft className="h-3.5 w-3.5" />
                            Redeem
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </section>

            {/* Recent Partner Orders */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <h2 className="text-base font-bold text-[#0B3C5D]">
                Recent Partner Orders
              </h2>
              {!portfolio?.orders?.length ? (
                <p className="mt-2.5 text-xs text-[#5F6C7B]">
                  No investment orders yet. Verify KYC above and make your first
                  ₹10 Gold MF allocation!
                </p>
              ) : (
                <div className="mt-3 space-y-2">
                  {portfolio.orders.map((o) => (
                    <div
                      key={o.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#EEF4F8]/60 px-4 py-2.5 text-xs"
                    >
                      <div>
                        <p className="font-bold text-[#0B3C5D]">
                          {o.side.toUpperCase()} • {o.asset} ({o.units}{" "}
                          {o.asset === "gold_digital" ? "g" : "units"} @{" "}
                          {formatINR(o.unitPrice)})
                        </p>
                        <p className="font-mono text-[10px] text-[#5F6C7B]">
                          {o.partnerOrderId} • {formatShortDate(o.createdAt)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-[#1B7F79]">
                          {o.side === "redeem" ? "-" : ""}
                          {formatINR(o.amountInr)}
                        </p>
                        <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold uppercase text-[#0B3C5D]">
                          {o.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
