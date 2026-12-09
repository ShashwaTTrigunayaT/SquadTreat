import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { UnauthorizedError } from "@modelcontextprotocol/sdk/client/auth.js";
import type {
  McpPhase,
  McpServerName,
  McpTraceEvent,
} from "@/types/squadtreat";
import { emitTrace, newTraceId } from "@/lib/mcp/trace-bus";
import { replayToolCall } from "@/lib/mcp/replay-vault";
import { FileOAuthProvider } from "@/lib/mcp/token-store";
import { getCachedMcpPayload, setCachedMcpPayload } from "@/lib/mcp-cache";
import { getRequestUserId } from "@/lib/user-session";

const SERVER_URLS: Record<McpServerName, string> = {
  FOOD: process.env.SWIGGY_FOOD_MCP_URL ?? "https://mcp.swiggy.com/food",
  DINEOUT: process.env.SWIGGY_DINEOUT_MCP_URL ?? "https://mcp.swiggy.com/dineout",
};

const CALL_GAP_MS = 400;
const DEFAULT_429_COOLDOWN_MS = 30_000;

export function isReplayMode(): boolean {
  const value = (process.env.USE_REPLAY_VAULT ?? "true").trim().toLowerCase();
  return value !== "false" && value !== "0" && value !== "off";
}

export function getMcpServerUrl(server: McpServerName): string {
  return SERVER_URLS[server];
}

interface RateLimitState {
  cooldownUntil: number;
  lastStatus: number | null;
}

interface McpGlobals {
  __squadtreatClients?: Map<string, Client>;
  __squadtreatAuthProviders?: Map<string, FileOAuthProvider>;
  __squadtreatConnects?: Map<string, Promise<Client>>;
  __squadtreatLiveQueue?: Promise<unknown>;
  __squadtreatRateLimit?: RateLimitState;
  __squadtreatLastCallAt?: number;
}

const store = globalThis as unknown as McpGlobals;
const clients = (store.__squadtreatClients ??= new Map<string, Client>());
const providers = (store.__squadtreatAuthProviders ??= new Map<
  string,
  FileOAuthProvider
>());
const connects = (store.__squadtreatConnects ??= new Map<
  string,
  Promise<Client>
>());

function scopedKey(userId: string, server: McpServerName): string {
  return `${userId}:${server}`;
}
if (!store.__squadtreatRateLimit) {
  store.__squadtreatRateLimit = { cooldownUntil: 0, lastStatus: null };
}
const rateLimit = store.__squadtreatRateLimit;
if (typeof store.__squadtreatLastCallAt !== "number") {
  store.__squadtreatLastCallAt = 0;
}

export function getRateLimitState(): { retryAfterMs: number; cooldownUntil: number } {
  const retryAfterMs = Math.max(0, rateLimit.cooldownUntil - Date.now());
  return { retryAfterMs, cooldownUntil: rateLimit.cooldownUntil };
}

