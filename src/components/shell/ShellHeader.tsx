"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const CAMPUS_LINKS = [
  { href: "/", label: "Overview" },
  { href: "/rewards", label: "Rewards" },
  { href: "/partner", label: "Partner" },
  { href: "/restaurants", label: "Restaurants" },
  { href: "/menu", label: "Menu" },
  { href: "/offers", label: "Offers" },
  { href: "/orders", label: "Orders" },
  { href: "/simulator", label: "Simulator" },
];

const ENV_LINKS = [
  { href: "/api/mcp/auth?server=food", label: "Authorize Food" },
  { href: "/api/mcp/auth?server=dineout", label: "Authorize Dineout" },
];

const STEP_LABELS = ["Studio", "Battle", "Squad", "Confirm"];

export function ShellHeader() {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const [modeLabel, setModeLabel] = useState("Checking mode…");
  const [isLive, setIsLive] = useState(false);
  const [foodConnected, setFoodConnected] = useState(true);
  const [dineoutConnected, setDineoutConnected] = useState(true);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const groupRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setOpenGroup(null);
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    function onDocClick(event: MouseEvent) {
      if (groupRef.current && !groupRef.current.contains(event.target as Node)) setOpenGroup(null);
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  useEffect(() => {
    let alive = true;
    fetch("/api/mode", { cache: "no-store" })
      .then((response) => response.json())
      .then((data) => {
        if (alive && data?.label) {
          setModeLabel(data.label);
          setIsLive(data.replay === false);
          setFoodConnected(Boolean(data.foodConnected));
          setDineoutConnected(Boolean(data.dineoutConnected));
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [pathname]);

  const treatId = pathname.match(/^\/treat\/([^/]+)/)?.[1] ?? null;
  const treatBase = treatId ? `/treat/${treatId}` : "/studio";
  const flowLinks = [
    { href: "/studio", label: "Studio", active: pathname === "/studio" },
    { href: treatBase, label: "Battle Board", active: !!treatId && pathname === treatBase },
    { href: treatId ? `${treatBase}/vote` : "/studio", label: "Squad Room", active: !!treatId && pathname.endsWith("/vote") },
    { href: treatId ? `${treatBase}/confirm` : "/studio", label: "Confirm Split", active: !!treatId && pathname.endsWith("/confirm") },
  ];
  const navGroups = [
    { label: "Flow", links: flowLinks },
    { label: "Campus", links: CAMPUS_LINKS },
    { label: "Environment", links: ENV_LINKS },
  ];
  const activeStep = treatId
    ? pathname.endsWith("/confirm")
      ? 3
      : pathname.endsWith("/vote")
        ? 2
        : 1
    : pathname === "/studio"
      ? 0
      : -1;

  return (
    <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-t-[3px] border-t-primary border-b border-outline-variant/80 shadow-[0_4px_20px_-8px_rgba(252,128,25,0.22)]">
      <div className="max-w-[1600px] mx-auto px-4 py-2.5 md:px-gutter-lg md:py-gutter-sm flex items-center justify-between gap-2 md:grid md:grid-cols-[1fr_auto_1fr] md:gap-gutter-md">
        <Link href="/" className="flex items-center gap-gutter-sm justify-self-start shrink-0 group">
          <span className="w-9 h-9 rounded-xl bg-primary text-on-primary flex items-center justify-center shrink-0 shadow-md shadow-primary/30 group-hover:scale-105 transition-transform">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              restaurant
            </span>
          </span>
          <span className="font-headline text-headline-md text-on-surface tracking-tight">
            SquadTreat
          </span>
        </Link>

        <nav
          ref={groupRef}
          aria-label="Primary navigation"
          className="hidden md:flex items-center justify-center gap-1 p-1 rounded-full bg-surface-container-low/90 border border-outline-variant/70 shrink-0"
        >
            {navGroups.map((group) => (
              <div key={group.label} className="relative">
                <button
                  type="button"
                  onClick={() => setOpenGroup((g) => (g === group.label ? null : group.label))}
                  className={`font-label text-label-md px-gutter-md py-1.5 rounded-full transition-all duration-state-change ease-state-change inline-flex items-center gap-gutter-xs ${
                    openGroup === group.label || group.links.some((l) => (l as { active?: boolean }).active ?? (pathname === l.href))
                      ? "bg-primary text-on-primary shadow-sm shadow-primary/25"
                      : "text-on-surface-variant hover:text-primary hover:bg-white/80"
                  }`}
                  aria-haspopup="menu"
                  aria-expanded={openGroup === group.label}
                >
                  {group.label}
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    expand_more
                  </span>
                </button>
                {openGroup === group.label && (
                  <div
                    role="menu"
                    className="absolute left-1/2 -translate-x-1/2 top-full mt-gutter-sm min-w-[200px] rounded-xl border border-outline-variant bg-surface-container-lowest shadow-lg py-gutter-xs z-40 overflow-hidden"
                  >
                    {group.links.map((link) => {
                      const active = (link as { active?: boolean }).active ?? (pathname === link.href);
                      return (
                        <Link
                          key={`${group.label}-${link.label}`}
                          href={link.href}
                          role="menuitem"
                          onClick={(e) => {
                            e.preventDefault();
                            setOpenGroup(null);
                            router.push(link.href);
                          }}
                          className={`block px-gutter-md py-gutter-sm font-label text-label-md transition-colors ${
                            active
                              ? "text-primary bg-primary-tint font-semibold"
                              : "text-on-surface-variant hover:text-primary hover:bg-primary-tint"
                          }`}
                        >
                          {link.label}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </nav>

        <div className="flex items-center justify-end gap-2 md:gap-gutter-sm shrink-0">

          <span
            role="status"
            className={`hidden sm:inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full border shadow-sm shrink-0 ${
              isLive
                ? "bg-tertiary-container text-on-tertiary-container border-tertiary/30"
                : "bg-gradient-to-r from-primary-tint to-primary-container/30 text-primary border-primary/20"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full animate-pulse ${isLive ? "bg-tertiary" : "bg-primary"}`}
              aria-hidden="true"
            />
            <span className="font-mono text-mono-sm font-semibold">{modeLabel}</span>
          </span>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event("squadtreat:xray"))}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 md:px-gutter-md md:py-gutter-xs rounded-full bg-surface-container-lowest text-on-surface border border-outline-variant hover:text-primary hover:border-primary hover:shadow-md transition-all duration-state-change ease-state-change shrink-0 shadow-sm"
          >
            <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">
              query_stats
            </span>
            <span className="font-label text-label-sm font-semibold">X-Ray</span>
          </button>
          <button
            type="button"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface hover:border-primary hover:text-primary transition-colors"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              {mobileOpen ? "close" : "menu"}
            </span>
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-outline-variant/60 bg-white/95 backdrop-blur-md px-4 py-3 space-y-4 max-h-[70vh] overflow-y-auto">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
              Mode
            </span>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-mono font-semibold ${
                isLive
                  ? "bg-tertiary-container text-on-tertiary-container border-tertiary/30"
                  : "bg-primary-tint text-primary border-primary/20"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${isLive ? "bg-tertiary" : "bg-primary"}`}
                aria-hidden="true"
              />
              {modeLabel}
            </span>
          </div>
          {navGroups.map((group) => (
            <div key={group.label} className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                {group.label}
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {group.links.map((link) => {
                  const isActive = "active" in link ? link.active : pathname === link.href;
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      className={`px-3 py-2 rounded-xl text-sm font-medium border transition-colors ${
                        isActive
                          ? "bg-primary/10 text-primary border-primary/30"
                          : "bg-surface-container-lowest text-on-surface border-outline-variant/60 hover:border-primary/40"
                      }`}
                    >
                      {link.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
      {isLive && (!foodConnected || !dineoutConnected) && (
        <div className="border-t border-[#FC8019]/20 bg-[#FFF7EF] px-4 py-2">
          <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-on-surface">
              <span className="h-2 w-2 rounded-full bg-[#FC8019] animate-pulse shrink-0" />
              <span className="font-medium">
                Sign in with your own Swiggy account for live orders, offers &amp; MCP racing:
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {!foodConnected && (
                <a
                  href="/api/mcp/auth?server=food"
                  className="inline-flex items-center gap-1 rounded-full bg-[#FC8019] text-white px-3 py-1 font-label font-semibold hover:opacity-95 shadow-xs"
                >
                  Connect Swiggy Food →
                </a>
              )}
              {!dineoutConnected && (
                <a
                  href="/api/mcp/auth?server=dineout"
                  className="inline-flex items-center gap-1 rounded-full bg-[#5D3FD3] text-white px-3 py-1 font-label font-semibold hover:opacity-95 shadow-xs"
                >
                  Connect Swiggy Dineout →
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
