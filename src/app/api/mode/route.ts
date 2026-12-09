import { NextResponse } from "next/server";
import { isReplayMode } from "@/lib/mcp/client-manager";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    replay: isReplayMode(),
    label: isReplayMode() ? "CACHED (recorded snapshot)" : "LIVE (OAuth)",
  });
}