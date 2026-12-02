"use client";

import { useEffect, useState } from "react";
import { Plus, Power } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { adminFetch } from "@/lib/adminApi";
import { formatINR } from "@/lib/format";

export default function AdminMilestonesPage() {
  const [milestones, setMilestones] = useState([]);
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [badge, setBadge] = useState("🏅");
  const [ruleType, setRuleType] = useState("total_saved");
  const [ruleValue, setRuleValue] = useState("250");
  const [rewardType, setRewardType] = useState("badge");
  const [rewardAmount, setRewardAmount] = useState("0");
  const [rewardBudget, setRewardBudget] = useState("0");
  const [error, setError] = useState("");

  async function loadMilestones() {
    try {
      const data = await adminFetch("/milestones");
      setMilestones(data.milestones || []);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadMilestones();
  }, []);

  function buildRule() {
    const val = Number(ruleValue);
    if (ruleType === "streak") return { type: "streak", days: val };
    if (ruleType === "goal_progress") return { type: "goal_progress", percent: val };
    if (ruleType === "goal_completed") return { type: "goal_completed", count: val };
    return { type: "total_saved", min: val };
  }

  async function handleCreate(e) {
    e.preventDefault();
    setError("");
    try {
      await adminFetch("/milestones", {
        method: "POST",
        body: JSON.stringify({
          code,
          title,
          description,
          badge,
          rewardType,
          rewardAmount: Number(rewardAmount || 0),
          rewardBudget: Number(rewardBudget || 0),
          rule: buildRule(),
        }),
      });
      setCode("");
      setTitle("");
      setDescription("");
      await loadMilestones();
    } catch (err) {
      setError(err.message);
    }
  }

  async function toggleActive(m) {
    setError("");
    try {
      await adminFetch(`/milestones/${m.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !m.isActive }),
      });
      await loadMilestones();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Milestones & Rewards
          </h1>
          <p className="text-sm text-slate-600">
            Create, toggle on/off, and manage reward budgets without code deploys.
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <form
          onSubmit={handleCreate}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5"
        >
          <h2 className="text-base font-bold text-slate-900">
            Create New Milestone Rule
          </h2>
          <div className="grid gap-3 sm:grid-cols-4">
            <input
              type="text"
              required
              placeholder="Code (e.g. SAVED_250)"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase"
            />
            <input
              type="text"
              required
              placeholder="Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Badge emoji"
              value={badge}
              onChange={(e) => setBadge(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={rewardType}
              onChange={(e) => setRewardType(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="badge">Badge</option>
              <option value="bonus">Bonus</option>
              <option value="level">Level</option>
            </select>
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <select
              value={ruleType}
              onChange={(e) => setRuleType(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="total_saved">Total Saved (₹ min)</option>
              <option value="streak">Streak (days)</option>
              <option value="goal_progress">Goal Progress (%)</option>
              <option value="goal_completed">Goals Completed (count)</option>
            </select>
            <input
              type="number"
              required
              min={1}
              placeholder="Rule threshold"
              value={ruleValue}
              onChange={(e) => setRuleValue(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="number"
              min={0}
              placeholder="Reward ₹ / user"
              value={rewardAmount}
              onChange={(e) => setRewardAmount(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="number"
              min={0}
              placeholder="Reward budget ₹"
              value={rewardBudget}
              onChange={(e) => setRewardBudget(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <input
            type="text"
            placeholder="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />

          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            Create Milestone
          </button>
        </form>

        <div className="grid gap-4 sm:grid-cols-2">
          {milestones.map((m) => (
            <div
              key={m.id}
              className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xl">{m.badge}</span>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      {m.title}
                    </h3>
                    <p className="font-mono text-[11px] text-slate-500">{m.code}</p>
                  </div>
                </div>
                <p className="mt-2 text-xs text-slate-600">{m.description}</p>
                <p className="mt-2 text-xs text-slate-500">
                  Rule: <code>{JSON.stringify(m.rule)}</code>
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Unlocked: {m.unlockedCount} • Budget:{" "}
                  {formatINR(m.rewardSpent)} / {formatINR(m.rewardBudget)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => toggleActive(m)}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  m.isActive
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-slate-200 text-slate-600"
                }`}
              >
                <Power className="h-3.5 w-3.5" />
                {m.isActive ? "ON" : "OFF"}
              </button>
            </div>
          ))}
        </div>
      </div>
    </AdminShell>
  );
}
