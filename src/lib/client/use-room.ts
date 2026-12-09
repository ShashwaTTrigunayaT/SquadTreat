"use client";

import { useEffect, useState } from "react";
import type { TreatRoom } from "@/types/squadtreat";

export function useRoom(initialRoom: TreatRoom): TreatRoom {
  const [room, setRoom] = useState<TreatRoom>(initialRoom);

  useEffect(() => {
    setRoom(initialRoom);
  }, [initialRoom]);

  useEffect(() => {
    const source = new EventSource(`/api/treat/${initialRoom.id}/stream`);
    source.addEventListener("room", (event) => {
      try {
        const next = JSON.parse(
          (event as MessageEvent).data
        ) as TreatRoom;
        if (next && next.id === initialRoom.id) setRoom(next);
      } catch {
        // Ignore malformed events; the next update will correct state.
      }
    });
    return () => source.close();
  }, [initialRoom.id]);

  return room;
}
