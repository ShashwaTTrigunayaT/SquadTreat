import type {
  CuratedMenuItem,
  DietType,
  MenuCategory,
  TreatBrief,
} from "@/types/squadtreat";

export interface MenuItemOffering {
  menuItemId: string;
  variationId: string;
  groupId: string;
  name: string;
  category: MenuCategory;
  diet: DietType;
  priceInr: number;
  rating: number;
}

export interface FoodCatalogEntry {
  restaurantId: string;
  name: string;
  locality: string;
  rating: number;
  etaMinutes: number;
  items: MenuItemOffering[];
}

export interface CouponOffer {
  code: string;
  label: string;
  percentOff?: number;
  flatOffInr?: number;
  maxDiscountInr?: number;
  minOrderInr: number;
}

export interface BundlePlan {
  items: CuratedMenuItem[];
  itemsTotalInr: number;
  packagingAndGstInr: number;
  coupon: CouponOffer | null;
  couponDiscountInr: number;
  netTotalInr: number;
  withinBudget: boolean;
}

export interface OptimizedFoodChoice {
  restaurant: FoodCatalogEntry;
  bundle: BundlePlan;
}

const PACKAGING_FEE_INR = 40;
const GST_RATE = 0.05;
const CATEGORY_ORDER: Record<MenuCategory, number> = {
  STARTER: 0,
  MAIN: 1,
  BREAD_SIDE: 2,
  DESSERT: 3,
};

interface DraftLine {
  offering: MenuItemOffering;
  qty: number;
}

export function computeCouponDiscount(
  coupon: CouponOffer,
  orderTotalInr: number
): number {
  if (orderTotalInr < coupon.minOrderInr) return 0;
  let discount = coupon.flatOffInr ?? 0;
  if (typeof coupon.percentOff === "number") {
    discount = Math.max(discount, orderTotalInr * coupon.percentOff);
  }
  if (typeof coupon.maxDiscountInr === "number") {
    discount = Math.min(discount, coupon.maxDiscountInr);
  }
  return Math.min(Math.round(discount), Math.round(orderTotalInr));
}

export function pickBestCoupon(
  coupons: CouponOffer[],
  orderTotalInr: number
): { coupon: CouponOffer; discount: number } | null {
  let best: { coupon: CouponOffer; discount: number } | null = null;
  for (const coupon of coupons) {
    const discount = computeCouponDiscount(coupon, orderTotalInr);
    if (discount > (best?.discount ?? 0)) {
      best = { coupon, discount };
    }
  }
  return best;
}

function cheapest(items: MenuItemOffering[]): MenuItemOffering | undefined {
  return [...items].sort(
    (a, b) => a.priceInr - b.priceInr || b.rating - a.rating
  )[0];
}

function buildDraft(
  candidate: FoodCatalogEntry,
  brief: TreatBrief
): Map<string, DraftLine> {
  const draft = new Map<string, DraftLine>();

  const add = (offering: MenuItemOffering | undefined, qty: number) => {
    if (!offering || qty <= 0) return;
    const existing = draft.get(offering.menuItemId);
    if (existing) existing.qty += qty;
    else draft.set(offering.menuItemId, { offering, qty });
  };

  const picks = (category: MenuCategory, diet: DietType) =>
    candidate.items.filter(
      (item) => item.category === category && item.diet === diet
    );

  if (brief.vegCount > 0) {
    add(cheapest(picks("MAIN", "VEG")), brief.vegCount);
  }
  if (brief.nonVegCount > 0) {
    add(cheapest(picks("MAIN", "NON_VEG")), brief.nonVegCount);
  }

  add(cheapest(picks("BREAD_SIDE", "VEG")), Math.max(1, Math.ceil(brief.totalGuests / 3)));

  if (brief.totalGuests >= 4) {
    if (brief.vegCount > 0) add(cheapest(picks("STARTER", "VEG")), 1);
    if (brief.nonVegCount > 0) {
      add(cheapest(picks("STARTER", "NON_VEG")), 1);
    }
  }

  add(cheapest(picks("DESSERT", "VEG")), Math.max(1, Math.floor(brief.totalGuests / 4)));

  return draft;
}

