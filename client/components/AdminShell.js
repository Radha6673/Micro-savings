"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Users,
  ArrowLeftRight,
  Trophy,
  Bell,
  FileText,
  Sliders,
  ShieldAlert,
  UserCog,
  LogOut,
  ShieldCheck,
  MessageSquare,
  BarChart3,
} from "lucide-react";
import {
  adminFetch,
  clearAdminSession,
  getAdminSession,
  touchAdminActivity,
} from "@/lib/adminApi";

const ADMIN_NAV = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, roles: ["all"] },
  { href: "/admin/reports", label: "Reports", icon: BarChart3, roles: ["super_admin", "ops", "finance", "support", "compliance"] },
  { href: "/admin/users", label: "Users", icon: Users, roles: ["super_admin", "ops", "support", "compliance"] },
  { href: "/admin/transactions", label: "Transactions", icon: ArrowLeftRight, roles: ["super_admin", "ops", "support", "compliance", "finance"] },
  { href: "/admin/milestones", label: "Milestones", icon: Trophy, roles: ["super_admin", "ops", "support"] },
  { href: "/admin/notifications", label: "Notifications", icon: Bell, roles: ["super_admin", "ops", "support", "content"] },
  { href: "/admin/content", label: "Content", icon: FileText, roles: ["super_admin", "content", "compliance", "support"] },
  { href: "/admin/feedback", label: "Feedback", icon: MessageSquare, roles: ["super_admin", "ops", "support", "content"] },
  { href: "/admin/config", label: "Config & Flags", icon: Sliders, roles: ["super_admin", "ops", "support", "compliance"] },
  { href: "/admin/audit-logs", label: "Audit Log", icon: ShieldAlert, roles: ["super_admin", "compliance", "ops", "finance"] },
  { href: "/admin/roles", label: "Roles (RBAC)", icon: UserCog, roles: ["super_admin"] },
];

export default function AdminShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [admin, setAdmin] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const { token, admin: storedAdmin, lastActive } = getAdminSession();
    if (!token || !storedAdmin) {
      router.replace("/admin/login");
      return;
    }

    const timeoutMs = (storedAdmin.sessionTimeoutMinutes || 30) * 60 * 1000;
    if (lastActive && Date.now() - lastActive > timeoutMs) {
      clearAdminSession();
      router.replace("/admin/login?reason=timeout");
      return;
    }

    setAdmin(storedAdmin);
    setReady(true);

    const onActivity = () => touchAdminActivity();
    window.addEventListener("mousemove", onActivity);
    window.addEventListener("keydown", onActivity);
    window.addEventListener("click", onActivity);

    const interval = window.setInterval(() => {
      const current = getAdminSession();
      const limitMs = (current.admin?.sessionTimeoutMinutes || 30) * 60 * 1000;
      if (!current.token || Date.now() - current.lastActive > limitMs) {
        clearAdminSession();
        router.replace("/admin/login?reason=timeout");
      }
    }, 30000);

    return () => {
      window.removeEventListener("mousemove", onActivity);
      window.removeEventListener("keydown", onActivity);
      window.removeEventListener("click", onActivity);
      window.clearInterval(interval);
    };
  }, [router]);

  async function handleLogout() {
    try {
      await adminFetch("/auth/logout", { method: "POST" });
    } catch {
      // Ignore network errors on logout
    } finally {
      clearAdminSession();
      router.replace("/admin/login");
    }
  }

  if (!ready || !admin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-300">
        Verifying admin session...
      </div>
    );
  }

  const visibleNav = ADMIN_NAV.filter(
    (item) => item.roles.includes("all") || item.roles.includes(admin.role)
  );

  return (
    <div className="flex min-h-screen bg-slate-100">
      <aside className="hidden w-64 shrink-0 flex-col bg-slate-900 text-slate-100 md:flex">
        <div className="flex items-center gap-2.5 border-b border-slate-800 px-5 py-4">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500 text-slate-950">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold tracking-tight">MicroSave Admin</p>
            <p className="text-[11px] uppercase tracking-wider text-emerald-400">
              {admin.role.replace("_", " ")}
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {visibleNav.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-emerald-600 text-white"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 p-4 text-xs text-slate-400">
          <p className="truncate font-semibold text-slate-200">{admin.name}</p>
          <p className="truncate">{admin.email}</p>
          <p className="mt-1 text-[11px]">
            Timeout: {admin.sessionTimeoutMinutes || 30}m idle
          </p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 md:px-6">
          <div className="flex items-center gap-2 md:hidden">
            <span className="rounded-md bg-slate-900 px-2 py-1 text-xs font-bold text-white">
              Admin
            </span>
            <select
              value={pathname}
              onChange={(e) => router.push(e.target.value)}
              aria-label="Admin navigation"
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium"
            >
              {visibleNav.map((item) => (
                <option key={item.href} value={item.href}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="hidden text-xs font-medium text-slate-500 md:block">
            Google Authenticator 2FA Verified • Role:{" "}
            <span className="font-semibold uppercase text-slate-800">
              {admin.role}
            </span>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <LogOut className="h-3.5 w-3.5" />
            Logout
          </button>
        </header>

        <main className="flex-1 p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
