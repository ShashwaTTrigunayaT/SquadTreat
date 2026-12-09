import { NextResponse } from "next/server";
import type { DietType, SquadMember } from "@/types/squadtreat";
import { getRoom, mutateRoom } from "@/lib/store/squad-store";
import { buildOptions } from "@/lib/solvers/rewards-engine";
import { newId } from "@/lib/format";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const AVATAR_SET = new Set([
  "🦊",
  "🐼",
  "🐯",
  "🦁",
  "🐸",
  "🦉",
  "🐵",
  "🐧",
  "🐨",
  "🦄",
]);

function cleanName(value: unknown, fallback = "Friend"): string {
  if (typeof value !== "string") return fallback;
  const cleaned = value.replace(/[<>]/g, "").trim().slice(0, 24);
  return cleaned.length > 0 ? cleaned : fallback;
}

function cleanAvatar(value: unknown): string | undefined {
  return typeof value === "string" && AVATAR_SET.has(value)
    ? value
    : undefined;
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const room = await getRoom(id);
  if (!room) {
    return NextResponse.json({ error: "Treat room not found" }, { status: 404 });
  }

  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  if (!body) {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const action = typeof body.action === "string" ? body.action : "update";
  let joinedMemberId: string | null = null;

  if (action !== "join") {
    const memberId = typeof body.memberId === "string" ? body.memberId : "";
    const member = room.members.find((entry) => entry.id === memberId);
    if (!member) {
      return NextResponse.json(
        { error: "Squad member not found in this room" },
        { status: 404 }
      );
    }
    if (action === "kick") {
      if (!member.isHost) {
        return NextResponse.json(
          { error: "Only the room host can remove members." },
          { status: 403 }
        );
      }
      const targetMemberId =
        typeof body.targetMemberId === "string" ? body.targetMemberId : "";
      if (!targetMemberId || targetMemberId === memberId) {
        return NextResponse.json(
          { error: "Choose another squad member to remove." },
          { status: 400 }
        );
      }
      if (!room.members.some((entry) => entry.id === targetMemberId)) {
        return NextResponse.json(
          { error: "Target squad member not found." },
          { status: 404 }
        );
      }
    }
    if (
      typeof body.optionId === "string" &&
      body.optionId.length > 0 &&
      !room.options.some((option) => option.optionId === body.optionId)
    ) {
      return NextResponse.json({ error: "Unknown option" }, { status: 400 });
    }
  }

  const updated = await mutateRoom(id, (draft) => {
    if (action === "kick") {
      const targetMemberId =
        typeof body.targetMemberId === "string" ? body.targetMemberId : "";
      draft.members = draft.members.filter(
        (entry) => entry.id !== targetMemberId
      );
    } else if (action === "join") {
      const diet: DietType = body.diet === "NON_VEG" ? "NON_VEG" : "VEG";
      const member: SquadMember = {
        id: newId("member"),
        name: cleanName(body.name, "Squadie"),
        avatar: cleanAvatar(body.avatar) ?? "🦊",
        diet,
        isStudentRewardsVerified: false,
        isHost: false,
        joinedAt: new Date().toISOString(),
      };
      draft.members.push(member);
      joinedMemberId = member.id;
    } else {
      const member = draft.members.find(
        (entry) => entry.id === (body.memberId as string)
      );
      if (!member) return;
      if (typeof body.name === "string" && body.name.trim().length > 0) {
        member.name = cleanName(body.name, member.name);
      }
      if (body.diet === "VEG" || body.diet === "NON_VEG") {
        member.diet = body.diet;
      }
      const avatar = cleanAvatar(body.avatar);
      if (avatar) member.avatar = avatar;
      if (body.splitMode === "DUTCH" || body.splitMode === "HOST_CAPPED") {
        draft.brief.splitMode = body.splitMode;
        if (body.splitMode === "HOST_CAPPED") {
          const requested =
            typeof body.hostCapInr === "number" &&
            Number.isFinite(body.hostCapInr)
              ? Math.round(body.hostCapInr)
              : draft.brief.hostCapInr ?? 2000;
          draft.brief.hostCapInr = Math.min(Math.max(requested, 0), 20000);
        }
      }
      if (body.verified === true) {
        member.isStudentRewardsVerified = true;
      }
      if (body.claimHost === true) {
        if (!member.isStudentRewardsVerified) {
          return;
        }
        draft.members = draft.members.filter(
          (entry) =>
            entry.id === member.id || !(entry.isHost && !entry.verifiedEmail),
        );
        for (const entry of draft.members) {
          entry.isHost = entry.id === member.id;
        }
      }
      if (typeof body.optionId === "string" && body.optionId.length > 0) {
        member.votedOptionId = body.optionId;
      }
      if (body.clearVote === true) {
        member.votedOptionId = undefined;
      }
    }

    draft.options = buildOptions({
      brief: draft.brief,
      members: draft.members,
      engine: draft.engine,
    });
  });

  if (!updated) {
    return NextResponse.json({ error: "Treat room not found" }, { status: 404 });
  }

  return NextResponse.json({
    room: updated,
    memberId: joinedMemberId ?? (body.memberId as string | undefined) ?? null,
  });
}
