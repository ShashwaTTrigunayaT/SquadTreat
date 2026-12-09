import Link from "next/link";
import { getMenuRestaurants } from "@/lib/menu-data";
import { loadSimVenues } from "@/lib/sim/venues";
import { surveyAggregates, topEntries } from "@/lib/survey";
import { AnimatedHorizontalBar } from "@/components/AnimatedBar";
import { pickVenuePhoto } from "@/lib/photo-catalog";

export default async function RestaurantsPage() {
  const menuResult = await getMenuRestaurants({ includeMenus: false });
  const survey = surveyAggregates();
  const topCuisines = topEntries(survey.cuisineCounts, 6);
  const topRestaurants = topEntries(survey.restaurantCounts, 8);
  const topRestaurantSet = new Set(topRestaurants.map((r) => r.name.toLowerCase()));
  const ratingFloor = survey.avgRatingThreshold;
  let cachedVenues: Awaited<ReturnType<typeof loadSimVenues>> = [];
  try {
    cachedVenues = await loadSimVenues();
  } catch {
    cachedVenues = [];
  }

  return (
    <div className="flex-1 w-full max-w-[1600px] mx-auto px-2 sm:px-gutter-xl py-gutter-md sm:py-gutter-lg space-y-8">
      <div className="text-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary-tint px-gutter-md py-gutter-xs font-label text-label-sm text-on-primary-tint">
          Restaurants · MCP + Mongo cache
        </span>
        <h1 className="mt-4 text-4xl font-black text-on-surface sm:text-5xl">
          Raipur kitchens. <span className="text-primary">One squad.</span>
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-base text-on-surface-variant">
          Live Swiggy Food restaurants and cached Dineout venues — race them in Studio.
        </p>
      </div>

      {menuResult.rateLimited && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-center text-sm text-amber-800">
          Swiggy is rate limiting us. Retry in {Math.ceil(menuResult.retryAfterMs / 1000)}s.
        </div>
      )}
      {menuResult.error && !menuResult.rateLimited && (
        <div className="rounded-2xl border border-red-300 bg-red-50 p-4 text-center text-sm text-red-700">
          {menuResult.error}
        </div>
      )}

      <section className="rounded-3xl border border-outline-variant bg-surface-container-lowest overflow-hidden shadow-sm">
        <header className="bg-primary text-on-primary px-gutter-lg py-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm">
          <div>
            <span className="font-mono text-mono-sm text-on-primary/90 uppercase tracking-wider">
              NIT Raipur Campus Survey · n = {survey.n} students
            </span>
            <h2 className="font-headline text-headline-md text-on-primary">
              Most Sought-After Restaurants on Campus
            </h2>
          </div>
          <span className="font-mono text-mono-sm px-3 py-1 rounded-full bg-surface-container-lowest text-primary font-semibold">
            Top {topRestaurants.length} requested
          </span>
        </header>

        <div className="p-gutter-lg grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {(() => {
            const maxReq = Math.max(1, topRestaurants[0]?.count ?? 1);
            const usedSurveyPhotos = new Set<string>();
            return topRestaurants.map((r, idx) => {
              const barW = Math.max(12, Math.round((r.count / maxReq) * 100));
              const isTop3 = idx < 3;
              const venuePhoto = pickVenuePhoto(r.name, usedSurveyPhotos);
              return (
                <div
                  key={r.name}
                  className={`rounded-2xl border overflow-hidden flex flex-col justify-between transition hover:-translate-y-0.5 ${
                    idx === 0
                      ? "border-[#FC8019] bg-primary-tint/25"
                      : "border-outline-variant bg-surface-container-low/40"
                  }`}
                >
                  <div>
                    <div className="h-32 w-full bg-surface-container overflow-hidden border-b border-outline-variant/60">
                      <img
                        src={venuePhoto}
                        alt={`${r.name} venue`}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-4 flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded-full ${
                            idx === 0
                              ? "bg-[#FC8019] text-white"
                              : isTop3
                                ? "bg-[#5D3FD3]/15 text-[#5D3FD3]"
                                : "bg-surface-container text-on-surface-variant"
                          }`}
                        >
                          #{idx + 1}
                        </span>
                        <span className="font-mono text-xs text-on-surface-variant tabular-nums">
                          {r.count} students
                        </span>
                      </div>
                      <h3 className="font-title text-title-md text-on-surface leading-snug">
                        {r.name}
                      </h3>
                    </div>
                  </div>

                  <div className="px-4 pb-4 flex flex-col gap-2">
                    <div className="h-2.5 w-full bg-surface-container overflow-hidden">
                      <AnimatedHorizontalBar
                        percent={barW}
                        colorClass={idx === 0 ? "bg-[#FC8019]" : isTop3 ? "bg-[#5D3FD3]" : "bg-tertiary"}
                        delay={idx * 0.05}
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] text-on-surface-variant">
                        {Math.round((r.count / survey.n) * 100)}% of campus
                      </span>
                      <Link
                        href={`/studio?prompt=${encodeURIComponent(`Treat for ${Math.round(survey.avgSquadSize)} at ${r.name}, under ₹${survey.avgSpendPerHead} each`)}`}
                        className="font-label text-[11px] font-semibold text-primary hover:underline"
                      >
                        Race in Studio →
                      </Link>
                    </div>
                  </div>
                </div>
              );
            });
          })()}
        </div>
      </section>

      <section className="rounded-3xl border border-outline-variant bg-surface-container-lowest overflow-hidden shadow-sm">
        <div className="px-gutter-lg py-gutter-md border-b border-outline-variant flex flex-wrap items-center justify-between gap-2 bg-surface-container-low/40">
          <h2 className="font-headline text-headline-md text-on-surface">
            Survey insights ({survey.n} students)
          </h2>
          <span className="font-mono text-xs text-on-surface-variant">
            Campus floor ≥ {ratingFloor}★ · Avg ₹{survey.avgSpendPerHead}/head
          </span>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 p-gutter-lg border-b border-outline-variant">
          {[
            { label: "Hostel residents", value: `${Math.round(survey.hostelShare * 100)}%`, sub: "Curfew-constrained", accent: "border-t-[#FC8019]" },
            { label: "Treats / student / mo", value: String(survey.treatsPerStudentPerMonth), sub: "Monthly campus cadence", accent: "border-t-[#5D3FD3]" },
            { label: "Avg squad size", value: String(survey.avgSquadSize), sub: "Students per treat", accent: "border-t-tertiary" },
            { label: "Dine-out share", value: `${Math.round(survey.dineOutShareBaseline * 100)}%`, sub: "Prefer table dining", accent: "border-t-[#5D3FD3]" },
            { label: "Peak window", value: `${survey.peakStartHour}:00–${survey.peakEndHour}:00`, sub: "Evening rush", accent: "border-t-[#FC8019]" },
            { label: "Decision time (no app)", value: `${survey.decisionMinutesOff}m`, sub: "~22.4m saved via SquadTreat", accent: "border-t-tertiary" },
            { label: "Avg spend / head", value: `₹${survey.avgSpendPerHead}`, sub: "Target treat budget", accent: "border-t-[#FC8019]" },
            { label: "Min rating floor", value: `${survey.avgRatingThreshold}★`, sub: "Campus quality bar", accent: "border-t-[#5D3FD3]" },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className={`border border-outline-variant border-t-2 ${kpi.accent} bg-surface-container-low/40 p-4 flex flex-col justify-between gap-1`}
            >
              <p className="font-mono text-[11px] uppercase tracking-wider text-on-surface-variant">{kpi.label}</p>
              <p className="text-2xl font-black text-on-surface tabular-nums">{kpi.value}</p>
              <p className="text-[11px] text-on-surface-variant">{kpi.sub}</p>
            </div>
          ))}
        </div>
        <div className="p-gutter-lg flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="font-mono text-xs uppercase tracking-wider text-primary">Top Cuisines Mix</h3>
            <span className="font-mono text-xs text-on-surface-variant">n = {survey.n}</span>
          </div>
          {(() => {
            const colors = ["#FC8019", "#5D3FD3", "#0F766E", "#F59E0B", "#64748B", "#94A3B8"];
            const total = topCuisines.reduce((s, c) => s + c.count, 0) || 1;
            return (
              <>
                <div className="h-4 w-full overflow-hidden flex bg-surface-container border border-outline-variant/40">
                  {topCuisines.map((c, idx) => (
                    <AnimatedHorizontalBar
                      key={c.name}
                      percent={(c.count / total) * 100}
                      color={colors[idx % colors.length]}
                      delay={idx * 0.06}
                    />
                  ))}
                </div>
                <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1">
                  {topCuisines.map((c, idx) => (
                    <span key={c.name} className="inline-flex items-center gap-2 text-xs font-mono text-on-surface">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: colors[idx % colors.length] }}
                      />
                      <span>{c.name}</span>
                      <span className="text-on-surface-variant">
                        {Math.round((c.count / survey.n) * 100)}% ({c.count})
                      </span>
                    </span>
                  ))}
                </div>
              </>
            );
          })()}
        </div>
      </section>

      <section className="rounded-3xl border border-outline-variant bg-surface-container-lowest overflow-hidden shadow-sm">
        <header className="px-gutter-lg py-gutter-md bg-primary text-on-primary flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-headline text-headline-md text-on-primary">
              Delivery Kitchens
            </h2>
            <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-on-primary/15 text-on-primary border border-on-primary/25">
              MCP · {menuResult.source}
            </span>
          </div>
          <span className="font-mono text-xs px-3 py-1 rounded-full bg-surface-container-lowest text-primary font-semibold">
            Campus floor ≥ {ratingFloor}★
          </span>
        </header>

        <div className="p-gutter-lg grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {menuResult.restaurants.map((r) => {
            const isCampusPreferred = topRestaurantSet.has(r.name.toLowerCase());
            const meetsFloor = r.rating >= ratingFloor;
            return (
              <div
                key={r.id}
                className={`rounded-2xl border bg-surface-container-low/40 overflow-hidden flex flex-col justify-between transition hover:-translate-y-0.5 hover:border-primary ${
                  isCampusPreferred ? "border-[#FC8019]/50" : "border-outline-variant"
                }`}
              >
                <div>
                  {r.imageUrl && (
                    <div className="h-36 w-full bg-surface-container overflow-hidden border-b border-outline-variant/60">
                      <img src={r.imageUrl} alt={r.name} className="w-full h-full object-cover" />
                    </div>
                  )}
                  <div className="p-5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full px-2.5 py-1 text-[10px] font-bold bg-[#FC8019]/15 text-[#FC8019]">
                          {r.channel}
                        </span>
                        {isCampusPreferred && (
                          <span className="rounded-full px-2.5 py-1 text-[10px] font-bold bg-tertiary-container text-on-tertiary-container">
                            Campus preferred
                          </span>
                        )}
                      </div>
                      <span className={`font-mono text-xs font-semibold ${meetsFloor ? "text-primary" : "text-on-surface-variant"}`}>
                        ★ {r.rating.toFixed(1)}
                      </span>
                    </div>
                    <h3 className="mt-3 text-lg font-bold text-on-surface">{r.name}</h3>
                    <p className="mt-1 text-xs text-on-surface-variant">{r.locality}</p>
                    <p className="mt-1 font-mono text-[11px] text-outline">{r.eta}</p>
                  </div>
                </div>
                <div className="px-5 pb-5 pt-3 border-t border-outline-variant/60 flex items-center justify-between">
                  <span className="text-lg font-black text-on-surface">{r.price}</span>
                  <Link
                    href={`/studio?prompt=${encodeURIComponent(`Treat for ${Math.round(survey.avgSquadSize)} from ${r.name}, under ₹${survey.avgSpendPerHead} each`)}`}
                    className="rounded-full border border-outline-variant bg-surface-container-lowest px-4 py-1.5 text-xs font-bold text-on-surface transition hover:bg-surface-container"
                  >
                    Race this →
                  </Link>
                </div>
              </div>
            );
          })}
          {menuResult.restaurants.length === 0 && !menuResult.rateLimited && (
            <p className="text-sm text-on-surface-variant">No delivery restaurants available.</p>
          )}
        </div>
      </section>

      <section className="rounded-3xl border border-outline-variant bg-surface-container-lowest overflow-hidden shadow-sm">
        <header className="px-gutter-lg py-gutter-md bg-secondary text-on-secondary flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-headline text-headline-md text-on-secondary">
              Dineout &amp; Cached Venues
            </h2>
            <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-on-secondary/15 text-on-secondary border border-on-secondary/25">
              {cachedVenues.length} Raipur venues
            </span>
          </div>
          <Link
            href="/simulator"
            className="font-mono text-xs px-3 py-1 rounded-full bg-surface-container-lowest text-secondary font-semibold hover:opacity-95"
          >
            View on 3D Map →
          </Link>
        </header>

        <div className="p-gutter-lg grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cachedVenues.map((v) => {
            const isCampusPreferred = topRestaurantSet.has(v.name.toLowerCase());
            return (
              <div
                key={v.id}
                className={`rounded-2xl border bg-surface-container-low/40 overflow-hidden flex flex-col justify-between transition hover:-translate-y-0.5 hover:border-secondary ${
                  isCampusPreferred ? "border-[#5D3FD3]/50" : "border-outline-variant"
                }`}
              >
                <div>
                  {v.imageUrl && (
                    <div className="h-36 w-full bg-surface-container overflow-hidden border-b border-outline-variant/60">
                      <img src={v.imageUrl} alt={v.name} className="w-full h-full object-cover" />
                    </div>
                  )}
                  <div className="p-5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${v.channel === "DINEOUT" ? "bg-[#5D3FD3]/15 text-[#5D3FD3]" : "bg-[#FC8019]/15 text-[#FC8019]"}`}>
                          {v.channel === "DINEOUT" ? "Dineout" : "Delivery"}
                        </span>
                        {isCampusPreferred && (
                          <span className="rounded-full px-2.5 py-1 text-[10px] font-bold bg-tertiary-container text-on-tertiary-container">
                            Campus preferred
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-xs font-semibold text-primary">★ {v.rating.toFixed(1)}</span>
                    </div>
                    <h3 className="mt-3 text-lg font-bold text-on-surface">{v.name}</h3>
                    <p className="mt-1 text-xs text-on-surface-variant">
                      {v.costForTwoInr ? `₹${v.costForTwoInr} for two (~₹${Math.round(v.costForTwoInr / 2)}/head)` : ""}
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-outline">
                      {v.source === "cached" ? "Cached MCP snapshot" : v.source}
                    </p>
                  </div>
                </div>
                <div className="px-5 pb-5 pt-3 border-t border-outline-variant/60 flex items-center justify-between">
                  <span className="text-xs font-mono text-on-surface-variant">{v.lat.toFixed(3)}, {v.lng.toFixed(3)}</span>
                  <Link
                    href={`/studio?prompt=${encodeURIComponent(`Treat for ${Math.round(survey.avgSquadSize)} at ${v.name}, under ₹${survey.avgSpendPerHead} each`)}`}
                    className="rounded-full border border-outline-variant bg-surface-container-lowest px-4 py-1.5 text-xs font-bold text-on-surface transition hover:bg-surface-container"
                  >
                    Race this →
                  </Link>
                </div>
              </div>
            );
          })}
          {cachedVenues.length === 0 && (
            <p className="text-sm text-on-surface-variant">No cached venues available.</p>
          )}
        </div>
      </section>

      <div className="text-center">
        <Link href="/studio" className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-extrabold text-on-primary transition hover:bg-primary-deep">
          Start a treat
        </Link>
      </div>
    </div>
  );
}
