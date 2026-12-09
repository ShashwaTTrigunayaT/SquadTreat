import Link from "next/link";
import { LandingLauncher } from "@/components/landing/LandingLauncher";

const FLOW_STEPS = [
  {
    index: "01",
    tone: "text-primary bg-primary-tint",
    title: "Describe the treat",
    body: "Type headcount, veg split, and curfew count. Parsed into a structured brief.",
  },
  {
    index: "02",
    tone: "text-secondary bg-secondary-container",
    title: "Race both channels",
    body: "Swiggy Dineout and Food Delivery run in parallel via MCP and return 3 hybrid options.",
  },
  {
    index: "03",
    tone: "text-tertiary bg-tertiary-container",
    title: "Verify and split",
    body: "Squad verification unlocks shared savings and settles one combined UPI split.",
  },
];

const SCENARIOS = [
  {
    title: "Biryani for 8 at NIT Raipur",
    badge: "₹276/head",
    badgeTone: "bg-primary-tint text-on-primary-tint",
    body: "Table or delivery by 7:30 PM, under ₹300 each.",
    meta: "8 guests →",
    metaTone: "text-primary",
    highlighted: true,
    prompt: "Biryani for 8 at NIT Raipur, under ₹300 each, table or delivery by 7:30 PM",
  },
  {
    title: "Hostel curfew hybrid",
    badge: "curfew split",
    badgeTone: "bg-secondary-container text-on-secondary-container",
    body: "2 of 8 guests get a campus drop, the rest dine out, one combined split.",
    meta: "6 + 2 split →",
    metaTone: "text-secondary",
    highlighted: false,
    prompt: "Biryani for 8 at NIT Raipur, 6 dine out and 2 need a hostel curfew drop",
  },
  {
    title: "Veg-friendly thali for 6",
    badge: "veg-safe",
    badgeTone: "bg-tertiary-container text-on-tertiary-container",
    body: "Veg members never pay for non-veg dishes.",
    meta: "6 guests →",
    metaTone: "text-tertiary",
    highlighted: false,
    prompt: "Veg thali for 6 at NIT Raipur, veg only, under ₹260 each",
  },
];

const MCP_CHANNELS = [
  {
    name: "Swiggy Food MCP",
    tools: "20 tools",
    tone: "text-primary",
    body: "Menus, coupons & cart staging (no paid order)",
    chips: ["search_restaurants", "fetch_coupons"],
  },
  {
    name: "Swiggy Dineout MCP",
    tools: "11 tools",
    tone: "text-secondary",
    body: "Live table slots, pre-book offers & DT-1001 guard",
    chips: ["search_dineout_venues", "get_dineout_slots"],
  },
];

const SQUAD_INITIALS = ["A", "K", "T", "R"];

