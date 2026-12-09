import { callMcpTool, getRateLimitState, isReplayMode, McpRateLimitError } from "@/lib/mcp/client-manager";
import { asArray, asNumber, asRecord, asString } from "@/lib/mcp/payload-utils";
import { REPLAY_FOOD_RESTAURANTS } from "@/lib/mcp/replay-data";
import { pickDishPhoto, pickVenuePhoto } from "@/lib/photo-catalog";

export interface MenuDish {
  id: string;
  name: string;
  category: string;
  diet: "VEG" | "NON_VEG";
  priceInr: number;
  imageUrl?: string | null;
}

export interface MenuRestaurant {
  id: string;
  name: string;
  channel: "Delivery";
  rating: number;
  locality: string;
  eta: string;
  price: string;
  imageUrl?: string | null;
  items: MenuDish[];
}

export interface MenuResult {
  restaurants: MenuRestaurant[];
  rateLimited: boolean;
  retryAfterMs: number;
  error: string | null;
  source: "live" | "replay";
}

function swiggyImageUrl(raw: unknown): string | null {
  const s = asString(raw);
  if (!s) return null;
  if (s.startsWith("http://") || s.startsWith("https://")) return s;
  return `https://media-assets.swiggy.com/swiggy/image/upload/fl_lossy,f_auto,q_auto,w_360,h_240,c_fill/${s}`;
}

function parseMenuPayload(payload: Record<string, unknown>, usedDish: Set<string>): MenuDish[] {
  const dishes: MenuDish[] = [];
  for (const rawCategory of asArray(payload.categories)) {
    const category = asRecord(rawCategory);
    if (!category) continue;
    const catTitle = asString(category.title, "Menu");
    for (const rawItem of asArray(category.items)) {
      const item = asRecord(rawItem);
      if (!item) continue;
      const id = asString(item.id);
      const name = asString(item.name);
      const price = asNumber(item.price);
      if (!id || !name || price <= 0) continue;
      dishes.push({
        id,
        name,
        category: catTitle,
        diet: item.isVeg ? "VEG" : "NON_VEG",
        priceInr: Math.round(price),
        imageUrl:
          swiggyImageUrl(
            item.imageUrl ?? item.image_url ?? item.cloudinaryImageId ?? item.imageId ?? item.image
          ) ?? pickDishPhoto(name, usedDish),
      });
    }
  }
  return dishes;
}

function fromReplay(): MenuRestaurant[] {
  const usedVenue = new Set<string>();
  const usedDish = new Set<string>();
  return REPLAY_FOOD_RESTAURANTS.map((r) => ({
    id: r.restaurantId,
    name: r.name,
    channel: "Delivery",
    rating: r.rating,
    locality: r.locality,
    eta: `${r.etaMinutes} min delivery`,
    price: `₹${Math.round((r.items[0]?.priceInr ?? 250) * 0.9)}/head`,
    imageUrl: pickVenuePhoto(r.name, usedVenue),
    items: r.items.map((it) => ({
      id: it.menuItemId,
      name: it.name,
      category: it.category,
      diet: it.diet,
      priceInr: it.priceInr,
      imageUrl: pickDishPhoto(it.name, usedDish),
    })),
  }));
}

export async function getMenuRestaurants(opts?: { includeMenus?: boolean }): Promise<MenuResult> {
  const includeMenus = opts?.includeMenus ?? true;
  if (isReplayMode()) {
    return { restaurants: fromReplay(), rateLimited: false, retryAfterMs: 0, error: null, source: "replay" };
  }

  try {
    const addressesPayload = await callMcpTool(
      "FOOD",
      "get_addresses",
      {},
      { phase: "DISCOVERY" }
    );
    const addresses = asArray(addressesPayload.addresses)
      .map(asRecord)
      .filter((e): e is Record<string, unknown> => e !== null);
    const matched = addresses.find(
      (a) =>
        asString(a.addressLine).toLowerCase().includes("raipur") ||
        asString(a.addressLine).toLowerCase().includes("nit")
    );
    const address = matched ?? addresses[0];
    const addressId = address ? asString(address.id ?? address.addressId ?? address.address_id) : "";
    if (!addressId) {
      return { restaurants: [], rateLimited: false, retryAfterMs: 0, error: "No saved Swiggy delivery address found.", source: "live" };
    }

    const searchPayload = await callMcpTool(
      "FOOD",
      "search_restaurants",
      { addressId, query: "biryani" },
      { phase: "DISCOVERY" }
    );
    const summaries = asArray(searchPayload.restaurants)
      .map(asRecord)
      .filter((e): e is Record<string, unknown> => e !== null)
      .slice(0, 8);

    const restaurants: MenuRestaurant[] = [];
    const usedVenue = new Set<string>();
    const usedDish = new Set<string>();
    for (const s of summaries) {
      const id = asString(s.id ?? s.restaurant_id, "restro");
      let items: MenuDish[] = [];
      if (includeMenus) {
        try {
          const menuPayload = await callMcpTool(
            "FOOD",
            "get_restaurant_menu",
            { addressId, restaurantId: id },
            { phase: "DISCOVERY" }
          );
          items = parseMenuPayload(menuPayload, usedDish);
        } catch {
          // Keep restaurant card even if menu fetch is rate-limited/uncached
        }
      }

      const rName = asString(s.name, "Restaurant");
      restaurants.push({
        id,
        name: rName,
        channel: "Delivery",
        rating: asNumber(s.avgRating ?? s.rating, 4.2),
        locality: asString(s.areaName ?? s.locality, "Raipur"),
        eta: `${asNumber(s.deliveryTimeMinutes ?? s.eta_minutes, 30)} min delivery`,
        price: `₹${Math.round(asNumber(s.costForTwo ?? s.cost_for_two, 500) / 2)}/head`,
        imageUrl:
          swiggyImageUrl(
            s.imageUrl ?? s.image_url ?? s.cloudinaryImageId ?? s.imageId ?? s.image
          ) ?? pickVenuePhoto(rName, usedVenue),
        items,
      });
    }

    return { restaurants, rateLimited: false, retryAfterMs: 0, error: null, source: "live" };
  } catch (err) {
    if (err instanceof McpRateLimitError) {
      return { restaurants: [], rateLimited: true, retryAfterMs: err.retryAfterMs, error: err.message, source: "live" };
    }
    const rl = getRateLimitState();
    if (rl.retryAfterMs > 0) {
      return { restaurants: [], rateLimited: true, retryAfterMs: rl.retryAfterMs, error: `Swiggy is rate limiting us. Retry in ${Math.ceil(rl.retryAfterMs / 1000)}s.`, source: "live" };
    }
    return { restaurants: [], rateLimited: false, retryAfterMs: 0, error: err instanceof Error ? err.message : "Could not load live menu.", source: "live" };
  }
}
