"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { MenuRestaurant } from "@/lib/menu-data";

function DishThumb({ src, alt, diet }: { src?: string | null; alt: string; diet: "VEG" | "NON_VEG" }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className="w-16 h-16 shrink-0 rounded-xl border border-outline-variant bg-surface-container-low flex items-center justify-center">
        <span
          className={`w-3.5 h-3.5 rounded-sm border-2 flex items-center justify-center ${
            diet === "VEG" ? "border-tertiary" : "border-[#FC8019]"
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              diet === "VEG" ? "bg-tertiary" : "bg-[#FC8019]"
            }`}
          />
        </span>
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      className="w-16 h-16 shrink-0 rounded-xl object-cover border border-outline-variant bg-surface-container-low"
    />
  );
}

export function MenuBrowser({
  restaurants,
  favCounts,
  ratingFloor,
  avgSquadSize,
  avgSpendPerHead,
}: {
  restaurants: MenuRestaurant[];
  favCounts: Record<string, number>;
  ratingFloor: number;
  avgSquadSize: number;
  avgSpendPerHead: number;
}) {
  const [selected, setSelected] = useState<MenuRestaurant | null>(null);
  const [vegOnly, setVegOnly] = useState(false);

  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected]);

  const displayedItems = selected
    ? vegOnly
      ? selected.items.filter((i) => i.diet === "VEG")
      : selected.items
    : [];

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {restaurants.map((r) => {
          const favCount = favCounts[r.name.toLowerCase()] ?? 0;
          const meetsFloor = r.rating >= ratingFloor;
          return (
            <div
              key={r.id}
              onClick={() => {
                setVegOnly(false);
                setSelected(r);
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setVegOnly(false);
                  setSelected(r);
                }
              }}
              className={`cursor-pointer rounded-2xl border bg-surface-container-lowest overflow-hidden transition hover:-translate-y-1 hover:border-primary flex flex-col justify-between shadow-sm ${
                favCount > 0 ? "border-[#FC8019]/50" : "border-outline-variant"
              }`}
            >
              <div>
                {r.imageUrl && (
                  <div className="h-36 w-full bg-surface-container overflow-hidden border-b border-outline-variant/60">
                    <img
                      src={r.imageUrl}
                      alt={r.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <div className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full px-2.5 py-1 text-[10px] font-bold bg-[#FC8019]/15 text-[#FC8019]">
                        {r.channel}
                      </span>
                      {favCount > 0 && (
                        <span className="rounded-full px-2.5 py-1 text-[10px] font-bold bg-tertiary-container text-on-tertiary-container">
                          Campus favorite ({favCount})
                        </span>
                      )}
                    </div>
                    <span
                      className={`font-mono text-xs font-semibold ${
                        meetsFloor ? "text-primary" : "text-on-surface-variant"
                      }`}
                    >
                      ★ {r.rating.toFixed(1)}
                    </span>
                  </div>
                  <h3 className="mt-3 text-lg font-bold text-on-surface">{r.name}</h3>
                  <p className="mt-1 text-xs text-on-surface-variant">
                    {r.locality} · {r.eta}
                  </p>
                </div>
              </div>

              <div className="px-5 pb-4 pt-3 border-t border-outline-variant/60 flex items-center justify-between">
                <div className="flex items-baseline gap-2">
                  <span className="text-lg font-black text-on-surface">{r.price}</span>
                  {r.items.length > 0 && (
                    <span className="font-mono text-[11px] text-on-surface-variant">
                      {r.items.length} dishes
                    </span>
                  )}
                </div>
                <span className="rounded-full border border-outline-variant bg-surface-container-low px-3.5 py-1.5 text-xs font-bold text-on-surface">
                  View Menu →
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Restaurant Menu Modal with Dish Photos */}
      {selected && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[86vh] rounded-3xl border border-outline-variant bg-surface-container-lowest shadow-2xl overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <header className="bg-primary text-on-primary px-6 py-4 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <span className="font-mono text-[11px] uppercase tracking-wider text-on-primary/85">
                  {selected.locality} · ★ {selected.rating.toFixed(1)} · {selected.eta}
                </span>
                <h2 className="font-headline text-2xl font-bold text-on-primary truncate">
                  {selected.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-full bg-on-primary/15 border border-on-primary/25 px-3 py-1 text-xs font-label text-on-primary hover:bg-on-primary/25 shrink-0"
              >
                Close
              </button>
            </header>

            <div className="px-6 py-3 border-b border-outline-variant bg-surface-container-low/50 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setVegOnly((v) => !v)}
                  className={`rounded-full px-3 py-1 text-xs font-label border transition ${
                    vegOnly
                      ? "bg-tertiary text-on-tertiary border-tertiary"
                      : "bg-surface-container-lowest border-outline-variant text-on-surface"
                  }`}
                >
                  {vegOnly ? "Veg Only ✓" : "All Dishes"}
                </button>
                <span className="font-mono text-xs text-on-surface-variant">
                  {displayedItems.length} dishes
                </span>
              </div>
              <Link
                href={`/studio?prompt=${encodeURIComponent(`Treat for ${Math.round(avgSquadSize)} from ${selected.name}, under ₹${avgSpendPerHead} each`)}`}
                className="rounded-full bg-primary text-on-primary px-4 py-1.5 text-xs font-label font-semibold hover:opacity-95"
              >
                Race in Studio →
              </Link>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {displayedItems.length === 0 ? (
                <p className="text-sm text-on-surface-variant text-center py-8">
                  No menu dishes available for this filter.
                </p>
              ) : (
                <ul className="divide-y divide-outline-variant/60">
                  {displayedItems.map((item) => (
                    <li key={item.id} className="py-3 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <DishThumb src={item.imageUrl} alt={item.name} diet={item.diet} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={`w-2 h-2 shrink-0 ${
                                item.diet === "VEG" ? "bg-tertiary" : "bg-[#FC8019]"
                              }`}
                            />
                            <p className="font-title text-sm font-bold text-on-surface truncate">
                              {item.name}
                            </p>
                          </div>
                          <p className="font-mono text-[11px] text-on-surface-variant mt-0.5">
                            {item.category} · {item.diet === "VEG" ? "Veg" : "Non-Veg"}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono text-sm font-bold text-on-surface tabular-nums shrink-0">
                        ₹{item.priceInr}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
