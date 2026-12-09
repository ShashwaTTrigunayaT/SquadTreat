import { notFound } from "next/navigation";
import { getRoom } from "@/lib/store/squad-store";
import { SquadRoom } from "@/components/SquadRoom";

export const dynamic = "force-dynamic";

export default async function VotePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const room = await getRoom(id);
  if (!room) notFound();
  return <SquadRoom initialRoom={room} />;
}
