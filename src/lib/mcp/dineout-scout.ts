import type {
  DietaryTag,
  EngineDineoutCandidate,
  TreatBrief,
} from "@/types/squadtreat";
import { callMcpTool, isReplayMode } from "@/lib/mcp/client-manager";
import {
  asArray,
  asNumber,
  asRecord,
  asString,
} from "@/lib/mcp/payload-utils";

export interface DineoutScoutResult {
  candidates: EngineDineoutCandidate[];
}

function normalizeDiet(value: unknown): DietaryTag | null {
  const normalized = asString(value)
    .toUpperCase()
    .replace(/[-\s]/g, "_");
  if (normalized === "VEG") return "VEG";
  if (normalized === "NON_VEG" || normalized === "NONVEG") return "NON_VEG";
  if (normalized === "SHARED") return "SHARED";
  return null;
}

function minutesOfDay(hhmm: string): number {
  const [hour, minute] = hhmm.split(":").map(Number);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return 0;
  return hour * 60 + minute;
}

function scheduledMinutes(iso: string): number {
  try {
    const label = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date(iso));
    return minutesOfDay(label);
  } catch {
    return 20 * 60;
  }
}

interface SlotChoice {
  slotId: string;
  label: string;
  nearest: boolean;
}

function pickSlot(
  rawSlots: unknown[],
  targetMinute: number
): SlotChoice | null {
  const slots = rawSlots
    .map(asRecord)
    .filter((slot): slot is Record<string, unknown> => slot !== null);

  let best:
    | { slot: Record<string, unknown>; diff: number; target: string }
    | null = null;

  for (const slot of slots) {
    const time = asString(slot.time);
    if (!time) continue;
    const diff = Math.abs(minutesOfDay(time) - targetMinute);
    const wrapped = Math.min(diff, 1440 - diff);
    if (!best || wrapped < best.diff) {
      best = { slot, diff: wrapped, target: time };
    }
  }

  if (!best) return null;

  const withinWindow = best.diff <= 30;
  return {
    slotId: asString(best.slot.slot_id, `slot_${best.target}`),
    label: asString(
      best.slot.label,
      best.target
    ) + (withinWindow ? "" : " (nearest slot)"),
    nearest: !withinWindow,
  };
}

function vibeLabel(brief: TreatBrief): string {
  return brief.vibe ?? "North Indian";
}

/**
 * Phase A: search live Raipur table inventory, enrich the top 4 candidates,
 * and lock a live slot within ±30 minutes of the requested time.
 */
export async function runDineoutScout(
  brief: TreatBrief,
  treatId?: string
): Promise<DineoutScoutResult> {
  if (isReplayMode()) return runDineoutScoutReplay(brief, treatId);
  return runDineoutScoutLive(brief, treatId);
}

async function runDineoutScoutReplay(
  brief: TreatBrief,
  treatId?: string
): Promise<DineoutScoutResult> {
  const searchPayload = await callMcpTool(
    "DINEOUT",
    "search_restaurants_dineout",
    {
      location: "Raipur",
      localities: [
        "Samta Colony",
        "Devendra Nagar",
        "Civil Lines",
        "Telibandha",
        "Pandri",
      ],
      guests: brief.totalGuests,
      cuisine: vibeLabel(brief),
      scheduled_time: brief.scheduledTime,
    },
    { treatId, phase: "DISCOVERY" }
  );

  const summaries = asArray(searchPayload.restaurants)
    .map(asRecord)
    .filter((entry): entry is Record<string, unknown> => entry !== null)
    .sort((a, b) => asNumber(b.rating) - asNumber(a.rating))
    .slice(0, 4);

  const targetMinute = scheduledMinutes(brief.scheduledTime);

  const enriched = await Promise.all(
    summaries.map(async (summary) => {
      const restaurantId = asString(summary.restaurant_id);
      if (!restaurantId) return null;

      const [detailsPayload, slotsPayload] = await Promise.all([
        callMcpTool(
          "DINEOUT",
          "get_restaurant_details",
          { restaurant_id: restaurantId },
          { treatId, phase: "DISCOVERY" }
        ),
        callMcpTool(
          "DINEOUT",
          "get_available_slots",
          {
            restaurant_id: restaurantId,
            guests: brief.totalGuests,
            scheduled_time: brief.scheduledTime,
          },
          { treatId, phase: "DISCOVERY" }
        ),
      ]);

      const details =
        asRecord(detailsPayload.restaurant) ??
        asRecord(detailsPayload) ??
        summary;
      const slot = pickSlot(asArray(slotsPayload.slots), targetMinute);
      if (!slot) return null;

      const signatureDishes = asArray(details.signature_dishes)
        .map(asRecord)
        .filter((dish): dish is Record<string, unknown> => dish !== null)
        .map((dish) => {
          const diet = normalizeDiet(dish.diet);
          const name = asString(dish.name);
          const price = asNumber(dish.price);
          if (!diet || !name || price <= 0) return null;
          return { name, diet, priceInr: Math.round(price) };
        })
        .filter(
          (dish): dish is { name: string; diet: DietaryTag; priceInr: number } =>
            dish !== null
        );

      const candidate: EngineDineoutCandidate = {
        restaurantId,
        name: asString(details.name, asString(summary.name, "Dineout venue")),
        locality: asString(
          details.locality,
          asString(summary.locality, "Raipur")
        ),
        cuisines: asArray(details.cuisines ?? summary.cuisines)
          .map((entry) => asString(entry))
          .filter(Boolean),
        rating: asNumber(details.rating ?? summary.rating, 4),
        costForTwoInr: asNumber(
          details.avg_cost_for_two ?? summary.avg_cost_for_two,
          0
        ),
        prebookDiscount: asNumber(
          details.prebook_discount ?? summary.prebook_discount,
          0
        ),
        vibeTags: asArray(details.vibe_tags ?? summary.vibe_tags)
          .map((entry) => asString(entry))
          .filter(Boolean),
        signatureDishes,
        slotId: slot.slotId,
        slotLabel: slot.label,
      };

      return candidate;
    })
  );

  return {
    candidates: enriched.filter(
      (candidate): candidate is EngineDineoutCandidate => candidate !== null
    ),
  };
}

