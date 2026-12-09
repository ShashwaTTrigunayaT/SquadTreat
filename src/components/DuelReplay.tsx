"use client";

import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { HybridOption, McpToolTrace } from "@/types/squadtreat";

type Pt = { x: number; y: number };

// Two distinct winding lanes (Swiggy Food = upper/outer track, Dineout = lower/inner track)
const FOOD_PATH: Pt[] = [
  { x: 6, y: 26 },
  { x: 18, y: 18 },
  { x: 32, y: 28 },
  { x: 46, y: 16 },
  { x: 60, y: 30 },
  { x: 75, y: 20 },
  { x: 88, y: 36 },
  { x: 94, y: 46 },
];

const DINEOUT_PATH: Pt[] = [
  { x: 6, y: 74 },
  { x: 19, y: 82 },
  { x: 33, y: 68 },
  { x: 48, y: 80 },
  { x: 62, y: 64 },
  { x: 76, y: 76 },
  { x: 88, y: 58 },
  { x: 94, y: 52 },
];

const CHECKPOINTS = [
  { at: 0.2, label: "Restaurants", icon: "storefront" },
  { at: 0.45, label: "Menus & Slots", icon: "restaurant_menu" },
  { at: 0.72, label: "Campus Offers", icon: "local_offer" },
  { at: 0.96, label: "Best Pick", icon: "verified" },
];

function dist(a: Pt, b: Pt) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function pointAlongPath(path: Pt[], t: number): Pt {
  const clamped = Math.max(0, Math.min(1, t));
  const segLens = path.slice(1).map((p, i) => dist(path[i], p));
  const total = segLens.reduce((s, n) => s + n, 0) || 1;
  let remaining = clamped * total;
  for (let i = 0; i < segLens.length; i++) {
    const len = segLens[i] || 0.0001;
    if (remaining <= len) {
      const r = remaining / len;
      return {
        x: path[i].x + (path[i + 1].x - path[i].x) * r,
        y: path[i].y + (path[i + 1].y - path[i].y) * r,
      };
    }
    remaining -= len;
  }
  return path[path.length - 1];
}

function subPath(path: Pt[], t: number): Pt[] {
  const clamped = Math.max(0, Math.min(1, t));
  const segLens = path.slice(1).map((p, i) => dist(path[i], p));
  const total = segLens.reduce((s, n) => s + n, 0) || 1;
  let remaining = clamped * total;
  const out: Pt[] = [path[0]];
  for (let i = 0; i < segLens.length; i++) {
    const len = segLens[i] || 0.0001;
    if (remaining <= len) {
      const r = remaining / len;
      out.push({
        x: path[i].x + (path[i + 1].x - path[i].x) * r,
        y: path[i].y + (path[i + 1].y - path[i].y) * r,
      });
      return out;
    }
    out.push(path[i + 1]);
    remaining -= len;
  }
  return path;
}

function smoothPathD(path: Pt[]) {
  if (path.length < 2) return "";
  let d = `M ${path[0].x} ${path[0].y}`;
  for (let i = 1; i < path.length; i++) {
    const prev = path[i - 1];
    const curr = path[i];
    const midX = (prev.x + curr.x) / 2;
    d += ` C ${midX} ${prev.y}, ${midX} ${curr.y}, ${curr.x} ${curr.y}`;
  }
  return d;
}

function humanStageLabel(prog: number, channel: "FOOD" | "DINEOUT"): string {
  if (prog >= 0.95) return "Best option locked";
  if (prog >= 0.7) return channel === "FOOD" ? "Applying food coupons" : "Checking pre-book deals";
  if (prog >= 0.4) return channel === "FOOD" ? "Curating group dishes" : "Checking table availability";
  if (prog > 0.05) return "Scanning nearby Raipur spots";
  return "Starting search";
}

