// Swiggy MCP does not expose nutrition, so we estimate per dish from a
// keyword map (calories / protein g per portion) with a sensible fallback
// based on diet + price. Carbon is estimated from veg/non-veg ratio + a
// fixed "food miles" assumption for the campus anchor.

export interface NutritionTotals {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

const DISH_MAP: Array<{ match: RegExp; cal: number; p: number; c: number; f: number }> = [
  { match: /biryani/i, cal: 420, p: 18, c: 52, f: 16 },
  { match: /butter chicken|chicken tikka/i, cal: 360, p: 28, c: 12, f: 24 },
  { match: /paneer/i, cal: 320, p: 16, c: 10, f: 24 },
  { match: /dal|daal/i, cal: 180, p: 9, c: 26, f: 6 },
  { match: /naan|roti|kulcha/i, cal: 260, p: 8, c: 42, f: 6 },
  { match: /rice/i, cal: 210, p: 4, c: 45, f: 1 },
  { match: /raita/i, cal: 80, p: 4, c: 6, f: 4 },
  { match: /jamun|gulab/i, cal: 150, p: 2, c: 30, f: 3 },
  { match: /meetha|halwa|kheer|payasam|rasmalai/i, cal: 220, p: 4, c: 34, f: 8 },
  { match: /brownie/i, cal: 380, p: 5, c: 48, f: 18 },
  { match: /dosa|idli|vada/i, cal: 200, p: 6, c: 34, f: 5 },
  { match: /samosa/i, cal: 260, p: 5, c: 28, f: 14 },
  { match: /pizza/i, cal: 285, p: 12, c: 36, f: 10 },
  { match: /burger/i, cal: 350, p: 16, c: 32, f: 16 },
  { match: /noodle|chowmein|manchurian/i, cal: 300, p: 8, c: 42, f: 10 },
  { match: /chole|chana/i, cal: 240, p: 10, c: 34, f: 6 },
  { match: /pav bhaji/i, cal: 320, p: 8, c: 40, f: 14 },
];

function estimateDish(name: string, diet: string, unitPriceInr: number): NutritionTotals {
  const hit = DISH_MAP.find((entry) => entry.match.test(name));
  if (hit) return { calories: hit.cal, proteinG: hit.p, carbsG: hit.c, fatG: hit.f };
  // fallback: ~1 kcal per rupee for veg, slightly more for non-veg, scaled
  const base = Math.max(120, Math.min(450, Math.round(unitPriceInr * 0.9)));
  const protein = diet === "NON_VEG" ? Math.round(base / 12) : Math.round(base / 18);
  const fat = Math.round(base / 22);
  const carbs = Math.round((base - protein * 4 - fat * 9) / 4);
  return { calories: base, proteinG: protein, carbsG: Math.max(10, carbs), fatG: fat };
}

export function estimateNutrition(
  items: Array<{ name: string; diet: string; qty: number; unitPriceInr: number }>
): NutritionTotals {
  const totals: NutritionTotals = { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 };
  for (const item of items) {
    const per = estimateDish(item.name, item.diet, item.unitPriceInr);
    totals.calories += per.calories * (item.qty || 1);
    totals.proteinG += per.proteinG * (item.qty || 1);
    totals.carbsG += per.carbsG * (item.qty || 1);
    totals.fatG += per.fatG * (item.qty || 1);
  }
  return {
    calories: Math.round(totals.calories),
    proteinG: Math.round(totals.proteinG),
    carbsG: Math.round(totals.carbsG),
    fatG: Math.round(totals.fatG),
  };
}

// Carbon estimate: non-veg ~2.5 kg CO2 per portion, veg ~0.6; plus 0.3 kg for
// delivery/packaging. Returns kg CO2 for the whole option.
export function estimateCarbonKg(
  items: Array<{ diet: string; qty: number }>,
  channel: "DINEOUT" | "FOOD_DELIVERY"
): number {
  let kg = channel === "FOOD_DELIVERY" ? 0.3 : 0.1;
  for (const item of items) {
    const per = item.diet === "NON_VEG" ? 2.5 : 0.6;
    kg += per * (item.qty || 1);
  }
  return Math.round(kg * 10) / 10;
}
