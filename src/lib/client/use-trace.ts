"use client";

import { useEffect, useState } from "react";
import type { McpTraceEvent } from "@/types/squadtreat";

export function useTraceFeed(max = 80): McpTraceEvent[] {
  const [events, setEvents] = useState<McpTraceEvent[]>([]);

  useEffect(() => {
    const source = new EventSource("/api/trace/stream");
    source.addEventListener("trace", (event) => {
      try {
        const trace = JSON.parse(
          (event as MessageEvent).data
        ) as McpTraceEvent;
        setEvents((current) => {
          const index = current.findIndex((entry) => entry.id === trace.id);
          const next =
            index >= 0
              ? current.map((entry, entryIndex) =>
                  entryIndex === index ? trace : entry
                )
              : [...current, trace];
          return next.slice(-max);
        });
      } catch {
        // Ignore malformed trace events.
      }
    });
    return () => source.close();
  }, [max]);

  return events;
}
