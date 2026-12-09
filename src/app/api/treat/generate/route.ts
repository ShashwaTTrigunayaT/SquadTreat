import { NextResponse } from "next/server";
import type { SquadMember, TreatEngineSnapshot } from "@/types/squadtreat";
import {
  parseTreatPromptAsync,
  type TreatControls,
} from "@/lib/parser/intent-parser";
import { runDineoutScout } from "@/lib/mcp/dineout-scout";
import { runFoodFeastAgent } from "@/lib/mcp/food-feast-agent";
import { buildOptions } from "@/lib/solvers/rewards-engine";
import { createRoom, mutateRoom, getRoom } from "@/lib/store/squad-store";
import { newId } from "@/lib/format";
import { getRecentTraces } from "@/lib/mcp/trace-bus";
import {
  ensureLiveClientsConnected,
  getRateLimitState,
  isReplayMode,
  McpRateLimitError,
} from "@/lib/mcp/client-manager";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function coerceControls(value: unknown): TreatControls | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }
  const record = value as Record<string, unknown>;
  const controls: TreatControls = {};
  if (typeof record.totalGuests === "number") {
    controls.totalGuests = record.totalGuests;
  }
  if (typeof record.vegCount === "number") controls.vegCount = record.vegCount;
  if (typeof record.nonVegCount === "number") {
    controls.nonVegCount = record.nonVegCount;
  }
  if (typeof record.maxPerHeadInr === "number") {
    controls.maxPerHeadInr = record.maxPerHeadInr;
  }
  if (typeof record.campusAnchor === "string") {
    controls.campusAnchor = record.campusAnchor;
  }
  if (record.splitMode === "DUTCH" || record.splitMode === "HOST_CAPPED") {
    controls.splitMode = record.splitMode;
  }
  if (typeof record.hostCapInr === "number") {
    controls.hostCapInr = record.hostCapInr;
  }
  if (typeof record.hostelCount === "number") {
    controls.hostelCount = record.hostelCount;
  }
  return controls;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      prompt?: unknown;
      controls?: unknown;
      hostName?: unknown;
    };

    const prompt =
      typeof body.prompt === "string" ? body.prompt.slice(0, 600) : "";
    const hostName =
      typeof body.hostName === "string" && body.hostName.trim().length > 0
        ? body.hostName.trim().slice(0, 24)
        : "Host";

    const draft = await parseTreatPromptAsync(prompt, coerceControls(body.controls));
    const id = newId("treat");
    const brief = { ...draft, id };

    if (!isReplayMode()) {
      // Best-effort connect; if offline or rate-limited, scouts still run and fall back to Mongo mcp_cache.
      if (getRateLimitState().retryAfterMs <= 0) {
        try {
          await ensureLiveClientsConnected();
        } catch {
          // Allow scouts to attempt callMcpTool -> mcp_cache fallback
        }
      }
    }

    // Run scouts in parallel (live calls are still serialized inside client-manager; Mongo cache hits run concurrently).
    const [foodSettled, dineoutSettled] = await Promise.allSettled([
      runFoodFeastAgent(brief, id),
      runDineoutScout(brief, id),
    ]);
    const foodResult = foodSettled.status === "fulfilled" ? foodSettled.value : null;
    const dineoutResult = dineoutSettled.status === "fulfilled" ? dineoutSettled.value : null;
    const firstError =
      foodSettled.status === "rejected"
        ? foodSettled.reason
        : dineoutSettled.status === "rejected"
          ? dineoutSettled.reason
          : null;

    const dineout = dineoutResult ?? { candidates: [] as never[] };
    const food = foodResult ?? { snapshot: null };

    if (firstError) {
      console.error("[api/treat/generate] scout failure", {
        message: firstError instanceof Error ? firstError.message : String(firstError),
        code: (firstError as { code?: unknown })?.code,
      });
    }

    if (dineout.candidates.length === 0 && !food.snapshot) {
      if (firstError instanceof McpRateLimitError) {
        return NextResponse.json(
          {
            error: firstError.message,
            rateLimited: true,
            retryAfterMs: firstError.retryAfterMs,
          },
          { status: 429 }
        );
      }
      const reason =
        firstError instanceof Error
          ? firstError.message
          : firstError
            ? String(firstError)
            : "No live Swiggy inventory matched that brief.";
      const isRate = /429|rate|too many/i.test(reason) || (firstError as { code?: unknown })?.code === 429;
      if (isRate) {
        const retryAfterMs = getRateLimitState().retryAfterMs || 30_000;
        return NextResponse.json(
          {
            error: `Swiggy is rate limiting us. Retry in ${Math.ceil(retryAfterMs / 1000)}s.`,
            rateLimited: true,
            retryAfterMs,
          },
          { status: 429 }
        );
      }
      return NextResponse.json(
        {
          error: "No live Swiggy inventory matched that brief. Try a different time or campus anchor.",
        },
        { status: 422 }
      );
    }

    const engine: TreatEngineSnapshot = {
      dineout: dineout.candidates,
      food: food.snapshot,
    };

    const host: SquadMember = {
      id: newId("member"),
      name: hostName,
      diet: brief.vegCount >= brief.nonVegCount ? "VEG" : "NON_VEG",
      isStudentRewardsVerified: true,
      isHost: true,
      joinedAt: new Date().toISOString(),
    };
    const members = [host];
    const options = buildOptions({ brief, members, engine });

    const room = await createRoom({
      id,
      brief,
      options,
      engine,
      members,
    });

    // Attach MCP traces for the X-Ray HUD.
    const rawTraces = getRecentTraces(120).filter((t) => t.treatId === id);
    // Deduplicate by id keeping the latest status (RUNNING -> SUCCESS/ERROR).
    const byId = new Map<string, (typeof rawTraces)[number]>();
    for (const t of rawTraces) byId.set(t.id, t);
    const traces = Array.from(byId.values()).map((t) => ({
        id: t.id,
        server: t.server,
        tool: t.toolName,
        mode: isReplayMode() ? ("REPLAY" as const) : ("LIVE" as const),
        durationMs: t.latencyMs,
        argsSummary: t.requestArgs,
        responsePreview: t.responsePreview,
        status: t.status,
        phase: t.phase,
        timestamp: t.timestamp,
        totalCount: Array.isArray(t.responsePreview?.items)
          ? (t.responsePreview.totalCount as number | undefined)
          : undefined,
      }));
    const foodTraces = traces.filter((t) => t.server === "FOOD");
    const dineoutTraces = traces.filter((t) => t.server === "DINEOUT");
    const foodMs = foodTraces.length
      ? foodTraces.reduce((s, t) => s + t.durationMs, 0)
      : null;
    const dineoutMs = dineoutTraces.length
      ? dineoutTraces.reduce((s, t) => s + t.durationMs, 0)
      : null;
    const parallelRace = {
      foodMs,
      dineoutMs,
      totalMs: (foodMs ?? 0) + (dineoutMs ?? 0),
      foodToolCount: foodTraces.length,
      dineoutToolCount: dineoutTraces.length,
    };
    await mutateRoom(id, (draft) => {
      draft.traces = traces;
      draft.parallelRace = parallelRace;
    });

    const finalRoom = (await getRoom(id)) ?? room;
    return NextResponse.json({ room: finalRoom });
  } catch (error) {
    console.error("[api/treat/generate] failed", error);
    if (error instanceof McpRateLimitError) {
      return NextResponse.json(
        { error: error.message, rateLimited: true, retryAfterMs: error.retryAfterMs },
        { status: 429 }
      );
    }
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not generate a treat right now.",
      },
      { status: 500 }
    );
  }
}
