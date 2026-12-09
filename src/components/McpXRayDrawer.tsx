"use client";

import { useEffect, useMemo, useState } from "react";
import type { McpTraceEvent } from "@/types/squadtreat";
import { useTraceFeed } from "@/lib/client/use-trace";

const SERVER_TONES: Record<string, string> = {
  DINEOUT: "bg-secondary-container text-on-secondary-container",
  FOOD: "bg-primary-tint text-on-primary-tint",
};

function TraceRow({
  trace,
  expanded,
  onToggle,
}: {
  trace: McpTraceEvent;
  expanded: boolean;
  onToggle: () => void;
}) {
  const running = trace.status === "RUNNING";
  return (
    <li className="rounded-md border border-outline-variant bg-surface-container-lowest">
      <button type="button" onClick={onToggle} className="flex w-full items-center gap-gutter-sm px-gutter-sm py-gutter-sm text-left">
        <span className="material-symbols-outlined text-[16px] text-outline" aria-hidden="true">
          {expanded ? "expand_more" : "chevron_right"}
        </span>
        <span
          className={`font-mono text-mono-sm px-gutter-sm py-gutter-xs rounded-full shrink-0 ${SERVER_TONES[trace.server]}`}
        >
          {trace.server}
        </span>
        <span className="min-w-0 flex-1 truncate font-mono text-mono-sm text-on-surface">
          {trace.toolName}
        </span>
        <span
          className={`font-mono text-mono-sm shrink-0 ${
            trace.status === "ERROR" ? "text-error" : running ? "text-primary" : "text-tertiary"
          }`}
        >
          {running ? "running" : trace.status === "ERROR" ? "error" : `${trace.latencyMs}ms`}
        </span>
      </button>
      {expanded && (
        <div className="border-t border-outline-variant px-gutter-sm py-gutter-sm">
          <div className="mb-gutter-sm flex flex-wrap gap-gutter-xs font-mono text-mono-sm text-on-surface-variant">
            <span className="rounded-full bg-surface-container-low px-gutter-sm py-gutter-xs">
              {trace.phase}
            </span>
            <span className="rounded-full bg-surface-container-low px-gutter-sm py-gutter-xs">
              {new Date(trace.timestamp).toLocaleTimeString("en-IN", {
                hour: "numeric",
                minute: "2-digit",
                second: "2-digit",
              })}
            </span>
            <span className="rounded-full bg-surface-container-low px-gutter-sm py-gutter-xs">
              {trace.simulated ? "CACHED SNAPSHOT" : "LIVE MCP"}
            </span>
          </div>
          <pre className="scroll-thin max-h-56 overflow-auto rounded-md bg-on-surface p-gutter-sm font-mono text-mono-sm leading-relaxed text-surface-container">
{JSON.stringify({ request: trace.requestArgs, response: trace.responsePreview }, null, 2)}
          </pre>
        </div>
      )}
    </li>
  );
}

