import { NextResponse } from "next/server";
import {
  callMcpTool,
  getRateLimitState,
  isReplayMode,
  McpRateLimitError,
} from "@/lib/mcp/client-manager";
import { asArray, asRecord, asString } from "@/lib/mcp/payload-utils";

const FOOD_QUERIES = [
  "biryani",
  "pizza",
  "north indian",
  "chinese",
  "fast food",
  "burger",
  "south indian",
  "thali",
  "cafe",
  "dessert",
];

const DINEOUT_QUERIES = [
  "biryani",
  "north indian",
  "pizza",
  "chinese",
  "buffet",
  "cafe",
];

export async function GET() {
  return POST();
}

export async function POST() {
  if (isReplayMode()) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Replay mode is active (USE_REPLAY_VAULT=true). Set USE_REPLAY_VAULT=false to fetch & cache live Swiggy MCP data.",
      },
      { status: 400 },
    );
  }

  const preRl = getRateLimitState();
  if (preRl.retryAfterMs > 0) {
    return NextResponse.json({
      ok: true,
      stoppedOn429: true,
      retryAfterMs: preRl.retryAfterMs,
      cachedCount: 0,
      calls: [],
      message: `Swiggy is already in 429 cooldown (${Math.ceil(preRl.retryAfterMs / 1000)}s left).`,
    });
  }

  const calls: { server: "FOOD" | "DINEOUT"; tool: string; label: string }[] = [];
  let stoppedOn429 = false;
  let retryAfterMs = 0;

  const check429 = () => {
    const rl = getRateLimitState();
    if (rl.retryAfterMs > 0) {
      stoppedOn429 = true;
      retryAfterMs = rl.retryAfterMs;
      return true;
    }
    return false;
  };

  try {
    // Round 0: Essential 1-per-section bootstrap so Orders, Menu, Offers, Restaurants, Partner & Studio all get data first
    const addrPayload = await callMcpTool("FOOD", "get_addresses", {}, { phase: "DISCOVERY" });
    calls.push({ server: "FOOD", tool: "get_addresses", label: "addresses" });
    if (check429()) {
      return NextResponse.json({ ok: true, stoppedOn429, retryAfterMs, cachedCount: calls.length, calls });
    }

    const addresses = asArray(addrPayload.addresses)
      .map(asRecord)
      .filter((e): e is Record<string, unknown> => e !== null);
    const matched =
      addresses.find((a) => {
        const line = asString(a.addressLine ?? a.address_line).toLowerCase();
        return line.includes("raipur") || line.includes("nit");
      }) ?? addresses[0];
    const addressId = matched ? asString(matched.id ?? matched.addressId ?? matched.address_id) : "";

    if (addressId) {
      await callMcpTool("FOOD", "get_food_orders", { addressId }, { phase: "DISCOVERY" });
      calls.push({ server: "FOOD", tool: "get_food_orders", label: "orders" });
      if (check429()) {
        return NextResponse.json({ ok: true, stoppedOn429, retryAfterMs, cachedCount: calls.length, calls });
      }
    }

    // Round-robin across Food and Dineout queries uniformly until 429 hits
    const seenFoodIds = new Set<string>();
    const seenDineIds = new Set<string>();
    const maxRounds = Math.max(FOOD_QUERIES.length, DINEOUT_QUERIES.length);

    for (let i = 0; i < maxRounds; i++) {
      // 1) Food step for round i
      if (addressId && i < FOOD_QUERIES.length) {
        const query = FOOD_QUERIES[i];
        const searchPayload = await callMcpTool(
          "FOOD",
          "search_restaurants",
          { addressId, query },
          { phase: "DISCOVERY" },
        );
        calls.push({ server: "FOOD", tool: "search_restaurants", label: query });
        if (check429()) break;

        const rests = asArray(searchPayload.restaurants)
          .map(asRecord)
          .filter((e): e is Record<string, unknown> => e !== null);
        const topFood = rests.find((r) => {
          const rid = asString(r.id ?? r.restaurant_id);
          return Boolean(rid && !seenFoodIds.has(rid));
        });

        if (topFood) {
          const rid = asString(topFood.id ?? topFood.restaurant_id);
          seenFoodIds.add(rid);
          const rName = asString(topFood.name, rid);

          await callMcpTool(
            "FOOD",
            "fetch_food_coupons",
            { restaurantId: rid, addressId },
            { phase: "DISCOVERY" },
          );
          calls.push({ server: "FOOD", tool: "fetch_food_coupons", label: rName });
          if (check429()) break;

          await callMcpTool(
            "FOOD",
            "get_restaurant_menu",
            { restaurantId: rid, addressId },
            { phase: "DISCOVERY" },
          );
          calls.push({ server: "FOOD", tool: "get_restaurant_menu", label: rName });
          if (check429()) break;
        }
      }

      // 2) Dineout step for round i (exact live Swiggy Dineout MCP args)
      if (i < DINEOUT_QUERIES.length) {
        const query = DINEOUT_QUERIES[i];
        const dineSearch = await callMcpTool(
          "DINEOUT",
          "search_restaurants_dineout",
          {
            query,
            latitude: 21.2497,
            longitude: 81.6069,
            limit: 10,
          },
          { phase: "DISCOVERY" },
        );
        calls.push({ server: "DINEOUT", tool: "search_restaurants_dineout", label: query });
        if (check429()) break;

        const dineRests = asArray(dineSearch.restaurants)
          .map(asRecord)
          .filter((e): e is Record<string, unknown> => e !== null);
        const topDine = dineRests.find((r) => {
          const rid = asString(r.id ?? r.restaurant_id ?? r.rid ?? r.restaurantId);
          return Boolean(rid && !seenDineIds.has(rid));
        });

        if (topDine) {
          const rid = asString(topDine.id ?? topDine.restaurant_id ?? topDine.rid ?? topDine.restaurantId);
          seenDineIds.add(rid);
          const rName = asString(topDine.name, rid);

          await callMcpTool(
            "DINEOUT",
            "get_available_slots",
            {
              restaurantId: rid,
              date: new Date().toISOString().slice(0, 10),
              latitude: 21.2497,
              longitude: 81.6069,
            },
            { phase: "DISCOVERY" },
          );
          calls.push({ server: "DINEOUT", tool: "get_available_slots", label: rName });
          if (check429()) break;

          await callMcpTool(
            "DINEOUT",
            "get_restaurant_details",
            {
              restaurantId: rid,
              latitude: 21.2497,
              longitude: 81.6069,
            },
            { phase: "DISCOVERY" },
          );
          calls.push({ server: "DINEOUT", tool: "get_restaurant_details", label: rName });
          if (check429()) break;
        }
      }
    }
  } catch (err) {
    if (err instanceof McpRateLimitError) {
      stoppedOn429 = true;
      retryAfterMs = err.retryAfterMs;
    } else {
      check429();
      if (!stoppedOn429) {
        return NextResponse.json(
          {
            ok: false,
            stoppedOn429: false,
            cachedCount: calls.length,
            calls,
            error: err instanceof Error ? err.message : "Warm cache failed",
          },
          { status: 500 },
        );
      }
    }
  }

  return NextResponse.json({
    ok: true,
    stoppedOn429,
    retryAfterMs,
    cachedCount: calls.length,
    calls,
  });
}
