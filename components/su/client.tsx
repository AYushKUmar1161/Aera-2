"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { BarChart2, BedDouble, Bell, BookUser, CalendarDays, ChevronDown, FileSpreadsheet, FileText, Home, Inbox, Layers, ListTodo, LogOut, Menu, Moon, Package, ReceiptText, RotateCcw, Send, Settings, Star, Sun, Trash2, UploadCloud, UserCog, Users, Wrench, X, Zap } from "lucide-react";
import { logoutAction, restoreTrashAction, type ActionResult } from "@/app/su/actions";
import { isStaleBuildError, reloadForNewVersion } from "@/lib/staleBuild";
import { can, homeFor, ROLE_LABEL, type Area, type User } from "@/lib/access";
import type { Role } from "@/lib/types";

type NavItem = { label: string; href: string; icon: typeof Home; area: Area };
type NavGroup = { title: string; items: NavItem[] };

const GROUPS: NavGroup[] = [
  {
    title: "Overview",
    items: [
      { label: "Today", href: "/su", icon: Home, area: "front" },
      { label: "Calendar", href: "/su/calendar", icon: CalendarDays, area: "front" },
      { label: "Requests", href: "/su/requests", icon: Inbox, area: "front" },
    ],
  },
  {
    title: "Money",
    items: [
      { label: "Revenue", href: "/su/revenue", icon: BarChart2, area: "money" },
      { label: "Expenses", href: "/su/expenses", icon: Layers, area: "money" },
      { label: "Invoices", href: "/su/invoices", icon: ReceiptText, area: "money" },
      { label: "Reports", href: "/su/reports", icon: FileSpreadsheet, area: "money" },
      { label: "Owner statements", href: "/su/statements", icon: FileText, area: "money" },
      { label: "Upload", href: "/su/upload", icon: UploadCloud, area: "money" },
    ],
  },
  {
    title: "Operations",
    items: [
      { label: "Housekeeping", href: "/su/housekeeping", icon: BedDouble, area: "ops" },
      { label: "Maintenance", href: "/su/maintenance", icon: Wrench, area: "ops" },
      { label: "Reminders", href: "/su/reminders", icon: ListTodo, area: "ops" },
      { label: "Supplies", href: "/su/supplies", icon: Package, area: "ops" },
    ],
  },
  {
    title: "Guests",
    items: [
      { label: "Users", href: "/su/users", icon: Users, area: "front" },
      { label: "Guest register", href: "/su/register", icon: BookUser, area: "front" },
      { label: "Reviews", href: "/su/reviews", icon: Star, area: "front" },
    ],
  },
  {
    title: "System",
    items: [
      { label: "Settings", href: "/su/settings", icon: Settings, area: "owner" },
      { label: "Staff logins", href: "/su/staff", icon: UserCog, area: "owner" },
      { label: "Automatic messages", href: "/su/messages", icon: Send, area: "owner" },
      { label: "Recent activity", href: "/su/activity", icon: Zap, area: "owner" },
      { label: "Trash", href: "/su/trash", icon: Trash2, area: "owner" },
    ],
  },
];

function groupsFor(role: Role): NavGroup[] {
  return GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => can({ role }, i.area)) })).filter((g) => g.items.length);
}

function isActive(href: string, pathname: string) {
  return href === "/su" ? pathname === "/su" : pathname.startsWith(href);
}

function sum(items: NavItem[], counts: Record<string, number>) {
  return items.reduce((n, i) => n + (counts[i.href] ?? 0), 0);
}

/** Small label above each page title: the menu group the page sits in. */
export function PageEyebrow() {
  const pathname = usePathname();
  const group = GROUPS.find((g) => g.items.some((i) => isActive(i.href, pathname)));
  return <p className="su-eyebrow mb-1.5">{group?.title ?? "AeraLiving"}</p>;
}

function Count({ n, strong = false }: { n: number; strong?: boolean }) {
  if (n <= 0) return null;
  return <span className={`rounded-full px-1.5 text-[10px] font-semibold leading-[18px] ${strong ? "bg-clay text-white" : "bg-clay-soft text-clay-dark"}`}>{n}</span>;
}

