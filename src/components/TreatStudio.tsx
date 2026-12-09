"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CAMPUS_CONFIG } from "@/lib/campus-config";
import { SquadLoading } from "@/components/SquadLoading";

const DEFAULT_PROMPT =
  "Fast Food & Cafe for 6 at Sirpur Hostel (Block A), under ₹260 each, table or delivery by 8:00 PM";

const CHIPS = [
  { label: "Fast Food · Sirpur (Block A)", prompt: DEFAULT_PROMPT },
  {
    label: "Hostel curfew (5+1)",
    prompt: "North Indian for 6 at NIT Raipur, 5 dine out and 1 needs a hostel curfew drop",
  },
  {
    label: "North Indian · Mainpat",
    prompt: "North Indian treat for 7 at Mainpat Hostel (Block B), 5 veg and 2 non-veg, under ₹260 each",
  },
  {
    label: "Pizza · Kota & Amanaka",
    prompt: "Pizza dinner for 6 at Kota, cap at ₹260/head, by 8:00 PM",
  },
];

const CAMPUS_ANCHORS = [...CAMPUS_CONFIG.anchors];

const PAYMENT_MODES = [
  { id: "DUTCH", label: "Split via UPI", body: "Each member pays a fair share to squadtreat@upi." },
  { id: "HOST_PAYS", label: "Host pays", body: "The host covers the full bill." },
  { id: "HOST_CAPPED", label: "Host covers first ₹1,000", body: "Sets the host cap, then the split recalculates." },
] as const;

type PaymentMode = (typeof PAYMENT_MODES)[number]["id"];

