import type {
  CuratedMenuItem,
  EngineDineoutCandidate,
  EngineFoodSnapshot,
  HybridOption,
  OptionChannel,
  SquadMember,
  TreatBrief,
  TreatEngineSnapshot,
} from "@/types/squadtreat";
import { computeFairSplit } from "@/lib/solvers/fair-split";
import { estimateCarbonKg, estimateNutrition } from "@/lib/solvers/nutrition";
import { formatSlotLabel } from "@/lib/format";
import { evaluateCurfewGuard } from "@/lib/solvers/curfew-guard";

export const STUDENT_BASE_DISCOUNT = 0.2;
export const SQUAD_BONUS_DISCOUNT = 0.05;
export const SQUAD_VERIFY_THRESHOLD = 0.75;

export interface SquadUnlockStats {
  verified: number;
  totalGuests: number;
  ratio: number;
  bonusActive: boolean;
  verifiedNeededForBonus: number;
}

export function squadUnlockStats(
  members: SquadMember[],
  totalGuests: number
): SquadUnlockStats {
  const verified = members.filter(
    (member) => member.isStudentRewardsVerified
  ).length;
  const total = Math.max(1, totalGuests);
  const verifiedNeededForBonus = Math.max(
    1,
    Math.ceil(SQUAD_VERIFY_THRESHOLD * total)
  );
  return {
    verified,
    totalGuests: total,
    ratio: verified / total,
    bonusActive: verified >= verifiedNeededForBonus,
    verifiedNeededForBonus,
  };
}

function dishesForBrief(
  candidate: EngineDineoutCandidate,
  brief: TreatBrief
): EngineDineoutCandidate["signatureDishes"] {
  return candidate.signatureDishes.filter((dish) => {
    if (dish.diet === "NON_VEG" && brief.nonVegCount <= 0) return false;
    if (dish.diet === "VEG" && brief.vegCount <= 0) return false;
    return true;
  });
}

function sharedDishCategory(name: string): "DESSERT" | "BREAD_SIDE" {
  return /jamun|meetha|brownie|rasmalai|dessert|halwa|kheer|payasam/i.test(name)
    ? "DESSERT"
    : "BREAD_SIDE";
}

function buildDineoutItems(
  candidate: EngineDineoutCandidate,
  brief: TreatBrief
): CuratedMenuItem[] {
  const dishes = dishesForBrief(candidate, brief);
  const items: CuratedMenuItem[] = [];

  const addMains = (
    mains: EngineDineoutCandidate["signatureDishes"],
    portions: number
  ) => {
    if (mains.length === 0 || portions <= 0) return;
    const base = Math.floor(portions / mains.length);
    let remainder = portions % mains.length;
    for (const dish of mains) {
      let qty = base;
      if (remainder > 0) {
        qty += 1;
        remainder -= 1;
      }
      if (qty <= 0) continue;
      items.push({
        name: dish.name,
        category: "MAIN",
        qty,
        diet: dish.diet,
        unitPriceInr: dish.priceInr,
      });
    }
  };

  addMains(
    dishes.filter((dish) => dish.diet === "VEG"),
    brief.vegCount
  );
  addMains(
    dishes.filter((dish) => dish.diet === "NON_VEG"),
    brief.nonVegCount
  );

  const sharedQty = Math.max(1, Math.ceil(brief.totalGuests / 4));
  for (const dish of dishes.filter((dish) => dish.diet === "SHARED")) {
    items.push({
      name: dish.name,
      category: sharedDishCategory(dish.name),
      qty: sharedQty,
      diet: "SHARED",
      unitPriceInr: dish.priceInr,
    });
  }

  return items;
}