function Brand({ home }: { home: string }) {
  return (
    <Link href={home} className="flex flex-shrink-0 items-center gap-2.5" aria-label="AeraLiving dashboard, home">
      <Image src="/brand/aeraliving-logo.jpeg" alt="" width={36} height={36} className="h-9 w-9 rounded-full object-cover ring-1 ring-stone-200" />
      <span className="leading-none">
        <span className="block font-serif text-[1.45rem] font-semibold text-stone-900">AeraLiving</span>
        <span className="su-eyebrow mt-0.5 block !text-[9px]">Dashboard</span>
      </span>
    </Link>
  );
}

function MenuLinks({ items, counts, onPick }: { items: NavItem[]; counts: Record<string, number>; onPick: () => void }) {
  const pathname = usePathname();
  return (
    <>
      {items.map((item) => {
        const Icon = item.icon;
        const active = isActive(item.href, pathname);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onPick}
            aria-current={active ? "page" : undefined}
            className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-stone-700"
          >
            <Icon className={`h-4 w-4 flex-shrink-0 ${active ? "text-clay" : "text-stone-400"}`} aria-hidden />
            <span className="flex-1">{item.label}</span>
            <Count n={counts[item.href] ?? 0} />
          </Link>
        );
      })}
    </>
  );
}

function useOutside(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);
  return ref;
}

