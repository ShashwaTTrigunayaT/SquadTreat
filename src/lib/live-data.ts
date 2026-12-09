import { callMcpTool, getRateLimitState, isReplayMode, McpRateLimitError } from "@/lib/mcp/client-manager";
import { asArray, asNumber, asRecord, asString } from "@/lib/mcp/payload-utils";
import { getRoomsCollection, getMongoDb } from "@/lib/mongo";
import { getRequestUserId } from "@/lib/user-session";
import type { TreatRoom } from "@/types/squadtreat";

interface FoodAddressCache { __squadtreatFoodAddresses?: Map<string, { addressId: string; label: string }> }
const foodAddressStore = globalThis as unknown as FoodAddressCache;
const userAddressMap = (foodAddressStore.__squadtreatFoodAddresses ??= new Map());

export interface LiveResultBase {
  rateLimited: boolean;
  retryAfterMs: number;
  error: string | null;
  source: "live" | "replay";
}

async function resolveAddress(): Promise<{ addressId: string; label: string } | null> {
  const userId = await getRequestUserId();
  if (!userId) return null;
  const cached = userAddressMap.get(userId);
  if (cached?.addressId) return cached;
  const payload = await callMcpTool("FOOD", "get_addresses", {}, { phase: "DISCOVERY" });
  const addresses = asArray(payload.addresses).map(asRecord).filter((e): e is Record<string, unknown> => e !== null);
  const matched = addresses.find((a) => {
    const line = asString(a.addressLine ?? a.address_line).toLowerCase();
    return line.includes("raipur") || line.includes("nit");
  }) ?? addresses[0];
  if (!matched) return null;
  const addressId = asString(matched.id ?? matched.addressId ?? matched.address_id);
  if (!addressId) return null;
  const resolved = { addressId, label: asString(matched.annotation ?? matched.label ?? matched.addressLine, "Saved address") };
  userAddressMap.set(userId, resolved);
  return resolved;
}

function rateLimitedResult<T>(rl: { retryAfterMs: number }, extra: T): T & LiveResultBase {
  return { ...extra, rateLimited: true, retryAfterMs: rl.retryAfterMs, error: `Swiggy is rate limiting us. Retry in ${Math.ceil(rl.retryAfterMs / 1000)}s.`, source: "live" };
}

function errResult<T>(err: unknown, extra: T): T & LiveResultBase {
  if (err instanceof McpRateLimitError) return { ...extra, rateLimited: true, retryAfterMs: err.retryAfterMs, error: err.message, source: "live" };
  const rl = getRateLimitState();
  if (rl.retryAfterMs > 0) return rateLimitedResult(rl, extra);
  return { ...extra, rateLimited: false, retryAfterMs: 0, error: err instanceof Error ? err.message : "Could not load live data.", source: "live" };
}

export interface LiveCoupon {
  code: string;
  title: string;
  subtitle: string;
  applicable: boolean;
  section: string;
}
export interface LiveOfferRestaurant {
  restaurantId: string;
  name: string;
  locality: string;
  rating: number;
  costForTwo: number;
}
export interface LiveOffersResult extends LiveResultBase {
  restaurant: LiveOfferRestaurant | null;
  coupons: LiveCoupon[];
  addressLabel: string | null;
}

