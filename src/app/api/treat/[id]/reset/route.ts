import { NextResponse } from "next/server";
import { getRoom, mutateRoom } from "@/lib/store/squad-store";
import { buildOptions } from "@/lib/solvers/rewards-engine";

export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const room = await getRoom(id);
  if (!room) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }
  const host = room.members.find((m) => m.isHost) ?? room.members[0];
  const updated = await mutateRoom(id, (draft) => {
    draft.members = host ? [host] : [];
    if (host) {
      host.isStudentRewardsVerified = true;
      host.votedOptionId = undefined;
    }
    draft.brief.hostCapInr = undefined;
    draft.brief.splitMode = "DUTCH";
    draft.execution = null;
    draft.status = "VOTING";
    draft.options = buildOptions({
      brief: draft.brief,
      members: draft.members,
      engine: draft.engine,
    });
  });
  return NextResponse.json({ room: updated });
}