export function DuelReplay({
  foodTraces,
  dineoutTraces,
  foodMs,
  dineoutMs,
  options = [],
  onComplete,
}: {
  foodTraces: McpToolTrace[];
  dineoutTraces: McpToolTrace[];
  foodMs: number | null;
  dineoutMs: number | null;
  options?: HybridOption[];
  onComplete?: () => void;
}) {
  const ordered = useMemo(() => {
    return [
      ...foodTraces.map((t) => ({ ...t, lane: "food" as const })),
      ...dineoutTraces.map((t) => ({ ...t, lane: "dineout" as const })),
    ].sort((a, b) => (a.timestamp < b.timestamp ? -1 : 1));
  }, [foodTraces, dineoutTraces]);

  const [revealed, setRevealed] = useState(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    setRevealed(0);
    setDone(false);
    if (ordered.length === 0) {
      setDone(true);
      if (onComplete) setTimeout(onComplete, 1800);
      return;
    }
    let i = 0;
    const id = setInterval(() => {
      i += 1;
      setRevealed(i);
      if (i >= ordered.length) {
        clearInterval(id);
        setTimeout(() => {
          setDone(true);
          if (onComplete) setTimeout(onComplete, 2600);
        }, 350);
      }
    }, 300);
    return () => clearInterval(id);
  }, [ordered.length, ordered, onComplete]);

  const foodTotal = foodMs ?? (foodTraces.reduce((s, t) => s + t.durationMs, 0) || 950);
  const dineoutTotal = dineoutMs ?? (dineoutTraces.reduce((s, t) => s + t.durationMs, 0) || 1120);
  const foodLaneMax = Math.max(foodTraces.reduce((s, t) => s + t.durationMs, 0), 1);
  const dineLaneMax = Math.max(dineoutTraces.reduce((s, t) => s + t.durationMs, 0), 1);

  const winner = foodTotal > 0 && foodTotal <= dineoutTotal ? "food" : "dineout";

  let fCum = 0;
  let dCum = 0;
  const revealedList = ordered.slice(0, revealed);
  for (const t of revealedList) {
    if (t.lane === "food") fCum += t.durationMs;
    else dCum += t.durationMs;
  }

  // Normalize each lane by its own total so each runner finishes its full circuit independently,
  // with the faster channel reaching 100% earlier!
  const fProg = ordered.length ? Math.min(1, fCum / foodLaneMax) : done ? 1 : 0;
  const dProg = ordered.length ? Math.min(1, dCum / dineLaneMax) : done ? 1 : 0;

  const foodPos = pointAlongPath(FOOD_PATH, fProg);
  const dinePos = pointAlongPath(DINEOUT_PATH, dProg);
  const foodTrail = subPath(FOOD_PATH, fProg);
  const dineTrail = subPath(DINEOUT_PATH, dProg);

  const chosenOption = useMemo(() => {
    if (!options.length) return null;
    const targetChannel = winner === "food" ? "FOOD_DELIVERY" : "DINEOUT";
    return (
      options.find((o) => o.channel === targetChannel) ??
      options[0]
    );
  }, [options, winner]);

  return (
    <div className="flex-1 min-h-0 w-full flex flex-col gap-gutter-md">
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-md shrink-0">
        <div className="flex flex-col">
          <div className="inline-flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#FC8019]" />
            <span className="font-mono text-mono-sm uppercase tracking-wider text-[#FC8019] font-semibold">
              Swiggy Treat Race
            </span>
          </div>
          <h2 className="font-headline text-headline-lg text-on-surface">
            Dineout vs Food Delivery
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          <span className="font-mono text-mono-sm px-3 py-1 rounded-full bg-surface-container-lowest border border-outline-variant text-on-surface-variant">
            ~23.7m saved vs 27.7m survey avg
          </span>
          <span
            className={`font-mono text-mono-sm px-3 py-1 rounded-full border ${
              done
                ? "bg-tertiary-container border-tertiary/30 text-on-tertiary-container font-semibold"
                : "bg-primary-tint border-primary/30 text-on-primary-tint"
            }`}
          >
            {done
              ? winner === "food"
                ? "Food Delivery picked"
                : "Dineout picked"
              : "Comparing options…"}
          </span>
          {onComplete && (
            <button
              type="button"
              onClick={onComplete}
              className="rounded-full border border-outline-variant bg-surface-container-lowest px-3.5 py-1.5 text-xs font-label text-on-surface hover:bg-surface-container transition"
            >
              {done ? "Open Battle Board →" : "Skip →"}
            </button>
          )}
        </div>
      </div>

      {/* Dual Scoreboard Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md shrink-0">
        {[
          {
            key: "food" as const,
            label: "Swiggy Food Delivery",
            accent: "#FC8019",
            ms: done ? foodTotal : fCum,
            prog: fProg,
            status: humanStageLabel(fProg, "FOOD"),
          },
          {
            key: "dineout" as const,
            label: "Swiggy Dineout",
            accent: "#5D3FD3",
            ms: done ? dineoutTotal : dCum,
            prog: dProg,
            status: humanStageLabel(dProg, "DINEOUT"),
          },
        ].map((lane) => {
          const isWinner = done && winner === lane.key;
          return (
            <div
              key={lane.key}
              className={`rounded-2xl px-3 sm:px-gutter-lg py-2.5 sm:py-gutter-sm flex items-center justify-between gap-2 sm:gap-gutter-md border bg-surface-container-lowest shadow-sm transition ${
                isWinner ? "border-[#FC8019] ring-1 ring-[#FC8019]/25" : "border-outline-variant"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className="w-3.5 h-3.5 rounded-full shrink-0"
                  style={{ backgroundColor: lane.accent }}
                />
                <div className="min-w-0">
                  <p className="font-label text-label-lg text-on-surface flex items-center gap-2">
                    {lane.label}
                    {isWinner && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-tertiary-container text-on-tertiary-container font-semibold">
                        CHOSEN
                      </span>
                    )}
                  </p>
                  <p className="font-body text-body-sm text-on-surface-variant truncate">
                    {lane.status}
                  </p>
                </div>
              </div>
              <div className="text-right shrink-0">
                <p className="font-mono text-mono-md text-on-surface tabular-nums font-semibold">
                  {(lane.ms / 1000).toFixed(2)}s
                </p>
                <div className="w-20 sm:w-28 h-1.5 rounded-full bg-surface-container overflow-hidden mt-1">
                  <motion.div
                    className="h-full rounded-full"
                    style={{ backgroundColor: lane.accent }}
                    animate={{ width: `${Math.round(lane.prog * 100)}%` }}
                    transition={{ type: "spring", stiffness: 90, damping: 20 }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Full-Page Winding Dual-Lane Race Circuit */}
      <div
        className="relative flex-1 min-h-[300px] sm:min-h-[380px] rounded-2xl sm:rounded-3xl border border-outline-variant bg-surface-container-lowest overflow-hidden shadow-sm"
        style={{
          backgroundImage:
            "radial-gradient(rgba(15,23,42,0.06) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      >
        <svg
          className="absolute inset-0 w-full h-full"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {/* Base winding tracks */}
          <path
            d={smoothPathD(FOOD_PATH)}
            fill="none"
            stroke="#FC8019"
            strokeOpacity="0.16"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <path
            d={smoothPathD(DINEOUT_PATH)}
            fill="none"
            stroke="#5D3FD3"
            strokeOpacity="0.16"
            strokeWidth="2.8"
            strokeLinecap="round"
          />

          {/* Dashed centerlines */}
          <path
            d={smoothPathD(FOOD_PATH)}
            fill="none"
            stroke="#FC8019"
            strokeOpacity="0.35"
            strokeWidth="0.6"
            strokeDasharray="1.5 1.5"
          />
          <path
            d={smoothPathD(DINEOUT_PATH)}
            fill="none"
            stroke="#5D3FD3"
            strokeOpacity="0.35"
            strokeWidth="0.6"
            strokeDasharray="1.5 1.5"
          />

          {/* Live progress trails */}
          {foodTrail.length > 1 && (
            <path
              d={smoothPathD(foodTrail)}
              fill="none"
              stroke="#FC8019"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          )}
          {dineTrail.length > 1 && (
            <path
              d={smoothPathD(dineTrail)}
              fill="none"
              stroke="#5D3FD3"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          )}

          {/* Finish Line Gate */}
          <line
            x1="93"
            y1="38"
            x2="93"
            y2="60"
            stroke="#0F766E"
            strokeWidth="0.9"
            strokeDasharray="1.2 1.2"
          />
          <circle cx="94" cy="49" r="1.8" fill="#0F766E" />
        </svg>

        {/* Checkpoints along the top */}
        <div className="absolute top-2.5 left-2.5 right-2.5 sm:top-3 sm:left-6 sm:right-6 flex flex-wrap items-center justify-between gap-1.5 pointer-events-none">
          {CHECKPOINTS.map((cp) => {
            const reached = fProg >= cp.at || dProg >= cp.at;
            return (
              <div
                key={cp.label}
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 sm:px-2.5 sm:py-1 border text-[10px] sm:text-[11px] font-label transition ${
                  reached
                    ? "bg-primary-tint border-[#FC8019]/40 text-[#FC8019]"
                    : "bg-surface/90 border-outline-variant text-on-surface-variant"
                }`}
              >
                <span className="material-symbols-outlined text-[12px] sm:text-[14px]" aria-hidden="true">
                  {cp.icon}
                </span>
                <span>{cp.label}</span>
              </div>
            );
          })}
        </div>

        {/* Food Racer Marker */}
        <motion.div
          className="absolute z-20 -translate-x-1/2 -translate-y-1/2"
          animate={{ left: `${Math.min(88, Math.max(12, foodPos.x))}%`, top: `${foodPos.y}%` }}
          transition={{ type: "spring", stiffness: 75, damping: 18 }}
        >
          <div className="flex items-center gap-1.5 rounded-full bg-[#FC8019] text-white px-2 py-1 sm:px-3 sm:py-1.5 shadow-lg border-2 border-white">
            <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-white" />
            <span className="font-label text-[10px] sm:text-xs font-semibold whitespace-nowrap">
              Food · {Math.round(fProg * 100)}%
            </span>
          </div>
        </motion.div>

        {/* Dineout Racer Marker */}
        <motion.div
          className="absolute z-20 -translate-x-1/2 -translate-y-1/2"
          animate={{ left: `${Math.min(88, Math.max(12, dinePos.x))}%`, top: `${dinePos.y}%` }}
          transition={{ type: "spring", stiffness: 75, damping: 18 }}
        >
          <div className="flex items-center gap-1.5 rounded-full bg-[#5D3FD3] text-white px-2 py-1 sm:px-3 sm:py-1.5 shadow-lg border-2 border-white">
            <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-white" />
            <span className="font-label text-[10px] sm:text-xs font-semibold whitespace-nowrap">
              Dineout · {Math.round(dProg * 100)}%
            </span>
          </div>
        </motion.div>

        {/* Desktop Overlay inside circuit */}
        <AnimatePresence>
          {done && chosenOption && (
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ type: "spring", stiffness: 120, damping: 18 }}
              className="hidden sm:flex absolute bottom-5 left-1/2 -translate-x-1/2 z-30 w-[520px] max-w-[92%] rounded-2xl border-2 border-[#FC8019] bg-surface-container-lowest/95 backdrop-blur-md p-4 shadow-xl items-center justify-between gap-4"
            >
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="font-mono text-[11px] uppercase tracking-wider text-[#FC8019] font-semibold">
                  Top Recommended Treat
                </span>
                <p className="font-headline text-lg text-on-surface truncate">
                  {chosenOption.restaurantName}
                </p>
                <p className="font-body text-xs text-on-surface-variant truncate">
                  {chosenOption.locality} · {chosenOption.appliedOfferLabel} · Save ₹{chosenOption.savingsTotalInr}
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="font-mono text-lg font-bold text-on-surface tabular-nums">
                  ₹{chosenOption.avgPerHeadInr}
                  <span className="text-xs font-normal text-on-surface-variant">/head</span>
                </p>
                {onComplete && (
                  <button
                    type="button"
                    onClick={onComplete}
                    className="mt-1 rounded-full bg-[#FC8019] text-white px-3.5 py-1 text-xs font-label font-semibold hover:opacity-95"
                  >
                    View Options →
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Mobile Chosen Option Card below circuit so it never clips or covers the map */}
      {done && chosenOption && (
        <div className="sm:hidden shrink-0 rounded-2xl border-2 border-[#FC8019] bg-surface-container-lowest p-3 shadow-md flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#FC8019] font-semibold">
              Top Recommended Treat
            </span>
            <p className="font-headline text-base text-on-surface truncate">
              {chosenOption.restaurantName}
            </p>
            <p className="font-body text-xs text-on-surface-variant truncate">
              {chosenOption.locality} · Save ₹{chosenOption.savingsTotalInr}
            </p>
          </div>
          <div className="text-right shrink-0">
            <p className="font-mono text-base font-bold text-on-surface tabular-nums">
              ₹{chosenOption.avgPerHeadInr}
              <span className="text-[11px] font-normal text-on-surface-variant">/head</span>
            </p>
            {onComplete && (
              <button
                type="button"
                onClick={onComplete}
                className="mt-1 rounded-full bg-[#FC8019] text-white px-3 py-1 text-xs font-label font-semibold"
              >
                View →
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
