import type {
  DietType,
  EngineFoodSnapshot,
  MenuCategory,
  TreatBrief,
} from "@/types/squadtreat";
import { callMcpTool, isReplayMode } from "@/lib/mcp/client-manager";
import {
  asArray,
  asNumber,
  asRecord,
  asString,
} from "@/lib/mcp/payload-utils";
import {
  optimizeFoodBundle,
  type CouponOffer,
  type FoodCatalogEntry,
  type MenuItemOffering,
} from "@/lib/solvers/menu-knapsack";

export interface FoodFeastResult {
  snapshot: EngineFoodSnapshot | null;
}

const MENU_CATEGORIES = new Set<MenuCategory>([
  "STARTER",
  "MAIN",
  "BREAD_SIDE",
  "DESSERT",
]);

function normalizeCategory(value: unknown): MenuCategory | null {
  const normalized = asString(value).toUpperCase().replace(/[-\s]/g, "_");
  return MENU_CATEGORIES.has(normalized as MenuCategory)
    ? (normalized as MenuCategory)
    : null;
}

function normalizeDiet(value: unknown): DietType | null {
  const normalized = asString(value).toUpperCase().replace(/[-\s]/g, "_");
  if (normalized === "VEG") return "VEG";
  if (normalized === "NON_VEG" || normalized === "NONVEG") return "NON_VEG";
  return null;
}

function mapMenuItems(payload: Record<string, unknown>): MenuItemOffering[] {
  return asArray(payload.menu)
    .map(asRecord)
    .filter((item): item is Record<string, unknown> => item !== null)
    .map((item) => {
      const menuItemId = asString(item.menu_item_id);
      const name = asString(item.name);
      const category = normalizeCategory(item.category);
      const diet = normalizeDiet(item.diet);
      const price = asNumber(item.price);
      if (!menuItemId || !name || !category || !diet || price <= 0) {
        return null;
      }
      return {
        menuItemId,
        variationId: asString(item.variation_id, `${menuItemId}_var`),
        groupId: asString(item.group_id, `${menuItemId}_grp`),
        name,
        category,
        diet,
        priceInr: Math.round(price),
        rating: asNumber(item.rating, 4),
      };
    })
    .filter((item): item is MenuItemOffering => item !== null);
}

function pickAddress(
  addressesPayload: Record<string, unknown>,
  brief: TreatBrief
): { addressId: string; label: string } | null {
  const addresses = asArray(addressesPayload.addresses)
    .map(asRecord)
    .filter((entry): entry is Record<string, unknown> => entry !== null);

  if (addresses.length === 0) return null;
  const anchor = brief.campusAnchor.toLowerCase();

  const matched = addresses.find((address) => {
    const label = asString(address.label).toLowerCase();
    const line = asString(address.line).toLowerCase();
    return (
      (label && (anchor.includes(label) || label.includes(anchor))) ||
      (line && line.includes(anchor))
    );
  });

  const chosen = matched ?? addresses[0];
  return {
    addressId: asString(chosen.addressId ?? chosen.address_id),
    label: asString(chosen.label, brief.campusAnchor),
  };
}

function mapCoupons(payload: Record<string, unknown>): CouponOffer[] {
  const coupons: CouponOffer[] = [];
  for (const raw of asArray(payload.coupons)) {
    const coupon = asRecord(raw);
    if (!coupon) continue;
    const code = asString(coupon.code);
    if (!code) continue;
    const percentOff = asNumber(coupon.percent_off, 0);
    const flatOff = asNumber(coupon.flat_off, 0);
    const maxDiscount = asNumber(coupon.max_discount, 0);
    const offer: CouponOffer = {
      code,
      label: asString(coupon.label, code),
      minOrderInr: asNumber(coupon.min_order, 0),
    };
    if (percentOff > 0) offer.percentOff = percentOff;
    if (flatOff > 0) offer.flatOffInr = flatOff;
    if (maxDiscount > 0) offer.maxDiscountInr = maxDiscount;
    coupons.push(offer);
  }
  return coupons;
}

/**
 * Phase B: resolve the campus delivery address, pull live menus for the
 * top-rated open restaurants, and run the knapsack on the best bundle.
 */
export async function runFoodFeastAgent(
  brief: TreatBrief,
  treatId?: string
): Promise<FoodFeastResult> {
  if (isReplayMode()) return runFoodFeastAgentReplay(brief, treatId);
  return runFoodFeastAgentLive(brief, treatId);
}

