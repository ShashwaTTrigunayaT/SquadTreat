import { notFound } from "next/navigation";
import { getRoom } from "@/lib/store/squad-store";
import { RaceView } from "@/components/RaceView";

export const dynamic = "force-dynamic";

export default async function RacePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const room = await getRoom(id);
  if (!room) notFound();
  return <RaceView room={room} />;
}