function buildDineoutOption(
  candidate: EngineDineoutCandidate,
  brief: TreatBrief,
  members: SquadMember[]
): HybridOption {
  const guests = Math.max(1, brief.totalGuests);
  const unlock = squadUnlockStats(members, guests);
  const studentDiscount =
    STUDENT_BASE_DISCOUNT + (unlock.bonusActive ? SQUAD_BONUS_DISCOUNT : 0);
  const grossTotal = (candidate.costForTwoInr / 2) * guests;
  const netTotal = grossTotal * (1 - candidate.prebookDiscount) * (1 - studentDiscount);

  const items = buildDineoutItems(candidate, brief);

  const fair = computeFairSplit({
    items,
    netTotalInr: netTotal,
    brief,
    members,
  });

  const offerPct = Math.round(candidate.prebookDiscount * 100);
  const studentPct = Math.round(studentDiscount * 100);

  return {
    optionId: `opt_${candidate.restaurantId}`,
    channel: "DINEOUT",
    archetype: "DINEOUT_VALUE",
    restaurantId: candidate.restaurantId,
    restaurantName: candidate.name,
    locality: candidate.locality,
    rating: candidate.rating,
    slotOrEta: candidate.slotLabel ?? "Live slot",
    appliedOfferLabel:
      candidate.slotLabel && candidate.slotLabel.length > 0
        ? `Pre-book ${offerPct}% + Student ${studentPct}%`
        : `Pre-book ${offerPct}% + Student ${studentPct}%`,
    grossTotalInr: Math.round(grossTotal),
    netTotalInr: Math.round(netTotal),
    vegPerHeadInr: Math.round(fair.vegPerHeadInr),
    nonVegPerHeadInr: Math.round(fair.nonVegPerHeadInr),
    avgPerHeadInr: Math.round(netTotal / guests),
    savingsTotalInr: Math.round(grossTotal - netTotal),
    items,
    nutrition: estimateNutrition(items),
    carbonKg: estimateCarbonKg(items, "DINEOUT"),
    withinBudget: netTotal / guests <= brief.maxPerHeadInr + 0.5,
    slotId: candidate.slotId ?? undefined,
    rawMetadata: {
      prebookDiscount: candidate.prebookDiscount,
      studentDiscount,
      squadBonusActive: unlock.bonusActive,
      costForTwoInr: candidate.costForTwoInr,
      cuisines: candidate.cuisines,
      vibeTags: candidate.vibeTags,
      slotLabel: candidate.slotLabel,
      liveSlot: candidate.liveSlot,
      latitude: 21.2497,
      longitude: 81.6069,
    },
  };
}

function buildFoodOption(
  food: EngineFoodSnapshot,
  brief: TreatBrief,
  members: SquadMember[]
): HybridOption {
  const guests = Math.max(1, brief.totalGuests);
  const unlock = squadUnlockStats(members, guests);
  const grossTotal = food.itemsTotalInr + food.packagingAndGstInr;
  const afterCoupon = Math.max(0, grossTotal - (food.coupon?.discountInr ?? 0));
  const netTotal = afterCoupon * (1 - (unlock.bonusActive ? SQUAD_BONUS_DISCOUNT : 0));

  const fair = computeFairSplit({
    items: food.items,
    netTotalInr: netTotal,
    brief,
    members,
  });

  const offerParts = [];
  if (food.coupon) offerParts.push(`${food.coupon.code} · ${food.coupon.label}`);
  if (unlock.bonusActive) offerParts.push("+5% Squad Bonus");

  return {
    optionId: `opt_${food.restaurantId}`,
    channel: "FOOD_DELIVERY",
    archetype: "HOSTEL_FEAST",
    restaurantId: food.restaurantId,
    restaurantName: food.restaurantName,
    locality: food.locality,
    rating: food.rating,
    slotOrEta: `ETA ${food.etaMinutes} min`,
    appliedOfferLabel: offerParts.length > 0 ? offerParts.join(" ") : "Live menu price",
    grossTotalInr: Math.round(grossTotal),
    netTotalInr: Math.round(netTotal),
    vegPerHeadInr: Math.round(fair.vegPerHeadInr),
    nonVegPerHeadInr: Math.round(fair.nonVegPerHeadInr),
    avgPerHeadInr: Math.round(netTotal / guests),
    savingsTotalInr: Math.round(grossTotal - netTotal),
    items: food.items,
    nutrition: estimateNutrition(food.items),
    carbonKg: estimateCarbonKg(food.items, "FOOD_DELIVERY"),
    withinBudget: netTotal / guests <= brief.maxPerHeadInr + 0.5,
    couponCode: food.coupon?.code,
    etaMinutes: food.etaMinutes,
    addressLabel: food.addressLabel,
    rawMetadata: {
      coupon: food.coupon,
      itemsTotalInr: food.itemsTotalInr,
      packagingAndGstInr: food.packagingAndGstInr,
      squadBonusActive: unlock.bonusActive,
      addressId: food.addressId,
    },
  };
}

