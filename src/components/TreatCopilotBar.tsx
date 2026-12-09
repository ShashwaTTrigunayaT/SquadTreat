"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { HybridOption, TreatRoom } from "@/types/squadtreat";
import { inr } from "@/lib/format";

const CHIPS = [
  "+2 veg friends",
  "cap at Rs 260/head",
  "North Indian near Sirpur Block A",
  "Pizza at Kota",
  "add dessert",
];
const SWAP_CHIPS = [
  { label: "Swap to cheaper dish", msg: "swap the most expensive main to a cheaper equivalent" },
  { label: "Move to off-peak slot", msg: "move the booking to the cheapest off-peak slot" },
  { label: "Add coupon", msg: "apply the best available coupon" },
];

export function TreatCopilotBar({ treatId }: { treatId: string }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [room, setRoom] = useState<TreatRoom | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch(`/api/treat/${treatId}`, { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as TreatRoom;
        if (!cancelled) setRoom(data);
      } catch {
        /* ignore */
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [treatId]);

  const whyWins = (() => {
    if (!room || room.options.length === 0) return null;
    const sorted = [...room.options].sort((a, b) => a.avgPerHeadInr - b.avgPerHeadInr);
    const best = sorted[0];
    const worst = sorted[sorted.length - 1];
    const saved = worst.avgPerHeadInr - best.avgPerHeadInr;
    return { best, worst, saved };
  })();

  async function send(msg: string) {
    setBusy(true);
    setStatus(null);
    try {
      const response = await fetch(`/api/treat/${treatId}/refine`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: msg }),
      });
      const data = (await response.json()) as { changed?: string; error?: string };
      if (!response.ok) throw new Error(data.error || "refine failed");
      setStatus(`Changed: ${data.changed}`);
      router.refresh();
      // reload room for why-wins
      try {
        const res = await fetch(`/api/treat/${treatId}`, { cache: "no-store" });
        if (res.ok) setRoom((await res.json()) as TreatRoom);
      } catch {
        /* ignore */
      }
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant shadow-sm overflow-hidden">
      <header className="px-3 sm:px-gutter-lg py-gutter-md bg-primary text-on-primary flex flex-wrap items-center justify-between gap-2 sm:gap-gutter-sm">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">
            auto_awesome
          </span>
          <h2 className="font-headline text-headline-md text-on-primary">Treat Copilot</h2>
          <span className="font-mono text-mono-sm text-on-primary/90">
            · Instant room refinement
          </span>
        </div>
        {whyWins && (
          <span className="font-mono text-xs sm:text-mono-sm px-2.5 sm:px-gutter-sm py-1 sm:py-gutter-xs rounded-full bg-white/20 text-on-primary max-w-full truncate">
            Leader: {whyWins.best.restaurantName} · {inr(whyWins.best.avgPerHeadInr)}/head
          </span>
        )}
      </header>

      <div className="p-3 sm:p-gutter-lg flex flex-col gap-gutter-md">
        {whyWins && (
          <div className="rounded-xl bg-tertiary-container/30 border border-tertiary/30 px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex flex-col">
              <span className="font-label text-label-sm text-on-tertiary-container">
                Why this wins
              </span>
              <span className="font-body text-body-sm text-on-surface">
                {whyWins.best.restaurantName} at {inr(whyWins.best.avgPerHeadInr)}/head saves{" "}
                {inr(whyWins.saved)} vs {whyWins.worst.restaurantName} ·{" "}
                {whyWins.best.appliedOfferLabel}
              </span>
            </div>
            <span className="font-mono text-mono-sm text-on-tertiary-container">
              {whyWins.best.nutrition ? `${whyWins.best.nutrition.calories} kcal/head` : ""}
              {whyWins.best.carbonKg != null ? ` · ${whyWins.best.carbonKg} kg CO₂` : ""}
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-gutter-sm">
          {CHIPS.map((chip) => (
            <button
              key={chip}
              disabled={busy}
              onClick={() => send(chip)}
              className="px-gutter-md py-gutter-xs rounded-full bg-surface-container-low border border-outline-variant text-on-surface hover:border-primary font-label text-label-sm disabled:opacity-50"
            >
              {chip}
            </button>
          ))}
          {SWAP_CHIPS.map((chip) => (
            <button
              key={chip.label}
              disabled={busy}
              onClick={() => send(chip.msg)}
              className="px-gutter-md py-gutter-xs rounded-full bg-primary/10 border border-primary/30 text-primary hover:bg-primary/20 font-label text-label-sm disabled:opacity-50"
            >
              {chip.label}
            </button>
          ))}
        </div>
        <div className="flex flex-col sm:flex-row gap-2 sm:gap-gutter-sm">
          <input
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="Or type a change…"
            className="min-w-0 w-full flex-1 rounded-xl border border-outline-variant bg-surface-container-low px-gutter-md py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-primary"
          />
          <button
            disabled={busy || !message.trim()}
            onClick={() => {
              send(message);
              setMessage("");
            }}
            className="w-full sm:w-auto px-gutter-lg py-gutter-sm rounded-full bg-primary text-on-primary hover:bg-primary-container font-label text-label-sm disabled:opacity-50 shrink-0"
          >
            Apply
          </button>
        </div>
        {status && <p className="font-mono text-mono-sm text-primary">{status}</p>}
        <p className="font-body text-body-sm text-on-surface-variant">
          Updates room options &amp; splits live · inline status shows what changed
        </p>
      </div>
    </section>
  );
}
