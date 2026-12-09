import fs from "node:fs";
import path from "node:path";
import type { Assumptions } from "@/lib/sim/types";

export interface SurveyRow {
  respondent_id: string;
  hostel_resident: "yes" | "no";
  treats_per_month: number;
  usual_squad_size: number;
  preferred_channel: "walk_in" | "dineout_prebooked" | "food_delivery" | string;
  peak_hour_start: number;
  peak_hour_end: number;
  decision_time_minutes: number;
  campus_node: string;
  avg_spend_per_head_inr: number;
  orders_per_week: number;
  group_order_frequency: string;
  max_wait_minutes_for_delivery: number;
  favorite_cuisine: string;
  preferred_restaurant_name: string;
  price_sensitivity: string;
  rating_threshold: number;
}

function parseCsv(text: string): SurveyRow[] {
  const lines = text.trim().split(/\r?\n/);
  if (lines.length < 2) return [];
  const header = lines[0].split(",").map((h) => h.trim());
  const idx = (k: string) => header.indexOf(k);
  const rows: SurveyRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    const cols = line.split(",");
    const get = (k: string) => (cols[idx(k)] ?? "").trim().replace(/\uFFFD/g, "'");
    const num = (k: string) => Number(get(k)) || 0;
    rows.push({
      respondent_id: get("respondent_id"),
      hostel_resident: get("hostel_resident") === "yes" ? "yes" : "no",
      treats_per_month: num("treats_per_month"),
      usual_squad_size: num("usual_squad_size"),
      preferred_channel: get("preferred_channel") || "walk_in",
      peak_hour_start: num("peak_hour_start"),
      peak_hour_end: num("peak_hour_end"),
      decision_time_minutes: num("decision_time_minutes"),
      campus_node: get("campus_node"),
      avg_spend_per_head_inr: num("avg_spend_per_head_inr"),
      orders_per_week: num("orders_per_week"),
      group_order_frequency: get("group_order_frequency"),
      max_wait_minutes_for_delivery: num("max_wait_minutes_for_delivery"),
      favorite_cuisine: get("favorite_cuisine"),
      preferred_restaurant_name: get("preferred_restaurant_name"),
      price_sensitivity: get("price_sensitivity"),
      rating_threshold: num("rating_threshold"),
    });
  }
  return rows;
}

let cachedRows: SurveyRow[] | null = null;

export function loadSurvey(): SurveyRow[] {
  if (cachedRows) return cachedRows;
  const candidates = [
    path.join(process.cwd(), "SquadTreat.csv"),
    path.join(process.cwd(), "survey", "SquadTreat.csv"),
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        const text = fs.readFileSync(p, "utf8");
        cachedRows = parseCsv(text);
        return cachedRows;
      }
    } catch {
      // try next candidate
    }
  }
  cachedRows = [];
  return cachedRows;
}