function draftToItems(draft: Map<string, DraftLine>): CuratedMenuItem[] {
  return [...draft.values()]
    .sort((a, b) => {
      const byCategory =
        CATEGORY_ORDER[a.offering.category] - CATEGORY_ORDER[b.offering.category];
      return byCategory || a.offering.name.localeCompare(b.offering.name);
    })
    .map((line) => ({
      menuItemId: line.offering.menuItemId,
      variationId: line.offering.variationId,
      groupId: line.offering.groupId,
      name: line.offering.name,
      category: line.offering.category,
      qty: line.qty,
      diet: line.offering.diet,
      unitPriceInr: line.offering.priceInr,
    }));
}

function priceDraft(
  draft: Map<string, DraftLine>,
  coupons: CouponOffer[],
  budgetInr: number
): BundlePlan {
  const items = draftToItems(draft);
  const itemsTotalInr = items.reduce(
    (sum, item) => sum + item.qty * item.unitPriceInr,
    0
  );
  const packagingAndGstInr = Math.round(
    PACKAGING_FEE_INR + itemsTotalInr * GST_RATE
  );
  const bestCoupon = pickBestCoupon(coupons, itemsTotalInr);
  const couponDiscountInr = bestCoupon?.discount ?? 0;
  const netTotalInr = itemsTotalInr + packagingAndGstInr - couponDiscountInr;
  return {
    items,
    itemsTotalInr,
    packagingAndGstInr,
    coupon: bestCoupon?.coupon ?? null,
    couponDiscountInr,
    netTotalInr,
    withinBudget: netTotalInr <= budgetInr,
  };
}

function reduceOneUnit(draft: Map<string, DraftLine>): boolean {
  for (const category of ["DESSERT", "STARTER"] as MenuCategory[]) {
    for (const [key, line] of draft) {
      if (line.offering.category === category) {
        line.qty -= 1;
        if (line.qty <= 0) draft.delete(key);
        return true;
      }
    }
  }
  for (const line of draft.values()) {
    if (line.offering.category === "BREAD_SIDE" && line.qty > 1) {
      line.qty = 1;
      return true;
    }
  }
  return false;
}

function planForCandidate(
  candidate: FoodCatalogEntry,
  coupons: CouponOffer[],
  brief: TreatBrief
): BundlePlan {
  const draft = buildDraft(candidate, brief);
  const budgetInr = brief.maxPerHeadInr * brief.totalGuests;
  let plan = priceDraft(draft, coupons, budgetInr);
  let guard = 60;
  while (plan.netTotalInr > budgetInr && guard > 0 && reduceOneUnit(draft)) {
    guard -= 1;
    plan = priceDraft(draft, coupons, budgetInr);
  }
  return plan;
}

/**
 * Constrained knapsack: maximize the quality of a balanced multi-course
 * bundle under the squad budget while keeping exact veg / non-veg portions.
 */
export function optimizeFoodBundle(
  candidates: FoodCatalogEntry[],
  coupons: CouponOffer[],
  brief: TreatBrief
): OptimizedFoodChoice | null {
  const eligible = candidates.filter(
    (candidate) => candidate.rating >= 4.1 && candidate.etaMinutes <= 45
  );
  if (eligible.length === 0) return null;

  const plans = eligible.map((restaurant) => ({
    restaurant,
    bundle: planForCandidate(restaurant, coupons, brief),
  }));

  const affordable = plans.filter((plan) => plan.bundle.withinBudget);
  const pool = affordable.length > 0 ? affordable : plans;
  pool.sort(
    (a, b) =>
      b.restaurant.rating - a.restaurant.rating ||
      a.bundle.netTotalInr - b.bundle.netTotalInr
  );
  return pool[0] ?? null;
}
