"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import confetti from "canvas-confetti";
import {
  CheckCircle2,
  Flame,
  Pause,
  Play,
  QrCode,
  Repeat,
  ShieldCheck,
  Smartphone,
  Trophy,
  XCircle,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { formatINR, formatShortDate } from "@/lib/format";

const UPI_PRESETS = [10, 50, 100, 500];
const MANDATE_LIMITS = [200, 500, 1000, 5000];

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve(false);
    if (window.Razorpay) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function UpiMandatesPanel({
  goals = [],
  selectedGoalId = "",
  onGoalsRefresh,
}) {
  const [config, setConfig] = useState({ provider: "simulated", keyId: null });
  const [mandates, setMandates] = useState([]);
  const [upiAmount, setUpiAmount] = useState("100");
  const [activeOrder, setActiveOrder] = useState(null);

  const [upiId, setUpiId] = useState("");
  const [maxAmount, setMaxAmount] = useState(1000);
  const [frequency, setFrequency] = useState("weekly");
  const [mandateGoalId, setMandateGoalId] = useState(selectedGoalId);
  const [consentAccepted, setConsentAccepted] = useState(true);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [successData, setSuccessData] = useState(null);

  const loadAll = useCallback(async () => {
    try {
      const [cfgData, mandateData] = await Promise.all([
        apiFetch("/payments/config"),
        apiFetch("/mandates"),
      ]);
      setConfig(cfgData);
      setMandates(mandateData.mandates || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function celebrateSuccess(data) {
    setSuccessData(data);
    confetti({
      particleCount: data?.newlyUnlocked?.length ? 110 : 60,
      spread: 70,
      origin: { y: 0.65 },
    });
    await loadAll();
    if (onGoalsRefresh) await onGoalsRefresh();
  }

  async function openRazorpayCheckout(order) {
    if (!order || order.provider !== "razorpay" || !order.keyId) return;
    const loaded = await loadRazorpayScript();
    if (!loaded || !window.Razorpay) {
      setError("Could not load Razorpay Checkout script. Please check ad/popup blockers.");
      return;
    }
    const rzp = new window.Razorpay({
      key: order.keyId,
      amount: Math.round(order.amount * 100),
      currency: order.currency || "INR",
      name: "MicroSave",
      description: "Micro-Savings UPI Deposit",
      order_id: order.orderId,
      handler: async (response) => {
        try {
          const verified = await apiFetch("/payments/upi/verify", {
            method: "POST",
            body: JSON.stringify({
              orderId: response.razorpay_order_id || order.orderId,
              paymentId: response.razorpay_payment_id,
              signature: response.razorpay_signature,
            }),
          });
          setActiveOrder(null);
          await celebrateSuccess(verified);
        } catch (err) {
          setError(err.message);
        }
      },
    });
    rzp.open();
  }

  async function handleCreateUpiOrder(e) {
    e.preventDefault();
    const numeric = Number(upiAmount);
    if (!numeric || numeric < 1) {
      setError("Please enter an amount of at least ₹1.");
      return;
    }

    setError("");
    setSuccessData(null);
    setBusy(true);
    try {
      const payload = { amount: numeric };
      if (selectedGoalId) payload.goalId = selectedGoalId;

      const data = await apiFetch("/payments/upi/order", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      const order = data.order;
      setActiveOrder(order);

      if (order.provider === "razorpay" && order.keyId) {
        await openRazorpayCheckout(order);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmSimulatedUpi() {
    if (!activeOrder) return;
    setError("");
    setBusy(true);
    try {
      const verified = await apiFetch("/payments/upi/verify", {
        method: "POST",
        body: JSON.stringify({
          orderId: activeOrder.orderId,
          paymentId: `pay_sim_${Date.now()}`,
        }),
      });
      setActiveOrder(null);
      await celebrateSuccess(verified);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateMandate(e) {
    e.preventDefault();
    setError("");
    setSuccessData(null);
    setBusy(true);
    try {
      const payload = {
        upiId: upiId.trim(),
        maxAmount: Number(maxAmount),
        frequency,
        consentAccepted,
      };
      if (mandateGoalId) payload.goalId = mandateGoalId;

      await apiFetch("/mandates", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setUpiId("");
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleMandateAction(id, action, body = {}) {
    setError("");
    setSuccessData(null);
    setBusy(true);
    try {
      if (action === "authorize") {
        await apiFetch(`/mandates/${id}/authorize`, { method: "POST" });
        await loadAll();
      } else if (action === "debit") {
        const res = await apiFetch(`/mandates/${id}/debit`, {
          method: "POST",
          body: JSON.stringify(body),
        });
        await celebrateSuccess(res);
      } else {
        await apiFetch(`/mandates/${id}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        });
        await loadAll();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-[#5F6C7B]">
        Loading UPI & AutoPay setup...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* One-time UPI Deposit */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <QrCode className="h-5 w-5 text-[#1B7F79]" />
            <div>
              <h2 className="text-base font-bold text-[#0B3C5D]">
                UPI QR / Intent Deposit
              </h2>
              <p className="text-xs text-[#5F6C7B]">
                Pay via UPI QR or Razorpay sandbox checkout.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-[#EEF4F8] px-2.5 py-1 text-[11px] font-semibold uppercase text-[#0B3C5D]">
            Mode: {config.provider}
          </span>
        </div>

        <form onSubmit={handleCreateUpiOrder} className="mt-4 space-y-4">
          <div className="grid grid-cols-4 gap-2">
            {UPI_PRESETS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setUpiAmount(String(amt))}
                className={`rounded-xl border py-2 text-xs font-bold transition ${
                  Number(upiAmount) === amt
                    ? "border-[#1B7F79] bg-[#1B7F79]/10 text-[#1B7F79]"
                    : "border-slate-200 text-[#0B3C5D] hover:bg-slate-50"
                }`}
              >
                ₹{amt}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              type="number"
              min={1}
              max={100000}
              value={upiAmount}
              onChange={(e) => setUpiAmount(e.target.value)}
              className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold focus:border-[#1B7F79] focus:outline-none"
              placeholder="Amount ₹"
            />
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B7F79] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
            >
              <QrCode className="h-4 w-4" />
              {busy ? "Creating..." : "Generate UPI QR"}
            </button>
          </div>
        </form>

        {activeOrder && (
          <div className="mt-5 flex flex-col items-center gap-3 rounded-2xl border border-[#1B7F79]/25 bg-[#EEF4F8]/70 p-5 text-center">
            <p className="text-sm font-bold text-[#0B3C5D]">
              {activeOrder.provider === "razorpay"
                ? `Complete ${formatINR(activeOrder.amount)} via Razorpay Checkout`
                : `Scan & Pay ${formatINR(activeOrder.amount)}`}
            </p>
            {activeOrder.qrDataUrl && (
              <div className="rounded-xl bg-white p-2 shadow-xs">
                <Image
                  src={activeOrder.qrDataUrl}
                  alt="UPI payment QR code"
                  width={176}
                  height={176}
                  unoptimized
                />
              </div>
            )}
            <p className="font-mono text-[11px] text-[#5F6C7B]">
              Order: {activeOrder.orderId}
            </p>
            {activeOrder.provider === "razorpay" &&
              activeOrder.keyId?.startsWith("rzp_test_") && (
                <p className="max-w-md text-xs text-[#5F6C7B]">
                  Test Mode active: Real Google Pay / PhonePe apps cannot scan test
                  QRs. Pay inside the Razorpay popup using UPI ID{" "}
                  <strong className="font-mono text-[#0B3C5D]">success@razorpay</strong>{" "}
                  (switch to <code className="font-mono">rzp_live_...</code> for real
                  GPay QR payments).
                </p>
              )}
            <div className="flex flex-wrap justify-center gap-2.5">
              {activeOrder.provider === "razorpay" && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => openRazorpayCheckout(activeOrder)}
                  className="rounded-full bg-[#0B3C5D] px-5 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
                >
                  Open Razorpay Checkout
                </button>
              )}
              {activeOrder.upiIntentUrl && (
                <a
                  href={activeOrder.upiIntentUrl}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#0B3C5D] hover:bg-slate-50"
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  Open UPI App
                </a>
              )}
              {activeOrder.provider === "simulated" && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleConfirmSimulatedUpi}
                  className="rounded-full bg-[#0B3C5D] px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
                >
                  Complete Simulated UPI Payment
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {successData && (
        <div className="space-y-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <div className="flex items-center gap-2 text-emerald-800">
            <CheckCircle2 className="h-5 w-5" />
            <h3 className="text-base font-bold">
              Payment of {formatINR(successData.transaction?.amount)} Completed!
            </h3>
          </div>
          <div className="flex flex-wrap gap-3 text-xs font-medium text-emerald-900">
            <span className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1.5">
              <Flame className="h-4 w-4 text-orange-500" />
              Streak: {successData.streak?.currentStreak || 1} day(s)
            </span>
            <span className="rounded-lg bg-white px-3 py-1.5">
              Total Saved: {formatINR(successData.totalSaved)}
            </span>
          </div>
          {successData.newlyUnlocked?.length > 0 && (
            <div className="space-y-1.5 border-t border-emerald-200 pt-2">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase text-emerald-900">
                <Trophy className="h-4 w-4 text-amber-500" />
                Milestones Unlocked!
              </p>
              {successData.newlyUnlocked.map((m) => (
                <div
                  key={m.code}
                  className="rounded-xl bg-white px-3 py-2 text-xs text-slate-800"
                >
                  <span className="font-bold text-emerald-700">{m.title}</span> —{" "}
                  {m.description}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* UPI AutoPay Mandates */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-center gap-2">
          <Repeat className="h-5 w-5 text-[#1B7F79]" />
          <div>
            <h2 className="text-base font-bold text-[#0B3C5D]">
              UPI AutoPay Mandates
            </h2>
            <p className="text-xs text-[#5F6C7B]">
              Set a max debit cap for automated round-up sweeps. Pause or cancel
              anytime.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleCreateMandate}
          className="mt-4 space-y-4 rounded-2xl bg-[#EEF4F8]/60 p-4"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#5F6C7B]">
                Your UPI ID (VPA)
              </label>
              <input
                type="text"
                required
                placeholder="e.g. aarav@okicici"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#1B7F79] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#5F6C7B]">
                Frequency
              </label>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#1B7F79] focus:outline-none"
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="as_presented">As Presented (Threshold Sweep)</option>
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#5F6C7B]">
                Max Debit Cap (₹)
              </label>
              <div className="mt-1 grid grid-cols-4 gap-1.5">
                {MANDATE_LIMITS.map((cap) => (
                  <button
                    key={cap}
                    type="button"
                    onClick={() => setMaxAmount(cap)}
                    className={`rounded-xl border py-1.5 text-xs font-bold transition ${
                      Number(maxAmount) === cap
                        ? "border-[#1B7F79] bg-[#1B7F79]/10 text-[#1B7F79]"
                        : "border-slate-200 bg-white text-[#0B3C5D]"
                    }`}
                  >
                    ₹{cap}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#5F6C7B]">
                Default Goal
              </label>
              <select
                value={mandateGoalId}
                onChange={(e) => setMandateGoalId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-[#0B3C5D]"
              >
                <option value="">General Savings</option>
                {goals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className="flex items-start gap-2 text-xs text-[#5F6C7B]">
            <input
              type="checkbox"
              checked={consentAccepted}
              onChange={(e) => setConsentAccepted(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#1B7F79]"
            />
            <span>
              I authorize UPI AutoPay debits up to {formatINR(maxAmount)} (
              {frequency}) with pre-debit notice. I can pause or revoke anytime.
            </span>
          </label>

          <button
            type="submit"
            disabled={busy || !consentAccepted}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B3C5D] px-5 py-2.5 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50"
          >
            <ShieldCheck className="h-4 w-4" />
            Create AutoPay Mandate
          </button>
        </form>

        <div className="mt-5 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#5F6C7B]">
            Your Mandates
          </h3>
          {mandates.length === 0 ? (
            <p className="text-xs text-[#5F6C7B]">
              No AutoPay mandates yet. Create one above to test recurring sweeps.
            </p>
          ) : (
            mandates.map((m) => (
              <div
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[#0B3C5D]">{m.upiId}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        m.status === "active"
                          ? "bg-[#1B7F79]/10 text-[#1B7F79]"
                          : m.status === "pending_auth"
                            ? "bg-[#E3A008]/15 text-[#0B3C5D]"
                            : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {m.status.replace("_", " ")}
                    </span>
                  </div>
                  <p className="mt-1 text-[#5F6C7B]">
                    Max {formatINR(m.maxAmount)} • {m.frequency} •{" "}
                    {m.goalTitle || "General Savings"} • Total debited:{" "}
                    {formatINR(m.totalDebited)}
                  </p>
                  <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                    {m.mandateId} • Created {formatShortDate(m.createdAt)}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {m.status === "pending_auth" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleMandateAction(m.id, "authorize")}
                      className="rounded-lg bg-[#1B7F79] px-3 py-1.5 font-semibold text-white hover:opacity-95"
                    >
                      Authorize Mandate
                    </button>
                  )}

                  {m.status === "active" && (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handleMandateAction(m.id, "debit", {
                            amount: Math.min(100, m.maxAmount),
                          })
                        }
                        className="rounded-lg bg-[#0B3C5D] px-3 py-1.5 font-semibold text-white hover:opacity-95"
                      >
                        Test Debit ₹{Math.min(100, m.maxAmount)}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handleMandateAction(m.id, "update", {
                            status: "paused",
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 font-semibold text-[#0B3C5D] hover:bg-slate-50"
                      >
                        <Pause className="h-3 w-3" />
                        Pause
                      </button>
                    </>
                  )}

                  {m.status === "paused" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleMandateAction(m.id, "update", {
                          status: "active",
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-[#1B7F79] px-2.5 py-1.5 font-semibold text-white"
                    >
                      <Play className="h-3 w-3" />
                      Resume
                    </button>
                  )}

                  {m.status !== "cancelled" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleMandateAction(m.id, "update", {
                          status: "cancelled",
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 font-semibold text-[#B42318] hover:bg-red-50"
                    >
                      <XCircle className="h-3 w-3" />
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
