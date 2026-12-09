import type { McpServerName } from "@/types/squadtreat";

export const FOOD_TOOL_NAMES = {
  searchRestaurants: "search_restaurants",
  getRestaurantMenu: "get_restaurant_menu",
  getAddresses: "get_addresses",
  fetchFoodCoupons: "fetch_food_coupons",
  flushFoodCart: "flush_food_cart",
  updateFoodCart: "update_food_cart",
  applyFoodCoupon: "apply_food_coupon",
  getFoodCart: "get_food_cart",
  // present in live probe but never called by this prototype:
  placeFoodOrder: "place_food_order",
} as const;

export const DINEOUT_TOOL_NAMES = {
  searchRestaurants: "search_restaurants_dineout",
  getRestaurantDetails: "get_restaurant_details",
  getAvailableSlots: "get_available_slots",
  bookTable: "book_table",
} as const;

export function toolName(
  server: McpServerName,
  key: keyof typeof FOOD_TOOL_NAMES | keyof typeof DINEOUT_TOOL_NAMES
): string {
  if (server === "FOOD") {
    return FOOD_TOOL_NAMES[key as keyof typeof FOOD_TOOL_NAMES];
  }
  return DINEOUT_TOOL_NAMES[key as keyof typeof DINEOUT_TOOL_NAMES];
}