export function McpXRayDrawer() {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [warming, setWarming] = useState(false);
  const [warmStatus, setWarmStatus] = useState<string | null>(null);
  const [replayMode, setReplayMode] = useState<boolean | null>(null);
  const traces = useTraceFeed();

  useEffect(() => {
    fetch("/api/mode", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (typeof d?.replay === "boolean") setReplayMode(d.replay);
      })
      .catch(() => {});
  }, [open]);

  async function stuffMongoCache() {
    if (warming) return;
    setWarming(true);
    setWarmStatus("Fetching live Swiggy MCP data into MongoDB until 429…");
    try {
      const res = await fetch("/api/mcp/warm-cache", { method: "POST" });
      const data = (await res.json()) as {
        ok?: boolean;
        stoppedOn429?: boolean;
        retryAfterMs?: number;
        cachedCount?: number;
        error?: string;
        message?: string;
      };
      if (!res.ok || !data.ok) {
        setWarmStatus(data.error ?? "Failed to warm cache.");
      } else if (data.message) {
        setWarmStatus(data.message);
      } else if (data.stoppedOn429) {
        const secs = Math.max(1, Math.ceil((data.retryAfterMs ?? 30000) / 1000));
        setWarmStatus(`Cached ${data.cachedCount ?? 0} live MCP calls into MongoDB (stopped on 429, cooldown ${secs}s).`);
      } else {
        setWarmStatus(`Cached ${data.cachedCount ?? 0} live MCP calls into MongoDB.`);
      }
    } catch (err) {
      setWarmStatus(err instanceof Error ? err.message : "Warm cache error.");
    } finally {
      setWarming(false);
    }
  }

  useEffect(() => {
    const toggle = () => setOpen((value) => !value);
    window.addEventListener("squadtreat:xray", toggle);
    return () => window.removeEventListener("squadtreat:xray", toggle);
  }, []);

  const finished = useMemo(() => traces.filter((trace) => trace.status !== "RUNNING"), [traces]);
  const simulated =
    traces.length > 0
      ? Boolean(traces[traces.length - 1].simulated)
      : replayMode ?? true;
  const foodLatency = finished
    .filter((trace) => trace.server === "FOOD")
    .reduce((sum, trace) => sum + trace.latencyMs, 0);
  const dineoutLatency = finished
    .filter((trace) => trace.server === "DINEOUT")
    .reduce((sum, trace) => sum + trace.latencyMs, 0);

  if (!open) return null;

  return (
    <aside className="fixed inset-y-0 right-0 z-50 w-full max-w-md overflow-hidden border-l border-outline-variant bg-surface-container-lowest shadow-[0_-8px_40px_rgba(15,23,42,0.18)] flex flex-col">
      <div className="flex items-start justify-between gap-gutter-sm border-b border-outline-variant px-gutter-lg py-gutter-md">
        <div>
          <p className="font-headline text-headline-md text-on-surface">Swiggy MCP X-Ray</p>
          <p className="font-body text-body-sm text-on-surface-variant">
            Parallel JSON-RPC across both servers · Food {foodLatency || "n/a"}ms · Dineout{" "}
            {dineoutLatency || "n/a"}ms
          </p>
        </div>
        <div className="flex items-center gap-gutter-sm">
          <span
            className={`font-mono text-mono-sm px-gutter-md py-gutter-xs rounded-full border shadow-sm ${
              simulated
                ? "bg-surface-container-low text-on-surface-variant border-outline-variant"
                : "bg-primary-tint text-primary border-primary/20"
            }`}
          >
            {simulated ? "CACHED" : "LIVE (OAuth)"}
          </span>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="grid h-7 w-7 place-items-center rounded-full text-outline hover:bg-surface-container-low"
            aria-label="Close MCP X-Ray"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>
      </div>

      <div className="border-b border-outline-variant bg-surface-container-low/60 px-gutter-lg py-gutter-sm flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[11px] text-on-surface-variant">
            MongoDB mcp_cache warmer
          </span>
          <button
            type="button"
            disabled={warming}
            onClick={stuffMongoCache}
            className="rounded-full bg-primary text-on-primary px-3 py-1 text-xs font-label font-semibold hover:opacity-95 disabled:opacity-50 transition"
          >
            {warming ? "Stuffing Mongo…" : "Stuff Mongo Cache (until 429)"}
          </button>
        </div>
        {warmStatus && (
          <p className="font-mono text-[11px] text-on-surface bg-surface-container-lowest border border-outline-variant rounded-md px-2.5 py-1.5">
            {warmStatus}
          </p>
        )}
      </div>

      <div className="scroll-thin flex-1 overflow-y-auto p-gutter-md">
        {traces.length === 0 ? (
          <div className="grid place-items-center gap-gutter-sm px-gutter-lg py-gutter-xl text-center">
            <span className="material-symbols-outlined text-[28px] text-outline" aria-hidden="true">
              activity_zone
            </span>
            <p className="font-title text-title-md text-on-surface">No MCP calls yet</p>
            <p className="max-w-[260px] font-body text-body-sm text-on-surface-variant">
              Generate a treat and every Dineout and Food tool call streams here live.
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-gutter-sm">
            {[...traces].reverse().map((trace, index) => (
              <TraceRow
                key={`${trace.id}-${trace.status}-${index}`}
                trace={trace}
                expanded={Boolean(expanded[trace.id])}
                onToggle={() =>
                  setExpanded((current) => ({ ...current, [trace.id]: !current[trace.id] }))
                }
              />
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
