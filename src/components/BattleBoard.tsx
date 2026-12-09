"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { HybridOption, McpToolTrace, TreatRoom } from "@/types/squadtreat";
import { useRoom } from "@/lib/client/use-room";
import { inr } from "@/lib/format";
import { CAMPUS_CONFIG } from "@/lib/campus-config";
import { pickVenuePhoto } from "@/lib/photo-catalog";
import { StageStepper } from "@/components/StageStepper";
import { TreatCopilotBar } from "@/components/TreatCopilotBar";

const ARCHETYPE_LABELS: Record<string, string> = {
  DINEOUT_VALUE: "Dineout value",
  DINEOUT_VIBE: "Dineout vibe",
  HOSTEL_FEAST: "Hostel feast",
  HYBRID_CURFEW_SPLIT: "Hybrid curfew split",
};

function OptionCard({
  option,
  votes,
  isWinner,
  executed,
  canVote,
  busy,
  totalGuests,
  onVote,
}: {
  option: HybridOption;
  votes: number;
  isWinner: boolean;
  executed: boolean;
  canVote: boolean;
  busy: boolean;
  totalGuests: number;
  onVote: (optionId: string) => void;
}) {
  const hybrid = option.archetype === "HYBRID_CURFEW_SPLIT";
  const basePerHead = Math.round(option.grossTotalInr / Math.max(1, totalGuests));
  const isDineout = option.channel === "DINEOUT";
  const photoUrl =
    typeof option.rawMetadata?.imageUrl === "string" && option.rawMetadata.imageUrl
      ? option.rawMetadata.imageUrl
      : pickVenuePhoto(option.restaurantName);

  return (
    <article
      className={`bg-surface-container-lowest rounded-lg shadow-sm overflow-hidden flex flex-col justify-between gap-gutter-md h-full ${
        hybrid ? "border-2 border-primary" : "border border-outline-variant"
      }`}
    >
      <div className="relative h-40 w-full bg-surface-container overflow-hidden border-b border-outline-variant/60">
        <img
          src={photoUrl}
          alt={option.restaurantName}
          className="w-full h-full object-cover"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/15 to-transparent"
          aria-hidden="true"
        />
        <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2">
          <span
            className={`px-2.5 py-0.5 rounded-full font-label text-label-sm backdrop-blur-sm ${
              isDineout
                ? "bg-white/95 text-primary"
                : "bg-tertiary text-on-tertiary"
            }`}
          >
            {isDineout ? "Swiggy Dineout" : "Hostel Delivery"}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-black/65 text-white font-mono text-mono-sm backdrop-blur-sm tabular-nums">
            ★ {option.rating.toFixed(1)}
          </span>
        </div>
      </div>
      <div className="px-3 sm:px-gutter-lg flex flex-col gap-gutter-md">
        <header className="flex items-start justify-between gap-gutter-sm">
          <div className="flex flex-col gap-gutter-xs">
            <div className="flex flex-wrap items-center gap-gutter-xs">
              <span className={`font-label text-label-sm ${isDineout ? "text-tertiary" : "text-secondary"}`}>
                {isDineout ? "SWIGGY DINEOUT" : "SWIGGY FOOD DELIVERY"}
              </span>
              <span className="font-mono text-mono-sm px-gutter-sm py-gutter-xs rounded-full bg-surface-container-low border border-outline-variant text-on-surface-variant">
                {ARCHETYPE_LABELS[option.archetype] ?? option.archetype}
              </span>
              {hybrid && (
                <span className="font-label text-label-sm px-gutter-sm py-gutter-xs rounded-full bg-tertiary-container text-on-tertiary-container">
                  Best for curfew
                </span>
              )}
            </div>
            <h2 className="font-headline text-headline-md text-on-surface">{option.restaurantName}</h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              {option.slotOrEta} · {option.locality}
            </p>
          </div>
          <div className="text-right shrink-0">
            <span
              className={`font-mono text-mono-lg tabular-nums ${
                hybrid ? "text-primary" : "text-on-surface"
              }`}
            >
              {inr(option.avgPerHeadInr)}
            </span>
            <p className="font-body text-body-sm text-on-surface-variant">/head</p>
          </div>
        </header>

        <div className="p-gutter-md rounded-md bg-surface-container-low flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between gap-gutter-sm">
            <span className="font-body text-body-sm text-on-surface-variant">Base per head</span>
            <span className="font-mono text-mono-sm text-on-surface line-through tabular-nums">
              {inr(basePerHead)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-gutter-sm">
            <span className="font-body text-body-sm text-tertiary">{option.appliedOfferLabel}</span>
            <span className="font-mono text-mono-sm text-tertiary tabular-nums">
              save {inr(option.savingsTotalInr)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-gutter-sm">
            <span className="font-body text-body-sm text-on-surface-variant">Veg · Non-veg</span>
            <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
              {inr(option.vegPerHeadInr)} · {inr(option.nonVegPerHeadInr)}
            </span>
          </div>
          {option.nutrition && (
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-body text-body-sm text-on-surface-variant">Nutrition /head</span>
              <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                {option.nutrition.calories} kcal · {option.nutrition.proteinG}g protein
              </span>
            </div>
          )}
          {option.carbonKg != null && (
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-body text-body-sm text-tertiary">Carbon footprint</span>
              <span className="font-mono text-mono-sm text-tertiary tabular-nums">
                {option.carbonKg} kg CO₂ · {option.carbonKg < 3 ? "low" : "high"}
              </span>
            </div>
          )}
        </div>

        {option.withinBudget === false && (
          <span className="font-mono text-mono-sm px-gutter-sm py-gutter-xs rounded-full bg-error-container text-on-error-container w-fit">
            Above budget per head
          </span>
        )}
      </div>

      <footer className="px-3 sm:px-gutter-lg pb-4 sm:pb-gutter-lg pt-3 sm:pt-gutter-md border-t border-outline-variant flex flex-wrap items-center justify-between gap-2 sm:gap-gutter-md">
        <span className="font-mono text-mono-md text-on-surface tabular-nums">
          {inr(option.netTotalInr)} total
          <span className="ml-2 font-mono text-mono-sm text-on-surface-variant">
            {votes} vote{votes === 1 ? "" : "s"}
          </span>
        </span>
        {executed && isWinner ? (
          <span className="font-mono text-mono-sm px-gutter-sm py-gutter-xs rounded-full bg-tertiary-container text-on-tertiary-container">
            Winner locked
          </span>
        ) : (
          <button
            type="button"
            onClick={() => onVote(option.optionId)}
            disabled={!canVote || busy}
            className={`px-gutter-lg py-gutter-sm rounded-full font-label text-label-lg disabled:opacity-50 ${
              hybrid
                ? "bg-primary text-on-primary hover:bg-primary-container"
                : "bg-surface-container-low text-on-surface border border-outline-variant hover:border-primary"
            }`}
          >
            {isWinner ? "Vote winner" : "Vote this option"}
          </button>
        )}
      </footer>
    </article>
  );
}

function XRaySwimlane({
  label,
  dotColor,
  traces,
  selectedId,
  onSelect,
}: {
  label: string;
  dotColor: string;
  traces: McpToolTrace[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const total = traces.reduce((sum, trace) => sum + trace.durationMs, 0);
  return (
    <div className="p-3 sm:p-gutter-lg flex flex-col gap-gutter-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-gutter-sm">
          <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: dotColor }} />
          <span className="font-label text-label-lg text-on-surface">{label}</span>
        </div>
        <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
          {traces.length} calls · {total}ms
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 sm:gap-gutter-sm">
        {traces.length === 0 && (
          <span className="font-mono text-mono-sm text-on-surface-variant">No calls recorded</span>
        )}
        {traces.map((trace, index) => (
          <button
            key={`${trace.id}-${trace.status}-${index}`}
            type="button"
            onClick={() => onSelect(trace.id)}
            className={`px-2.5 py-1 sm:px-gutter-sm sm:py-gutter-xs rounded-full font-mono text-[11px] sm:text-mono-sm ${
              selectedId === trace.id
                ? "bg-primary-tint border border-primary text-on-primary-tint"
                : "bg-surface-container-low border border-outline-variant text-on-surface hover:border-primary"
            }`}
          >
            {trace.tool} · {trace.durationMs}ms
          </button>
        ))}
      </div>
    </div>
  );
}

export function BattleBoard({ initialRoom }: { initialRoom: TreatRoom }) {
  const room = useRoom(initialRoom);
  const [hostMemberId, setHostMemberId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const stored = window.localStorage.getItem(`squadtreat:member:${room.id}`);
    const hostId = room.members.find((member) => member.isHost)?.id ?? null;
    setHostMemberId(stored ?? hostId);
  }, [room.id, room.members]);

  const tally = useMemo(() => {
    const counts = new Map<string, number>();
    for (const member of room.members) {
      if (!member.votedOptionId) continue;
      counts.set(member.votedOptionId, (counts.get(member.votedOptionId) ?? 0) + 1);
    }
    return counts;
  }, [room.members]);

  const winnerId = useMemo(() => {
    if (room.execution) return room.execution.optionId;
    const leader = [...tally.entries()].sort((a, b) => b[1] - a[1])[0];
    if (leader) return leader[0];
    return [...room.options].sort((a, b) => a.avgPerHeadInr - b.avgPerHeadInr)[0]?.optionId;
  }, [room.execution, room.options, tally]);

  const traces = room.traces ?? [];
  const foodTraces = traces.filter((trace) => trace.server === "FOOD");
  const dineoutTraces = traces.filter((trace) => trace.server === "DINEOUT");
  const [selectedTraceId, setSelectedTraceId] = useState<string | null>(
    traces[0]?.id ?? null,
  );
  const selectedTrace =
    traces.find((trace) => trace.id === selectedTraceId) ?? traces[0] ?? null;

  const verified = room.members.filter((member) => member.isStudentRewardsVerified).length;
  const executed = Boolean(room.execution);

  async function hostVote(optionId: string) {
    if (!hostMemberId || busy) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/treat/${room.id}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update", memberId: hostMemberId, optionId }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error ?? "Could not register the vote.");
      }
    } catch (voteError) {
      setError(voteError instanceof Error ? voteError.message : "Could not register the vote.");
    } finally {
      setBusy(false);
    }
  }

  async function copyRoomLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <main className="flex-1 max-w-[1600px] w-full mx-auto px-2 sm:px-gutter-xl py-gutter-md sm:py-gutter-lg flex flex-col gap-gutter-lg">
      <StageStepper room={room} activeStep={2} />
      <section className="flex flex-wrap items-end justify-between gap-gutter-lg">
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-mono text-mono-sm text-primary">
            STEP 2 · ROOM {room.id} · BATTLE BOARD · ~{(CAMPUS_CONFIG.surveyMedians.decisionMinutesOff - 4).toFixed(1)}m SAVED VS {CAMPUS_CONFIG.surveyMedians.decisionMinutesOff}m CAMPUS BASELINE
          </span>
          <h1 className="font-headline text-headline-lg text-on-surface">
            {room.brief.occasion} treat for {room.brief.totalGuests} at {room.brief.campusAnchor}
          </h1>
          <p className="font-body text-body-sm text-on-surface-variant break-words">
            /treat/{room.id} · Recorded latency: Dineout{" "}
            {room.parallelRace?.dineoutMs ? `${room.parallelRace.dineoutMs}ms` : "n/a"} · Food{" "}
            {room.parallelRace?.foodMs ? `${room.parallelRace.foodMs}ms` : "n/a"} · Student Rewards{" "}
            {verified} of {room.brief.totalGuests}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 sm:gap-gutter-md">
          <div className="bg-surface-container-lowest rounded-lg border border-outline-variant px-3 sm:px-gutter-md py-gutter-sm flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 sm:gap-gutter-md shadow-sm w-full sm:w-auto">
            <div className="flex flex-col min-w-0">
              <span className="font-label text-label-sm text-on-surface-variant">
                {verified} of {room.brief.totalGuests} verified · @nitrr.ac.in OTP
              </span>
              <div className="flex flex-wrap items-center gap-2 sm:gap-gutter-sm">
                <span className="font-mono text-mono-sm text-on-surface-variant">1-4 Starter</span>
                <span className="font-mono text-mono-sm text-tertiary">5-6 Squad bonus</span>
                <span className="font-mono text-mono-sm text-on-surface-variant">7-8 Full squad</span>
              </div>
            </div>
            <div className="w-24 h-2.5 rounded-full bg-surface-container overflow-hidden shrink-0">
              <div
                className="h-full rounded-full bg-tertiary"
                style={{
                  width: `${Math.round((verified / Math.max(1, room.brief.totalGuests)) * 100)}%`,
                }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={copyRoomLink}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm min-h-[40px] rounded-full bg-surface-container-lowest text-on-surface border border-outline-variant hover:bg-surface-container-low transition-colors duration-state-change ease-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              link
            </span>
            <span className="font-label text-label-lg">{copied ? "Link copied" : "Copy room link"}</span>
          </button>
        </div>
      </section>

      {error && (
        <div className="rounded-md border border-error-container bg-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-on-error-container">
          {error}
        </div>
      )}

      {room.execution && (
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm rounded-md border border-tertiary/30 bg-tertiary-container px-gutter-md py-gutter-sm font-body text-body-sm text-on-tertiary-container">
          <span>
            {room.execution.headline} · Ref {room.execution.reference}
          </span>
          <Link href={`/treat/${room.id}/confirm`} className="font-label text-label-sm underline">
            View fair-split receipt
          </Link>
        </div>
      )}

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg items-stretch">
        {room.options.map((option) => (
          <OptionCard
            key={option.optionId}
            option={option}
            votes={tally.get(option.optionId) ?? 0}
            isWinner={option.optionId === winnerId}
            executed={executed}
            canVote={Boolean(hostMemberId)}
            busy={busy}
            totalGuests={room.brief.totalGuests}
            onVote={hostVote}
          />
        ))}
      </section>

      <TreatCopilotBar treatId={room.id} />

      <section className="hidden md:flex flex-col bg-surface-container-lowest rounded-lg border border-outline-variant shadow-sm overflow-hidden divide-y divide-outline-variant">
        <header className="px-3 sm:px-gutter-lg py-gutter-md bg-primary text-on-primary flex flex-wrap items-center justify-between gap-2 sm:gap-gutter-md">
          <div className="flex flex-wrap items-center gap-2 sm:gap-gutter-sm min-w-0">
            <span className="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">
              lan
            </span>
            <h2 className="font-title text-title-md text-on-primary">
              MCP X-Ray HUD · Parallel Race Trace
            </h2>
            <span className="font-mono text-mono-sm px-2.5 py-0.5 rounded-full bg-surface-container-lowest text-on-surface">
              {traces.length} recorded traces
              {room.parallelRace?.totalMs ? ` · ${room.parallelRace.totalMs}ms wall time` : ""}
            </span>
          </div>
          <span className="font-body text-body-sm text-on-primary">
            Latencies from .mcp-replay-vault.json
          </span>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-outline-variant">
          <div className="lg:col-span-7 flex flex-col divide-y divide-outline-variant">
            <XRaySwimlane
              label="Swiggy Food MCP"
              dotColor="#FC8019"
              traces={foodTraces}
              selectedId={selectedTrace?.id ?? null}
              onSelect={setSelectedTraceId}
            />
            <XRaySwimlane
              label="Swiggy Dineout MCP"
              dotColor="#5D3FD3"
              traces={dineoutTraces}
              selectedId={selectedTrace?.id ?? null}
              onSelect={setSelectedTraceId}
            />
          </div>

          <div className="lg:col-span-5 min-w-0 p-3 sm:p-gutter-lg bg-on-surface text-surface-container-lowest flex flex-col gap-gutter-xs">
            <div className="flex items-center justify-between gap-gutter-sm pb-gutter-xs border-b border-surface-container-high/20">
              <span className="font-mono text-mono-sm text-secondary-container">
                {selectedTrace ? `${selectedTrace.tool} · ${selectedTrace.durationMs}ms` : "no trace selected"}
              </span>
              <span className="font-mono text-mono-sm text-tertiary-container">
                {selectedTrace ? `${selectedTrace.mode} · ${selectedTrace.status}` : "—"}
              </span>
            </div>
            <pre className="font-mono text-mono-sm text-surface-container overflow-x-auto leading-relaxed scroll-thin max-h-72">
{selectedTrace
  ? JSON.stringify(
      {
        args: selectedTrace.argsSummary,
        preview: selectedTrace.responsePreview,
        totalCount: selectedTrace.totalCount,
      },
      null,
      2,
    )
  : "// Generate a treat to stream Dineout and Food MCP traces here."}
            </pre>
          </div>
        </div>
      </section>

      <section className="flex flex-wrap items-center justify-between gap-gutter-md bg-surface-container-lowest rounded-lg border border-outline-variant px-3 sm:px-gutter-lg py-gutter-md">
        <div>
          <p className="font-title text-title-md text-on-surface">
            {executed ? "This squad's treat is locked in." : "Share the room link and let the squad decide."}
          </p>
          <p className="font-body text-body-sm text-on-surface-variant">
            {executed
              ? "MCP execution is complete — no paid order was placed."
              : "Live prices drop for everyone as friends verify Student Rewards."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <Link
            href={`/treat/${room.id}/vote`}
            className="px-gutter-lg py-gutter-sm rounded-full bg-surface-container-low text-on-surface border border-outline-variant hover:border-primary font-label text-label-lg"
          >
            Open squad room
          </Link>
          <Link
            href={`/treat/${room.id}/confirm`}
            className="px-gutter-lg py-gutter-sm rounded-full bg-primary text-on-primary hover:bg-primary-container font-label text-label-lg"
          >
            {executed ? "View receipt" : "Execute winner"}
          </Link>
        </div>
      </section>
    </main>
  );
}