export async function getLiveOffers(): Promise<LiveOffersResult> {
  const empty = { restaurant: null as LiveOfferRestaurant | null, coupons: [] as LiveCoupon[], addressLabel: null as string | null };
  if (isReplayMode()) {
    return { ...empty, rateLimited: false, retryAfterMs: 0, error: "Offers are live-only (MCP). Switch to LIVE mode to fetch real coupons.", source: "replay" };
  }
  try {
    const address = await resolveAddress();
    if (!address) return { ...empty, rateLimited: false, retryAfterMs: 0, error: "No saved Swiggy delivery address found.", source: "live" };

    // Find a top restaurant near campus to fetch coupons for.
    const searchPayload = await callMcpTool("FOOD", "search_restaurants", { addressId: address.addressId, query: "biryani" }, { phase: "DISCOVERY" });
    const top = asArray(searchPayload.restaurants).map(asRecord).filter((e): e is Record<string, unknown> => e !== null)[0];
    if (!top) return { ...empty, addressLabel: address.label, rateLimited: false, retryAfterMs: 0, error: "No restaurants found near campus.", source: "live" };

    const restaurant: LiveOfferRestaurant = {
      restaurantId: asString(top.id ?? top.restaurant_id),
      name: asString(top.name, "Restaurant"),
      locality: asString(top.areaName ?? top.locality, "Raipur"),
      rating: asNumber(top.avgRating ?? top.rating, 4),
      costForTwo: asNumber(top.costForTwo ?? top.cost_for_two, 0),
    };

    const couponsPayload = await callMcpTool("FOOD", "fetch_food_coupons", { restaurantId: restaurant.restaurantId, addressId: address.addressId }, { phase: "DISCOVERY" });
    const sections = asArray(couponsPayload.coupon_sections);
    const coupons: LiveCoupon[] = [];
    for (const sec of sections) {
      const s = asRecord(sec);
      if (!s) continue;
      const sectionTitle = asString(s.title, "Offers");
      for (const c of asArray(s.coupons)) {
        const cr = asRecord(c);
        if (!cr) continue;
        coupons.push({
          code: asString(cr.title ?? cr.code, "OFFER"),
          title: asString(cr.title ?? cr.code, "Offer"),
          subtitle: asString(cr.subtitle ?? cr.description, ""),
          applicable: cr.applicable === true,
          section: sectionTitle,
        });
      }
    }
    return { restaurant, coupons, addressLabel: address.label, rateLimited: false, retryAfterMs: 0, error: null, source: "live" };
  } catch (err) {
    return errResult(err, empty);
  }
}

export interface LiveFoodOrder {
  orderId: string;
  restaurantName: string;
  areaName: string;
  orderTotal: string;
  orderStatus: string;
  deliveryStatus: string;
  orderedItems: string;
  orderedTime: string;
  isActive: boolean;
}
export interface LiveOrdersResult extends LiveResultBase {
  foodOrders: LiveFoodOrder[];
  rooms: TreatRoom[];
}

export async function getLiveOrders(): Promise<LiveOrdersResult> {
  const empty = { foodOrders: [] as LiveFoodOrder[], rooms: [] as TreatRoom[] };
  // Always load rooms from Mongo (real data) regardless of replay mode.
  let rooms: TreatRoom[] = [];
  try {
    const col = await getRoomsCollection();
    const docs = await col.find({}, { sort: { updatedAt: -1 }, limit: 10 }).toArray();
    rooms = docs.map((d) => d as unknown as TreatRoom);
  } catch {
    // ignore mongo read failure; show orders only
  }

  if (isReplayMode()) {
    return { foodOrders: [], rooms, rateLimited: false, retryAfterMs: 0, error: "Food order history is live-only (MCP). Switch to LIVE mode to fetch real orders.", source: "replay" };
  }
  try {
    const address = await resolveAddress();
    if (!address) return { foodOrders: [], rooms, rateLimited: false, retryAfterMs: 0, error: "No saved Swiggy delivery address found.", source: "live" };

    const payload = await callMcpTool("FOOD", "get_food_orders", { addressId: address.addressId }, { phase: "DISCOVERY" });
    const orders = asArray(payload.orders).map(asRecord).filter((e): e is Record<string, unknown> => e !== null);
    const foodOrders: LiveFoodOrder[] = orders.map((o) => ({
      orderId: asString(o.orderId),
      restaurantName: asString(o.restaurantName, "Restaurant"),
      areaName: asString(o.restaurantAreaName ?? o.areaName, ""),
      orderTotal: asString(o.orderTotal, ""),
      orderStatus: asString(o.orderStatus, ""),
      deliveryStatus: asString(o.orderDeliveryStatus, ""),
      orderedItems: asString(o.orderedItems, ""),
      orderedTime: asString(o.orderedTime, ""),
      isActive: o.isActiveOrder === true,
    }));
    return { foodOrders, rooms, rateLimited: false, retryAfterMs: 0, error: null, source: "live" };
  } catch (err) {
    const base = errResult(err, { foodOrders: [] as LiveFoodOrder[] });
    return { ...base, rooms };
  }
}


export async function getLatestRoom(): Promise<TreatRoom | null> {
  try {
    const col = await getRoomsCollection();
    const docs = await col.find({}).sort({ updatedAt: -1 }).limit(1).toArray();
    return docs.length ? (docs[0] as unknown as TreatRoom) : null;
  } catch {
    return null;
  }
}



