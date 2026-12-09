import { notFound } from "next/navigation";
import { getRoom } from "@/lib/store/squad-store";
import { BattleBoard } from "@/components/BattleBoard";

export const dynamic = "force-dynamic";

export default async function TreatPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const room = await getRoom(id);
  if (!room) notFound();
  return <BattleBoard initialRoom={room} />;
}
