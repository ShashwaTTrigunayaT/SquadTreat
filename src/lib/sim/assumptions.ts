import type { Assumptions, AssumptionMeta } from "./types";

export const ASSUMPTION_DEFAULTS: Assumptions = {
  studentsOnCampus: 4000,
  hostelShare: 0.778,
  treatsPerStudentPerMonth: 1.8,
  avgSquadSize: 6.43,
  dineOutShareBaseline: 0.59,
  adoptionRate: 0.6,
  convoyWindowMin: 15,
  maxOrdersPerConvoy: 4,
  costPerRiderTripInr: 40,
  deliveryFeePerOrderInr: 30,
  decisionMinutesOff: 27.7,
  decisionMinutesOn: 4,
  peakStartHour: 20,
  peakEndHour: 22,
  seed: 42,
};

export const ASSUMPTION_META: AssumptionMeta = {
  studentsOnCampus: { min: 500, max: 20000, default: 4000, tag: "assumption", note: "NIT Raipur campus population." },
  hostelShare: { min: 0.1, max: 0.95, default: 0.778, tag: "survey", note: "77.8% hostel residents (n=500 SquadTreat)." },
  treatsPerStudentPerMonth: { min: 0.1, max: 3, default: 1.8, tag: "survey", note: "1.80 treats/student/month (n=500)." },
  avgSquadSize: { min: 3, max: 12, default: 6.43, tag: "survey", note: "6.43 avg squad size (n=500)." },
  dineOutShareBaseline: { min: 0, max: 1, default: 0.59, tag: "survey", note: "59% baseline dine-out share (n=500)." },
  adoptionRate: { min: 0, max: 1, default: 0.6, tag: "assumption", note: "SquadTreat adoption rate." },
  convoyWindowMin: { min: 5, max: 45, default: 15, tag: "assumption", note: "Convoy merge window (min)." },
  maxOrdersPerConvoy: { min: 2, max: 10, default: 4, tag: "assumption", note: "Max orders per convoy trip." },
  costPerRiderTripInr: { min: 20, max: 120, default: 40, tag: "assumption", note: "Rider trip cost (INR)." },
  deliveryFeePerOrderInr: { min: 10, max: 80, default: 30, tag: "public", note: "Delivery fee per order (INR)." },
  decisionMinutesOff: { min: 1, max: 40, default: 27.7, tag: "survey", note: "27.7 min avg decision without SquadTreat (n=500)." },
  decisionMinutesOn: { min: 1, max: 20, default: 4, tag: "assumption", note: "Decision time with SquadTreat (min)." },
  peakStartHour: { min: 17, max: 21, default: 20, tag: "survey", note: "Peak demand start hour (8 PM, n=500)." },
  peakEndHour: { min: 19, max: 23, default: 22, tag: "survey", note: "Peak demand end hour (10 PM, n=500)." },
  seed: { min: 1, max: 999999, default: 42, tag: "assumption", note: "RNG seed." },
};

export function clampAssumptions(a: Assumptions): Assumptions {
  const out = { ...a };
  (Object.keys(ASSUMPTION_META) as (keyof Assumptions)[]).forEach((k) => {
    const m = ASSUMPTION_META[k];
    out[k] = Math.min(m.max, Math.max(m.min, out[k]));
  });
  return out;
}
