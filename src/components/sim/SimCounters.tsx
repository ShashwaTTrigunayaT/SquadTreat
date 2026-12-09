"use client";

import type { SimOutputs } from "@/lib/sim/types";
import { inr } from "@/lib/format";

function Row({
  label,
  off,
  on,
  delta,
  unit,
}: {
  label: string;
  off: number | string;
  on: number | string;
  delta?: string;
  unit?: string;
}) {
  return (
    <div className="grid grid-cols-4 gap-gutter-sm items-center py-gutter-xs border-b border-white/10 last:border-0">
      <span className="font-body text-body-sm text-slate-300">{label}</span>
      <span className="font-mono text-mono-sm text-slate-200 tabular-nums">
        {off}
        {unit}
      </span>
      <span className="font-mono text-mono-sm text-white tabular-nums">
        {on}
        {unit}
      </span>
      <span className="font-mono text-mono-sm text-emerald-400 tabular-nums">{delta}</span>
    </div>
  );
}

export function SimCounters({ outputs }: { outputs: SimOutputs }) {
  const off = outputs.off;
  const on = outputs.on;
  return (
    <section className="bg-slate-950/90 backdrop-blur-xl rounded-xl border border-white/15 p-gutter-md flex flex-col gap-gutter-sm text-slate-100 shadow-2xl">
      <header className="flex items-center justify-between">
        <h3 className="font-title text-title-md text-white">Counters (OFF vs ON)</h3>
        <span className="font-mono text-mono-sm text-amber-400">same squads</span>
      </header>
      <div className="grid grid-cols-4 gap-gutter-sm font-mono text-mono-sm text-slate-400 border-b border-white/15 pb-gutter-xs">
        <span>Metric</span>
        <span>OFF</span>
        <span>ON</span>
        <span>Delta</span>
      </div>
      <Row
        label="Off-peak seats filled"
        off={off.seatsFilledOffPeak}
        on={on.seatsFilledOffPeak}
        delta={`+${outputs.offPeakSeatsGained}`}
      />
      <Row
        label="Total seats filled"
        off={off.seatsFilledTotal}
        on={on.seatsFilledTotal}
        delta={`${on.seatsFilledTotal - off.seatsFilledTotal}`}
      />
      <Row
        label="Rider trips"
        off={off.riderTrips}
        on={on.riderTrips}
        delta={`-${outputs.riderTripsSaved}`}
      />
      <Row
        label="Avg delivery cost/order"
        off={inr(off.avgDeliveryCostPerOrder)}
        on={inr(on.avgDeliveryCostPerOrder)}
        delta={inr(outputs.deliveryCostSavedInr)}
      />
      <Row
        label="Avg decision min"
        off={off.avgDecisionMinutes.toFixed(1)}
        on={on.avgDecisionMinutes.toFixed(1)}
        delta={outputs.minutesSavedPerSquad.toFixed(1)}
        unit="m"
      />
      <Row
        label="Squads served"
        off={off.squadsServed}
        on={on.squadsServed}
        delta={`${on.squadsServed - off.squadsServed}`}
      />
      <Row
        label="Student Rewards (adopting)"
        off={off.studentRewardsActivations}
        on={on.studentRewardsActivations}
        delta={`+${on.studentRewardsActivations - off.studentRewardsActivations}`}
      />
      <p className="font-body text-body-sm text-slate-300 pt-gutter-xs">
        Rider trips saved: {outputs.riderTripsSaved}. Off-peak seats gained: {outputs.offPeakSeatsGained}. Minutes saved per squad: {outputs.minutesSavedPerSquad.toFixed(1)}.
      </p>
    </section>
  );
}