async function runFoodFeastAgentReplay(
  brief: TreatBrief,
  treatId?: string
): Promise<FoodFeastResult> {
  const [addressesPayload, couponsPayload] = await Promise.all([
    callMcpTool("FOOD", "get_addresses", {}, { treatId, phase: "DISCOVERY" }),
    callMcpTool(
      "FOOD",
      "fetch_food_coupons",
      {
        cart_value_hint: brief.maxPerHeadInr * brief.totalGuests,
        location: "Raipur",
      },
      { treatId, phase: "DISCOVERY" }
    ),
  ]);

  const address = pickAddress(addressesPayload, brief);
  if (!address) {
    throw new Error("No live Swiggy delivery address available for this campus anchor.");
  }

  const searchPayload = await callMcpTool(
    "FOOD",
    "search_restaurants",
    {
      address_id: address.addressId,
      query: brief.vibe ?? "biryani",
      open_now: true,
      min_rating: 4.1,
      max_eta_minutes: 45,
    },
    { treatId, phase: "DISCOVERY" }
  );

  const summaries = asArray(searchPayload.restaurants)
    .map(asRecord)
    .filter((entry): entry is Record<string, unknown> => entry !== null)
    .sort((a, b) => asNumber(b.rating) - asNumber(a.rating))
    .slice(0, 4);

  const catalogs = await Promise.all(
    summaries.map(async (summary) => {
      const restaurantId = asString(summary.restaurant_id);
      if (!restaurantId) return null;
      const menuPayload = await callMcpTool(
        "FOOD",
        "get_restaurant_menu",
        { restaurant_id: restaurantId },
        { treatId, phase: "DISCOVERY" }
      );
      const items = mapMenuItems(menuPayload);
      if (items.length === 0) return null;
      const catalog: FoodCatalogEntry = {
        restaurantId,
        name: asString(menuPayload.restaurant_name, asString(summary.name, "Kitchen")),
        locality: asString(summary.locality, "Raipur"),
        rating: asNumber(summary.rating, 4),
        etaMinutes: asNumber(summary.eta_minutes, 30),
        items,
      };
      return catalog;
    })
  );

  const catalogsAvailable = catalogs.filter(
    (catalog): catalog is FoodCatalogEntry => catalog !== null
  );
  const coupons = mapCoupons(couponsPayload);
  const choice = optimizeFoodBundle(catalogsAvailable, coupons, brief);

  if (!choice) return { snapshot: null };

  return {
    snapshot: {
      restaurantId: choice.restaurant.restaurantId,
      restaurantName: choice.restaurant.name,
      locality: choice.restaurant.locality,
      rating: choice.restaurant.rating,
      etaMinutes: choice.restaurant.etaMinutes,
      items: choice.bundle.items,
      itemsTotalInr: choice.bundle.itemsTotalInr,
      packagingAndGstInr: choice.bundle.packagingAndGstInr,
      coupon: choice.bundle.coupon
        ? {
            code: choice.bundle.coupon.code,
            label: choice.bundle.coupon.label,
            discountInr: choice.bundle.couponDiscountInr,
          }
        : null,
      addressLabel: address.label,
      addressId: address.addressId,
    },
  };
}

function classifyFoodCategory(title: string, name: string): MenuCategory {
  const text = `${title} ${name}`.toLowerCase();
  if (/starter|tikka|kebab|chaat|soup|manchurian|lollipop|65\b/i.test(text)) {
    return "STARTER";
  }
  if (/naan|roti|rice|bread|raita|salan|paratha/i.test(text)) {
    return "BREAD_SIDE";
  }
  if (/dessert|jamun|brownie|rasmalai|kheer|payasam|halwa|meetha/i.test(text)) {
    return "DESSERT";
  }
  return "MAIN";
}

function pickAddressLive(
  addressesPayload: Record<string, unknown>,
  brief: TreatBrief
): { addressId: string; label: string } | null {
  const addresses = asArray(addressesPayload.addresses)
    .map(asRecord)
    .filter((entry): entry is Record<string, unknown> => entry !== null);
  if (addresses.length === 0) return null;
  const matched = addresses.find((address) => {
    const line = asString(address.addressLine).toLowerCase();
    return line.includes("raipur") || line.includes("nit");
  });
  const chosen = matched ?? addresses[0];
  return {
    addressId: asString(chosen.id),
    label: asString(
      chosen.addressTag,
      asString(chosen.addressCategory, brief.campusAnchor)
    ),
  };
}

