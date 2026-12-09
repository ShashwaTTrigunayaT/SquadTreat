"use client";

import { useRouter } from "next/navigation";
import type { TreatRoom } from "@/types/squadtreat";
import { DuelReplay } from "@/components/DuelReplay";

export function RaceView({ room }: { room: TreatRoom }) {
  const router = useRouter();
  const foodTraces = (room.traces ?? []).filter((t) => t.server === "FOOD");
  const dineoutTraces = (room.traces ?? []).filter((t) => t.server === "DINEOUT");

  return (
    <main className="min-h-[100dvh] lg:h-[100dvh] w-full lg:overflow-hidden px-2 sm:px-gutter-lg py-gutter-sm sm:py-gutter-md flex flex-col gap-gutter-sm bg-surface text-on-surface">
      <div className="flex-1 min-h-0 w-full max-w-7xl mx-auto flex flex-col">
        <DuelReplay
          foodTraces={foodTraces}
          dineoutTraces={dineoutTraces}
          foodMs={room.parallelRace?.foodMs ?? null}
          dineoutMs={room.parallelRace?.dineoutMs ?? null}
          options={room.options ?? []}
          onComplete={() => router.replace(`/treat/${room.id}`)}
        />
      </div>
    </main>
  );
}
