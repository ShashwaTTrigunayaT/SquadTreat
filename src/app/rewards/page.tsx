import Link from "next/link";

export const dynamic = "force-dynamic";

const TIER_DEFS = [
  { count: "4", title: "Starter", body: "Prebook discount on eligible Dineout slots." },
  { count: "6", title: "Squad bonus", body: "Applies once across all channels, Dineout and Food alike." },
  { count: "8", title: "Full squad", body: "Student Rewards applied to every member of the squad." },
] as const;

const VERIFICATION_STEPS = [
  { index: "01", tone: "text-primary", lead: "Join the room:", body: "Members open the link and set their diet." },
  {
    index: "02",
    tone: "text-tertiary",
    lead: "Verify @nitrr.ac.in email:",
    body: "6-digit OTP sent to your NIT Raipur email, zero ID upload.",
  },
  {
    index: "03",
    tone: "text-secondary",
    lead: "Split recalculates:",
    body: "Shared bonus updates everyone's UPI share.",
  },
];

const SQUAD_INITIALS = ["A", "K", "T", "R", "M", "L"];

export default async function RewardsPage() {
  const { getLatestRoom } = await import("@/lib/live-data");
  const { surveyAggregates } = await import("@/lib/survey");
  const survey = surveyAggregates();
  // Aggregate across all stored rooms so the rewards overview reflects real activity.
  let verified = 0;
  let total = 0;
  try {
    const { getRoomsCollection } = await import("@/lib/mongo");
    const col = await getRoomsCollection();
    const docs = await col.find({}).toArray();
    for (const d of docs) {
      const members = (d as { members?: { isStudentRewardsVerified?: boolean }[] }).members ?? [];
      total += members.length;
      verified += members.filter((m) => m.isStudentRewardsVerified).length;
    }
  } catch {
    // fall through to latest-room / defaults
  }
  if (total === 0) {
    const room = await getLatestRoom();
    verified = room?.members?.filter((m) => m.isStudentRewardsVerified).length ?? 6;
    total = room?.members?.length ?? 8;
  }
  if (total === 0) { verified = 6; total = 8; }
  const activeTierCount = verified >= 8 ? 8 : verified >= 6 ? 6 : 4;
  const tiers = TIER_DEFS.map((def) => {
    const countNum = Number(def.count);
    const active = countNum === activeTierCount;
    return {
      ...def,
      active,
      badge: active ? `YOU ARE HERE · ${verified} VERIFIED` : `${def.count} VERIFIED`,
      badgeTone: active ? "bg-tertiary text-on-tertiary" : "bg-surface-container-low text-on-surface-variant",
    };
  });
  return (
    <main className="flex-1 max-w-[1600px] w-full mx-auto px-2 sm:px-gutter-xl py-gutter-md sm:py-gutter-lg flex flex-col gap-gutter-lg">
      <section className="flex flex-wrap items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs max-w-2xl">
          <span className="font-mono text-mono-sm text-secondary">PROPOSED INCENTIVE · NOT LIVE</span>
          <h1 className="font-headline text-headline-lg text-on-surface">
            Verified squads unlock a shared bonus
          </h1>
          <p className="font-body text-body-sm text-on-surface-variant">
            More verified members unlock higher savings for everyone on one split. Verified via
            @nitrr.ac.in email OTP; no student ID is uploaded.
          </p>
        </div>
        <span className="font-label text-label-sm px-gutter-md py-gutter-xs rounded-full bg-tertiary-container text-on-tertiary-container">
          {verified} of {total} verified · @nitrr.ac.in email OTP
        </span>
      </section>

      <section className="bg-surface-container-lowest rounded-lg border border-outline-variant shadow-sm overflow-hidden divide-y divide-outline-variant">
        <div className="flex flex-col">
          <header className="px-gutter-lg py-gutter-md bg-primary text-on-primary border-b border-primary flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-sm">
              <h2 className="font-title text-title-md text-on-primary">Unlock tiers</h2>
              <span className="font-mono text-mono-sm text-on-primary">· Applied once per split</span>
            </div>
            <span className="font-label text-label-sm px-gutter-md py-gutter-xs rounded-full bg-tertiary-container text-on-tertiary-container">
              {verified} of {total} verified · @nitrr.ac.in email OTP
            </span>
          </header>

          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-outline-variant">
            {tiers.map((tier) => (
              <div
                key={tier.title}
                className={`p-gutter-lg flex flex-col gap-gutter-sm ${(tier.count === String(activeTierCount)) ? "bg-tertiary-container/35" : ""}`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`font-mono text-mono-lg tabular-nums ${
                      (tier.count === String(activeTierCount)) ? "text-tertiary" : "text-on-surface"
                    }`}
                  >
                    {tier.count}
                  </span>
                  <span className={`font-mono text-mono-sm px-gutter-sm py-gutter-xs rounded-full ${tier.badgeTone}`}>
                    {tier.badge}
                  </span>
                </div>
                <h3 className="font-title text-title-md text-on-surface">{tier.title}</h3>
                <p className="font-body text-body-sm text-on-surface-variant">{tier.body}</p>
              </div>
            ))}
          </div>
          <div className="px-gutter-lg py-gutter-sm bg-surface-container-low/60 border-t border-outline-variant flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-on-surface-variant">
            <span>
              Campus Regular threshold (n={survey.n}): <strong className="text-on-surface">{survey.treatsPerStudentPerMonth} treats/mo</strong> · <strong className="text-on-surface">{survey.avgOrdersPerWeek} orders/wk</strong>
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-primary-tint text-on-primary-tint">
              Campus Regular: 2+ treats/mo
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-outline-variant">
          <div className="lg:col-span-7 p-gutter-lg flex flex-col justify-between gap-gutter-lg">
            <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <div>
                <h2 className="font-headline text-headline-md text-on-surface">
                  Active room · Biryani treat for 8
                </h2>
                <p className="font-body text-body-sm text-on-surface-variant">
                  2 more verifications needed to unlock Full squad tier.
                </p>
              </div>
              <span className="font-mono text-mono-sm px-gutter-sm py-gutter-xs rounded-full bg-surface-container-low text-on-surface-variant">
                ROOM 7K2Q
              </span>
            </header>

            <div className="flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-sm text-tertiary">
                  6 of 8 verified · Squad bonus active
                </span>
                <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">75%</span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-surface-container overflow-hidden">
                <div className="h-full w-3/4 rounded-full bg-tertiary" />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-gutter-md pt-gutter-md border-t border-outline-variant">
              <div className="flex items-center gap-gutter-xs">
                {SQUAD_INITIALS.map((initial) => (
                  <span
                    key={initial}
                    className="w-8 h-8 rounded-full bg-primary-tint text-primary border border-surface-container-lowest flex items-center justify-center font-label text-label-sm"
                  >
                    {initial}
                  </span>
                ))}
                <span className="w-8 h-8 rounded-full bg-surface-container-low border border-outline-variant flex items-center justify-center font-mono text-mono-sm text-on-surface-variant">
                  +2
                </span>
              </div>
              <Link
                href="/studio"
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-primary text-on-primary hover:bg-primary-container font-label text-label-sm"
              >
                <span>Open Squad Room</span>
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 p-gutter-lg bg-surface-container-low/40 flex flex-col justify-between gap-gutter-md">
            <div className="flex flex-col gap-gutter-sm">
              <h3 className="font-title text-title-md text-on-surface">How verification works</h3>
              <ol className="flex flex-col gap-gutter-sm">
                {VERIFICATION_STEPS.map((step) => (
                  <li key={step.index} className="flex items-start gap-gutter-sm">
                    <span className={`font-mono text-mono-sm ${step.tone} shrink-0`}>{step.index}</span>
                    <span className="font-body text-body-sm text-on-surface-variant">
                      <strong className="text-on-surface font-semibold">{step.lead}</strong>{" "}
                      {step.body}
                    </span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="flex flex-col gap-gutter-xs pt-gutter-md border-t border-outline-variant">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-sm text-on-surface">Badge pricing</span>
                <span className="font-mono text-mono-sm text-on-surface-variant">Computed at race time</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-label text-label-sm text-on-surface">Channel scope</span>
                <span className="font-mono text-mono-sm text-secondary">Dineout + Food</span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
