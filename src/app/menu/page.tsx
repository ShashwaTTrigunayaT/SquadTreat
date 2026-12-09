import Link from "next/link";
import { getMenuRestaurants } from "@/lib/menu-data";
import { surveyAggregates, topEntries } from "@/lib/survey";
import { AnimatedVerticalBar } from "@/components/AnimatedBar";
import { MenuBrowser } from "@/components/MenuBrowser";

export default async function MenuPage() {
  const result = await getMenuRestaurants();
  const survey = surveyAggregates();
  const topCuisines = topEntries(survey.cuisineCounts, 5);
  const topRestaurantMap = new Map(
    Object.entries(survey.restaurantCounts).map(([k, v]) => [k.toLowerCase(), v]),
  );

  const sortedRestaurants = [...result.restaurants].sort((a, b) => {
    const aFav = topRestaurantMap.get(a.name.toLowerCase()) ?? 0;
    const bFav = topRestaurantMap.get(b.name.toLowerCase()) ?? 0;
    if (bFav !== aFav) return bFav - aFav;
    return b.rating - a.rating;
  });

  const cuisineColors = ["#FC8019", "#5D3FD3", "#0F766E", "#F59E0B", "#64748B"];
  const maxCuisineCount = Math.max(1, topCuisines[0]?.count ?? 1);
  const highPct = Math.round(((survey.priceSensitivityCounts["high"] ?? 0) / (survey.n || 1)) * 100);
  const medPct = Math.round((((survey.priceSensitivityCounts["medium"] ?? survey.priceSensitivityCounts["med"]) ?? 0) / (survey.n || 1)) * 100);
  const lowPct = Math.max(0, 100 - highPct - medPct);
  const walkInPct = Math.round(((survey.channelCounts["walk_in"] ?? 0) / (survey.n || 1)) * 100);
  const delPct = Math.round(((survey.channelCounts["food_delivery"] ?? 0) / (survey.n || 1)) * 100);
  const prebookedPct = Math.max(0, 100 - walkInPct - delPct);

  return (
    <div className="flex-1 w-full max-w-[1600px] mx-auto px-4 sm:px-gutter-xl py-gutter-md sm:py-gutter-lg space-y-8">
      <div className="text-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary-tint px-gutter-md py-gutter-xs font-label text-label-sm text-on-primary-tint">
          Menu &amp; Flavors · Survey Budget ₹{survey.avgSpendPerHead}/head
        </span>
        <h1 className="mt-4 text-4xl font-black text-on-surface sm:text-5xl">
          Raipur kitchens. <span className="text-primary">One squad.</span>
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-base text-on-surface-variant">
          Sorted by NIT Raipur student favorites (n={survey.n}) · Avg spend ₹{survey.avgSpendPerHead}/head · Rating floor {survey.avgRatingThreshold}★.
        </p>
      </div>

      {/* Top Survey Proof & Cuisine Demand Bar Chart */}
      <section className="rounded-3xl border border-outline-variant bg-surface-container-lowest overflow-hidden shadow-sm">
        <header className="bg-primary text-on-primary px-gutter-lg py-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm">
          <div>
            <span className="font-mono text-mono-sm text-on-primary/90 uppercase tracking-wider">
              NIT Raipur Campus Survey · n = {survey.n} students
            </span>
            <h2 className="font-headline text-headline-md text-on-primary">
              Campus Cuisine Demand &amp; Price Band
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs px-3 py-1 rounded-full bg-surface-container-lowest text-primary font-semibold">
              Avg ₹{survey.avgSpendPerHead}/head
            </span>
            <span className="font-mono text-xs px-3 py-1 rounded-full bg-on-primary/15 text-on-primary border border-on-primary/25">
              Floor ≥ {survey.avgRatingThreshold}★
            </span>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-outline-variant">
          {/* Left: Vertical Bar Chart with Gridlines & Tracks */}
          <div className="lg:col-span-8 p-gutter-lg flex flex-col gap-4">
            <div className="relative h-56 pt-6 pb-2 border-b border-outline-variant">
              {/* Background horizontal reference gridlines */}
              <div className="pointer-events-none absolute inset-x-0 top-6 bottom-2 flex flex-col justify-between">
                {[30, 20, 10, 0].map((tick) => (
                  <div key={tick} className="flex items-center gap-2 w-full">
                    <span className="font-mono text-[10px] text-outline w-7 text-right tabular-nums">
                      {tick}%
                    </span>
                    <div className="flex-1 border-t border-dashed border-outline-variant/60" />
                  </div>
                ))}
              </div>

              {/* Vertical bars */}
              <div className="relative z-10 pl-9 grid grid-cols-5 gap-3 sm:gap-6 items-end h-full">
                {topCuisines.map((c, idx) => {
                  const barH = Math.max(14, Math.round((c.count / maxCuisineCount) * 100));
                  const pct = Math.round((c.count / survey.n) * 100);
                  const color = cuisineColors[idx % cuisineColors.length];
                  return (
                    <div key={c.name} className="flex flex-col items-center justify-end h-full gap-1.5">
                      <span className="font-mono text-[11px] font-semibold text-on-surface tabular-nums bg-surface-container-lowest/90 px-1">
                        {pct}% <span className="text-on-surface-variant font-normal">({c.count})</span>
                      </span>
                      <div className="w-full max-w-[64px] flex-1 bg-surface-container/60 border border-outline-variant/40 flex items-end justify-center">
                        <AnimatedVerticalBar percent={barH} color={color} delay={idx * 0.08} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pl-9 grid grid-cols-5 gap-3 sm:gap-6 text-center">
              {topCuisines.map((c, idx) => (
                <div key={c.name} className="flex items-center justify-center gap-1.5 text-xs font-medium text-on-surface">
                  <span
                    className="w-2.5 h-2.5 shrink-0"
                    style={{ backgroundColor: cuisineColors[idx % cuisineColors.length] }}
                  />
                  <span className="truncate">{c.name}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Price Band & Campus Behavior Summary */}
          <aside className="lg:col-span-4 p-gutter-lg bg-surface-container-low/40 flex flex-col justify-between gap-5">
            <div className="flex flex-col gap-2">
              <span className="font-mono text-[11px] uppercase tracking-wider text-primary">
                Price Sensitivity (n={survey.n})
              </span>
              <div className="flex items-baseline justify-between">
                <span className="font-headline text-2xl font-black text-on-surface">
                  ₹{survey.avgSpendPerHead}
                  <span className="text-xs font-normal text-on-surface-variant"> / head avg</span>
                </span>
                <span className="font-mono text-xs text-tertiary">{highPct}% budget-first</span>
              </div>
              <div className="h-3 w-full flex overflow-hidden border border-outline-variant/50 bg-surface-container">
                <div className="h-full bg-[#FC8019]" style={{ width: `${highPct}%` }} title={`High: ${highPct}%`} />
                <div className="h-full bg-[#5D3FD3]" style={{ width: `${medPct}%` }} title={`Med: ${medPct}%`} />
                <div className="h-full bg-[#0F766E]" style={{ width: `${lowPct}%` }} title={`Low: ${lowPct}%`} />
              </div>
              <div className="flex items-center justify-between font-mono text-[11px] text-on-surface-variant">
                <span>High {highPct}%</span>
                <span>Med {medPct}%</span>
                <span>Low {lowPct}%</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-4 border-t border-outline-variant text-center">
              <div className="border border-outline-variant bg-surface-container-lowest p-2.5">
                <p className="font-mono text-base font-black text-on-surface tabular-nums">{survey.avgSquadSize}</p>
                <p className="text-[10px] text-on-surface-variant">Avg squad</p>
              </div>
              <div className="border border-outline-variant bg-surface-container-lowest p-2.5">
                <p className="font-mono text-base font-black text-on-surface tabular-nums">{survey.treatsPerStudentPerMonth}</p>
                <p className="text-[10px] text-on-surface-variant">Treats/mo</p>
              </div>
              <div className="border border-outline-variant bg-surface-container-lowest p-2.5">
                <p className="font-mono text-base font-black text-on-surface tabular-nums">{survey.maxWaitMinutes}m</p>
                <p className="text-[10px] text-on-surface-variant">Max wait</p>
              </div>
            </div>

            <div className="pt-3 border-t border-outline-variant flex items-center justify-between font-mono text-[11px] text-on-surface-variant">
              <span>Walk-in {walkInPct}%</span>
              <span>Delivery {delPct}%</span>
              <span>Prebook {prebookedPct}%</span>
            </div>
          </aside>
        </div>
      </section>

      {result.rateLimited && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-center text-sm text-amber-800">
          Swiggy is rate limiting us. Retry in {Math.ceil(result.retryAfterMs / 1000)}s.
        </div>
      )}
      {result.error && !result.rateLimited && (
        <div className="rounded-2xl border border-red-300 bg-red-50 p-4 text-center text-sm text-red-700">
          {result.error}
        </div>
      )}

      <MenuBrowser
        restaurants={sortedRestaurants}
        favCounts={Object.fromEntries(topRestaurantMap)}
        ratingFloor={survey.avgRatingThreshold}
        avgSquadSize={survey.avgSquadSize}
        avgSpendPerHead={survey.avgSpendPerHead}
      />

      <div className="text-center">
        <Link
          href="/studio"
          className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-extrabold text-on-primary transition hover:bg-primary-deep"
        >
          Start a treat
        </Link>
      </div>
    </div>
  );
}
