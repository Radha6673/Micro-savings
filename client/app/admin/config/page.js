"use client";

import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { adminFetch } from "@/lib/adminApi";

export default function AdminConfigPage() {
  const [config, setConfig] = useState(null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    adminFetch("/config")
      .then((data) => setConfig(data.config))
      .catch((err) => setError(err.message));
  }, []);

  async function handleSave(e) {
    e.preventDefault();
    setError("");
    setSavedMsg("");
    setSaving(true);
    try {
      const data = await adminFetch("/config", {
        method: "PATCH",
        body: JSON.stringify({
          minSaveAmount: Number(config.minSaveAmount),
          maxSaveAmount: Number(config.maxSaveAmount),
          maxDailySaveAmount: Number(config.maxDailySaveAmount || 10000),
          maxActiveGoals: Number(config.maxActiveGoals || 5),
          roundupThreshold: Number(config.roundupThreshold),
          remindersEnabled: Boolean(config.remindersEnabled),
          streakFreezeEnabled: Boolean(config.streakFreezeEnabled),
          maintenanceMode: Boolean(config.maintenanceMode),
        }),
      });
      setConfig(data.config);
      setSavedMsg("Configuration updated and logged in audit trail.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminShell>
      <div className="mx-auto max-w-2xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Config & Feature Flags
          </h1>
          <p className="text-sm text-slate-600">
            Control save limits, round-up sweep threshold, and feature flags live.
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}
        {savedMsg && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {savedMsg}
          </div>
        )}

        {!config ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Loading configuration...
          </div>
        ) : (
          <form
            onSubmit={handleSave}
            className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6"
          >
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-500">
                  Min Save (₹)
                </label>
                <input
                  type="number"
                  min={1}
                  value={config.minSaveAmount}
                  onChange={(e) =>
                    setConfig({ ...config, minSaveAmount: e.target.value })
                  }
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-500">
                  Max Save (₹)
                </label>
                <input
                  type="number"
                  min={1}
                  value={config.maxSaveAmount}
                  onChange={(e) =>
                    setConfig({ ...config, maxSaveAmount: e.target.value })
                  }
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-500">
                  Round-up Threshold (₹)
                </label>
                <input
                  type="number"
                  min={10}
                  value={config.roundupThreshold}
                  onChange={(e) =>
                    setConfig({ ...config, roundupThreshold: e.target.value })
                  }
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-500">
                  Max Daily Save (₹)
                </label>
                <input
                  type="number"
                  min={1}
                  value={config.maxDailySaveAmount ?? 10000}
                  onChange={(e) =>
                    setConfig({ ...config, maxDailySaveAmount: e.target.value })
                  }
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-500">
                  Max Active Goals
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={config.maxActiveGoals ?? 5}
                  onChange={(e) =>
                    setConfig({ ...config, maxActiveGoals: e.target.value })
                  }
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="space-y-3 border-t border-slate-100 pt-4">
              {[
                { key: "remindersEnabled", label: "Daily Reminders Enabled" },
                { key: "streakFreezeEnabled", label: "Streak Freeze Feature Enabled" },
                { key: "maintenanceMode", label: "Maintenance Mode (Pause New Deposits)" },
              ].map(({ key, label }) => (
                <label
                  key={key}
                  className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-800"
                >
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(config[key])}
                    onChange={(e) =>
                      setConfig({ ...config, [key]: e.target.checked })
                    }
                    className="h-4 w-4 accent-emerald-600"
                  />
                </label>
              ))}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? "Saving..." : "Save Configuration"}
            </button>
          </form>
        )}
      </div>
    </AdminShell>
  );
}