export async function SquadTreatLanding() {
  const { getLatestRoom } = await import("@/lib/live-data");
  const { surveyAggregates, topEntries } = await import("@/lib/survey");
  const latestRoom = await getLatestRoom();
  const survey = surveyAggregates();
  const topCuisines = topEntries(survey.cuisineCounts, 4);
  const topHostels = topEntries(survey.nodeCounts, 4);
  const winnerOption = latestRoom?.options?.slice().sort((a, b) => a.avgPerHeadInr - b.avgPerHeadInr)[0];
  const runnerOption = latestRoom?.options?.slice().sort((a, b) => a.avgPerHeadInr - b.avgPerHeadInr)[1];
  const winnerPrice = winnerOption?.avgPerHeadInr ?? 260;
  const runnerPrice = runnerOption?.avgPerHeadInr ?? 298;
  const verifiedCount = latestRoom?.members?.filter((m) => m.isStudentRewardsVerified).length ?? 5;
  const totalCount = latestRoom?.members?.length ?? 6;
  const roomId = latestRoom?.id ? latestRoom.id.slice(-4).toUpperCase() : "7K2Q";
  const winnerName = winnerOption?.restaurantName ?? "Biryani By Kilo";
  const runnerName = runnerOption?.restaurantName ?? "Behrouz Biryani";
  const winnerSub = winnerOption?.slotOrEta ?? "7:30 PM table · 6 seats";
  const runnerSub = runnerOption?.slotOrEta ?? "NIT Raipur gate drop";
  const winnerChannel = winnerOption?.channel === "FOOD_DELIVERY" ? "Delivery" : "Dineout";
  const runnerChannel = runnerOption?.channel === "DINEOUT" ? "Dineout" : "Delivery";
  const squadSavings = Math.max(0, (runnerPrice - winnerPrice) * totalCount);
  const verifyPct = Math.min(100, Math.round((verifiedCount / Math.max(1, totalCount)) * 100));
  const extraMembers = Math.max(0, totalCount - SQUAD_INITIALS.length);
  const winnerTime =
    winnerOption?.channel === "FOOD_DELIVERY"
      ? latestRoom?.parallelRace?.foodMs != null
        ? `${(latestRoom.parallelRace.foodMs / 1000).toFixed(1)}s`
        : "1.8s"
      : latestRoom?.parallelRace?.dineoutMs != null
        ? `${(latestRoom.parallelRace.dineoutMs / 1000).toFixed(1)}s`
        : "1.8s";
  const runnerTime =
    runnerOption?.channel === "DINEOUT"
      ? latestRoom?.parallelRace?.dineoutMs != null
        ? `${(latestRoom.parallelRace.dineoutMs / 1000).toFixed(1)}s`
        : "3.2s"
      : latestRoom?.parallelRace?.foodMs != null
        ? `${(latestRoom.parallelRace.foodMs / 1000).toFixed(1)}s`
        : "3.2s";
  return (
    <>
      <section className="relative overflow-hidden border-b border-outline-variant min-h-[calc(100vh-69px)] flex flex-col justify-center">
        <img
          src="/screen.jpeg"
          alt="Indian biryani feast spread on a dining table"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-surface via-surface/95 to-surface/40" />

        <div className="relative w-full max-w-[1600px] mx-auto px-2.5 sm:px-gutter-xl py-6 sm:py-section grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
          <div className="lg:col-span-7 flex flex-col gap-gutter-lg">
            <div className="inline-flex w-fit items-center gap-gutter-sm px-gutter-md py-gutter-xs rounded-full bg-surface-container-lowest border border-outline-variant shadow-sm">
              <span className="w-2 h-2 rounded-full bg-primary-container" />
              <span className="font-label text-label-sm text-on-surface">
                Swiggy Food for Thought 2.0 · NIT Raipur
              </span>
            </div>

            <h1 className="font-display text-display-lg text-on-surface text-balance">
              Treat the whole squad. Pay the lowest price. Split it fairly.
            </h1>

            <p className="font-body text-body-md text-on-surface-variant text-pretty max-w-prose">
              SquadTreat races Swiggy Dineout against Swiggy Food Delivery in parallel, verifies your
              squad, and settles one fair UPI split.
            </p>

            <LandingLauncher />

            <div className="flex flex-wrap items-center gap-gutter-md">
              <Link
                href={latestRoom?.id ? `/treat/${latestRoom.id}` : "/studio"}
                className="inline-flex items-center gap-gutter-xs font-label text-label-sm text-on-surface hover:text-primary"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  open_in_new
                </span>
                <span>Inspect {latestRoom?.id ? `live room ${roomId}` : `sample room ${roomId}`}</span>
              </Link>
              <span className="font-body text-body-sm text-on-surface-variant">
                Cached data is a recorded snapshot of real Raipur MCP responses. Squad verification is
                simulated.
              </span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <article className="bg-surface-container-lowest rounded-lg border border-outline-variant shadow-sm overflow-hidden flex flex-col">
              <header className="px-gutter-lg py-gutter-md bg-primary text-on-primary border-b border-primary flex items-center justify-between gap-gutter-sm">
                <div className="flex items-center gap-gutter-sm">
                  <span className="w-2 h-2 rounded-full bg-tertiary-container shrink-0" />
                  <span className="font-title text-title-md text-on-primary">{winnerOption ? `${winnerOption.channel === "DINEOUT" ? "Dineout" : "Delivery"} treat` : "Biryani treat for 8"}</span>
                  <span className="font-mono text-mono-sm text-on-primary">{roomId}</span>
                </div>
                <span className="font-mono text-mono-sm px-gutter-sm py-gutter-xs rounded-full bg-tertiary-container text-on-tertiary-container">
                  DT-1001
                </span>
              </header>

              <div className="p-gutter-lg flex flex-col gap-gutter-md">
                <div className="flex items-center justify-between gap-gutter-md pb-gutter-md border-b border-outline-variant">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="font-mono text-mono-md text-outline line-through tabular-nums">₹{runnerPrice}</span>
                    <span className="font-display text-display-lg text-on-surface tabular-nums">₹{winnerPrice}</span>
                    <span className="font-body text-body-sm text-on-surface-variant">/head</span>
                  </div>
                  <div className="flex flex-col items-end">
                    <span className="font-label text-label-sm text-tertiary">Saves ₹{Math.max(0, runnerPrice - winnerPrice)}/head</span>
                    <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                      ₹{squadSavings} squad total
                    </span>
                  </div>
                </div>

                <div className="rounded-md border border-outline-variant divide-y divide-outline-variant overflow-hidden">
                  <div className="px-gutter-md py-gutter-sm bg-secondary-container/70 flex items-center justify-between gap-gutter-sm">
                    <div className="flex flex-wrap items-center gap-2 sm:gap-gutter-sm">
                      <span className="w-2 h-2 rounded-full bg-secondary shrink-0" />
                      <div className="flex flex-col">
                        <span className="font-label text-label-sm text-on-secondary-container">
                          {winnerChannel} · {winnerName}
                        </span>
                        <span className="font-body text-body-sm text-on-secondary-container/80">
                          {winnerSub}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-col items-end shrink-0">
                      <span className="font-mono text-mono-sm text-secondary tabular-nums">₹{winnerPrice} · winner</span>
                      <span className="font-mono text-mono-sm text-on-secondary-container/70 tabular-nums">
                        {winnerTime}
                      </span>
                    </div>
                  </div>
                  <div className="px-gutter-md py-gutter-sm bg-surface-container-lowest flex items-center justify-between gap-gutter-sm">
                    <div className="flex flex-wrap items-center gap-2 sm:gap-gutter-sm">
                      <span className="w-2 h-2 rounded-full bg-primary-container shrink-0" />
                      <div className="flex flex-col">
                        <span className="font-label text-label-sm text-on-surface">
                          {runnerChannel} · {runnerName}
                        </span>
                        <span className="font-body text-body-sm text-on-surface-variant">
                          {runnerSub}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-col items-end shrink-0">
                      <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">₹{runnerPrice}</span>
                      <span className="font-mono text-mono-sm text-outline tabular-nums">{runnerTime}</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <span className="font-label text-label-sm text-on-surface">{verifiedCount} of {totalCount} verified</span>
                    <span className="font-body text-body-sm text-on-surface-variant">
                      Demo: simulated verification
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-surface-container overflow-hidden">
                    <div className="h-full rounded-full bg-primary-container" style={{ width: `${verifyPct}%` }} />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-gutter-xs">
                  <div className="flex items-center gap-gutter-xs">
                    {SQUAD_INITIALS.map((initial) => (
                      <span
                        key={initial}
                        className="w-8 h-8 rounded-full bg-primary-tint text-primary border border-surface-container-lowest flex items-center justify-center font-label text-label-sm"
                      >
                        {initial}
                      </span>
                    ))}
                    {extraMembers > 0 && (
                      <span className="w-8 h-8 rounded-full bg-surface-container-low border border-outline-variant flex items-center justify-center font-mono text-mono-sm text-on-surface-variant">
                        +{extraMembers}
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-mono-sm text-on-surface-variant">squadtreat@upi</span>
                </div>
              </div>
            </article>
          </div>
        </div>

        <div className="relative w-full max-w-[1600px] mx-auto px-2.5 sm:px-gutter-xl pb-gutter-lg flex justify-center">
          <a
            href="#explore"
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-surface-container-lowest/90 border border-outline-variant shadow-sm font-label text-label-sm text-on-surface-variant hover:text-on-surface"
          >
            <span>Scroll to explore scenarios</span>
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              arrow_downward
            </span>
          </a>
        </div>
      </section>

      <main
        id="explore"
        className="flex-1 max-w-[1600px] w-full mx-auto px-2 sm:px-gutter-xl py-gutter-md sm:py-gutter-xl flex flex-col gap-gutter-lg sm:gap-gutter-xl"
      >
        <section className="bg-surface-container-lowest rounded-lg border border-outline-variant px-gutter-lg py-gutter-md grid grid-cols-1 md:grid-cols-3 gap-gutter-lg divide-y md:divide-y-0 md:divide-x divide-outline-variant">
          {FLOW_STEPS.map((step, index) => (
            <div
              key={step.index}
              className={`flex items-start gap-gutter-md ${
                index === 1
                  ? "md:pl-gutter-lg pr-gutter-md pt-gutter-md md:pt-0"
                  : index === 2
                    ? "md:pl-gutter-lg pt-gutter-md md:pt-0"
                    : "pr-gutter-md"
              }`}
            >
              <span
                className={`font-mono text-mono-sm ${step.tone} px-gutter-sm py-gutter-xs rounded-full shrink-0`}
              >
                {step.index}
              </span>
              <div className="flex flex-col gap-gutter-xs">
                <h2 className="font-title text-title-md text-on-surface">{step.title}</h2>
                <p className="font-body text-body-sm text-on-surface-variant">{step.body}</p>
              </div>
            </div>
          ))}
        </section>

        <section className="bg-surface-container-lowest rounded-lg border border-outline-variant shadow-sm overflow-hidden flex flex-col">
          <div className="grid grid-cols-1 lg:grid-cols-12 bg-primary text-on-primary border-b border-primary lg:divide-x divide-on-primary/20">
            <header className="lg:col-span-7 px-4 sm:px-gutter-lg py-gutter-md flex flex-wrap items-center justify-between gap-2 sm:gap-gutter-md">
              <div>
                <h2 className="font-headline text-headline-md text-on-primary">
                  Launch a campus scenario
                </h2>
                <p className="font-body text-body-sm text-on-primary">
                  Pre-wired Raipur snapshots ready to race in one click.
                </p>
              </div>
              <span className="font-mono text-mono-sm px-gutter-sm py-gutter-xs rounded-full bg-surface-container-lowest text-on-surface shrink-0">
                campus-config.ts
              </span>
            </header>
            <header className="lg:col-span-5 px-4 sm:px-gutter-lg py-gutter-md flex flex-wrap items-center justify-between gap-2 sm:gap-gutter-sm border-t lg:border-t-0 border-on-primary/20">
              <div>
                <h2 className="font-headline text-headline-md text-on-primary">
                  Built on real Swiggy MCP
                </h2>
                <p className="font-body text-body-sm text-on-primary">
                  Food Delivery and Dineout channels via MCP.
                </p>
              </div>
              <span className="font-mono text-mono-sm px-gutter-sm py-gutter-xs rounded-full bg-surface-container-lowest text-secondary shrink-0">
                31 tools
              </span>
            </header>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 lg:divide-x divide-outline-variant">
            <div className="lg:col-span-7 divide-y divide-outline-variant flex flex-col">
              {SCENARIOS.map((scenario) => (
                <Link
                  key={scenario.title}
                  href={`/studio?prompt=${encodeURIComponent(scenario.prompt)}`}
                  className={`px-4 sm:px-gutter-lg py-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-gutter-md transition-colors duration-state-change ease-state-change ${
                    scenario.highlighted
                      ? "bg-primary-tint/50 border-l-2 border-l-primary hover:bg-primary-tint"
                      : "hover:bg-surface-container-low/50"
                  }`}
                >
                  <div className="flex flex-col gap-gutter-xs">
                    <div className="flex flex-wrap items-center gap-2 sm:gap-gutter-sm">
                      <span className="font-title text-title-md text-on-surface">{scenario.title}</span>
                      <span
                        className={`font-mono text-mono-sm px-gutter-sm py-gutter-xs rounded-full ${scenario.badgeTone}`}
                      >
                        {scenario.badge}
                      </span>
                    </div>
                    <span className="font-body text-body-sm text-on-surface-variant">{scenario.body}</span>
                  </div>
                  <span className={`font-mono text-mono-sm ${scenario.metaTone} shrink-0`}>
                    {scenario.meta}
                  </span>
                </Link>
              ))}
            </div>

            <div className="lg:col-span-5 flex flex-col justify-between border-t lg:border-t-0 border-outline-variant">
              <div className="flex-1 divide-y divide-outline-variant flex flex-col">
                {MCP_CHANNELS.map((channel) => (
                  <div key={channel.name} className="px-gutter-lg py-gutter-md flex flex-col gap-gutter-sm">
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <span className="font-label text-label-lg text-on-surface">{channel.name}</span>
                      <span className={`font-mono text-mono-md ${channel.tone} tabular-nums`}>
                        {channel.tools}
                      </span>
                    </div>
                    <span className="font-body text-body-sm text-on-surface-variant">{channel.body}</span>
                    <div className="flex flex-wrap items-center gap-gutter-xs">
                      {channel.chips.map((chip) => (
                        <span
                          key={chip}
                          className="font-mono text-mono-sm px-gutter-sm py-gutter-xs rounded-full bg-surface-container-low border border-outline-variant text-on-surface-variant"
                        >
                          {chip}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <div className="px-gutter-lg py-gutter-md bg-surface-container-low/40 border-t border-outline-variant flex items-center justify-between gap-gutter-sm">
                <span className="font-body text-body-sm text-on-surface-variant">
                  Zero-risk cached vault
                </span>

              </div>
            </div>
          </div>
        </section>

        <section className="rounded-3xl bg-surface-container-lowest border border-outline-variant overflow-hidden shadow-sm">
          <div className="bg-primary text-on-primary px-gutter-lg py-gutter-md border-b border-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
            <div>
              <span className="font-mono text-mono-sm text-on-primary/90 uppercase tracking-wider">
                NIT Raipur Campus Survey · n = {survey.n} students
              </span>
              <h2 className="font-headline text-headline-md text-on-primary">
                Built on real campus dining behavior
              </h2>
            </div>
            <div className="flex items-center gap-gutter-sm">
              <Link
                href="/simulator"
                className="rounded-full border border-on-primary/30 bg-on-primary/10 px-gutter-md py-gutter-xs font-label text-label-sm text-on-primary hover:bg-on-primary/20 transition"
              >
                Open 3D Simulator →
              </Link>
              <Link
                href="/restaurants"
                className="rounded-full bg-surface-container-lowest px-gutter-md py-gutter-xs font-label text-label-sm text-primary hover:opacity-95 transition"
              >
                View Survey & Venues
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-outline-variant">
            <div className="p-gutter-lg flex flex-col gap-1">
              <span className="font-mono text-display-sm text-on-surface tabular-nums">
                {Math.round(survey.hostelShare * 100)}%
              </span>
              <span className="font-label text-label-md text-on-surface">Hostel residents</span>
              <span className="font-body text-body-sm text-on-surface-variant">
                Curfew-bound students driving Gate 1 Convoys
              </span>
            </div>
            <div className="p-gutter-lg flex flex-col gap-1">
              <span className="font-mono text-display-sm text-primary tabular-nums">
                {survey.decisionMinutesOff}m
              </span>
              <span className="font-label text-label-md text-on-surface">Avg decision time</span>
              <span className="font-body text-body-sm text-on-surface-variant">
                Spent coordinating group treats without SquadTreat
              </span>
            </div>
            <div className="p-gutter-lg flex flex-col gap-1">
              <span className="font-mono text-display-sm text-on-surface tabular-nums">
                ₹{survey.avgSpendPerHead}
              </span>
              <span className="font-label text-label-md text-on-surface">Avg spend / head</span>
              <span className="font-body text-body-sm text-on-surface-variant">
                Across {survey.avgSquadSize}-person squads ({survey.treatsPerStudentPerMonth} treats/mo)
              </span>
            </div>
            <div className="p-gutter-lg flex flex-col gap-1">
              <span className="font-mono text-display-sm text-secondary tabular-nums">
                {Math.round(survey.dineOutShareBaseline * 100)}%
              </span>
              <span className="font-label text-label-md text-on-surface">Dineout preference</span>
              <span className="font-body text-body-sm text-on-surface-variant">
                Top cuisines: {topCuisines.map((c) => c.name).join(", ")}
              </span>
            </div>
          </div>

          <div className="px-gutter-lg py-gutter-sm border-t border-outline-variant bg-surface-container-low/40 flex flex-wrap items-center justify-between gap-gutter-sm text-xs font-mono text-on-surface-variant">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <span className="text-on-surface font-semibold">Top campus blocks:</span>
              {topHostels.map((h) => (
                <span
                  key={h.name}
                  className="px-2.5 py-0.5 rounded-full bg-surface-container-lowest border border-outline-variant"
                >
                  {h.name} ({h.count})
                </span>
              ))}
            </div>
            <span>
              Max delivery SLA: <strong className="text-on-surface">{survey.maxWaitMinutes}m</strong> · Min rating: <strong className="text-on-surface">{survey.avgRatingThreshold}★</strong>
            </span>
          </div>
        </section>
      </main>
    </>
  );
}
