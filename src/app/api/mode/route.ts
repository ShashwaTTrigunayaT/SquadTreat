import { NextResponse } from "next/server";
import { getFileAuthProvider, isReplayMode } from "@/lib/mcp/client-manager";
import { getRequestUserId } from "@/lib/user-session";

export const dynamic = "force-dynamic";

export async function GET() {
  const replay = isReplayMode();
  if (replay) {
    return NextResponse.json({
      replay: true,
      foodConnected: true,
      dineoutConnected: true,
      label: "CACHED (recorded snapshot)",
    });
  }

  const userId = await getRequestUserId();
  let foodConnected = false;
  let dineoutConnected = false;

  if (userId) {
    const [foodTokens, dineoutTokens] = await Promise.all([
      getFileAuthProvider("FOOD", userId).tokens(),
      getFileAuthProvider("DINEOUT", userId).tokens(),
    ]);
    foodConnected = Boolean(foodTokens?.access_token);
    dineoutConnected = Boolean(dineoutTokens?.access_token);
  }

  const both = foodConnected && dineoutConnected;
  return NextResponse.json({
    replay: false,
    foodConnected,
    dineoutConnected,
    label: both
      ? "LIVE (Swiggy Connected)"
      : foodConnected || dineoutConnected
        ? "LIVE (1/2 Connected)"
        : "Connect Swiggy (OAuth)",
  });
}
