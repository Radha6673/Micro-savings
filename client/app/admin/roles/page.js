"use client";

import { useEffect, useState } from "react";
import { UserPlus, RotateCcw } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { adminFetch } from "@/lib/adminApi";

const ROLES = ["super_admin", "ops", "support", "content", "compliance", "finance"];

export default function AdminRolesPage() {
  const [admins, setAdmins] = useState([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("support");
  const [timeoutMin, setTimeoutMin] = useState("30");
  const [error, setError] = useState("");

  async function loadAdmins() {
    try {
      const data = await adminFetch("/admins");
      setAdmins(data.admins || []);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadAdmins();
  }, []);

  async function handleCreate(e) {
    e.preventDefault();
    setError("");
    try {
      await adminFetch("/admins", {
        method: "POST",
        body: JSON.stringify({
          name,
          email,
          password,
          role,
          sessionTimeoutMinutes: Number(timeoutMin || 30),
        }),
      });
      setName("");
      setEmail("");
      setPassword("");
      await loadAdmins();
    } catch (err) {
      setError(err.message);
    }
  }

  async function updateAdminField(id, patch) {
    setError("");
    try {
      await adminFetch(`/admins/${id}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      await loadAdmins();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Roles & Admin Users (RBAC)
          </h1>
          <p className="text-sm text-slate-600">
            Manage Super Admin, Ops, Support, Content, and Compliance accounts + Google Authenticator resets.
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <form
          onSubmit={handleCreate}
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5"
        >
          <h2 className="text-base font-bold text-slate-900">
            Invite Admin User
          </h2>
          <div className="grid gap-3 sm:grid-cols-5">
            <input
              type="text"
              required
              placeholder="Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="email"
              required
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="password"
              required
              minLength={8}
              placeholder="Temp Password (8+)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={5}
              max={480}
              placeholder="Timeout (m)"
              value={timeoutMin}
              onChange={(e) => setTimeoutMin(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <UserPlus className="h-4 w-4" />
            Create Admin
          </button>
        </form>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2 pr-4">Admin</th>
                  <th className="py-2 pr-4">Role</th>
                  <th className="py-2 pr-4">2FA</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {admins.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2.5 pr-4">
                      <p className="font-semibold text-slate-900">{a.name}</p>
                      <p className="text-xs text-slate-500">{a.email}</p>
                    </td>
                    <td className="py-2.5 pr-4">
                      <select
                        value={a.role}
                        onChange={(e) =>
                          updateAdminField(a.id, { role: e.target.value })
                        }
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold"
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5 pr-4 text-xs">
                      {a.twoFactorEnabled ? "Enabled" : "Pending Setup"}
                    </td>
                    <td className="py-2.5 pr-4">
                      <button
                        type="button"
                        onClick={() =>
                          updateAdminField(a.id, { isActive: !a.isActive })
                        }
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          a.isActive
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {a.isActive ? "Active" : "Disabled"}
                      </button>
                    </td>
                    <td className="py-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateAdminField(a.id, { resetTwoFactor: true })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Reset 2FA
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