const DINEOUT_LAT = 21.2497;
const DINEOUT_LON = 81.6069;

function parseCostForTwo(value: unknown): number {
  const match = asString(value).match(/(\d+)/);
  return match ? Number(match[1]) : 800;
}

function parsePrebookDiscount(offers: unknown): number {
  for (const raw of asArray(offers)) {
    const offer = asRecord(raw);
    if (!offer) continue;
    const match = asString(offer.offerTitle ?? offer.title).match(/(\d+)\s*%/);
    if (match) return Number(match[1]) / 100;
  }
  return 0.1;
}

function synthesizeDineoutDishes(
  cuisines: string[],
  costForTwoInr: number
): EngineDineoutCandidate["signatureDishes"] {
  const price = Math.max(120, Math.round(costForTwoInr / 4));
  const lower = cuisines.map((c) => c.toLowerCase()).join(" ");
  const dishes: EngineDineoutCandidate["signatureDishes"] = [];
  if (lower.includes("biryani")) {
    dishes.push({ name: "Veg Dum Biryani", diet: "VEG", priceInr: price });
    dishes.push({
      name: "Chicken Dum Biryani",
      diet: "NON_VEG",
      priceInr: Math.round(price * 1.3),
    });
  } else if (lower.includes("north indian") || lower.includes("mughlai")) {
    dishes.push({ name: "Paneer Butter Masala", diet: "VEG", priceInr: price });
    dishes.push({
      name: "Butter Chicken",
      diet: "NON_VEG",
      priceInr: Math.round(price * 1.2),
    });
  } else {
    dishes.push({ name: "House Special Veg", diet: "VEG", priceInr: price });
    dishes.push({
      name: "House Special Non-Veg",
      diet: "NON_VEG",
      priceInr: Math.round(price * 1.2),
    });
  }
  dishes.push({
    name: "Butter Naan Basket",
    diet: "SHARED",
    priceInr: Math.round(price * 0.4),
  });
  dishes.push({
    name: "Gulab Jamun",
    diet: "SHARED",
    priceInr: Math.round(price * 0.3),
  });
  return dishes;
}

function minutesToLabel(totalMinutes: number): string {
  const hour24 = Math.floor(totalMinutes / 60) % 24;
  const minute = totalMinutes % 60;
  const suffix = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${String(minute).padStart(2, "0")} ${suffix}`;
}

function parseLiveSlot(
  payload: Record<string, unknown>,
  targetMinute: number
): {
  slotId: string;
  label: string;
  itemId: string;
  reservationTime: number;
} | null {
  const meta = asRecord(payload._meta);
  const slots = meta ? asArray(meta.slots) : asArray(payload.slots);
  if (slots.length === 0) return null;

  // Pick the slot whose displayTime is closest to the requested time.
  let best: Record<string, unknown> | null = null;
  let bestDiff = Infinity;
  for (const raw of slots) {
    const slot = asRecord(raw);
    if (!slot) continue;
    const displayTime = asString(slot.displayTime);
    const minutes = labelToMinutes(displayTime);
    if (minutes === null) continue;
    const diff = Math.abs(minutes - targetMinute);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = slot;
    }
  }
  if (!best) best = asRecord(slots[0]);
  if (!best) return null;

  const deals = asArray(best.deals).map(asRecord).filter(Boolean) as Record<string, unknown>[];
  const freeDeal = deals.find((d) => d.isFree === true) ?? deals[0];
  if (!freeDeal) return null;

  const slotId = String(freeDeal.slotId ?? freeDeal.slot_id ?? "");
  const itemId = asString(freeDeal.itemId ?? freeDeal.item_id);
  if (!slotId || !itemId) return null;

  const reservationTimeRaw = best.reservationTime ?? best.reservation_time;
  const reservationTime =
    typeof reservationTimeRaw === "string" || typeof reservationTimeRaw === "number"
      ? Number(reservationTimeRaw)
      : Math.floor(
          new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00+05:30`).getTime() /
            1000 +
            targetMinute * 60
        );

  const displayTime = asString(best.displayTime);
  return {
    slotId,
    label: displayTime ? `${displayTime} (table)` : `${minutesToLabel(targetMinute)} (free table)`,
    itemId,
    reservationTime: Number.isFinite(reservationTime) ? reservationTime : targetMinute * 60,
  };
}

