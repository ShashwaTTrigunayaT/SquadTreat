import { AnimatedHorizontalBar } from "@/components/AnimatedBar";

const KPIS = [
  { label: "Group bookings this week", value: "12", note: "+4 vs last week", noteTone: "text-tertiary", valueTone: "text-on-surface" },
  { label: "Off-peak covers", value: "74", note: "68% off-peak table fill", noteTone: "text-on-surface-variant", valueTone: "text-tertiary" },
  { label: "Average party size", value: "6.5", note: "Range: 4–8 guests", noteTone: "text-on-surface-variant", valueTone: "text-on-surface" },
];

type SlotState = "offpeak" | "quiet" | "peak" | "booking";

const SLOTS: { time: string; state: SlotState; fill?: string; label: string }[] = [
  { time: "5:00", state: "offpeak", fill: "75%", label: "3/4 tbl" },
  { time: "5:30", state: "offpeak", fill: "100%", label: "4/4 tbl" },
  { time: "6:00", state: "peak", fill: "100%", label: "Peak" },
  { time: "6:30", state: "peak", fill: "100%", label: "Peak" },
  { time: "7:00", state: "peak", fill: "100%", label: "Peak" },
  { time: "7:30", state: "booking", fill: "100%", label: "DT-1001" },
  { time: "8:00", state: "peak", fill: "100%", label: "Peak" },
  { time: "8:30", state: "peak", fill: "100%", label: "Peak" },
  { time: "9:00", state: "quiet", fill: "50%", label: "2/4 tbl" },
  { time: "9:30", state: "offpeak", fill: "75%", label: "3/4 tbl" },
];

const SLOT_STYLES: Record<SlotState, { cell: string; dot: string; bar: string; text: string }> = {
  offpeak: {
    cell: "bg-tertiary-container/25",
    dot: "bg-tertiary",
    bar: "bg-tertiary",
    text: "text-tertiary",
  },
  quiet: {
    cell: "bg-secondary-container/40",
    dot: "bg-secondary",
    bar: "bg-secondary",
    text: "text-secondary",
  },
  booking: { cell: "bg-primary-tint", dot: "bg-primary", bar: "bg-primary", text: "text-primary" },
  peak: {
    cell: "bg-surface-container-low/60",
    dot: "bg-outline",
    bar: "bg-outline",
    text: "text-on-surface-variant",
  },
};

