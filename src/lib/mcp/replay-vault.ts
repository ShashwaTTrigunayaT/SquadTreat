import type {
  McpServerName,
  MenuCategory,
  DietaryTag,
} from "@/types/squadtreat";
import {
  REPLAY_ADDRESSES,
  REPLAY_COUPONS,
  REPLAY_DINEOUT_RESTAURANTS,
  REPLAY_FOOD_RESTAURANTS,
  type ReplayCoupon,
  type ReplayFoodMenuItem,
} from "@/lib/mcp/replay-data";
import {
  asArray,
  asNumber,
  asRecord,
  asString,
} from "@/lib/mcp/payload-utils";
import { newId } from "@/lib/format";
import { computeCouponDiscount } from "@/lib/solvers/menu-knapsack";

interface ReplayCartItem {
  menuItemId: string;
  variationId: string;
  groupId: string;
  qty: number;
}

interface ReplayCart {
  cartId: string;
  restaurantId: string;
  items: ReplayCartItem[];
  couponCode?: string;
}

interface ReplayGlobals {
  __squadtreatCarts?: Map<string, ReplayCart>;
  __squadtreatBookingSeq?: number;
}

const store = globalThis as unknown as ReplayGlobals;
const carts = (store.__squadtreatCarts ??= new Map<string, ReplayCart>());

