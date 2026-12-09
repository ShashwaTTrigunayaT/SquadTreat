import { getLiveOffers } from "@/lib/live-data";
import { surveyAggregates, topEntries } from "@/lib/survey";

export default async function OffersPage() {
  const result = await getLiveOffers();
  const survey = surveyAggregates();
  const topCuisines = topEntries(survey.cuisineCounts, 4);
  const highSens = survey.priceSensitivityCounts["high"] ?? 0;
  const medSens = (survey.priceSensitivityCounts["medium"] ?? survey.priceSensitivityCounts["med"]) ?? 0;
  const lowSens = survey.priceSensitivityCounts["low"] ?? 0;
  const highPct = Math.round((highSens / (survey.n || 1)) * 100);

  return (
    <main className="flex-1 max-w-[1600px] w-full mx-auto px-2 sm:px-gutter-xl py-gutter-md sm:py-gutter-lg flex flex-col gap-gutter-lg">
      <section className="flex flex-wrap items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-mono text-mono-sm text-primary">OFFERS · SWIGGY MCP STACK</span>
          <h1 className="font-headline text-headline-lg text-on-surface text-balance">
            Live delivery coupons near campus
          </h1>
          <p className="font-body text-body-sm text-on-surface-variant text-pretty max-w-prose">
            Coupons fetched live from Swiggy Food MCP. {highPct}% of surveyed NIT Raipur students (n={survey.n}) are high price-sensitivity under ₹{survey.avgSpendPerHead}/head.
          </p>
        </div>
        <span className="font-mono text-mono-sm px-gutter-md py-gutter-xs rounded-full bg-secondary-container text-on-secondary-container">
          fetch_food_coupons
        </span>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
        <div className="border border-outline-variant border-t-2 border-t-[#FC8019] bg-surface-container-lowest p-gutter-md flex flex-col gap-1 shadow-sm">
          <span className="font-mono text-mono-sm text-primary">HIGH PRICE SENSITIVITY</span>
          <span className="font-headline text-headline-md text-on-surface">{highPct}% ({highSens}/{survey.n})</span>
          <span className="font-body text-body-sm text-on-surface-variant">Prioritize flat-off &amp; Student Rewards stack</span>
        </div>
        <div className="border border-outline-variant border-t-2 border-t-[#5D3FD3] bg-surface-container-lowest p-gutter-md flex flex-col gap-1 shadow-sm">
          <span className="font-mono text-mono-sm text-secondary">MED / LOW SENSITIVITY</span>
          <span className="font-headline text-headline-md text-on-surface">{medSens} med · {lowSens} low</span>
          <span className="font-body text-body-sm text-on-surface-variant">Open to Dineout vibe &amp; combo deals</span>
        </div>
        <div className="border border-outline-variant border-t-2 border-t-tertiary bg-surface-container-lowest p-gutter-md flex flex-col gap-1 shadow-sm">
          <span className="font-mono text-mono-sm text-tertiary">TOP REQUESTED CUISINES</span>
          <span className="font-headline text-headline-md text-on-surface">{topCuisines.slice(0, 2).map((c) => c.name).join(" · ")}</span>
          <span className="font-body text-body-sm text-on-surface-variant">Also: {topCuisines.slice(2).map((c) => c.name).join(", ")}</span>
        </div>
      </section>

      {result.rateLimited && (
        <div className="rounded-md border border-error-container bg-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-on-error-container">
          Swiggy is rate limiting us. Retry in {Math.ceil(result.retryAfterMs / 1000)}s.
        </div>
      )}
      {result.error && !result.rateLimited && (
        <div className="rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-sm text-on-surface-variant">
          {result.error}
        </div>
      )}

      {result.restaurant && (
        <section className="bg-surface-container-lowest rounded-lg border border-outline-variant px-3 sm:px-gutter-lg py-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-on-surface-variant">Kitchen</span>
              <span className="font-headline text-headline-md text-on-surface">{result.restaurant.name}</span>
              <span className="font-body text-body-sm text-on-surface-variant">
                {result.restaurant.locality} · ★ {result.restaurant.rating.toFixed(1)}
                {result.restaurant.costForTwo ? ` · ₹${Math.round(result.restaurant.costForTwo / 2)}/head` : ""}
              </span>
            </div>
            {result.addressLabel && (
              <span className="font-mono text-mono-sm px-gutter-sm py-gutter-xs rounded-full bg-primary-tint text-on-primary-tint">
                {result.addressLabel}
              </span>
            )}
          </div>
        </section>
      )}

      <section className="bg-surface-container-lowest border border-outline-variant shadow-sm overflow-hidden flex flex-col">
        <header className="px-3 sm:px-gutter-lg py-gutter-md bg-primary text-on-primary flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-headline text-headline-md text-on-primary">Available coupons</h2>
          <span className="font-mono text-mono-sm px-gutter-sm py-gutter-xs bg-surface-container-lowest text-primary font-semibold">
            {result.coupons.length} tokens
          </span>
        </header>
        {result.coupons.length === 0 ? (
          <div className="px-gutter-lg py-gutter-lg font-body text-body-sm text-on-surface-variant">
            No coupons returned for this kitchen right now.
          </div>
        ) : (
          <div className="p-3 sm:p-gutter-lg grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {result.coupons.map((c, idx) => {
              const stubThemes = [
                { stubBg: "bg-[#FC8019]", stubText: "text-white", border: "border-[#FC8019]/40", bodyBg: "bg-[#FFFBF5]" },
                { stubBg: "bg-[#5D3FD3]", stubText: "text-white", border: "border-[#5D3FD3]/40", bodyBg: "bg-[#FAF8FF]" },
                { stubBg: "bg-[#0F766E]", stubText: "text-white", border: "border-[#0F766E]/40", bodyBg: "bg-[#F5FDFB]" },
              ];
              const t = c.applicable
                ? stubThemes[idx % stubThemes.length]
                : { stubBg: "bg-slate-600", stubText: "text-white", border: "border-outline-variant", bodyBg: "bg-slate-50/80" };

              return (
                <article
                  key={c.code + c.title}
                  className={`relative border ${t.border} ${t.bodyBg} flex flex-col justify-between shadow-sm transition hover:-translate-y-0.5 ${
                    c.applicable ? "" : "opacity-75"
                  }`}
                >
                  {/* Top Ticket Stub */}
                  <div className={`${t.stubBg} ${t.stubText} px-3.5 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-2`}>
                    <div className="flex flex-col">
                      <span className="font-mono text-[9px] uppercase tracking-[0.2em] opacity-80">
                        SWIGGY VOUCHER
                      </span>
                      <span className="font-mono text-base font-black tracking-widest">
                        {c.code}
                      </span>
                    </div>
                    <span
                      className={`font-mono text-[10px] px-2 py-0.5 border ${
                        c.applicable
                          ? "bg-white/20 border-white/40 text-white font-semibold"
                          : "bg-black/20 border-white/20 text-white/80"
                      }`}
                    >
                      {c.applicable ? "VALID ✓" : "LOCKED"}
                    </span>
                  </div>

                  {/* Perforated Tear Line with Side Ticket Notches */}
                  <div className="relative flex items-center">
                    <span
                      aria-hidden="true"
                      className="w-3.5 h-7 -ml-[1px] bg-surface-container-lowest border-y border-r border-outline-variant rounded-r-full shrink-0"
                    />
                    <div className="flex-1 border-t-2 border-dashed border-outline-variant/80 mx-1" />
                    <span
                      aria-hidden="true"
                      className="w-3.5 h-7 -mr-[1px] bg-surface-container-lowest border-y border-l border-outline-variant rounded-l-full shrink-0"
                    />
                  </div>

                  {/* Ticket Body */}
                  <div className="px-5 pt-2 pb-4 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <h3 className="font-title text-title-md text-on-surface leading-snug">
                        {c.title}
                      </h3>
                      {c.subtitle && (
                        <p className="mt-1 font-body text-body-sm text-on-surface-variant">
                          {c.subtitle}
                        </p>
                      )}
                    </div>

                    {/* Bottom Barcode + Section Footer */}
                    <div className="pt-3 border-t border-outline-variant/50 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          aria-hidden="true"
                          className="h-4 w-10 shrink-0 opacity-45"
                          style={{
                            backgroundImage:
                              "repeating-linear-gradient(90deg, #0f172a 0px, #0f172a 2px, transparent 2px, transparent 4px, #0f172a 4px, #0f172a 5px, transparent 5px, transparent 8px)",
                          }}
                        />
                        <span className="font-mono text-[10px] text-outline uppercase truncate">
                          {c.section}
                        </span>
                      </div>
                      {c.applicable && (
                        <span className="font-mono text-[10px] px-2 py-0.5 bg-primary-tint text-on-primary-tint shrink-0">
                          Campus favorite
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <p className="font-body text-body-sm text-on-surface-variant">
        Source: {result.source === "live" ? "Live Swiggy MCP" : "Cached fallback"}
      </p>
    </main>
  );
}
