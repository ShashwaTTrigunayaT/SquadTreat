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
  { href: "/api/mcp/auth?provider=food", label: "Authorize Food" },
  { href: "/api/mcp/auth?provider=dineout", label: "Authorize Dineout" },
];

const STEP_LABELS = ["Studio", "Battle", "Squad", "Confirm"];

export function ShellHeader() {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const [modeLabel, setModeLabel] = useState("Checking mode…");
  const [isLive, setIsLive] = useState(false);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const groupRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setOpenGroup(null);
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
      <div className="max-w-[1360px] mx-auto px-gutter-lg py-gutter-sm grid grid-cols-[1fr_auto_1fr] items-center gap-gutter-md">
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
          className="flex items-center justify-center gap-1 p-1 rounded-full bg-surface-container-low/90 border border-outline-variant/70 shrink-0"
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

        <div className="flex items-center justify-end gap-gutter-sm shrink-0">

          <span
            role="status"
            className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full border shadow-sm shrink-0 ${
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
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-surface-container-lowest text-on-surface border border-outline-variant hover:text-primary hover:border-primary hover:shadow-md transition-all duration-state-change ease-state-change shrink-0 shadow-sm"
          >
            <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">
              query_stats
            </span>
            <span className="font-label text-label-sm font-semibold">MCP X-Ray</span>
          </button>
        </div>
      </div>
    </header>
  );
}