function delay(): Promise<void> {
  const ms = 45 + Math.floor(Math.random() * 145);
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function menuIndex(): Map<string, ReplayFoodMenuItem> {
  const index = new Map<string, ReplayFoodMenuItem>();
  for (const restaurant of REPLAY_FOOD_RESTAURANTS) {
    for (const item of restaurant.items) {
      index.set(item.menuItemId, item);
    }
  }
  return index;
}

function priceCart(cart: ReplayCart) {
  const index = menuIndex();
  const lines = cart.items
    .map((line) => {
      const item = index.get(line.menuItemId);
      if (!item) return null;
      return {
        menuItemId: line.menuItemId,
        variationId: line.variationId,
        groupId: line.groupId,
        name: item.name,
        diet: item.diet,
        qty: line.qty,
        unitPriceInr: item.priceInr,
        lineTotalInr: item.priceInr * line.qty,
      };
    })
    .filter((line): line is NonNullable<typeof line> => line !== null);

  const itemTotal = lines.reduce((sum, line) => sum + line.lineTotalInr, 0);
  const packagingAndGst = Math.round(40 + itemTotal * 0.05);
  let discount = 0;
  let coupon: ReplayCoupon | null = null;
  if (cart.couponCode) {
    coupon =
      REPLAY_COUPONS.find((entry) => entry.code === cart.couponCode) ?? null;
    if (coupon) discount = computeCouponDiscount(coupon, itemTotal);
  }
  return {
    lines,
    itemTotal,
    packagingAndGst,
    discount,
    toPay: itemTotal + packagingAndGst - discount,
    coupon,
  };
}

function cartPayload(cart: ReplayCart) {
  const bill = priceCart(cart);
  return {
    cart_id: cart.cartId,
    restaurant_id: cart.restaurantId,
    items: bill.lines,
    item_total_inr: bill.itemTotal,
    packaging_and_gst_inr: bill.packagingAndGst,
    discount_inr: bill.discount,
    to_pay_inr: bill.toPay,
    coupon_code: bill.coupon?.code ?? null,
    coupon_applied: bill.discount > 0,
  };
}

function findRestaurantForItem(menuItemId: string) {
  for (const restaurant of REPLAY_FOOD_RESTAURANTS) {
    if (restaurant.items.some((item) => item.menuItemId === menuItemId)) {
      return restaurant;
    }
  }
  return null;
}

/**
 * Simulates the exact structured-content payloads of the live Swiggy MCP
 * servers. Every tool path used by the agents is covered, so switching
 * USE_REPLAY_VAULT=false only swaps transport, not data flow.
 */
export async function replayToolCall(
  server: McpServerName,
  toolName: string,
  args: Record<string, unknown>
): Promise<Record<string, unknown>> {
  await delay();

  if (server === "DINEOUT") {
    switch (toolName) {
      case "search_restaurants_dineout": {
        return {
          restaurants: REPLAY_DINEOUT_RESTAURANTS.map((restaurant) => ({
            restaurant_id: restaurant.restaurantId,
            name: restaurant.name,
            locality: restaurant.locality,
            cuisines: restaurant.cuisines,
            rating: restaurant.rating,
            avg_cost_for_two: restaurant.costForTwoInr,
            prebook_discount: restaurant.prebookDiscount,
            vibe_tags: restaurant.vibeTags,
            slots: restaurant.slots,
          })),
          source: "replay-vault",
          location: asString(args.location, "Raipur"),
        };
      }
      case "get_restaurant_details": {
        const restaurantId = asString(args.restaurant_id);
        const restaurant = REPLAY_DINEOUT_RESTAURANTS.find(
          (entry) => entry.restaurantId === restaurantId
        );
        if (!restaurant) throw new Error(`Unknown dineout restaurant: ${restaurantId}`);
        return {
          restaurant: {
            restaurant_id: restaurant.restaurantId,
            name: restaurant.name,
            locality: restaurant.locality,
            cuisines: restaurant.cuisines,
            rating: restaurant.rating,
            avg_cost_for_two: restaurant.costForTwoInr,
            prebook_discount: restaurant.prebookDiscount,
            vibe_tags: restaurant.vibeTags,
            signature_dishes: restaurant.signatureDishes.map((dish) => ({
              name: dish.name,
              diet: dish.diet,
              price: dish.priceInr,
            })),
          },
        };
      }
      case "get_available_slots": {
        const restaurantId = asString(args.restaurant_id);
        const restaurant = REPLAY_DINEOUT_RESTAURANTS.find(
          (entry) => entry.restaurantId === restaurantId
        );
        if (!restaurant) throw new Error(`Unknown dineout restaurant: ${restaurantId}`);
        return {
          restaurant_id: restaurantId,
          slots: restaurant.slots.map((time) => ({
            slot_id: `${restaurant.restaurantId}:${time}`,
            time,
            label: toSlotLabel(time),
            seats_left: 8,
          })),
          scheduled_time: asString(args.scheduled_time, ""),
        };
      }
      case "book_table": {
        const seq = (store.__squadtreatBookingSeq ?? 1000) + 1;
        store.__squadtreatBookingSeq = seq;
        const restaurantId = asString(args.restaurant_id);
        const restaurant = REPLAY_DINEOUT_RESTAURANTS.find(
          (entry) => entry.restaurantId === restaurantId
        );
        return {
          booking_id: `DT-${seq}`,
          status: "CONFIRMED",
          restaurant_id: restaurantId,
          restaurant_name: restaurant?.name ?? "Swiggy Dineout venue",
          slot_id: asString(args.slot_id),
          guests: asNumber(args.guests, 0),
          reservation_fee_inr: 0,
          message: "Table reserved with zero pre-book fee.",
        };
      }
      default:
        throw new Error(`Unknown Dineout tool: ${toolName}`);
    }
  }

  switch (toolName) {
    case "get_addresses":
      return { addresses: REPLAY_ADDRESSES };
    case "search_restaurants": {
      return {
        restaurants: REPLAY_FOOD_RESTAURANTS.map((restaurant) => ({
          restaurant_id: restaurant.restaurantId,
          name: restaurant.name,
          locality: restaurant.locality,
          rating: restaurant.rating,
          eta_minutes: restaurant.etaMinutes,
          delivery_available: true,
        })),
        address_id: asString(args.address_id),
        source: "replay-vault",
      };
    }
    case "get_restaurant_menu": {
      const restaurantId = asString(args.restaurant_id);
      const restaurant = REPLAY_FOOD_RESTAURANTS.find(
        (entry) => entry.restaurantId === restaurantId
      );
      if (!restaurant) throw new Error(`Unknown food restaurant: ${restaurantId}`);
      return {
        restaurant_id: restaurant.restaurantId,
        restaurant_name: restaurant.name,
        menu: restaurant.items.map((item) => ({
          menu_item_id: item.menuItemId,
          variation_id: item.variationId,
          group_id: item.groupId,
          name: item.name,
          category: item.category,
          diet: item.diet,
          price: item.priceInr,
          rating: item.rating,
        })),
      };
    }
    case "fetch_food_coupons":
      return {
        coupons: REPLAY_COUPONS.map((coupon) => ({
          code: coupon.code,
          label: coupon.label,
          percent_off: coupon.percentOff,
          flat_off: coupon.flatOffInr,
          max_discount: coupon.maxDiscountInr,
          min_order: coupon.minOrderInr,
        })),
      };
    case "flush_food_cart": {
      const cartId = newId("cart");
      const restaurantId = asString(args.restaurant_id);
      carts.set(cartId, {
        cartId,
        restaurantId,
        items: [],
      });
      return { cart_id: cartId, status: "EMPTY" };
    }
    case "update_food_cart": {
      const cartId = asString(args.cart_id);
      const cart = carts.get(cartId);
      if (!cart) throw new Error(`Unknown cart: ${cartId}`);
      const items = asArray(args.items)
        .map(asRecord)
        .filter((item): item is Record<string, unknown> => item !== null)
        .map((item) => ({
          menuItemId: asString(item.menu_item_id),
          variationId: asString(item.variation_id),
          groupId: asString(item.group_id),
          qty: Math.max(1, Math.round(asNumber(item.qty, 1))),
        }));
      cart.items = items;
      const first = items[0];
      if (first) {
        const restaurant = findRestaurantForItem(first.menuItemId);
        if (restaurant) cart.restaurantId = restaurant.restaurantId;
      }
      return cartPayload(cart);
    }
    case "apply_food_coupon": {
      const cartId = asString(args.cart_id);
      const cart = carts.get(cartId);
      if (!cart) throw new Error(`Unknown cart: ${cartId}`);
      cart.couponCode = asString(args.coupon_code).toUpperCase();
      return cartPayload(cart);
    }
    case "get_food_cart": {
      const cartId = asString(args.cart_id);
      const cart = carts.get(cartId);
      if (!cart) throw new Error(`Unknown cart: ${cartId}`);
      return cartPayload(cart);
    }
    case "place_food_order":
    case "confirm_order":
      throw new Error(
        `${toolName} is blocked by the SquadTreat demo guardrail (no paid orders).`
      );
    default:
      throw new Error(`Unknown Food tool: ${toolName}`);
  }
}

function toSlotLabel(time: string): string {
  const [hourPart, minutePart] = time.split(":");
  const hour = Number(hourPart);
  const minute = Number(minutePart ?? "0");
  const suffix = hour >= 12 ? "PM" : "AM";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${String(minute).padStart(2, "0")} ${suffix}`;
}

export type { MenuCategory, DietaryTag };
