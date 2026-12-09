import { createHash } from "node:crypto";
import { getMongoDb } from "@/lib/mongo";
import type { McpServerName } from "@/types/squadtreat";

/**
 * Generic Mongo cache for live MCP read (DISCOVERY) responses.
 * Every successful live read is upserted; on 429/cooldown/error the last
 * real payload is served instead of a blank page. Execution tools
 * (bookings, cart mutations) are never cached or served from cache.
 */

export interface McpCacheDoc {
  key: string;
  server: McpServerName;
  tool: string;
  args: Record<string, unknown>;
  payload: Record<string, unknown>;
  fetchedAt: string;
  updatedAt: string;
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(",")}}`;
}

export function mcpCacheKey(server: McpServerName, tool: string, args: Record<string, unknown>): string {
  const raw = `${server}:${tool}:${stableStringify(args)}`;
  return createHash("sha256").update(raw).digest("hex").slice(0, 32);
}

async function getCacheCollection() {
  const db = await getMongoDb();
  return db.collection("mcp_cache");
}

export async function getCachedMcpPayload(
  server: McpServerName,
  tool: string,
  args: Record<string, unknown>
): Promise<{ payload: Record<string, unknown>; fetchedAt: string } | null> {
  try {
    const col = await getCacheCollection();
    const key = mcpCacheKey(server, tool, args);
    const doc = (await col.findOne({ key })) as McpCacheDoc | null;
    if (doc?.payload) return { payload: doc.payload, fetchedAt: doc.fetchedAt };

    // Fallback for date-keyed or restaurant-keyed tools (slots, menu, details, coupons)
    if (typeof args.restaurantId === "string" && args.restaurantId) {
      const byRest = (await col
        .find({ server, tool, "args.restaurantId": args.restaurantId })
        .sort({ updatedAt: -1 })
        .limit(1)
        .toArray()) as unknown as McpCacheDoc[];
      if (byRest[0]?.payload) {
        return { payload: byRest[0].payload, fetchedAt: byRest[0].fetchedAt };
      }
    }

    // Fallback for general discovery tools when query/addressId differs from cached warm-cache run
    if (
      tool === "get_addresses" ||
      tool === "get_food_orders" ||
      tool === "search_restaurants" ||
      tool === "search_restaurants_dineout"
    ) {
      const latest = (await col
        .find({ server, tool })
        .sort({ updatedAt: -1 })
        .limit(1)
        .toArray()) as unknown as McpCacheDoc[];
      if (latest[0]?.payload) {
        return { payload: latest[0].payload, fetchedAt: latest[0].fetchedAt };
      }
    }
    return null;
  } catch {
    return null; // cache must never break the live path
  }
}

export async function setCachedMcpPayload(
  server: McpServerName,
  tool: string,
  args: Record<string, unknown>,
  payload: Record<string, unknown>
): Promise<void> {
  try {
    const col = await getCacheCollection();
    const key = mcpCacheKey(server, tool, args);
    const now = new Date().toISOString();
    await col.updateOne(
      { key },
      {
        $set: {
          key,
          server,
          tool,
          args,
          payload,
          fetchedAt: now,
          updatedAt: now,
        },
      },
      { upsert: true }
    );
  } catch {
    // ignore cache write failures
  }
}