function buildHybridCurfewOption(
  dineout: HybridOption,
  food: HybridOption,
  brief: TreatBrief,
  members: SquadMember[]
): HybridOption | null {
  const hostelCount = brief.hostelCount ?? 0;
  if (hostelCount <= 0 || brief.totalGuests < 4) return null;
  const dineoutGroup = Math.max(1, brief.totalGuests - hostelCount);
  const hostelGroup = Math.max(1, hostelCount);
  const guests = Math.max(1, brief.totalGuests);

  // Scale net totals by group size.
  const dineoutNet = Math.round(
    dineout.netTotalInr * (dineoutGroup / guests)
  );
  const foodNet = Math.round(food.netTotalInr * (hostelGroup / guests));
  const netTotal = dineoutNet + foodNet;

  const items = [...dineout.items, ...food.items];

  // Assign channels: first dineoutGroup members -> DINEOUT, rest -> FOOD.
  const memberChannels: Record<string, OptionChannel> = {};
  let dineoutSlots = dineoutGroup;
  for (const member of members) {
    if (dineoutSlots > 0) {
      memberChannels[member.id] = "DINEOUT";
      dineoutSlots -= 1;
    } else {
      memberChannels[member.id] = "FOOD_DELIVERY";
    }
  }

  const fair = computeFairSplit({
    items,
    netTotalInr: netTotal,
    brief,
    members,
    memberChannels,
  });

  const guard = evaluateCurfewGuard({
    scheduledTime: brief.scheduledTime,
    hostelCount,
    dineoutPerHeadInr: dineout.avgPerHeadInr,
    deliveryPerHeadInr: food.avgPerHeadInr,
  });

  const offerParts = ["Hybrid: dine-out + hostel drop"];
  if (guard.badge) offerParts.push(guard.badge);

  return {
    optionId: `opt_hybrid_${dineout.restaurantId}_${food.restaurantId}`,
    channel: "DINEOUT",
    archetype: "HYBRID_CURFEW_SPLIT",
    restaurantId: dineout.restaurantId,
    restaurantName: `${dineout.restaurantName} + ${food.restaurantName}`,
    locality: dineout.locality,
    rating: Math.round(((dineout.rating + food.rating) / 2) * 10) / 10,
    slotOrEta: `${dineout.slotOrEta} · drop ${food.slotOrEta}`,
    appliedOfferLabel: offerParts.join(" · "),
    grossTotalInr: dineout.grossTotalInr + food.grossTotalInr,
    netTotalInr: Math.round(netTotal),
    vegPerHeadInr: Math.round(fair.vegPerHeadInr),
    nonVegPerHeadInr: Math.round(fair.nonVegPerHeadInr),
    avgPerHeadInr: Math.round(netTotal / guests),
    savingsTotalInr: dineout.savingsTotalInr + food.savingsTotalInr,
    items,
    nutrition: estimateNutrition(items),
    carbonKg: estimateCarbonKg(items, "DINEOUT"),
    withinBudget: netTotal / guests <= brief.maxPerHeadInr + 0.5,
    rawMetadata: {
      hybrid: true,
      dineoutGroup,
      hostelGroup,
      dineoutOptionId: dineout.optionId,
      foodOptionId: food.optionId,
      curfewBadge: guard.badge,
      curfewFires: guard.fires,
    },
  };
}

/**
 * Re-prices every option against the current squad verification count and
 * picks the value + vibe Dineout archetypes. Called at generation and after
 * every room mutation so SSE viewers see prices drop live.
 */
export function buildOptions(params: {
  brief: TreatBrief;
  members: SquadMember[];
  engine: TreatEngineSnapshot;
}): HybridOption[] {
  const { brief, members, engine } = params;

  const dineoutOptions = engine.dineout.map((candidate) =>
    buildDineoutOption(candidate, brief, members)
  );

  const withinBudget = dineoutOptions.filter((option) => option.withinBudget);
  const valuePool = withinBudget.length > 0 ? withinBudget : dineoutOptions;
  const valuePick = [...valuePool].sort(
    (a, b) => a.avgPerHeadInr - b.avgPerHeadInr
  )[0];

  const vibePool = dineoutOptions.filter(
    (option) => option.optionId !== valuePick?.optionId
  );
  const vibePick = [...(vibePool.length > 0 ? vibePool : dineoutOptions)].sort(
    (a, b) => b.rating - a.rating
  )[0];

  const options: HybridOption[] = [];
  const seen = new Set<string>();

  if (valuePick) {
    options.push({ ...valuePick, archetype: "DINEOUT_VALUE" });
    seen.add(valuePick.optionId);
  }
  if (vibePick && !seen.has(vibePick.optionId)) {
    options.push({ ...vibePick, archetype: "DINEOUT_VIBE" });
    seen.add(vibePick.optionId);
  }
  let foodOption: HybridOption | null = null;
  if (engine.food) {
    foodOption = buildFoodOption(engine.food, brief, members);
    if (!seen.has(foodOption.optionId)) {
      options.push(foodOption);
    }
  }

  // Curfew hybrid (Task B)
  if ((brief.hostelCount ?? 0) > 0 && brief.totalGuests >= 4 && valuePick && foodOption) {
    const hybrid = buildHybridCurfewOption(valuePick, foodOption, brief, members);
    if (hybrid && !seen.has(hybrid.optionId)) {
      options.push(hybrid);
      seen.add(hybrid.optionId);
    }
  }

  return options;
}

export function slotLabelFor(slot: string): string {
  return formatSlotLabel(slot);
}