function setRateLimitCooldown(ms: number): void {
  const until = Date.now() + Math.max(ms, 0);
  if (until > rateLimit.cooldownUntil) {
    rateLimit.cooldownUntil = until;
    rateLimit.lastStatus = 429;
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function getFileAuthProvider(
  server: McpServerName,
  userId: string,
  callbackUrl?: string
): FileOAuthProvider {
  const key = callbackUrl ? `${userId}:${server}:${callbackUrl}` : scopedKey(userId, server);
  let provider = providers.get(key);
  if (!provider) {
    provider = new FileOAuthProvider(server, new URL(SERVER_URLS[server]), userId, callbackUrl);
    providers.set(key, provider);
  }
  return provider;
}

async function connectClient(server: McpServerName, userId: string): Promise<Client> {
  const authProvider = getFileAuthProvider(server, userId);
  const existingTokens = await authProvider.tokens();
  if (!existingTokens?.access_token) {
    throw new UnauthorizedError(
      `Swiggy ${server} MCP requires OAuth. Open /api/mcp/auth?server=${server.toLowerCase()} to authorize.`
    );
  }

  const client = new Client(
    { name: "squadtreat", version: "0.1.0" },
    { capabilities: {} }
  );
  const transport = new StreamableHTTPClientTransport(
    new URL(SERVER_URLS[server]),
    { authProvider }
  );

  try {
    await client.connect(transport);
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      throw new Error(
        `Swiggy ${server} MCP requires OAuth. Open /api/mcp/auth?server=${server.toLowerCase()} to authorize, or keep USE_REPLAY_VAULT=true for the demo.`
      );
    }
    if (isRateLimit(error)) {
      const retryAfterMs = parseRetryAfterMs(error);
      setRateLimitCooldown(retryAfterMs);
      throw new McpRateLimitError(retryAfterMs);
    }
    throw error;
  }

  clients.set(scopedKey(userId, server), client);
  return client;
}

export async function getLiveClient(
  server: McpServerName,
  explicitUserId?: string
): Promise<Client> {
  const userId = explicitUserId ?? (await getRequestUserId());
  if (!userId) {
    throw new UnauthorizedError("User session required for Swiggy MCP.");
  }

  const key = scopedKey(userId, server);
  const existing = clients.get(key);
  if (existing) return existing;

  const inflight = connects.get(key);
  if (inflight) return inflight;

  // Connect sequentially across servers to avoid a handshake burst.
  const connectPromise = (async () => {
    // Ensure FOOD connects before DINEOUT when both are cold.
    if (server === "DINEOUT") {
      const foodKey = scopedKey(userId, "FOOD");
      const foodExisting = clients.get(foodKey);
      const foodInflight = connects.get(foodKey);
      if (!foodExisting && foodInflight) {
        try {
          await foodInflight;
        } catch {
          // ignore; dineout can still attempt
        }
      }
    }
    return connectClient(server, userId);
  })();

  connects.set(key, connectPromise);
  try {
    return await connectPromise;
  } finally {
    // keep the resolved client in `clients`; drop the inflight promise
    if (connects.get(key) === connectPromise) {
      connects.delete(key);
    }
  }
}

/**
 * Eagerly connect FOOD then DINEOUT in order (used before a generate run).
 * Never throws auth/connect errors here? it throws so caller can report honestly.
 */
export async function ensureLiveClientsConnected(): Promise<void> {
  await getLiveClient("FOOD");
  await delay(300);
  await getLiveClient("DINEOUT");
}

function phaseForTool(server: McpServerName, toolName: string): McpPhase {
  if (server === "DINEOUT") {
    return toolName === "book_table" ? "EXECUTION" : "DISCOVERY";
  }
  if (
    toolName === "flush_food_cart" ||
    toolName === "update_food_cart" ||
    toolName === "apply_food_coupon" ||
    toolName === "get_food_cart"
  ) {
    return "EXECUTION";
  }
  return "DISCOVERY";
}

function sanitize(value: unknown, depth = 0): unknown {
  if (value === null || typeof value === "boolean") return value;
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    return value.length > 220 ? `${value.slice(0, 220)}...` : value;
  }
  if (depth >= 5) return "[truncated]";
  if (Array.isArray(value)) {
    return value.slice(0, 8).map((entry) => sanitize(entry, depth + 1));
  }
  if (typeof value === "object") {
    const output: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(
      value as Record<string, unknown>
    ).slice(0, 24)) {
      output[key] = sanitize(entry, depth + 1);
    }
    return output;
  }
  return String(value);
}

function truncateArrays(value: unknown, depth = 0): unknown {
  if (value === null || typeof value === "boolean") return value;
  if (typeof value === "number" || typeof value === "string") return value;
  if (depth >= 6) return "[truncated]";
  if (Array.isArray(value)) {
    const sliced = value.slice(0, 3).map((entry) => truncateArrays(entry, depth + 1));
    const out: Record<string, unknown> = { items: sliced, totalCount: value.length };
    return out;
  }
  if (typeof value === "object") {
    const output: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>).slice(0, 24)) {
      output[key] = truncateArrays(entry, depth + 1);
    }
    return output;
  }
  return String(value);
}