export interface PartnerSlot {
  time: string;
  state: "offpeak" | "quiet" | "peak" | "booking";
  label: string;
  fill: string;
}

export interface PartnerBookingRow {
  party: string;
  slot: string;
  channel: "Dineout";
  diet: string;
  status: "Confirmed" | "Pending";
}

export interface PartnerSnapshot {
  restaurantName: string;
  source: "live" | "cache" | "mock";
  fetchedAt: string;
  slots: PartnerSlot[];
  bookings: PartnerBookingRow[];
  note?: string;
}

function asArr(v: unknown): unknown[] { return Array.isArray(v) ? v : []; }
function asRec(v: unknown): Record<string, unknown> { return v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {}; }
function asStr(v: unknown): string | null { return typeof v === "string" && v.trim() ? v.trim() : null; }
function asNum(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim()) { const n = Number(v); return Number.isFinite(n) ? n : null; }
  return null;
}

function slotLabel(minute: number): string {
  const h24 = Math.floor(minute / 60);
  const m = minute % 60;
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

function classifySlot(minute: number): "offpeak" | "quiet" | "peak" {
  // simple heuristic: 18:00-21:00 peak, 17:00/21:30 quieter/offpeak edges
  if (minute >= 18 * 60 && minute <= 21 * 60) return "peak";
  if (minute >= 17 * 60 && minute < 18 * 60) return "offpeak";
  return "offpeak";
}

async function getPartnerCollection() {
  const db = await getMongoDb();
  return db.collection("partner_snapshots");
}

export async function getPartnerSnapshot(opts?: { forceRefresh?: boolean }): Promise<PartnerSnapshot> {
  console.log("[partner] getPartnerSnapshot called, forceRefresh=", opts?.forceRefresh);
  const col = await getPartnerCollection();
  const key = "default";
  const cached = await col.findOne({ key }) as (PartnerSnapshot & { key: string }) | null;
  const freshEnough = cached?.fetchedAt && (Date.now() - new Date(cached.fetchedAt).getTime() < 6 * 60 * 60 * 1000);
  if (cached && (freshEnough || opts?.forceRefresh === false) && !opts?.forceRefresh) {
    return { ...cached, source: "cache" };
  }
  if (opts?.forceRefresh === false && cached) return { ...cached, source: "cache" };

  // Try one live fetch (search + first restaurant slots). On failure, return cache/mock.
  try {
    const search = await callMcpTool(
      "DINEOUT",
      "search_restaurants_dineout",
      {
        query: "biryani",
        latitude: 21.2497,
        longitude: 81.6069,
        limit: 10,
      },
      { phase: "DISCOVERY" }
    );
    const restaurants = asArr(search.restaurants);
    const sorted = restaurants.map(asRec).filter((e): e is Record<string, unknown> => e !== null).sort((a,b)=>(asNumber(b.rating) ?? 0)-(asNumber(a.rating) ?? 0));
    const first = sorted[0] ?? {};
    const restId = asStr(first.id) ?? asStr(first.restaurant_id) ?? asStr(first.rid) ?? asStr(first.restaurantId);
    const restName = asStr(first.name) ?? asStr(first.restaurant_name) ?? "Restaurant";
    if (!restId) throw new Error("No dineout restaurant id");

    const slotsPayload = await callMcpTool(
      "DINEOUT",
      "get_available_slots",
      {
        restaurantId: restId,
        date: new Date().toISOString().slice(0, 10),
        latitude: 21.2497,
        longitude: 81.6069,
      },
      { phase: "DISCOVERY" }
    );
    // Some MCPs return slots under _meta.slots, slots, or dateSlots; handle flexibly.
    const metaRec = asRec(slotsPayload._meta);
    const rawSlots = asArr(metaRec.slots).length ? asArr(metaRec.slots)
      : asArr(slotsPayload.slots).length ? asArr(slotsPayload.slots)
      : asArr(asRec(asArr(slotsPayload.dateSlots)[0]).slots);
    const parsed: { minute: number; label: string }[] = [];
    for (const s of rawSlots) {
      const r = asRec(s);
      const timeStr = asStr(r.time) ?? asStr(r.slotTime) ?? asStr(r.startTime) ?? asStr(r.displayTime);
      let minute: number | null = null;
      if (timeStr) {
        const m = timeStr.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
        if (m) {
          let hh = Number(m[1]);
          const mm = Number(m[2]);
          const ap = (m[3] || "").toUpperCase();
          if (ap === "PM" && hh < 12) hh += 12;
          if (ap === "AM" && hh === 12) hh = 0;
          minute = hh * 60 + mm;
        }
      }
      if (minute == null) {
        const n = asNum(r.timeInMinutes) ?? asNum(r.minute) ?? asNum(r.slotMinute);
        if (n != null) minute = n;
      }
      if (minute != null) parsed.push({ minute, label: timeStr ?? slotLabel(minute) });
    }
    // unique by minute, sort
    const seen = new Set<number>();
    const uniq = parsed.filter((p) => (seen.has(p.minute) ? false : (seen.add(p.minute), true))).sort((a,b)=>a.minute-b.minute).slice(0, 10);
    const slots: PartnerSlot[] = uniq.map((p) => {
      const state = classifySlot(p.minute);
      return { time: slotLabel(p.minute), state, label: state === "peak" ? "Peak" : "Open", fill: state === "peak" ? "100%" : "75%" };
    });

    // Bookings from executed rooms in Mongo (real stored executions) — safe, no live booking call
    const roomsCol = await getRoomsCollection();
    const execRooms = await roomsCol.find({ "execution.bookingRef": { $exists: true } } as never).sort({ updatedAt: -1 }).limit(6).toArray();
    const bookings: PartnerBookingRow[] = execRooms.map((d) => {
      const r = d as unknown as { brief?: { headcount?: number; vegCount?: number; nonVegCount?: number; timeLabel?: string }; execution?: { status?: string; optionLabel?: string } };
      const head = r.brief?.headcount ?? 0;
      const veg = r.brief?.vegCount ?? 0;
      const nonVeg = r.brief?.nonVegCount ?? Math.max(0, head - veg);
      return {
        party: `${head || "?"} guests`,
        slot: r.brief?.timeLabel ?? "—",
        channel: "Dineout" as const,
        diet: head ? `${veg} veg · ${nonVeg} non-veg` : "—",
        status: r.execution?.status === "CONFIRMED" ? "Confirmed" as const : "Pending" as const,
      };
    });

    const snapshot: PartnerSnapshot = {
      restaurantName: restName,
      source: "live",
      fetchedAt: new Date().toISOString(),
      slots: slots.length ? slots : (cached?.slots ?? []),
      bookings,
      note: slots.length ? undefined : "No slots parsed from live response; showing cached/empty.",
    };
    await col.updateOne({ key } as never, { $set: { key, ...snapshot } } as never, { upsert: true });
    return snapshot;
  } catch (err) {
    if (cached) return { ...cached, source: "cache", note: err instanceof McpRateLimitError ? err.message : (cached.note ?? "Using cached snapshot") };
    return {
      restaurantName: "Biryani By Kilo",
      source: "mock",
      fetchedAt: new Date().toISOString(),
      slots: [
        { time: "5:00 PM", state: "offpeak", fill: "75%", label: "3/4 tbl" },
        { time: "5:30 PM", state: "offpeak", fill: "100%", label: "4/4 tbl" },
        { time: "7:00 PM", state: "peak", fill: "100%", label: "Peak" },
        { time: "7:30 PM", state: "booking", fill: "100%", label: "DT-1001" },
        { time: "9:00 PM", state: "quiet", fill: "50%", label: "2/4 tbl" },
      ],
      bookings: [],
      note: err instanceof McpRateLimitError ? err.message : "No live slot data (no cache yet).",
    };
  }
}

export async function getRoomStats(): Promise<{ roomCount: number; avgPartySize: number; verifiedTotal: number }> {
  try {
    const col = await getRoomsCollection();
    const docs = await col.find({}).toArray();
    const roomCount = docs.length;
    const avgPartySize = roomCount
      ? docs.reduce((s, d) => s + ((d as { members?: unknown[] }).members?.length ?? 0), 0) / roomCount
      : 6.5;
    const verifiedTotal = docs.reduce(
      (s, d) =>
        s + (((d as { members?: { isStudentRewardsVerified?: boolean }[] }).members ?? []).filter((m) => m.isStudentRewardsVerified).length),
      0,
    );
    return { roomCount, avgPartySize: Math.round(avgPartySize * 10) / 10, verifiedTotal };
  } catch {
    return { roomCount: 0, avgPartySize: 6.5, verifiedTotal: 0 };
  }
}
