"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ShieldCheck, Bell, LogOut, Save } from "lucide-react";
import AppShell from "@/components/AppShell";
import { apiFetch, clearSession, setStoredUser } from "@/lib/api";
import { useLanguage } from "@/lib/i18n";

export default function SettingsPage() {
  const router = useRouter();
  const { t, setLanguage } = useLanguage();
  const [user, setUser] = useState(null);
  const [consents, setConsents] = useState([]);
  const [name, setName] = useState("");
  const [language, setLangInput] = useState("en");
  const [reminderTime, setReminderTime] = useState("20:00");
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [promoEnabled, setPromoEnabled] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([apiFetch("/me"), apiFetch("/me/consents")])
      .then(([meData, consentData]) => {
        const u = meData.user;
        setUser(u);
        setName(u.name || "");
        setLangInput(u.language || "en");
        setReminderTime(u.reminder?.time || "20:00");
        setReminderEnabled(u.reminder?.enabled ?? true);
        setPromoEnabled(u.reminder?.categories?.promotional ?? true);
        setConsents(consentData.consents || []);
      })
      .catch((err) => setError(err.message));
  }, []);

  async function handleSave(e) {
    e.preventDefault();
    setError("");
    setMsg("");
    setSaving(true);
    try {
      const payload = {
        language,
        reminder: {
          time: reminderTime,
          enabled: reminderEnabled,
          categories: { reminders: reminderEnabled, promotional: promoEnabled },
        },
      };
      if (name.trim().length >= 2) payload.name = name.trim();
      const data = await apiFetch("/me", {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      setUser(data.user);
      setStoredUser(data.user);
      setLanguage(data.user.language);
      setMsg("Preferences saved.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function toggleConsent(type, currentlyGranted) {
    try {
      const data = await apiFetch("/me/consents", {
        method: "PATCH",
        body: JSON.stringify({ type, granted: !currentlyGranted }),
      });
      setConsents(data.consents || []);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleLogoutAll() {
    try {
      await apiFetch("/auth/logout-all", { method: "POST" });
    } finally {
      clearSession();
      router.replace("/login");
    }
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold text-[#0B3C5D]">
              {t.settingsTitle}
            </h1>
            <p className="text-sm text-[#5F6C7B]">
              Manage language, daily reminder timing, KYC status, and DPDP consents.
            </p>
          </div>
          <Link
            href="/trust"
            className="text-xs font-semibold text-[#1B7F79] hover:underline"
          >
            Safety & Compliance →
          </Link>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#B42318]">
            {error}
          </div>
        )}
        {msg && (
          <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-[#1B7F79]">
            {msg}
          </div>
        )}

        {user && (
          <>
            <form
              onSubmit={handleSave}
              className="space-y-4 rounded-xl border border-slate-200 bg-white p-6"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <p className="text-sm font-bold text-[#0B3C5D]">
                    {user.phone}
                  </p>
                  <p className="text-xs text-[#5F6C7B]">
                    KYC Status:{" "}
                    <span className="font-semibold uppercase text-[#1B7F79]">
                      {user.kycStatus}
                    </span>
                  </p>
                </div>
                <ShieldCheck className="h-6 w-6 text-[#1B7F79]" />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase text-[#5F6C7B]">
                    Display Name
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase text-[#5F6C7B]">
                    Language / भाषा
                  </label>
                  <select
                    value={language}
                    onChange={(e) => setLangInput(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm"
                  >
                    <option value="en">English</option>
                    <option value="hi">हिंदी (Hindi)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-3 border-t border-slate-100 pt-4">
                <div className="flex items-center gap-2 text-sm font-bold text-[#0B3C5D]">
                  <Bell className="h-4 w-4 text-[#E3A008]" />
                  Reminder Preferences
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs text-[#5F6C7B]">
                      Preferred Reminder Time (IST)
                    </label>
                    <input
                      type="time"
                      value={reminderTime}
                      onChange={(e) => setReminderTime(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="flex flex-col justify-end gap-2">
                    <label className="flex items-center justify-between text-sm">
                      <span>Daily Reminders</span>
                      <input
                        type="checkbox"
                        checked={reminderEnabled}
                        onChange={(e) => setReminderEnabled(e.target.checked)}
                        className="h-4 w-4 accent-[#1B7F79]"
                      />
                    </label>
                    <label className="flex items-center justify-between text-sm">
                      <span>Promotional Nudges</span>
                      <input
                        type="checkbox"
                        checked={promoEnabled}
                        onChange={(e) => setPromoEnabled(e.target.checked)}
                        className="h-4 w-4 accent-[#1B7F79]"
                      />
                    </label>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#1B7F79] px-6 py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {saving ? "Saving..." : "Save Settings"}
              </button>
            </form>

            <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="text-base font-bold text-[#0B3C5D]">
                Privacy & Consents (DPDP Act 2023)
              </h2>
              {["notifications", "sms_reading", "data_sharing"].map((type) => {
                const record = consents.find((c) => c.type === type);
                const granted = Boolean(record && record.grantedAt && !record.withdrawnAt);
                return (
                  <div
                    key={type}
                    className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-sm"
                  >
                    <span className="font-medium capitalize">
                      {type.replace("_", " ")}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleConsent(type, granted)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        granted
                          ? "bg-teal-100 text-[#1B7F79]"
                          : "bg-slate-200 text-[#5F6C7B]"
                      }`}
                    >
                      {granted ? "Granted (Withdraw)" : "Withdrawn (Grant)"}
                    </button>
                  </div>
                );
              })}

              <div className="border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={handleLogoutAll}
                  className="inline-flex items-center gap-1.5 rounded-full border border-red-200 px-4 py-2 text-xs font-semibold text-[#B42318] hover:bg-red-50"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Log Out From All Devices
                </button>
              </div>
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
