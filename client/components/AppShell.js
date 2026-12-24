"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Home,
  Target,
  Coins,
  Trophy,
  User,
  HelpCircle,
  LogOut,
  Bell,
  TrendingUp,
} from "lucide-react";
import { apiFetch, clearSession, getStoredUser, getTokens } from "@/lib/api";
import { listenForegroundPush } from "@/lib/firebase";
import { useLanguage } from "@/lib/i18n";

export default function AppShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const { lang, t, setLanguage } = useLanguage();
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [showNotifs, setShowNotifs] = useState(false);
  const [livePushToast, setLivePushToast] = useState(null);

  useEffect(() => {
    const { accessToken, refreshToken } = getTokens();
    if (!accessToken && !refreshToken) {
      router.replace("/login");
      return;
    }
    const stored = getStoredUser();
    setUser(stored);
    if (stored?.language) {
      setLanguage(stored.language);
    }
    setReady(true);

    apiFetch("/notifications")
      .then((data) => {
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      })
      .catch(() => {
        // Non-blocking
      });

    let unsubscribePush = () => {};
    listenForegroundPush((payload) => {
      const title = payload?.notification?.title || payload?.data?.title || "MicroSave";
      const body = payload?.notification?.body || payload?.data?.body || "";
      setLivePushToast({ title, body });
      setUnreadCount((c) => c + 1);
      apiFetch("/notifications")
        .then((data) => {
          setNotifications(data.notifications || []);
          setUnreadCount(data.unreadCount || 0);
        })
        .catch(() => {});
      setTimeout(() => setLivePushToast(null), 5000);
    }).then((unsub) => {
      unsubscribePush = unsub;
    });

    return () => {
      unsubscribePush();
    };
  }, [router, setLanguage]);

  async function handleLogout() {
    try {
      await apiFetch("/auth/logout", { method: "POST" });
    } catch {
      // Clear local session regardless
    } finally {
      clearSession();
      router.replace("/login");
    }
  }

  async function toggleLanguage() {
    const next = lang === "en" ? "hi" : "en";
    setLanguage(next);
    try {
      await apiFetch("/me", {
        method: "PATCH",
        body: JSON.stringify({ language: next }),
      });
    } catch {
      // Non-blocking sync
    }
  }

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#EEF4F8]">
        <div className="text-sm font-medium text-[#5F6C7B]">Loading MicroSave...</div>
      </div>
    );
  }

  const desktopNav = [
    { href: "/dashboard", label: t.navHome, icon: Home },
    { href: "/save", label: t.navSave, icon: Coins },
    { href: "/goals", label: t.navGoals, icon: Target },
    { href: "/portfolio", label: "Invest", icon: TrendingUp },
    { href: "/rewards", label: t.navRewards, icon: Trophy },
    { href: "/settings", label: t.navProfile, icon: User },
    { href: "/help", label: t.navHelp, icon: HelpCircle },
  ];

  const mobileNav = [
    { href: "/dashboard", label: t.navHome, icon: Home },
    { href: "/goals", label: t.navGoals, icon: Target },
    { href: "/save", label: t.navSave, icon: Coins, highlight: true },
    { href: "/rewards", label: t.navRewards, icon: Trophy },
    { href: "/settings", label: t.navProfile, icon: User },
  ];

  return (
    <div className="min-h-screen bg-[#EEF4F8] pb-24 text-[#1F2933] lg:pb-10">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3">
          <Link href="/dashboard" className="flex shrink-0 items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0B3C5D] text-sm font-bold text-white">
              ₹
            </span>
            <span className="text-lg font-bold tracking-tight text-[#0B3C5D]">
              MicroSave
            </span>
          </Link>

          <nav className="hidden items-center gap-1 lg:flex">
            {desktopNav.map(({ href, label, icon: Icon }) => {
              const active = pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  className={`flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                    active
                      ? "bg-[#1B7F79]/10 text-[#1B7F79]"
                      : "text-[#5F6C7B] hover:bg-slate-100 hover:text-[#1F2933]"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </Link>
              );
            })}
          </nav>

          <div className="relative flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                const next = !showNotifs;
                setShowNotifs(next);
                if (next && unreadCount > 0) {
                  try {
                    await apiFetch("/notifications/read-all", { method: "POST" });
                    setUnreadCount(0);
                  } catch {
                    // Non-blocking
                  }
                }
              }}
              className="relative inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-slate-200 bg-slate-50 p-2 text-[#0B3C5D] hover:bg-slate-100"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#E3A008] text-[10px] font-bold text-[#0B3C5D]">
                  {unreadCount}
                </span>
              )}
            </button>

            {showNotifs && (
              <div className="absolute top-12 right-0 z-30 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
                <p className="mb-2 text-xs font-bold uppercase text-[#0B3C5D]">
                  Notifications
                </p>
                {notifications.length === 0 ? (
                  <p className="py-3 text-xs text-[#5F6C7B]">
                    No notifications yet.
                  </p>
                ) : (
                  <ul className="max-h-60 space-y-2 overflow-y-auto">
                    {notifications.slice(0, 6).map((n) => (
                      <li
                        key={n.id}
                        className="rounded-lg bg-[#EEF4F8] p-2 text-xs"
                      >
                        <p className="font-semibold text-[#0B3C5D]">{n.title}</p>
                        <p className="text-[#5F6C7B]">{n.body}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={toggleLanguage}
              className="inline-flex min-h-[40px] items-center rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#0B3C5D] hover:bg-slate-100"
            >
              {lang === "en" ? "हिंदी" : "EN"}
            </button>
            {user && (
              <span className="hidden text-xs font-medium text-[#5F6C7B] lg:inline">
                {user.name || user.phone}
              </span>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="flex min-h-[40px] items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-[#5F6C7B] hover:bg-slate-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{t.logout}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6">
        {livePushToast && (
          <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-[#1B7F79]/30 bg-white px-4 py-3 text-xs shadow-sm">
            <div>
              <p className="font-bold text-[#0B3C5D]">{livePushToast.title}</p>
              {livePushToast.body && (
                <p className="text-[#5F6C7B]">{livePushToast.body}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setLivePushToast(null)}
              className="font-semibold text-[#1B7F79] hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}
        {children}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white lg:hidden">
        <div className="mx-auto grid max-w-xl grid-cols-5 items-center">
          {mobileNav.map(({ href, label, icon: Icon, highlight }) => {
            const active = pathname === href;
            if (highlight) {
              return (
                <Link
                  key={href}
                  href={href}
                  className="flex flex-col items-center justify-center py-1.5"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#E3A008] text-white shadow-sm">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="mt-0.5 text-[11px] font-bold text-[#0B3C5D]">
                    {label}
                  </span>
                </Link>
              );
            }
            return (
              <Link
                key={href}
                href={href}
                className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium ${
                  active ? "text-[#1B7F79]" : "text-[#5F6C7B]"
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