export function TreatStudio() {
  const router = useRouter();
  const [prompt, setPrompt] = useState(DEFAULT_PROMPT);
  const [hostName, setHostName] = useState("Host");
  const [headcount, setHeadcount] = useState(6);
  const [vegCount, setVegCount] = useState(4);
  const [budgetPerHeadInr, setBudgetPerHeadInr] = useState(260);
  const [anchor, setAnchor] = useState<string>(CAMPUS_ANCHORS[0]);
  const [hostelCount, setHostelCount] = useState(5);
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("DUTCH");
  const [hostCapInr, setHostCapInr] = useState(1000);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryAfterSec, setRetryAfterSec] = useState<number>(0);

  useEffect(() => {
    if (retryAfterSec <= 0) return;
    const timer = setInterval(() => {
      setRetryAfterSec((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [retryAfterSec]);

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("prompt");
    if (requested) setPrompt(requested);
    fetch("/api/survey")
      .then((r) => r.json())
      .then((d) => {
        const a = d?.aggregates;
        if (!a) return;
        const hc = Math.max(2, Math.round(a.avgSquadSize || 6));
        setHeadcount(hc);
        setVegCount(Math.max(1, Math.round(hc * 0.65)));
        setBudgetPerHeadInr(Math.round(a.avgSpendPerHead || 260));
        setHostelCount(Math.max(0, Math.round((a.hostelShare ?? 0.83) * hc)));
      })
      .catch(() => {});
  }, []);

  const nonVegCount = Math.max(0, headcount - vegCount);

  async function race() {
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const brief = `${prompt.trim() ? `${prompt.trim()} · ` : ""}${vegCount} veg ${nonVegCount} non-veg`;
      const response = await fetch("/api/treat/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: brief,
          hostName: hostName.trim() || "Host",
          controls: {
            totalGuests: headcount,
            maxPerHeadInr: budgetPerHeadInr,
            campusAnchor: anchor,
            splitMode: paymentMode === "HOST_CAPPED" ? "HOST_CAPPED" : "DUTCH",
            hostCapInr: paymentMode === "HOST_CAPPED" ? hostCapInr : undefined,
            hostelCount,
          },
        }),
      });
      const data = (await response.json()) as { room?: { id: string }; error?: string; rateLimited?: boolean; retryAfterMs?: number };
      if (!response.ok || !data.room?.id) {
        if (data.rateLimited) {
          const secs = Math.max(1, Math.ceil((data.retryAfterMs ?? 30000) / 1000));
          setRetryAfterSec(secs);
          setError(`Swiggy is rate limiting us, retrying in ${secs}s`);
        } else {
          setError(data.error ?? "Could not race the two channels.");
        }
        setLoading(false);
        return;
      }
      router.push(`/treat/${data.room.id}/race`);
    } catch (raceError) {
      setError(
        raceError instanceof Error ? raceError.message : "Could not race the two channels.",
      );
      setLoading(false);
    }
  }

  return (
    <main className="flex-1 max-w-[1600px] w-full mx-auto px-2 sm:px-gutter-xl py-gutter-md sm:py-gutter-lg flex flex-col gap-gutter-lg">
      <section className="flex flex-wrap items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-mono text-mono-sm text-primary">STEP 1 · STUDIO · NIT RAIPUR</span>
          <h1 className="font-headline text-headline-lg text-on-surface">
            Describe the treat. We race both channels.
          </h1>
          <p className="font-body text-body-sm text-on-surface-variant">
            Type your headcount, veg split, and curfew count. SquadTreat parses the brief and races
            Dineout against Food Delivery.
          </p>
        </div>
        <span className="font-mono text-mono-sm px-gutter-md py-gutter-xs rounded-full bg-surface-container-lowest border border-outline-variant text-on-surface-variant">
          campus-config.ts
        </span>
      </section>

      <section className="bg-surface-container-lowest rounded-lg border border-outline-variant shadow-sm overflow-hidden flex flex-col">
        <div className="grid grid-cols-1 lg:grid-cols-12 bg-primary text-on-primary border-b border-primary lg:divide-x divide-on-primary/20">
          <header className="lg:col-span-8 px-3 sm:px-gutter-lg py-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm">
            <label htmlFor="treat-prompt" className="font-headline text-headline-md text-on-primary">
              Describe the treat
            </label>
            <span className="font-mono text-mono-sm px-gutter-sm py-gutter-xs rounded-full bg-surface-container-lowest text-on-surface">
              Natural-language brief
            </span>
          </header>
          <header className="lg:col-span-4 px-3 sm:px-gutter-lg py-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm border-t lg:border-t-0 border-on-primary/20">
            <h2 className="font-headline text-headline-md text-on-primary">Race manifest</h2>
            <span className="font-mono text-mono-sm px-gutter-sm py-gutter-xs rounded-full bg-surface-container-lowest text-secondary">
              31 MCP tools
            </span>
          </header>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-outline-variant">
          <div className="lg:col-span-8 flex flex-col divide-y divide-outline-variant">
            <div className="p-gutter-lg flex flex-col gap-gutter-sm">
              <textarea
                id="treat-prompt"
                rows={2}
                value={prompt}
                onChange={(event) => setPrompt(event.target.value)}
                className="w-full rounded-md border border-outline-variant bg-surface-container-low px-gutter-md py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-primary"
              />
              <div className="flex flex-wrap items-center gap-gutter-sm">
                {CHIPS.map((chip, index) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => setPrompt(chip.prompt)}
                    className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-sm ${
                      prompt === chip.prompt && index === 0
                        ? "bg-primary-tint border border-primary-container text-on-primary-tint"
                        : "bg-surface-container-low border border-outline-variant text-on-surface hover:border-primary"
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3 sm:p-gutter-lg grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <label htmlFor="host-name" className="font-label text-label-sm text-on-surface-variant">
                  Host name
                </label>
                <input
                  id="host-name"
                  type="text"
                  maxLength={24}
                  value={hostName}
                  onChange={(event) => setHostName(event.target.value)}
                  className="rounded-md border border-outline-variant bg-surface-container-low px-gutter-md py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-primary"
                />
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label htmlFor="headcount" className="font-label text-label-sm text-on-surface-variant">
                  Headcount
                </label>
                <input
                  id="headcount"
                  type="number"
                  min={2}
                  max={20}
                  value={headcount}
                  onChange={(event) => {
                    const next = Number(event.target.value) || 0;
                    setHeadcount(next);
                    setVegCount((current) => Math.min(current, Math.max(0, next)));
                  }}
                  className="rounded-md border border-outline-variant bg-surface-container-low px-gutter-md py-gutter-sm font-mono text-mono-md text-on-surface tabular-nums focus:border-primary focus:ring-primary"
                />
              </div>

              <div className="flex flex-col gap-gutter-xs sm:col-span-2">
                <div className="flex items-center justify-between">
                  <span className="font-label text-label-sm text-on-surface-variant">Veg split</span>
                  <input
                    aria-label="Veg count"
                    type="range"
                    min={0}
                    max={headcount}
                    value={vegCount}
                    onChange={(event) => setVegCount(Number(event.target.value))}
                    className="w-32 accent-[#047857]"
                  />
                </div>
                <div className="grid grid-cols-4 sm:grid-cols-8 rounded-md overflow-hidden border border-outline-variant min-h-10">
                  {vegCount > 0 && (
                    <div
                      className="bg-tertiary text-on-tertiary flex items-center justify-center font-label text-label-sm"
                      style={{ gridColumn: `span ${vegCount} / span ${vegCount}` }}
                    >
                      {vegCount} veg
                    </div>
                  )}
                  {nonVegCount > 0 && (
                    <div
                      className="bg-surface-container text-on-surface flex items-center justify-center font-label text-label-sm"
                      style={{ gridColumn: `span ${nonVegCount} / span ${nonVegCount}` }}
                    >
                      {nonVegCount} non-veg
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label htmlFor="budget" className="font-label text-label-sm text-on-surface-variant">
                  Budget per head (₹)
                </label>
                <input
                  id="budget"
                  type="number"
                  min={150}
                  step={25}
                  value={budgetPerHeadInr}
                  onChange={(event) => setBudgetPerHeadInr(Number(event.target.value) || 0)}
                  className="rounded-md border border-outline-variant bg-surface-container-low px-gutter-md py-gutter-sm font-mono text-mono-md text-on-surface tabular-nums focus:border-primary focus:ring-primary"
                />
              </div>

              <div className="flex flex-col gap-gutter-xs sm:col-span-2">
                <div className="flex items-center justify-between gap-gutter-xs">
                  <label htmlFor="campus-anchor" className="font-label text-label-sm text-on-surface-variant">
                    Campus anchor
                  </label>
                  <span className="font-mono text-mono-sm px-gutter-sm py-gutter-xs rounded-sm bg-tertiary-container text-on-tertiary-container">
                    n=500 survey
                  </span>
                </div>
                <select
                  id="campus-anchor"
                  value={anchor}
                  onChange={(event) => setAnchor(event.target.value)}
                  className="rounded-md border border-outline-variant bg-surface-container-low px-gutter-md py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-primary"
                >
                  {CAMPUS_ANCHORS.map((option) => (
                    <option key={option}>{option}</option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-gutter-xs sm:col-span-3">
                <div className="flex items-center justify-between gap-gutter-xs">
                  <label htmlFor="hostel-count" className="font-label text-label-sm text-on-surface-variant">
                    Hostel guests
                  </label>
                  <span className="font-mono text-mono-sm px-gutter-sm py-gutter-xs rounded-sm bg-tertiary-container text-on-tertiary-container">
                    n=500 survey
                  </span>
                </div>
                <div className="flex items-center gap-gutter-md">
                  <input
                    id="hostel-count"
                    type="number"
                    min={0}
                    max={headcount}
                    value={hostelCount}
                    onChange={(event) => setHostelCount(Number(event.target.value) || 0)}
                    className="w-28 rounded-md border border-outline-variant bg-surface-container-low px-gutter-md py-gutter-sm font-mono text-mono-md text-on-surface tabular-nums focus:border-primary focus:ring-primary"
                  />
                  <span className="font-body text-body-sm text-on-surface-variant">
                    Guests who can only get a delivery drop at the campus address.
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-outline-variant">
              {PAYMENT_MODES.map((mode) => {
                const active = paymentMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setPaymentMode(mode.id)}
                    className={`p-gutter-md flex flex-col gap-gutter-xs text-left transition-colors duration-state-change ease-state-change ${
                      active ? "bg-primary-tint/70" : "hover:bg-surface-container-low/50"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`font-label text-label-lg ${
                          active ? "text-on-primary-tint" : "text-on-surface"
                        }`}
                      >
                        {mode.label}
                      </span>
                      {active && (
                        <span className="font-mono text-mono-sm text-primary">Active</span>
                      )}
                    </div>
                    <span className="font-body text-body-sm text-on-surface-variant">{mode.body}</span>
                  </button>
                );
              })}
            </div>

            {paymentMode === "HOST_CAPPED" && (
              <div className="p-gutter-md flex items-center gap-gutter-sm bg-surface-container-low/40">
                <label htmlFor="host-cap" className="font-label text-label-sm text-on-surface-variant">
                  Host cap (₹ total)
                </label>
                <input
                  id="host-cap"
                  type="number"
                  min={0}
                  step={100}
                  value={hostCapInr}
                  onChange={(event) => setHostCapInr(Number(event.target.value) || 0)}
                  className="w-32 rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-xs font-mono text-mono-md text-on-surface tabular-nums focus:border-primary focus:ring-primary"
                />
              </div>
            )}
          </div>

          <aside className="lg:col-span-4 bg-surface-container-low/40 p-gutter-lg flex flex-col justify-between gap-gutter-lg">
            <div className="flex flex-col gap-gutter-md">
              <div className="rounded-md border border-outline-variant bg-surface-container-lowest overflow-hidden divide-y divide-outline-variant">
                <div className="p-gutter-md bg-secondary-container/35 flex flex-col gap-gutter-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-label-lg text-on-secondary-container">
                      Swiggy Dineout
                    </span>
                    <span className="font-mono text-mono-sm text-secondary">11 tools</span>
                  </div>
                  <span className="font-body text-body-sm text-on-surface-variant">
                    Best free table slot near {anchor} for {headcount} guests.
                  </span>
                </div>
                <div className="p-gutter-md flex flex-col gap-gutter-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-label-lg text-on-surface">
                      Swiggy Food Delivery
                    </span>
                    <span className="font-mono text-mono-sm text-primary">20 tools</span>
                  </div>
                  <span className="font-body text-body-sm text-on-surface-variant">
                    Cart-only bundle, no paid order is placed.
                  </span>
                </div>
                <div className="p-gutter-md bg-primary-tint/60 flex flex-col gap-gutter-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-label-lg text-on-primary-tint">
                      Curfew hybrid
                    </span>
                    <span className="font-mono text-mono-sm text-primary">
                      {headcount - hostelCount} + {hostelCount} split
                    </span>
                  </div>
                  <span className="font-body text-body-sm text-on-surface-variant">
                    {hostelCount > 0
                      ? `Active because hostel guests is ${hostelCount}. Badge amount computed at race time.`
                      : "Set hostel guests above 0 to unlock the hybrid curfew split."}
                  </span>
                </div>
              </div>

              {retryAfterSec > 0 ? (
                <div className="rounded-md border border-error-container bg-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-on-error-container">
                  Swiggy is rate limiting us, retrying in {retryAfterSec}s…
                </div>
              ) : error ? (
                <div className="rounded-md border border-error-container bg-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-on-error-container">
                  {error}
                </div>
              ) : null}
            </div>

            <div className="flex flex-col gap-gutter-sm">
              <button
                type="button"
                onClick={race}
                disabled={loading || retryAfterSec > 0}
                className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-gutter-sm min-h-[44px] rounded-full bg-primary text-on-primary hover:bg-primary-container hover:text-on-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change ease-state-change disabled:opacity-60"
              >
                <span className="font-label text-label-lg">
                  {retryAfterSec > 0
                    ? `Rate limited · retry in ${retryAfterSec}s`
                    : loading
                      ? "Racing both channels…"
                      : "Race both channels"}
                </span>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
              <div className="pt-gutter-xs border-t border-outline-variant flex items-center justify-between">
                <span className="font-body text-body-sm text-on-surface-variant">Cached snapshot</span>

              </div>
            </div>
          </aside>
        </div>
      </section>
      {loading && (
        <div className="fixed inset-0 z-50 bg-surface/80 backdrop-blur-sm flex items-center justify-center p-4">
          <SquadLoading
            compact
            title="Racing Swiggy Food & Dineout…"
            subtitle="Curating menus, table slots & campus offers for your squad"
          />
        </div>
      )}
    </main>
  );
}