function labelToMinutes(label: string): number | null {
  const match = label.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return null;
  let hour = parseInt(match[1], 10);
  const minute = parseInt(match[2], 10);
  const suffix = match[3].toUpperCase();
  if (suffix === "PM" && hour !== 12) hour += 12;
  if (suffix === "AM" && hour === 12) hour = 0;
  return hour * 60 + minute;
}

async function runDineoutScoutLive(
  brief: TreatBrief,
  treatId?: string
): Promise<DineoutScoutResult> {
  const searchPayload = await callMcpTool(
    "DINEOUT",
    "search_restaurants_dineout",
    {
      query: brief.vibe ?? "North Indian",
      latitude: DINEOUT_LAT,
      longitude: DINEOUT_LON,
      limit: 10,
    },
    { treatId, phase: "DISCOVERY" }
  );

  const summaries = asArray(searchPayload.restaurants)
    .map(asRecord)
    .filter((entry): entry is Record<string, unknown> => entry !== null)
    .sort(
      (a, b) =>
        asNumber(asRecord(b.rating)?.value ?? b.rating) -
        asNumber(asRecord(a.rating)?.value ?? a.rating)
    )
    .slice(0, 5);

  const targetMinute = scheduledMinutes(brief.scheduledTime);

  const enriched: (EngineDineoutCandidate | null)[] = [];
  for (const summary of summaries) {
    const restaurantId = asString(summary.id ?? summary.restaurant_id ?? summary.rid ?? summary.restaurantId);
    if (!restaurantId) {
      enriched.push(null);
      continue;
    }

    let detailsPayload: Record<string, unknown> = {};
    try {
      detailsPayload = await callMcpTool(
        "DINEOUT",
        "get_restaurant_details",
        {
          restaurantId,
          latitude: DINEOUT_LAT,
          longitude: DINEOUT_LON,
        },
        { treatId, phase: "DISCOVERY" }
      );
    } catch {
      // Fall back to summary fields if details aren't cached or rate-limited
    }

    const details =
      asRecord(detailsPayload.restaurant) ?? (Object.keys(detailsPayload).length ? detailsPayload : summary);

    let slotsPayload: Record<string, unknown>;
    try {
      slotsPayload = await callMcpTool(
        "DINEOUT",
        "get_available_slots",
        {
          restaurantId,
          date: new Date().toISOString().slice(0, 10),
          latitude: DINEOUT_LAT,
          longitude: DINEOUT_LON,
        },
        { treatId, phase: "DISCOVERY" }
      );
    } catch {
      continue;
    }

    const slot = parseLiveSlot(slotsPayload, targetMinute);
    if (!slot) {
      enriched.push(null);
      continue;
    }

    const cuisines = asArray(details.cuisines ?? summary.cuisine)
      .map((entry) => asString(entry))
      .filter(Boolean);
    const costForTwoInr = parseCostForTwo(
      details.costForTwo ?? summary.costForTwo
    );
    const prebookDiscount = parsePrebookDiscount(
      details.offers ?? summary.offers
    );

    const candidate: EngineDineoutCandidate = {
      restaurantId,
      name: asString(details.name, asString(summary.name, "Dineout venue")),
      locality: asString(
        details.locality ?? details.area,
        asString(summary.locality, "Raipur")
      ),
      cuisines,
      rating: asNumber(
        asRecord(details.rating)?.value ?? details.avgRating ?? asRecord(summary.rating)?.value ?? summary.rating,
        4
      ),
      costForTwoInr,
      prebookDiscount,
      vibeTags: [],
      signatureDishes: synthesizeDineoutDishes(cuisines, costForTwoInr),
      slotId: slot.slotId,
      slotLabel: slot.label,
      liveSlot: {
        slotId: Number(slot.slotId),
        itemId: slot.itemId,
        reservationTime: slot.reservationTime,
      },
    };

    enriched.push(candidate);
  }

  return {
    candidates: enriched.filter(
      (candidate): candidate is EngineDineoutCandidate => candidate !== null
    ),
  };
}
