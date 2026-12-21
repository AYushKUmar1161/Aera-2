"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About" },
  { href: "/locations", label: "Locations" },
  { href: "/interior-design", label: "Interior Design" },
  { href: "/reviews", label: "Reviews" },
  { href: "/faq", label: "FAQ" },
];

function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
}

export default function Navigation() {
  const pathname = usePathname() ?? "/";
  const [open, setOpen] = useState(false);

  // Close the mobile menu when the route changes or Escape is pressed.
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-black/5 bg-white/90 backdrop-blur supports-[backdrop-filter]:bg-white/80">
      <nav aria-label="Main" className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 md:h-20 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5" aria-label="AeraLiving home">
          <Image src="/brand/aeraliving-logo.jpeg" alt="" width={40} height={40} priority className="h-9 w-9 rounded-full object-cover md:h-10 md:w-10" />
          <span className="font-serif text-2xl font-semibold tracking-[-0.02em] text-brand-ink">AeraLiving</span>
        </Link>

        <div className="hidden items-center gap-7 lg:flex">
          {LINKS.map((l) => {
            const active = isActive(pathname, l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={`text-sm tracking-wide transition-colors ${active ? "font-medium text-brand-dark" : "text-gray-600 hover:text-brand-ink"}`}
              >
                {l.label}
              </Link>
            );
          })}
          <Link href="/locations" className="rounded-full bg-brand-ink px-5 py-2.5 text-sm font-medium text-white shadow-md transition hover:bg-brand-dark">
            Book a Stay
          </Link>
        </div>

        <button
          type="button"
          className="-mr-2 rounded-lg p-2 text-brand-ink lg:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X size={24} /> : <Menu size={24} />}
        </button>
      </nav>

      {open && (
        <div id="mobile-menu" className="border-t border-black/5 bg-white lg:hidden">
          <div className="mx-auto flex max-w-7xl flex-col px-4 py-3 sm:px-6">
            {LINKS.map((l) => {
              const active = isActive(pathname, l.href);
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setOpen(false)}
                  className={`rounded-lg px-2 py-3 text-base ${active ? "bg-brand-soft font-medium text-brand-dark" : "text-gray-700 hover:bg-gray-50"}`}
                >
                  {l.label}
                </Link>
              );
            })}
            <Link
              href="/locations"
              onClick={() => setOpen(false)}
              className="mt-3 rounded-full bg-brand-ink px-5 py-3 text-center text-sm font-medium text-white"
            >
              Book a Stay
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
