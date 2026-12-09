"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import type { TreatRoom } from "@/types/squadtreat";
import { DuelReplay } from "@/components/DuelReplay";
import { SquadLoading } from "@/components/SquadLoading";

export default function RacePage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const router = useRouter();
  const [room, setRoom] = useState<TreatRoom | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch(`/api/treat/${id}`, { cache: "no-store" });
        if (!res.ok) throw new Error("Room not found");
        const data = (await res.json()) as TreatRoom;
        if (!cancelled) setRoom(data);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "error");
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const foodTraces = (room?.traces ?? []).filter((t) => t.server === "FOOD");
  const dineoutTraces = (room?.traces ?? []).filter((t) => t.server === "DINEOUT");

  return (
    <main className="h-screen w-screen overflow-hidden px-gutter-lg py-gutter-md flex flex-col gap-gutter-sm bg-surface text-on-surface">
      {error && (
        <div className="rounded-xl border border-error-container bg-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-on-error-container">
          {error}
        </div>
      )}

      {!room && !error && (
        <div className="flex-1 flex items-center justify-center">
          <SquadLoading
            compact
            title="Preparing treat race…"
            subtitle="Syncing Swiggy Food & Dineout channels"
          />
        </div>
      )}

      {room && (
        <div className="flex-1 min-h-0 w-full max-w-7xl mx-auto flex flex-col">
          <DuelReplay
            foodTraces={foodTraces}
            dineoutTraces={dineoutTraces}
            foodMs={room.parallelRace?.foodMs ?? null}
            dineoutMs={room.parallelRace?.dineoutMs ?? null}
            options={room.options ?? []}
            onComplete={() => router.replace(`/treat/${id}`)}
          />
        </div>
      )}
    </main>
  );
}


