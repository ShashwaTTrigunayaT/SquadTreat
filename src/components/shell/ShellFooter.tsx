"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function ShellFooter() {
  const pathname = usePathname() || "/";

  const treatId = pathname.match(/^\/treat\/([^/]+)/)?.[1] ?? null;
  const treatBase = treatId ? `/treat/${treatId}` : "/studio";

  const flowLinks = [
    { href: "/studio", label: "Treat Studio", active: pathname === "/studio" },
    { href: treatBase, label: "Battle Board", active: treatId !== null && pathname === treatBase },
    { href: treatId ? `${treatBase}/vote` : "/studio", label: "Squad Room", active: pathname.endsWith("/vote") },
    { href: treatId ? `${treatBase}/confirm` : "/studio", label: "Confirm Split", active: pathname.endsWith("/confirm") },
  ];

  const exploreLinks = [
    { href: "/", label: "Overview", active: pathname === "/" },
    { href: "/restaurants", label: "Restaurants", active: pathname === "/restaurants" },
    { href: "/menu", label: "Menu", active: pathname === "/menu" },
    { href: "/offers", label: "Offers", active: pathname === "/offers" },
    { href: "/simulator", label: "3D Simulator", active: pathname === "/simulator" },
  ];

  const squadMcpLinks = [
    { href: "/orders", label: "Orders", active: pathname === "/orders", external: false },
    { href: "/rewards", label: "Rewards", active: pathname === "/rewards", external: false },
    { href: "/partner", label: "Partner", active: pathname === "/partner", external: false },
    { href: "/api/mcp/auth?provider=food", label: "Authorize Food", active: false, external: true },
    { href: "/api/mcp/auth?provider=dineout", label: "Authorize Dineout", active: false, external: true },
  ];

  return (
    <footer className="bg-surface-container-lowest border-t-2 border-t-primary/30 mt-auto">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-gutter-xl py-gutter-lg sm:py-gutter-xl grid grid-cols-1 md:grid-cols-12 gap-gutter-xl items-start">
        <div className="md:col-span-5 flex flex-col gap-3">
          <Link href="/" className="flex items-center gap-gutter-sm w-fit group">
            <span className="w-9 h-9 rounded-xl bg-primary text-on-primary flex items-center justify-center shrink-0 shadow-sm shadow-primary/25 group-hover:scale-105 transition-transform">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                restaurant
              </span>
            </span>
            <span className="font-headline text-headline-md text-on-surface tracking-tight">
              SquadTreat
            </span>
          </Link>
          <p className="font-body text-body-sm text-on-surface-variant max-w-sm">
            Group treats for NIT Raipur · Parallel Dineout vs Delivery with @nitrr.ac.in
            verification and fair UPI splitting.
          </p>
          <div className="pt-1">
            <Link
              href="/studio"
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-primary-tint text-primary border border-primary/25 font-label text-label-sm hover:bg-primary hover:text-on-primary transition-colors"
            >
              <span>Start a Treat</span>
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
        </div>

        <nav aria-label="Treat flow" className="md:col-span-2 flex flex-col gap-2">
          <span className="font-mono text-[11px] text-primary uppercase tracking-wider">
            Treat Flow
          </span>
          <div className="flex flex-col gap-1.5">
            {flowLinks.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                className={`font-label text-label-sm transition-colors ${
                  link.active ? "text-primary font-semibold" : "text-on-surface-variant hover:text-primary"
                }`}
              >
                {link.label}
              </Link>
            ))}
          </div>
        </nav>

        <nav aria-label="Explore campus" className="md:col-span-2 flex flex-col gap-2">
          <span className="font-mono text-[11px] text-primary uppercase tracking-wider">
            Explore
          </span>
          <div className="flex flex-col gap-1.5">
            {exploreLinks.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                className={`font-label text-label-sm transition-colors ${
                  link.active ? "text-primary font-semibold" : "text-on-surface-variant hover:text-primary"
                }`}
              >
                {link.label}
              </Link>
            ))}
          </div>
        </nav>

        <nav aria-label="Squad and Swiggy MCP" className="md:col-span-3 flex flex-col gap-2">
          <span className="font-mono text-[11px] text-primary uppercase tracking-wider">
            Squad &amp; MCP
          </span>
          <div className="flex flex-col gap-1.5">
            {squadMcpLinks.map((link) =>
              link.external ? (
                <a
                  key={link.label}
                  href={link.href}
                  className="font-label text-label-sm text-on-surface-variant hover:text-primary transition-colors"
                >
                  {link.label}
                </a>
              ) : (
                <Link
                  key={link.label}
                  href={link.href}
                  className={`font-label text-label-sm transition-colors ${
                    link.active ? "text-primary font-semibold" : "text-on-surface-variant hover:text-primary"
                  }`}
                >
                  {link.label}
                </Link>
              ),
            )}
          </div>
        </nav>
      </div>

      <div className="border-t border-outline-variant/60 bg-surface-container-low/50">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-gutter-xl py-3 flex flex-wrap items-center justify-between gap-gutter-sm font-body text-body-sm text-on-surface-variant">
          <span>NIT Raipur · Swiggy Food for Thought 2.0</span>
          <span className="font-mono text-mono-sm text-on-surface-variant/80">
            @nitrr.ac.in OTP · Swiggy MCP
          </span>
        </div>
      </div>
    </footer>
  );
}