/** A top-bar item that opens a small menu of pages. */
function NavMenu({ group, counts }: { group: NavGroup; counts: Record<string, number> }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useOutside(open, close);
  const pathname = usePathname();
  const active = group.items.some((i) => isActive(i.href, pathname));
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="true"
        data-active={active}
        onClick={() => setOpen(!open)}
        className="su-navlink relative flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium transition"
      >
        {group.title}
        <Count n={sum(group.items, counts)} />
        <ChevronDown className={`h-3.5 w-3.5 opacity-60 transition ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <div className="su-menu absolute left-0 top-full z-50 mt-2 w-60 rounded-2xl p-2">
          <p className="su-eyebrow px-3 pb-1 pt-1.5">{group.title}</p>
          <MenuLinks items={group.items} counts={counts} onPick={close} />
        </div>
      )}
    </div>
  );
}

function DirectLink({ item, counts }: { item: NavItem; counts: Record<string, number> }) {
  const pathname = usePathname();
  const active = isActive(item.href, pathname);
  return (
    <Link
      href={item.href}
      data-active={active}
      aria-current={active ? "page" : undefined}
      className="su-navlink relative flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium transition"
    >
      {item.label}
      {item.href !== "/su/requests" && <Count n={counts[item.href] ?? 0} />}
    </Link>
  );
}

/** The person menu on the right: who is signed in, system pages and logout. */
function UserMenu({ user, system, counts }: { user: User; system?: NavGroup; counts: Record<string, number> }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useOutside(open, close);
  const pathname = usePathname();
  const active = Boolean(system?.items.some((i) => isActive(i.href, pathname)));
  const initials = user.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-expanded={open} aria-haspopup="true" data-active={active} onClick={() => setOpen(!open)} className="su-iconbtn flex items-center gap-1.5 rounded-full py-1 pl-1 pr-2 transition" aria-label={`Account menu, signed in as ${user.name}`}>
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-forest text-[11px] font-semibold text-[#f6efe4]">{initials}</span>
        <ChevronDown className="h-3.5 w-3.5 opacity-60" aria-hidden />
      </button>
      {open && (
        <div className="su-menu absolute right-0 top-full z-50 mt-2 w-64 rounded-2xl p-2">
          <div className="px-3 pb-2 pt-1.5">
            <p className="text-sm font-medium text-stone-900">{user.name}</p>
            <p className="text-xs text-stone-500">{ROLE_LABEL[user.role]}</p>
          </div>
          {system && <MenuLinks items={system.items} counts={counts} onPick={close} />}
          <form action={logoutAction} className="mt-1 border-t border-stone-100 pt-1">
            <button className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-stone-700 hover:bg-stone-50">
              <LogOut className="h-4 w-4 text-stone-400" aria-hidden /> Logout
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

/** Top navigation: brand, pages, requests bell, light/dark switch and the account menu. */
export function TopNav({ counts, date, dark, user, extra }: { counts: Record<string, number>; date: string; dark: boolean; user: User; extra?: React.ReactNode }) {
  const [sheet, setSheet] = useState(false);
  const [isDark, setDark] = useState(dark);
  function toggle() {
    const next = !isDark;
    setDark(next);
    document.getElementById("su-root")?.classList.toggle("su-dark", next);
    document.cookie = `aera_theme=${next ? "dark" : "light"}; path=/; max-age=31536000; samesite=lax`;
  }
  const requests = counts["/su/requests"] ?? 0;
  const groups = groupsFor(user.role);
  const system = groups.find((g) => g.title === "System");
  const main = groups.filter((g) => g.title !== "System");
  const total = main.reduce((n, g) => n + g.items.length, 0);
  // Few pages (staff accounts): show them all as plain links.
  const flat = total <= 6;
  const home = homeFor(user.role);
  return (
    <>
      <header className="su-header no-print sticky top-0 z-40">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 md:px-8">
          <Brand home={home} />
          <nav className="ml-4 hidden flex-1 items-center gap-0.5 lg:flex" aria-label="Dashboard">
            {flat
              ? main.flatMap((g) => g.items).map((item) => <DirectLink key={item.href} item={item} counts={counts} />)
              : main.map((g) =>
                  g.title === "Overview"
                    ? g.items.map((item) => <DirectLink key={item.href} item={item} counts={counts} />)
                    : <NavMenu key={g.title} group={g} counts={counts} />,
                )}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <span className="mr-1 hidden text-xs text-stone-500 xl:inline">{date}</span>
            {extra}
            {can(user, "front") && (
              <Link href="/su/requests" className="su-iconbtn relative rounded-full p-2 transition" aria-label={`${requests} new request${requests === 1 ? "" : "s"}`}>
                <Bell className="h-4 w-4" aria-hidden />
                {requests > 0 && <span className="absolute -right-1 -top-1 rounded-full bg-clay px-1 text-[10px] font-semibold leading-4 text-white">{requests}</span>}
              </Link>
            )}
            <button type="button" onClick={toggle} className="su-iconbtn rounded-full p-2 transition" aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"} title={isDark ? "Light mode" : "Dark mode"}>
              {isDark ? <Sun className="h-4 w-4" aria-hidden /> : <Moon className="h-4 w-4" aria-hidden />}
            </button>
            <div className="hidden lg:block">
              <UserMenu user={user} system={system} counts={counts} />
            </div>
            <button className="su-iconbtn rounded-full p-2 lg:hidden" onClick={() => setSheet(true)} aria-label="Open menu">
              <Menu className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>
      {sheet && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-black/40" onClick={() => setSheet(false)} />
          <div className="su-sheet su-scroll absolute inset-y-0 right-0 flex w-[min(86vw,320px)] flex-col overflow-y-auto px-3 py-4">
            <div className="mb-4 flex items-center justify-between px-1">
              <Brand home={home} />
              <button className="su-iconbtn rounded-full p-2" onClick={() => setSheet(false)} aria-label="Close menu">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mb-3 px-3 text-xs text-stone-500">{user.name} · {ROLE_LABEL[user.role]} · {date}</p>
            <div className="space-y-4">
              {groups.map((g) => (
                <div key={g.title}>
                  <p className="su-eyebrow px-3 pb-1">{g.title}</p>
                  <div className="su-menu-flat">
                    <MenuLinks items={g.items} counts={counts} onPick={() => setSheet(false)} />
                  </div>
                </div>
              ))}
            </div>
            <form action={logoutAction} className="mt-4 border-t border-stone-200 pt-3">
              <button className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-stone-700 hover:bg-stone-100">
                <LogOut className="h-4 w-4 text-stone-400" aria-hidden /> Logout
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

type Toast = { id: number; message: string; undo?: string };

/** Tell the page a delete happened, so it can offer Undo. */
export function announceUndo(message: string, undo: string) {
  window.dispatchEvent(new CustomEvent("aera:toast", { detail: { message, undo } }));
}

/** Bottom-corner notes with an Undo button for anything moved to the trash. */
export function Toaster() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const remove = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ message: string; undo?: string }>).detail;
      const id = Date.now() + Math.random();
      setToasts((t) => [...t.slice(-2), { id, ...d }]);
      setTimeout(() => remove(id), 10_000);
    };
    window.addEventListener("aera:toast", on);
    return () => window.removeEventListener("aera:toast", on);
  }, [remove]);
  if (!toasts.length) return null;
  return (
    <div className="no-print fixed bottom-20 right-4 z-[60] flex sm:bottom-24 w-[min(92vw,360px)] flex-col gap-2" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="flex items-center gap-3 rounded-2xl bg-forest px-4 py-3 text-sm text-[#f6efe4] shadow-lg">
          <span className="flex-1">{t.message}</span>
          {t.undo && (
            <button
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-medium text-[#f2c9ae] hover:bg-white/10 disabled:opacity-60"
              disabled={busy === t.id}
              onClick={async () => {
                setBusy(t.id);
                setError(null);
                const r = await restoreTrashAction(t.undo!).catch(() => ({ ok: false as const, error: "Could not reach the server." }));
                setBusy(null);
                if (r.ok) {
                  remove(t.id);
                  router.refresh();
                } else setError(r.error);
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden /> {busy === t.id ? "Undoing…" : "Undo"}
            </button>
          )}
          <button onClick={() => remove(t.id)} className="rounded p-1 text-white/60 hover:text-white" aria-label="Dismiss"><X className="h-4 w-4" /></button>
        </div>
      ))}
      {error && <p className="rounded-xl bg-red-700 px-4 py-2 text-sm text-white">{error}</p>}
    </div>
  );
}

export function Modal({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const first = ref.current?.querySelector<HTMLElement>("input, select, textarea, button");
    first?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div ref={ref} className={`relative max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-6 shadow-xl sm:rounded-3xl ${wide ? "sm:max-w-2xl" : "sm:max-w-lg"}`}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-serif text-2xl font-semibold text-stone-900">{title}</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Runs a server action and keeps track of waiting and errors. */
export function useAction() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  function run(fn: () => Promise<ActionResult>, after?: (r: ActionResult & { ok: true }) => void) {
    setError(null);
    setMessage(null);
    start(async () => {
      try {
        const r = await fn();
        if (r.ok) {
          if (r.message) setMessage(r.message);
          if (r.undo) announceUndo(r.message ?? "Moved to trash", r.undo);
          after?.(r);
        } else setError(r.error);
      } catch (err) {
        // A page left open across a rebuild calls actions that no longer exist: load the new version.
        if (isStaleBuildError(err) && reloadForNewVersion()) return;
        setError("Could not reach the server. Is it still running? Try reloading the page.");
      }
    });
  }
  return { pending, error, message, run, setError };
}

export function ErrorNote({ error }: { error: string | null }) {
  if (!error) return null;
  return <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>;
}

/** A small button that asks first, then runs an action. */
export function ActionButton({
  action, label, confirm, className = "btn-ghost", pendingLabel, title,
}: { action: () => Promise<ActionResult>; label: React.ReactNode; confirm?: string; className?: string; pendingLabel?: string; title?: string }) {
  const { pending, error, run } = useAction();
  return (
    <span className="inline-flex flex-col items-start">
      <button
        type="button"
        title={title}
        className={className}
        disabled={pending}
        onClick={() => {
          if (confirm && !window.confirm(confirm)) return;
          run(action);
        }}
      >
        {pending ? pendingLabel ?? "Working…" : label}
      </button>
      {error && <span role="alert" className="mt-1 max-w-xs text-xs text-red-600">{error}</span>}
    </span>
  );
}

/** A select that writes its value into the page address (for filters). */
export function FilterSelect({ name, value, options, label }: { name: string; value: string; options: { value: string; label: string }[]; label: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <label className="relative">
      <span className="sr-only">{label}</span>
      <select
        className="field w-auto cursor-pointer pr-8"
        value={value}
        onChange={(e) => {
          const next = new URLSearchParams(params.toString());
          next.set(name, e.target.value);
          router.push(`${pathname}?${next.toString()}`);
        }}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </label>
  );
}
