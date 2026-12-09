import { NextResponse } from "next/server";
import { surveyAggregates, surveyAssumptions, topEntries } from "@/lib/survey";

export async function GET() {
  const aggregates = surveyAggregates();
  const assumptions = surveyAssumptions();
  return NextResponse.json({
    aggregates,
    assumptions,
    topCuisines: topEntries(aggregates.cuisineCounts, 8),
    topRestaurants: topEntries(aggregates.restaurantCounts, 10),
    topNodes: topEntries(aggregates.nodeCounts, 12),
  });
}