function previewPayload(payload: unknown): Record<string, unknown> {
  const sanitized = sanitize(payload);
  if (sanitized && typeof sanitized === "object" && !Array.isArray(sanitized)) {
    return sanitized as Record<string, unknown>;
  }
  return { value: sanitized };
}

function previewResponse(payload: unknown): Record<string, unknown> {
  const truncated = truncateArrays(payload);
  if (truncated && typeof truncated === "object" && !Array.isArray(truncated)) {
    return truncated as Record<string, unknown>;
  }
  return { value: truncated };
}

/**
 * Prefer structuredContent, then fall back to parsing the first text content
 * part, exactly as required by the MCP spec.
 */
export function extractMcpJson(result: unknown): Record<string, unknown> {
  if (!result || typeof result !== "object") return {};
  const record = result as Record<string, unknown>;
  if (
    record.structuredContent &&
    typeof record.structuredContent === "object" &&
    !Array.isArray(record.structuredContent)
  ) {
    const structured = {
      ...(record.structuredContent as Record<string, unknown>),
    };
    if (record._meta && typeof record._meta === "object") {
      structured._meta = record._meta;
    }
    const content = record.content;
    if (Array.isArray(content)) {
      for (const part of content) {
        if (
          part &&
          typeof part === "object" &&
          (part as Record<string, unknown>).type === "text" &&
          typeof (part as Record<string, unknown>).text === "string"
        ) {
          structured.__text = (part as Record<string, unknown>).text;
          break;
        }
      }
    }
    return structured;
  }
  const content = record.content;
  if (Array.isArray(content)) {
    for (const part of content) {
      if (!part || typeof part !== "object") continue;
      const candidate = part as Record<string, unknown>;
      if (candidate.type === "text" && typeof candidate.text === "string") {
        try {
          const parsed = JSON.parse(candidate.text);
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            const out = parsed as Record<string, unknown>;
            if (record._meta && typeof record._meta === "object" && !("_meta" in out)) {
              out._meta = record._meta;
            }
            return out;
          }
        } catch {
          // Not JSON, keep looking.
        }
      }
    }
  }
  return record;
}

function isRateLimit(error: unknown): boolean {
  if (!error) return false;
  const code = (error as { code?: number }).code;
  if (code === 429) return true;
  const msg = error instanceof Error ? error.message : String(error);
  return /\b429\b/.test(msg) || /too many/i.test(msg) || /rate limit/i.test(msg);
}

function parseRetryAfterMs(error: unknown): number {
  // The MCP SDK doesn't expose headers; default to 30s.
  // (If a header ever surfaces on the error, honor it.)
  const anyErr = error as { headers?: Record<string, string>; response?: { headers?: { get?: (k: string) => string | null } } };
  const header =
    anyErr?.headers?.["retry-after"] ??
    anyErr?.response?.headers?.get?.("retry-after") ??
    null;
  if (header) {
    const seconds = Number(header);
    if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000;
    const date = Date.parse(header);
    if (Number.isFinite(date)) return Math.max(0, date - Date.now());
  }
  return DEFAULT_429_COOLDOWN_MS;
}

export class McpRateLimitError extends Error {
  retryAfterMs: number;
  constructor(retryAfterMs: number) {
    const secs = Math.max(1, Math.ceil(retryAfterMs / 1000));
    super(`Swiggy is rate limiting us (429). Retrying in ${secs}s.`);
    this.name = "McpRateLimitError";
    this.retryAfterMs = retryAfterMs;
  }
}

function runSerialized<T>(fn: () => Promise<T>): Promise<T> {
  const prev = (store.__squadtreatLiveQueue ?? Promise.resolve()) as Promise<unknown>;
  const result = prev.then(fn, fn);
  // Enforce a gap after live calls that succeeded; skip delay when fast-failing locally (unauth / 429 cooldown).
  store.__squadtreatLiveQueue = result.then(
    async () => {
      store.__squadtreatLastCallAt = Date.now();
      await delay(CALL_GAP_MS);
    },
    async (err) => {
      if (err instanceof UnauthorizedError || err instanceof McpRateLimitError) {
        return;
      }
      store.__squadtreatLastCallAt = Date.now();
      await delay(CALL_GAP_MS);
    }
  );
  return result;
}

