import Link from "next/link";
import { getLiveOrders } from "@/lib/live-data";
import { surveyAggregates } from "@/lib/survey";
import { pickVenuePhoto } from "@/lib/photo-catalog";

export default async function OrdersPage() {
  const result = await getLiveOrders();
  const survey = surveyAggregates();
  const maxWaitSla = survey.maxWaitMinutes;
  const usedOrderPhotos = new Set<string>();

  return (
    <main className="flex-1 max-w-[1600px] w-full mx-auto px-2 sm:px-gutter-xl py-gutter-md sm:py-gutter-lg flex flex-col gap-gutter-lg">
      <section className="flex flex-wrap items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-mono text-mono-sm text-primary">ORDERS · TREAT HISTORY</span>
          <h1 className="font-headline text-headline-lg text-on-surface text-balance">
            Active treat rooms &amp; food orders
          </h1>
          <p className="font-body text-body-sm text-on-surface-variant text-pretty max-w-prose">
            Live food order history from Swiggy Food MCP (cached in MongoDB) plus campus treat rooms persisted in MongoDB.
          </p>
        </div>
        <span className="font-mono text-mono-sm px-gutter-md py-gutter-xs rounded-full bg-surface-container-lowest border border-outline-variant text-on-surface-variant">
          squadtreat@upi
        </span>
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

      {/* Campus Treat Rooms */}
      <section className="bg-surface-container-lowest rounded-3xl border border-outline-variant shadow-sm overflow-hidden flex flex-col">
        <header className="px-gutter-lg py-gutter-md bg-primary text-on-primary flex items-center justify-between">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-wider text-on-primary/85">
              MongoDB Rooms
            </span>
            <h2 className="font-headline text-headline-md text-on-primary">Campus treat rooms</h2>
          </div>
          <span className="font-mono text-mono-sm px-gutter-sm py-gutter-xs rounded-full bg-surface-container-lowest text-primary font-semibold">
            {result.rooms.length} rooms
          </span>
        </header>

        {result.rooms.length === 0 ? (
          <div className="px-gutter-lg py-gutter-lg font-body text-body-sm text-on-surface-variant">
            No treat rooms yet. Start one in Studio.
          </div>
        ) : (
          <div className="p-gutter-lg grid grid-cols-1 md:grid-cols-2 gap-4">
            {result.rooms.map((room) => {
              const bestOption = room.options?.slice().sort((a, b) => a.avgPerHeadInr - b.avgPerHeadInr)[0];
              const verified = room.members?.filter((m) => m.isStudentRewardsVerified).length ?? 0;
              const totalMembers = room.members?.length ?? room.brief?.totalGuests ?? 0;
              const photoName = bestOption?.restaurantName ?? room.brief?.vibe ?? "Treat";
              const statusTone =
                room.status === "EXECUTED"
                  ? "bg-tertiary-container text-on-tertiary-container"
                  : room.status === "VOTING"
                    ? "bg-[#5D3FD3]/15 text-[#5D3FD3]"
                    : "bg-[#FC8019]/15 text-[#FC8019]";

              return (
                <article
                  key={room.id}
                  className="rounded-2xl border border-outline-variant bg-surface-container-low/40 overflow-hidden flex flex-col justify-between transition hover:-translate-y-0.5 hover:border-primary"
                >
                  <div className="relative flex gap-4 p-4">
                    <img
                      src={pickVenuePhoto(photoName, usedOrderPhotos)}
                      alt=""
                      aria-hidden="true"
                      className="sm:hidden absolute inset-0 w-full h-full object-cover"
                    />
                    <div
                      aria-hidden="true"
                      className="sm:hidden absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/65 to-slate-950/45"
                    />
                    <img
                      src={pickVenuePhoto(photoName, usedOrderPhotos)}
                      alt={photoName}
                      className="hidden sm:block w-24 h-24 shrink-0 rounded-xl object-cover border border-outline-variant bg-surface-container"
                    />
                    <div className="relative z-10 min-w-0 flex-1 flex flex-col justify-between gap-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-primary text-on-primary">
                          {room.id}
                        </span>
                        <span className={`font-mono text-[11px] px-2 py-0.5 rounded-full font-semibold ${statusTone}`}>
                          {room.status}
                        </span>
                      </div>

                      <div>
                        <h3 className="font-title text-title-md text-white sm:text-on-surface truncate">
                          {room.brief?.occasion ?? "Campus"} · {bestOption?.restaurantName ?? room.brief?.vibe ?? "Treat"}
                        </h3>
                        <p className="font-body text-xs text-slate-200 sm:text-on-surface-variant truncate">
                          {room.brief?.campusAnchor ?? "NIT Raipur"} · {room.brief?.totalGuests ?? 0} guests · {verified}/{totalMembers} verified
                        </p>
                      </div>

                      {bestOption && (
                        <p className="font-mono text-xs text-emerald-300 sm:text-tertiary">
                          Best: ₹{bestOption.avgPerHeadInr}/head · {bestOption.channel === "DINEOUT" ? "Dineout" : "Delivery"}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="px-4 py-2.5 border-t border-outline-variant/60 bg-surface-container-lowest flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono text-[11px] text-on-surface-variant">
                      {new Date(room.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                    </span>
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/treat/${room.id}/vote`}
                        className="rounded-full border border-outline-variant px-3 py-1 font-label text-on-surface hover:bg-surface-container transition"
                      >
                        Squad
                      </Link>
                      <Link
                        href={`/treat/${room.id}`}
                        className="rounded-full bg-primary text-on-primary px-3.5 py-1 font-label font-semibold hover:opacity-95 transition"
                      >
                        Open →
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Food Order History */}
      <section className="bg-surface-container-lowest rounded-3xl border border-outline-variant shadow-sm overflow-hidden flex flex-col">
        <header className="px-gutter-lg py-gutter-md bg-secondary text-on-secondary flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-wider text-on-secondary/85">
              Swiggy Food MCP
            </span>
            <h2 className="font-headline text-headline-md text-on-secondary">Food order history</h2>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-mono-sm px-gutter-sm py-gutter-xs rounded-full bg-tertiary-container text-on-tertiary-container">
              Campus delivery SLA ≤ {maxWaitSla}m (survey)
            </span>
            <span className="font-mono text-mono-sm px-gutter-sm py-gutter-xs rounded-full bg-surface-container-lowest text-secondary font-semibold">
              {result.foodOrders.length} orders
            </span>
          </div>
        </header>

        {result.foodOrders.length === 0 ? (
          <div className="px-gutter-lg py-gutter-lg font-body text-body-sm text-on-surface-variant">
            {result.source === "live" ? "No food orders returned." : "Food order history is live-only (MCP)."}
          </div>
        ) : (
          <div className="p-gutter-lg grid grid-cols-1 md:grid-cols-2 gap-4">
            {result.foodOrders.map((o) => (
              <article
                key={o.orderId}
                className="rounded-2xl border border-outline-variant bg-surface-container-low/40 overflow-hidden flex flex-col justify-between transition hover:-translate-y-0.5 hover:border-secondary"
              >
                <div className="relative flex gap-4 p-4">
                  <img
                    src={pickVenuePhoto(o.restaurantName, usedOrderPhotos)}
                    alt=""
                    aria-hidden="true"
                    className="sm:hidden absolute inset-0 w-full h-full object-cover"
                  />
                  <div
                    aria-hidden="true"
                    className="sm:hidden absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/65 to-slate-950/45"
                  />
                  <img
                    src={pickVenuePhoto(o.restaurantName, usedOrderPhotos)}
                    alt={o.restaurantName}
                    className="hidden sm:block w-24 h-24 shrink-0 rounded-xl object-cover border border-outline-variant bg-surface-container"
                  />
                  <div className="relative z-10 min-w-0 flex-1 flex flex-col justify-between gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container">
                        #{o.orderId}
                      </span>
                      <span
                        className={`font-mono text-[11px] px-2 py-0.5 rounded-full ${
                          o.isActive
                            ? "bg-tertiary-container text-on-tertiary-container font-semibold"
                            : "bg-surface-container text-on-surface-variant"
                        }`}
                      >
                        {o.orderStatus || o.deliveryStatus}
                      </span>
                    </div>
                    <div>
                      <h3 className="font-title text-title-md text-on-surface truncate">
                        {o.restaurantName}
                      </h3>
                      <p className="font-body text-xs text-on-surface-variant line-clamp-2">
                        {o.orderedItems}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="px-4 py-2.5 border-t border-outline-variant/60 bg-surface-container-lowest flex items-center justify-between text-xs">
                  <span className="font-mono text-[11px] text-on-surface-variant truncate">
                    {o.orderedTime}{o.areaName ? ` · ${o.areaName}` : ""}
                  </span>
                  <span className="font-mono text-sm font-bold text-on-surface tabular-nums shrink-0">
                    {o.orderTotal}
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <p className="font-body text-body-sm text-on-surface-variant">
        Source: {result.source === "live" ? "Live Swiggy MCP + MongoDB" : "Cached / MongoDB"}
      </p>
    </main>
  );
}
