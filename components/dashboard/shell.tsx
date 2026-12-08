"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  Bot,
  CreditCard,
  FileText,
  GitBranch,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Search,
  Settings,
  ShieldAlert,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { FlowProLogo } from "@/components/brand/logo";
import { authClient } from "@/lib/auth/client";
import { cn, formatRelativeTime } from "@/lib/utils";
import type { CompanyRole } from "@/lib/permissions/rbac";

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  linkUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

interface DashboardShellProps {
  children: React.ReactNode;
  user: {
    id: string;
    name: string;
    email: string;
    emailVerified: boolean;
  };
  company: {
    id: string;
    name: string;
  };
  role: CompanyRole;
  planName: string;
  notifications: NotificationItem[];
}

export function DashboardShell({
  children,
  user,
  company,
  role,
  planName,
  notifications: initialNotifications,
}: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [notifOpen, setNotifOpen] = React.useState(false);
  const [notifications, setNotifications] =
    React.useState<NotificationItem[]>(initialNotifications);
  const [searchQuery, setSearchQuery] = React.useState("");

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const workspaceNav = [
    { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
    { href: "/dashboard/workflows", label: "Workflows", icon: GitBranch },
    { href: "/dashboard/documents", label: "Documents", icon: FileText },
    { href: "/dashboard/inbox", label: "Email Inbox", icon: Mail },
    { href: "/dashboard/assistant", label: "AI Assistant", icon: Bot },
    { href: "/dashboard/reports", label: "Analytics & Reports", icon: BarChart3 },
  ];

  const orgNav = [
    { href: "/dashboard/team", label: "Team", icon: Users },
    { href: "/dashboard/subscription", label: "Subscription", icon: CreditCard },
    { href: "/dashboard/settings", label: "Settings", icon: Settings },
    ...(role === "owner" || role === "admin"
      ? [{ href: "/dashboard/admin", label: "Admin Console", icon: ShieldAlert }]
      : []),
  ];

  const initials = user.name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  async function handleSignOut() {
    await authClient.signOut();
    router.push("/sign-in");
    router.refresh();
  }

  async function handleMarkAllRead() {
    try {
      const res = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAllRead: true }),
      });
      if (res.ok) {
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      }
    } catch {
      // ignore network error in UI popover
    }
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = searchQuery.trim().toLowerCase();
    if (!q) return;
    const allItems = [...workspaceNav, ...orgNav];
    const match = allItems.find((item) => item.label.toLowerCase().includes(q));
    if (match) {
      router.push(match.href);
      setSearchQuery("");
      return;
    }
    router.push(`/dashboard/documents?q=${encodeURIComponent(searchQuery.trim())}`);
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#111c31] px-4 py-6 text-[#d7dfed]">
      <div className="px-2 pb-7">
        <FlowProLogo dark href="/dashboard" />
      </div>

      <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[1.3px] text-[#71809b]">
        Workspace
      </div>
      <nav className="space-y-1">
        {workspaceNav.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/dashboard"
              ? pathname === "/dashboard"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex h-10 items-center gap-3 rounded-[9px] px-3 text-[13.5px] font-medium transition-all",
                active
                  ? "bg-gradient-to-r from-[#3167eb] to-[#2858d7] text-white shadow-[0_6px_16px_rgba(27,85,211,0.3)]"
                  : "text-[#aebbd0] hover:bg-[#1b2b49] hover:text-white"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="my-4 h-px bg-[#27354d]" />

      <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[1.3px] text-[#71809b]">
        Organization
      </div>
      <nav className="space-y-1">
        {orgNav.map((item) => {
          const Icon = item.icon;
          const active = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex h-10 items-center gap-3 rounded-[9px] px-3 text-[13.5px] font-medium transition-all",
                active
                  ? "bg-gradient-to-r from-[#3167eb] to-[#2858d7] text-white shadow-[0_6px_16px_rgba(27,85,211,0.3)]"
                  : "text-[#aebbd0] hover:bg-[#1b2b49] hover:text-white"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto pt-5">
        <div className="rounded-xl border border-[#31415e] bg-gradient-to-br from-[#1c2b49] to-[#17243e] p-3.5 text-xs text-[#aab8ce]">
          <div className="flex items-center gap-1.5 font-bold text-white">
            <Sparkles className="h-3.5 w-3.5 text-[#72a7ff]" />
            <span>FlowPro {planName}</span>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed">
            Monitor monthly AI documents, workflows, and storage quotas.
          </p>
          <Link
            href="/dashboard/subscription"
            onClick={() => setMobileOpen(false)}
            className="mt-3 block w-full rounded-lg bg-white py-2 text-center text-xs font-bold text-[#244eb8] hover:bg-[#eef4ff]"
          >
            Manage Plan
          </Link>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#dce8ff] text-xs font-bold text-[#2857c8]">
              {initials || "FP"}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-white">{user.name}</p>
              <p className="truncate text-[11px] capitalize text-[#8fa0bd]">
                {role} · {company.name}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            title="Sign out"
            className="rounded-lg p-1.5 text-[#8fa0bd] hover:bg-[#1b2b49] hover:text-white cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f6f8fc] lg:grid lg:grid-cols-[256px_minmax(0,1fr)]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#0c1526]/60"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[85vw] h-full overflow-y-auto">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-3 rounded-lg p-1 text-[#aebbd0] hover:text-white"
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </div>
        </div>
      ) : null}

      <div className="min-w-0 flex flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-[70px] items-center justify-between gap-4 border-b border-[#e8edf4] bg-white px-4 sm:px-8">
          <div className="flex items-center gap-3 flex-1">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-[#e8edf4] p-2 text-[#40506b] lg:hidden cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <form
              onSubmit={handleSearchSubmit}
              className="flex h-10 w-full max-w-md items-center gap-2 rounded-[9px] border border-[#e8edf4] bg-[#fafbfe] px-3 text-[#8a95a9]"
            >
              <Search className="h-4 w-4 shrink-0" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search documents or jump to module..."
                className="w-full bg-transparent text-sm text-[#17243b] outline-none placeholder:text-[#8a95a9]"
              />
            </form>
          </div>

          <div className="flex items-center gap-4">
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative rounded-lg p-2 text-[#65738b] hover:bg-[#f6f8fc] hover:text-[#17243b] cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 ? (
                  <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#ee6d76] ring-2 ring-white" />
                ) : null}
              </button>

              {notifOpen ? (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-[#e8edf4] bg-white p-3 shadow-xl z-40">
                  <div className="flex items-center justify-between pb-2 border-b border-[#f0f2f6]">
                    <span className="text-xs font-bold text-[#17243b]">
                      Notifications ({unreadCount} unread)
                    </span>
                    {unreadCount > 0 ? (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="text-[11px] font-semibold text-[#3568e8] hover:underline cursor-pointer"
                      >
                        Mark all read
                      </button>
                    ) : null}
                  </div>
                  <div className="mt-2 max-h-72 space-y-2 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="py-4 text-center text-xs text-[#758198]">
                        You are all caught up.
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <Link
                          key={n.id}
                          href={n.linkUrl || "/dashboard"}
                          onClick={() => setNotifOpen(false)}
                          className={cn(
                            "block rounded-lg p-2.5 text-xs transition-colors hover:bg-[#f6f8fc]",
                            !n.isRead ? "bg-[#eef4ff]/60" : ""
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#17243b]">{n.title}</span>
                            <span className="shrink-0 text-[10px] text-[#8a95a9]">
                              {formatRelativeTime(n.createdAt)}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-[#65738b] line-clamp-2">
                            {n.message}
                          </p>
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              ) : null}
            </div>

            <Link
              href="/dashboard/settings"
              className="flex items-center gap-2.5 rounded-lg p-1 hover:bg-[#f6f8fc]"
            >
              <div className="grid h-9 w-9 place-items-center rounded-full bg-[#e6edfa] text-xs font-bold text-[#2857c8]">
                {initials || "FP"}
              </div>
              <div className="hidden text-left sm:block">
                <p className="text-xs font-semibold text-[#17243b] leading-tight">
                  {user.name}
                </p>
                <p className="text-[11px] text-[#758198] leading-tight mt-0.5">
                  {company.name} · <span className="capitalize">{role}</span>
                </p>
              </div>
            </Link>
          </div>
        </header>

        {!user.emailVerified ? (
          <div className="border-b border-[#fde68a] bg-[#fffbeb] px-4 py-2 text-xs text-[#92400e] sm:px-8 flex flex-wrap items-center justify-between gap-2">
            <span>
              Your email address (<strong>{user.email}</strong>) is not yet verified.
            </span>
            <Link
              href="/dashboard/settings"
              className="font-semibold underline hover:text-[#78350f]"
            >
              Verify in Settings →
            </Link>
          </div>
        ) : null}

        <main className="mx-auto w-full max-w-[1600px] flex-1 p-4 sm:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