async function waitForCooldownOrThrow(): Promise<void> {
  const { retryAfterMs } = getRateLimitState();
  if (retryAfterMs > 0) {
    throw new McpRateLimitError(retryAfterMs);
  }
}

async function callLiveTool(
  server: McpServerName,
  toolName: string,
  args: Record<string, unknown>
): Promise<Record<string, unknown>> {
  return runSerialized(async () => {
    await waitForCooldownOrThrow();
    try {
      const client = await getLiveClient(server);
      const result = await client.callTool({ name: toolName, arguments: args });
      return extractMcpJson(result);
    } catch (error) {
      if (isRateLimit(error)) {
        const retryAfterMs = parseRetryAfterMs(error);
        setRateLimitCooldown(retryAfterMs);
        throw new McpRateLimitError(retryAfterMs);
      }
      throw error;
    }
  });
}

const PERSONAL_TOOLS = new Set([
  "get_addresses",
  "get_food_orders",
  "get_food_cart",
  "update_food_cart",
  "flush_food_cart",
  "apply_food_coupon",
]);

function isPersonalTool(toolName: string): boolean {
  return PERSONAL_TOOLS.has(toolName);
}

export interface McpCallOptions {
  treatId?: string;
  phase?: McpPhase;
}

export async function callMcpTool(
  server: McpServerName,
  toolName: string,
  args: Record<string, unknown>,
  options?: McpCallOptions
): Promise<Record<string, unknown>> {
  const phase = options?.phase ?? phaseForTool(server, toolName);
  const startedAt = Date.now();
  const baseEvent: McpTraceEvent = {
    id: newTraceId(),
    timestamp: new Date().toISOString(),
    server,
    toolName,
    phase,
    status: "RUNNING",
    latencyMs: 0,
    requestArgs: previewPayload(args),
    responsePreview: {},
    treatId: options?.treatId,
    simulated: isReplayMode(),
  };
  emitTrace(baseEvent);

  try {
    let payload: Record<string, unknown>;
    const simulated = isReplayMode();
    let servedFromCache = false;

    if (simulated) {
      payload = await replayToolCall(server, toolName, args);
    } else {
      const canUseSharedCache = phase === "DISCOVERY" && !isPersonalTool(toolName);
      try {
        payload = await callLiveTool(server, toolName, args);
        if (canUseSharedCache) {
          void setCachedMcpPayload(server, toolName, args, payload);
        }
      } catch (liveErr) {
        if (canUseSharedCache) {
          const cached = await getCachedMcpPayload(server, toolName, args);
          if (cached) {
            payload = cached.payload;
            servedFromCache = true;
          } else {
            throw liveErr;
          }
        } else {
          throw liveErr;
        }
      }
    }

    emitTrace({
      ...baseEvent,
      status: "SUCCESS",
      latencyMs: Date.now() - startedAt,
      responsePreview: {
        ...previewResponse(payload),
        ...(servedFromCache ? { __cachedFromMongo: true } : {}),
      },
      simulated,
    });
    return payload;
  } catch (error) {
    const rateLimited = isRateLimit(error) || error instanceof McpRateLimitError;
    if (rateLimited && !(error instanceof McpRateLimitError)) {
      // make sure cooldown is set even if thrown from somewhere unexpected
      setRateLimitCooldown(parseRetryAfterMs(error));
    }
    emitTrace({
      ...baseEvent,
      status: "ERROR",
      latencyMs: Date.now() - startedAt,
      responsePreview: {
        error: error instanceof Error ? error.message : String(error),
        ...(rateLimited ? { httpStatus: 429, rateLimited: true } : {}),
      },
    });
    throw error;
  }
}
