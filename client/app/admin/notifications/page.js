"use client";

import { useEffect, useState } from "react";
import { Send, Plus } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { adminFetch } from "@/lib/adminApi";
import { formatShortDate } from "@/lib/format";

export default function AdminNotificationsPage() {
  const [templates, setTemplates] = useState([]);
  const [logs, setLogs] = useState([]);
  const [code, setCode] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [titleHi, setTitleHi] = useState("");
  const [bodyEn, setBodyEn] = useState("");
  const [bodyHi, setBodyHi] = useState("");
  const [channel, setChannel] = useState("push");
  const [segment, setSegment] = useState("all");
  const [sendTemplateId, setSendTemplateId] = useState("");
  const [sendLang, setSendLang] = useState("en");
  const [scheduledFor, setScheduledFor] = useState("");
  const [error, setError] = useState("");

  async function loadData() {
    try {
      const data = await adminFetch("/notifications");
      setTemplates(data.templates || []);
      setLogs(data.logs || []);
      if (!sendTemplateId && data.templates?.length) {
        setSendTemplateId(data.templates[0].id);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleCreateTemplate(e) {
    e.preventDefault();
    setError("");
    try {
      await adminFetch("/notifications/templates", {
        method: "POST",
        body: JSON.stringify({
          code,
          titleEn,
          titleHi,
          bodyEn,
          bodyHi,
          channel,
          segment,
        }),
      });
      setCode("");
      setTitleEn("");
      setTitleHi("");
      setBodyEn("");
      setBodyHi("");
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSend(e) {
    e.preventDefault();
    if (!sendTemplateId) return;
    setError("");
    try {
      const payload = {
        templateId: sendTemplateId,
        language: sendLang,
      };
      if (scheduledFor) {
        payload.scheduledFor = new Date(scheduledFor).toISOString();
      }
      await adminFetch("/notifications/send", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setScheduledFor("");
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Notifications</h1>
          <p className="text-sm text-slate-600">
            Create Hindi/English templates, send or schedule by user segment, and inspect delivery status.
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          <form
            onSubmit={handleCreateTemplate}
            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5"
          >
            <h2 className="text-base font-bold text-slate-900">
              New Bilingual Template
            </h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                type="text"
                required
                placeholder="Code (DAILY_SAVE)"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase"
              />
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="push">Push (FCM)</option>
                <option value="sms">SMS</option>
                <option value="both">Push + SMS</option>
              </select>
              <select
                value={segment}
                onChange={(e) => setSegment(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="all">All Active Users</option>
                <option value="streak_active">Streak Active</option>
                <option value="inactive_3d">Inactive 3+ Days</option>
              </select>
            </div>

            <input
              type="text"
              required
              placeholder="Title (English)"
              value={titleEn}
              onChange={(e) => setTitleEn(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <textarea
              required
              rows={2}
              placeholder="Body (English)"
              value={bodyEn}
              onChange={(e) => setBodyEn(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Title (Hindi)"
              value={titleHi}
              onChange={(e) => setTitleHi(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <textarea
              rows={2}
              placeholder="Body (Hindi)"
              value={bodyHi}
              onChange={(e) => setBodyHi(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              <Plus className="h-4 w-4" />
              Save Template
            </button>
          </form>

          <form
            onSubmit={handleSend}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5"
          >
            <h2 className="text-base font-bold text-slate-900">
              Send or Schedule Campaign
            </h2>
            <select
              value={sendTemplateId}
              onChange={(e) => setSendTemplateId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
            >
              <option value="">Select template...</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.code} — {t.titleEn} ({t.segment})
                </option>
              ))}
            </select>

            <div className="grid gap-3 sm:grid-cols-2">
              <select
                value={sendLang}
                onChange={(e) => setSendLang(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="en">English</option>
                <option value="hi">Hindi</option>
              </select>
              <input
                type="datetime-local"
                value={scheduledFor}
                onChange={(e) => setScheduledFor(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <p className="text-xs text-slate-500">
              Leave schedule empty to send immediately to the target segment.
            </p>
            <button
              type="submit"
              disabled={!sendTemplateId}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              {scheduledFor ? "Schedule Notification" : "Send Now"}
            </button>
          </form>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="mb-3 text-base font-bold text-slate-900">
            Delivery Status Logs
          </h2>
          {logs.length === 0 ? (
            <p className="text-sm text-slate-500">No notifications sent yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-2 pr-4">Template</th>
                    <th className="py-2 pr-4">Lang</th>
                    <th className="py-2 pr-4">Segment</th>
                    <th className="py-2 pr-4">Recipients</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {logs.map((l) => (
                    <tr key={l.id}>
                      <td className="py-2 pr-4 font-mono text-xs font-semibold">
                        {l.templateCode}
                      </td>
                      <td className="py-2 pr-4 uppercase text-xs">{l.language}</td>
                      <td className="py-2 pr-4 text-xs text-slate-600">
                        {l.segment}
                      </td>
                      <td className="py-2 pr-4 text-xs">
                        {l.deliveredCount} / {l.recipientCount}
                      </td>
                      <td className="py-2 pr-4">
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${
                            l.status === "sent"
                              ? "bg-emerald-100 text-emerald-700"
                              : l.status === "scheduled"
                              ? "bg-amber-100 text-amber-700"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {l.status}
                        </span>
                      </td>
                      <td className="py-2 text-xs text-slate-500">
                        {formatShortDate(l.sentAt || l.scheduledFor || l.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
