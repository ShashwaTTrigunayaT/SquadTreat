import { NextResponse } from "next/server";
import { loadSimVenues } from "@/lib/sim/venues";

export async function GET() {
  const venues = await loadSimVenues();
  return NextResponse.json({ venues });
}