function mapMenuItemsLive(payload: Record<string, unknown>): MenuItemOffering[] {
  const items: MenuItemOffering[] = [];
  for (const rawCategory of asArray(payload.categories)) {
    const category = asRecord(rawCategory);
    if (!category) continue;
    const title = asString(category.title);
    for (const rawItem of asArray(category.items)) {
      const item = asRecord(rawItem);
      if (!item) continue;
      const menuItemId = asString(item.id);
      const name = asString(item.name);
      const price = asNumber(item.price);
      if (!menuItemId || !name || price <= 0) continue;
      if (item.hasVariants === true) continue;
      items.push({
        menuItemId,
        variationId: `${menuItemId}_var`,
        groupId: `${menuItemId}_grp`,
        name,
        category: classifyFoodCategory(title, name),
        diet: item.isVeg ? "VEG" : "NON_VEG",
        priceInr: Math.round(price),
        rating: asNumber(item.rating, 4),
      });
    }
  }
  return items;
}

interface FoodAddressCache {
  __squadtreatFoodAddress?: { addressId: string; label: string };
}
const foodAddressStore = globalThis as unknown as FoodAddressCache;

export async function resolveLiveAddress(
  brief: TreatBrief,
  treatId?: string
): Promise<{ addressId: string; label: string }> {
  if (foodAddressStore.__squadtreatFoodAddress?.addressId) {
    return foodAddressStore.__squadtreatFoodAddress;
  }
  const addressesPayload = await callMcpTool(
    "FOOD",
    "get_addresses",
    {},
    { treatId, phase: "DISCOVERY" }
  );
  const address = pickAddressLive(addressesPayload, brief);
  if (!address || !address.addressId) {
    throw new Error("No live Swiggy delivery address available for this campus anchor.");
  }
  foodAddressStore.__squadtreatFoodAddress = address;
  return address;
}

async function runFoodFeastAgentLive(
  brief: TreatBrief,
  treatId?: string
): Promise<FoodFeastResult> {
  // Use cached addressId to avoid an extra call (fetched once then reused).
  const address = await resolveLiveAddress(brief, treatId);

  const searchPayload = await callMcpTool(
    "FOOD",
    "search_restaurants",
    { addressId: address.addressId, query: brief.vibe ?? "biryani" },
    { treatId, phase: "DISCOVERY" }
  );

  const summaries = asArray(searchPayload.restaurants)
    .map(asRecord)
    .filter((entry): entry is Record<string, unknown> => entry !== null)
    .sort((a, b) => asNumber(b.avgRating ?? b.rating) - asNumber(a.avgRating ?? a.rating))
    .slice(0, 5);

  // Sequential menu fetches (global queue also enforces gaps).
  const catalogs: FoodCatalogEntry[] = [];
  for (const summary of summaries) {
    const restaurantId = asString(summary.id ?? summary.restaurant_id);
    if (!restaurantId) continue;
    let menuPayload: Record<string, unknown>;
    try {
      menuPayload = await callMcpTool(
        "FOOD",
        "get_restaurant_menu",
        { addressId: address.addressId, restaurantId },
        { treatId, phase: "DISCOVERY" }
      );
    } catch {
      continue;
    }
    const items = mapMenuItemsLive(menuPayload);
    if (items.length === 0) continue;
    catalogs.push({
      restaurantId,
      name: asString(
        (asRecord(menuPayload.restaurant) ?? {}).name,
        asString(summary.name, "Kitchen")
      ),
      locality: asString(summary.areaName ?? summary.locality, "Raipur"),
      rating: asNumber(summary.avgRating ?? summary.rating, 4),
      etaMinutes: asNumber(summary.deliveryTimeMinutes ?? summary.eta_minutes, 30),
      items,
    });
  }

  // Skip coupon fetch to keep call count down; optimizer works without it.
  const choice = optimizeFoodBundle(catalogs, [], brief);
  if (!choice) return { snapshot: null };

  return {
    snapshot: {
      restaurantId: choice.restaurant.restaurantId,
      restaurantName: choice.restaurant.name,
      locality: choice.restaurant.locality,
      rating: choice.restaurant.rating,
      etaMinutes: choice.restaurant.etaMinutes,
      items: choice.bundle.items,
      itemsTotalInr: choice.bundle.itemsTotalInr,
      packagingAndGstInr: choice.bundle.packagingAndGstInr,
      coupon: choice.bundle.coupon
        ? {
            code: choice.bundle.coupon.code,
            label: choice.bundle.coupon.label,
            discountInr: choice.bundle.couponDiscountInr,
          }
        : null,
      addressLabel: address.label,
      addressId: address.addressId,
    },
  };
}
