import type { McpTraceEvent } from "@/types/squadtreat";
import { newId } from "@/lib/format";

type TraceListener = (event: McpTraceEvent) => void;

interface TraceGlobals {
  __squadtreatTraceEvents?: McpTraceEvent[];
  __squadtreatTraceListeners?: Set<TraceListener>;
}

const store = globalThis as unknown as TraceGlobals;
const events = (store.__squadtreatTraceEvents ??= []);
const listeners = (
  store.__squadtreatTraceListeners ??= new Set<TraceListener>()
);

const MAX_EVENTS = 300;

export function newTraceId(): string {
  return newId("trace");
}

export function emitTrace(event: McpTraceEvent): void {
  events.push(event);
  if (events.length > MAX_EVENTS) {
    events.splice(0, events.length - MAX_EVENTS);
  }
  for (const listener of listeners) {
    try {
      listener(event);
    } catch (error) {
      console.error("[trace-bus] listener failed", error);
    }
  }
}

export function getRecentTraces(limit = 80): McpTraceEvent[] {
  return events.slice(-limit);
}

export function subscribeToTraces(listener: TraceListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
