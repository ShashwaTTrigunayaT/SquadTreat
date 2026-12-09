"use client";

import type { SimOutputs } from "@/lib/sim/types";
import { inr } from "@/lib/format";

function pctLabel(offVal: number, onVal: number): string {
  if (!Number.isFinite(offVal) || offVal === 0) return "—";
  const pct = Math.round(((onVal - offVal) / Math.abs(offVal)) * 100);
  if (pct === 0) return "0%";
  return `${pct > 0 ? "+" : ""}${pct}%`;
}

function Row({
  label,
  off,
  on,
  delta,
  pct,
  positiveGood = true,
  unit,
}: {
  label: string;
  off: number | string;
  on: number | string;
  delta?: string;
  pct?: string;
  positiveGood?: boolean;
  unit?: string;
}) {
  const isNeg = pct?.startsWith("-");
  const isZero = pct === "0%" || pct === "—";
  const good = isZero ? false : positiveGood ? !isNeg : Boolean(isNeg);
  const pctTone = isZero
    ? "bg-white/10 text-slate-300"
    : good
      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/30"
      : "bg-amber-500/20 text-amber-300 border border-amber-400/30";

  return (
    <div className="grid grid-cols-[1.4fr_0.7fr_0.7fr_1.35fr] gap-2 items-center py-1.5 border-b border-white/10 last:border-0">
      <span className="font-body text-xs text-slate-300">{label}</span>
      <span className="font-mono text-xs text-slate-300 tabular-nums">
        {off}
        {unit}
      </span>
      <span className="font-mono text-xs text-white font-semibold tabular-nums">
        {on}
        {unit}
      </span>
      <div className="flex items-center justify-end gap-1.5 font-mono text-[11px] tabular-nums">
        <span className="text-emerald-400">{delta}</span>
        {pct && (
          <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${pctTone}`}>
            {pct}
          </span>
        )}
      </div>
    </div>
  );
}

export function SimCounters({ outputs }: { outputs: SimOutputs }) {
  const off = outputs.off;
  const on = outputs.on;
  return (
    <section className="bg-slate-950/90 backdrop-blur-xl rounded-xl border border-white/15 p-3.5 flex flex-col gap-2 text-slate-100 shadow-2xl">
      <header className="flex items-center justify-between">
        <h3 className="font-title text-sm font-semibold text-white">Counters (OFF vs ON)</h3>
        <span className="font-mono text-[11px] text-amber-400">same squads</span>
      </header>
      <div className="grid grid-cols-[1.4fr_0.7fr_0.7fr_1.35fr] gap-2 font-mono text-[11px] text-slate-400 border-b border-white/15 pb-1">
        <span>Metric</span>
        <span>OFF</span>
        <span>ON</span>
        <span className="text-right">Delta / %</span>
      </div>
      <Row
        label="Off-peak seats"
        off={off.seatsFilledOffPeak}
        on={on.seatsFilledOffPeak}
        delta={`+${outputs.offPeakSeatsGained}`}
        pct={pctLabel(off.seatsFilledOffPeak, on.seatsFilledOffPeak)}
      />
      <Row
        label="Total seats"
        off={off.seatsFilledTotal}
        on={on.seatsFilledTotal}
        delta={`${on.seatsFilledTotal - off.seatsFilledTotal >= 0 ? "+" : ""}${on.seatsFilledTotal - off.seatsFilledTotal}`}
        pct={pctLabel(off.seatsFilledTotal, on.seatsFilledTotal)}
      />
      <Row
        label="Rider trips"
        off={off.riderTrips}
        on={on.riderTrips}
        delta={`-${outputs.riderTripsSaved}`}
        pct={pctLabel(off.riderTrips, on.riderTrips)}
        positiveGood={false}
      />
      <Row
        label="Delivery cost/order"
        off={inr(off.avgDeliveryCostPerOrder)}
        on={inr(on.avgDeliveryCostPerOrder)}
        delta={`-${inr(Math.max(0, off.avgDeliveryCostPerOrder - on.avgDeliveryCostPerOrder))}`}
        pct={pctLabel(off.avgDeliveryCostPerOrder, on.avgDeliveryCostPerOrder)}
        positiveGood={false}
      />
      <Row
        label="Avg decision min"
        off={off.avgDecisionMinutes.toFixed(1)}
        on={on.avgDecisionMinutes.toFixed(1)}
        delta={`-${outputs.minutesSavedPerSquad.toFixed(1)}m`}
        pct={pctLabel(off.avgDecisionMinutes, on.avgDecisionMinutes)}
        positiveGood={false}
        unit="m"
      />
      <Row
        label="Squads served"
        off={off.squadsServed}
        on={on.squadsServed}
        delta={`${on.squadsServed - off.squadsServed >= 0 ? "+" : ""}${on.squadsServed - off.squadsServed}`}
        pct={pctLabel(off.squadsServed, on.squadsServed)}
      />
      <Row
        label="Student Rewards"
        off={off.studentRewardsActivations}
        on={on.studentRewardsActivations}
        delta={`+${on.studentRewardsActivations - off.studentRewardsActivations}`}
        pct={pctLabel(off.studentRewardsActivations, on.studentRewardsActivations)}
      />
      <p className="font-body text-[11px] text-slate-300 pt-1">
        Rider trips saved: {outputs.riderTripsSaved} ({pctLabel(off.riderTrips, on.riderTrips)}). Off-peak seats gained: {outputs.offPeakSeatsGained} ({pctLabel(off.seatsFilledOffPeak, on.seatsFilledOffPeak)}).
      </p>
    </section>
  );
}