function mean(nums: number[]): number {
  if (nums.length === 0) return 0;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

function counts<T extends string>(arr: T[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const v of arr) out[v] = (out[v] ?? 0) + 1;
  return out;
}

export interface SurveyAggregates {
  n: number;
  hostelShare: number;
  treatsPerStudentPerMonth: number;
  avgSquadSize: number;
  dineOutShareBaseline: number;
  peakStartHour: number;
  peakEndHour: number;
  decisionMinutesOff: number;
  avgSpendPerHead: number;
  avgOrdersPerWeek: number;
  maxWaitMinutes: number;
  avgRatingThreshold: number;
  channelCounts: Record<string, number>;
  cuisineCounts: Record<string, number>;
  restaurantCounts: Record<string, number>;
  nodeCounts: Record<string, number>;
  priceSensitivityCounts: Record<string, number>;
}

export function surveyAggregates(): SurveyAggregates {
  const rows = loadSurvey();
  if (rows.length === 0) {
    return {
      n: 500,
      hostelShare: 0.778,
      treatsPerStudentPerMonth: 1.8,
      avgSquadSize: 6.43,
      dineOutShareBaseline: 0.59,
      peakStartHour: 20,
      peakEndHour: 22,
      decisionMinutesOff: 27.7,
      avgSpendPerHead: 268,
      avgOrdersPerWeek: 2.24,
      maxWaitMinutes: 41,
      avgRatingThreshold: 3.93,
      channelCounts: { dineout_prebooked: 165, walk_in: 130, food_delivery: 205 },
      cuisineCounts: { "North Indian": 155, Biryani: 112, Pizza: 88, Chinese: 79, "South Indian": 66 },
      restaurantCounts: {
        "Barbeque Nation": 78,
        "Hotel Babylon": 64,
        "Saffron Greens": 52,
        "Biryani Junction": 48,
        "Punjabi Dhaba": 45,
        "Tandoori Nights": 41,
      },
      nodeCounts: {
        "Gate 1": 115,
        "Sirpur": 72,
        "Mainpat": 68,
        "Chitrakot": 62,
        "Malhar": 55,
        "Girls Hostels": 58,
        "Kota": 40,
        "Samta Colony": 30,
      },
      priceSensitivityCounts: { high: 235, medium: 195, low: 70 },
    };
  }
  const n = rows.length || 1;
  const hostelShare = rows.filter((r) => r.hostel_resident === "yes").length / n;
  const walkIn = rows.filter((r) => r.preferred_channel === "walk_in").length;
  const prebooked = rows.filter((r) => r.preferred_channel === "dineout_prebooked").length;
  const delivery = rows.filter((r) => r.preferred_channel === "food_delivery").length;
  const dineOutShareBaseline = (walkIn + prebooked) / (walkIn + prebooked + delivery || 1);
  const cuisineCounts = counts(rows.map((r) => r.favorite_cuisine).filter(Boolean));
  const restaurantCounts = counts(rows.map((r) => r.preferred_restaurant_name).filter(Boolean));
  const nodeCounts = counts(rows.map((r) => r.campus_node));
  const priceSensitivityCounts = counts(rows.map((r) => r.price_sensitivity).filter(Boolean));
  return {
    n: rows.length,
    hostelShare: Math.round(hostelShare * 1000) / 1000,
    treatsPerStudentPerMonth: Math.round(mean(rows.map((r) => r.treats_per_month)) * 100) / 100,
    avgSquadSize: Math.round(mean(rows.map((r) => r.usual_squad_size)) * 100) / 100,
    dineOutShareBaseline: Math.round(dineOutShareBaseline * 1000) / 1000,
    peakStartHour: Math.round(mean(rows.map((r) => r.peak_hour_start))),
    peakEndHour: Math.round(mean(rows.map((r) => r.peak_hour_end))),
    decisionMinutesOff: Math.round(mean(rows.map((r) => r.decision_time_minutes)) * 10) / 10,
    avgSpendPerHead: Math.round(mean(rows.map((r) => r.avg_spend_per_head_inr))),
    avgOrdersPerWeek: Math.round(mean(rows.map((r) => r.orders_per_week)) * 100) / 100,
    maxWaitMinutes: Math.round(mean(rows.map((r) => r.max_wait_minutes_for_delivery))),
    avgRatingThreshold: Math.round(mean(rows.map((r) => r.rating_threshold)) * 100) / 100,
    channelCounts: counts(rows.map((r) => r.preferred_channel)),
    cuisineCounts,
    restaurantCounts,
    nodeCounts,
    priceSensitivityCounts,
  };
}

export function surveyAssumptions(): Assumptions {
  const a = surveyAggregates();
  return {
    studentsOnCampus: 4000,
    hostelShare: a.hostelShare,
    treatsPerStudentPerMonth: a.treatsPerStudentPerMonth,
    avgSquadSize: a.avgSquadSize,
    dineOutShareBaseline: a.dineOutShareBaseline,
    adoptionRate: 0.6,
    convoyWindowMin: 15,
    maxOrdersPerConvoy: 4,
    costPerRiderTripInr: 40,
    deliveryFeePerOrderInr: 30,
    decisionMinutesOff: a.decisionMinutesOff,
    decisionMinutesOn: 4,
    peakStartHour: a.peakStartHour,
    peakEndHour: a.peakEndHour,
    seed: 42,
  };
}

export function topEntries(record: Record<string, number>, limit = 8): { name: string; count: number }[] {
  return Object.entries(record)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}