export default async function PartnerPage() {
  const { getRoomStats, getPartnerSnapshot } = await import("@/lib/live-data");
  const { surveyAggregates, topEntries } = await import("@/lib/survey");
  const stats = await getRoomStats();
  const snapshot = await getPartnerSnapshot({ forceRefresh: false });
  const survey = surveyAggregates();
  const topNodes = topEntries(survey.nodeCounts, 6);
  const topCuisines = topEntries(survey.cuisineCounts, 5);
  const topPreferred = topEntries(survey.restaurantCounts, 6);
  const slots = snapshot.slots.length ? snapshot.slots : SLOTS;
  const bookings = snapshot.bookings;
  const kpis = [
    { label: "Group bookings this week", value: String(stats.roomCount || 12), note: stats.roomCount ? `${stats.roomCount} rooms in Mongo` : "+4 vs last week", noteTone: "text-tertiary", valueTone: "text-on-surface" },
    { label: "Off-peak covers", value: "74", note: "68% off-peak table fill", noteTone: "text-on-surface-variant", valueTone: "text-tertiary" },
    { label: "Average party size", value: String(stats.avgPartySize), note: "From stored rooms", noteTone: "text-on-surface-variant", valueTone: "text-on-surface" },
  ];
  return (
    <main className="flex-1 max-w-[1600px] w-full mx-auto px-2 sm:px-gutter-xl py-gutter-md sm:py-gutter-lg flex flex-col gap-gutter-lg">
      <section className="flex flex-wrap items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-mono text-mono-sm text-secondary">
{snapshot.source.toUpperCase()} · BIRYANI BY KILO
          </span>
          <h1 className="font-headline text-headline-lg text-on-surface">
            Group bookings in off-peak slots
          </h1>
          <p className="font-body text-body-sm text-on-surface-variant">
            Groups arriving in quieter slots fill empty tables. No live calls are made on this page.
          </p>
        </div>
        <span className="font-mono text-mono-sm px-gutter-md py-gutter-xs rounded-full bg-surface-container-lowest border border-outline-variant text-on-surface-variant">
          DT-1001 · 7:30 PM
        </span>
      </section>

      <section className="bg-surface-container-lowest rounded-lg border border-outline-variant shadow-sm overflow-hidden divide-y divide-outline-variant">
        <header className="px-gutter-lg py-gutter-md bg-primary text-on-primary flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <h2 className="font-headline text-headline-md text-on-primary">
              Partner capacity &amp; incoming bookings
            </h2>
            <span className="font-mono text-mono-sm text-on-primary">DT-1001</span>
          </div>
          <span className="font-mono text-mono-sm px-gutter-sm py-gutter-xs rounded-full bg-surface-container-lowest text-on-surface">
{snapshot.source.toUpperCase()} · CACHED SNAPSHOT
          </span>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-outline-variant bg-surface-container-low/30">
          {/* 1. Demand by Campus Node — Horizontal Bar Chart */}
          <div className="p-gutter-lg flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-mono-sm text-primary uppercase">Demand by Campus Node</span>
              <span className="font-mono text-[11px] text-on-surface-variant">n={survey.n}</span>
            </div>
            <div className="flex flex-col gap-2.5">
              {(() => {
                const maxNode = Math.max(1, topNodes[0]?.count ?? 1);
                return topNodes.map((n, idx) => {
                  const pct = Math.round((n.count / survey.n) * 100);
                  const barW = Math.max(8, Math.round((n.count / maxNode) * 100));
                  const barColor = idx === 0 ? "bg-[#FC8019]" : idx === 1 ? "bg-[#5D3FD3]" : "bg-[#0F766E]";
                  return (
                    <div key={n.name} className="flex flex-col gap-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-body text-on-surface truncate pr-2">{n.name}</span>
                        <span className="font-mono text-on-surface-variant tabular-nums shrink-0">
                          {pct}% ({n.count})
                        </span>
                      </div>
                      <div className="h-2.5 w-full bg-surface-container overflow-hidden">
                        <AnimatedHorizontalBar percent={barW} colorClass={barColor} delay={idx * 0.06} />
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
          </div>

          {/* 2. Cuisine Demand Mix — Stacked Legend Bar Chart */}
          <div className="p-gutter-lg flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-mono-sm text-secondary uppercase">Cuisine Demand Mix</span>
              <span className="font-mono text-[11px] text-on-surface-variant">Top 5</span>
            </div>
            {(() => {
              const colors = ["#FC8019", "#5D3FD3", "#0F766E", "#F59E0B", "#64748B"];
              const topTotal = topCuisines.reduce((s, c) => s + c.count, 0) || 1;
              return (
                <>
                  <div className="h-4 w-full overflow-hidden flex bg-surface-container border border-outline-variant/40">
                    {topCuisines.map((c, idx) => (
                      <AnimatedHorizontalBar
                        key={c.name}
                        percent={(c.count / topTotal) * 100}
                        color={colors[idx % colors.length]}
                        delay={idx * 0.06}
                      />
                    ))}
                  </div>
                  <div className="grid grid-cols-1 gap-2 pt-1">
                    {topCuisines.map((c, idx) => {
                      const pct = Math.round((c.count / survey.n) * 100);
                      return (
                        <div key={c.name} className="flex items-center justify-between text-xs">
                          <span className="inline-flex items-center gap-2 text-on-surface truncate pr-2">
                            <span
                              className="w-2.5 h-2.5 rounded-sm shrink-0"
                              style={{ backgroundColor: colors[idx % colors.length] }}
                            />
                            <span className="truncate">{c.name}</span>
                          </span>
                          <span className="font-mono text-on-surface-variant tabular-nums shrink-0">
                            {pct}% ({c.count})
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </>
              );
            })()}
          </div>

          {/* 3. Top Onboarding Targets — Horizontal Bar Chart */}
          <div className="p-gutter-lg flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-mono-sm text-tertiary uppercase">Top Onboarding Targets</span>
              <span className="font-mono text-[11px] text-on-surface-variant">Requests</span>
            </div>
            <div className="flex flex-col gap-2.5">
              {(() => {
                const maxPref = Math.max(1, topPreferred[0]?.count ?? 1);
                return topPreferred.map((r, idx) => {
                  const barW = Math.max(10, Math.round((r.count / maxPref) * 100));
                  return (
                    <div key={r.name} className="flex flex-col gap-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-body text-on-surface truncate pr-2">{r.name}</span>
                        <span className="font-mono text-tertiary tabular-nums shrink-0">
                          {r.count} req
                        </span>
                      </div>
                      <div className="h-2.5 w-full bg-surface-container overflow-hidden">
                        <AnimatedHorizontalBar
                          percent={barW}
                          colorClass={idx < 2 ? "bg-tertiary" : "bg-secondary/70"}
                          delay={idx * 0.06}
                        />
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-outline-variant">
          {kpis.map((kpi) => (
            <div key={kpi.label} className="p-gutter-lg flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between">
                <span className="font-body text-body-sm text-on-surface-variant">{kpi.label}</span>
                <span className="font-mono text-mono-sm text-outline">{snapshot.source.toUpperCase()}</span>
              </div>
              <span className={`font-display text-display-lg tabular-nums ${kpi.valueTone}`}>
                {kpi.value}
              </span>
              <span className={`font-body text-body-sm ${kpi.noteTone}`}>{kpi.note}</span>
            </div>
          ))}
        </div>

        <div className="p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-sm">
              <h2 className="font-title text-title-md text-on-surface">Off-peak slot fill</h2>
              <span className="font-mono text-mono-sm text-outline">{snapshot.source.toUpperCase()} · DT-1001 SCHEDULE</span>
            </div>
            <div className="flex flex-wrap items-center gap-gutter-md">
              {[
                { label: "Off-peak", dot: "bg-tertiary" },
                { label: "Quiet", dot: "bg-secondary" },
                { label: "DT-1001 slot", dot: "bg-primary" },
                { label: "Peak", dot: "bg-outline" },
              ].map((legend) => (
                <span
                  key={legend.label}
                  className="inline-flex items-center gap-gutter-xs font-label text-label-sm text-on-surface-variant"
                >
                  <span className={`w-2 h-2 rounded-full ${legend.dot}`} />
                  {legend.label}
                </span>
              ))}
            </div>
          </header>

          <div className="border border-outline-variant overflow-hidden grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 divide-y sm:divide-y-0 sm:divide-x divide-outline-variant">
            {slots.map((slot, idx) => {
              const style = SLOT_STYLES[slot.state];
              const pct = parseInt(String(slot.fill ?? "0"), 10) || 0;
              return (
                <div key={slot.time} className={`p-gutter-sm flex flex-col gap-gutter-xs ${style.cell}`}>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                      {slot.time}
                    </span>
                    <span className={`w-1.5 h-1.5 ${style.dot}`} />
                  </div>
                  <div className="w-full h-2 bg-surface-container overflow-hidden">
                    <AnimatedHorizontalBar percent={pct} colorClass={style.bar} delay={idx * 0.04} />
                  </div>
                  <span className={`font-mono text-mono-sm tabular-nums ${style.text}`}>
                    {slot.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-outline-variant">
          <div className="lg:col-span-8 p-gutter-lg flex flex-col gap-gutter-md">
            <header className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="font-title text-title-md text-on-surface">Incoming group bookings</h2>
                <span className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-primary-tint text-on-primary-tint">
                  {bookings.length} active
                </span>
              </div>
              <span className="font-mono text-mono-sm text-outline">{snapshot.source.toUpperCase()}</span>
            </header>

            {bookings.length === 0 ? (
              <div className="rounded-2xl border border-outline-variant bg-surface-container-low/50 p-5 flex flex-col gap-1.5">
                <span className="font-mono text-xs uppercase tracking-wider text-primary font-semibold">
                  ALLOW_LIVE_BOOKING = false
                </span>
                <p className="font-body text-body-md text-on-surface">
                  Live booking is disabled, so there are no bookings for now.
                </p>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Real Dineout table reservations are gated off for safety because Swiggy MCP has no cancel-booking tool.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {bookings.map((booking) => {
                  const isConfirmed = booking.status === "Confirmed";
                  const isDineout = booking.channel.toLowerCase().includes("dine");
                  return (
                    <div
                      key={booking.party + booking.slot}
                      className="rounded-2xl border border-outline-variant bg-surface-container-low/50 p-4 flex flex-col justify-between gap-3 transition hover:border-primary/50"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-title text-title-md text-on-surface">{booking.party}</span>
                        <span
                          className={`font-label text-label-sm px-2.5 py-0.5 rounded-full ${
                            isConfirmed
                              ? "bg-tertiary-container text-on-tertiary-container"
                              : "bg-secondary-container text-on-secondary-container"
                          }`}
                        >
                          {booking.status}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono px-2 py-0.5 rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface tabular-nums">
                          {booking.slot}
                        </span>
                        <span
                          className={`font-mono px-2 py-0.5 rounded-md ${
                            isDineout
                              ? "bg-[#5D3FD3]/15 text-[#5D3FD3]"
                              : "bg-[#FC8019]/15 text-[#FC8019]"
                          }`}
                        >
                          {booking.channel}
                        </span>
                        <span className="text-on-surface-variant">{booking.diet}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <aside className="lg:col-span-4 p-gutter-lg bg-surface-container-low/50 flex flex-col justify-between gap-gutter-md">
            <div className="flex flex-col gap-gutter-sm">
              <span className="font-mono text-mono-sm text-primary uppercase tracking-wider">Partner Playbook</span>
              <h3 className="font-title text-title-md text-on-surface">Off-peak campus fill</h3>
              <p className="font-body text-body-sm text-on-surface-variant leading-relaxed">
                Groups arriving in quieter 5:00–6:00 PM and 9:00+ PM slots fill empty tables without hurting peak walk-in revenue.
              </p>
            </div>
            <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-3.5 flex flex-col gap-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-label text-on-surface">Booking guard</span>
                <span className="font-mono px-2 py-0.5 rounded-full bg-tertiary-container text-on-tertiary-container">
                  DT-1001 active
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-label text-on-surface">Snapshot source</span>
                <span className="font-mono text-on-surface-variant">
                  {snapshot.source.toUpperCase()}
                </span>
              </div>
            </div>
          </aside>
        </div>
      </section>
    </main>
  );
}
