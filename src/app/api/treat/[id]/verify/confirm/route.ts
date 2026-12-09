import { NextResponse } from "next/server";
import type { DietType, SquadMember } from "@/types/squadtreat";
import { getRoom, mutateRoom } from "@/lib/store/squad-store";
import { buildOptions } from "@/lib/solvers/rewards-engine";
import { newId } from "@/lib/format";
import { normalizeEmail, verifyStoredOtp } from "@/lib/verify-email";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const AVATAR_SET = new Set(["🦊", "🐼", "🐯", "🦁", "🐸", "🦉", "🐵", "🐧", "🐨", "🦄"]);

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  let body: {
    memberId?: unknown;
    email?: unknown;
    otp?: unknown;
    join?: {
      name?: unknown;
      diet?: unknown;
      avatar?: unknown;
      claimHost?: unknown;
    };
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const memberId = typeof body.memberId === "string" ? body.memberId.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const otp = typeof body.otp === "string" ? body.otp.trim() : "";
  const isJoinFlow = !memberId && Boolean(body.join);

  if ((!memberId && !isJoinFlow) || !email || !otp) {
    return NextResponse.json(
      { error: "email, otp, and memberId (or join profile) are required" },
      { status: 400 },
    );
  }

  const room = await getRoom(id);
  if (!room) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  if (memberId) {
    const exists = room.members.some((m) => m.id === memberId);
    if (!exists) {
      return NextResponse.json(
        { error: "Squad member not found in this room" },
        { status: 404 },
      );
    }
  }

  const otpKey = memberId || `pending:${normalizeEmail(email)}`;
  const check = await verifyStoredOtp(id, otpKey, email, otp);
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: 400 });
  }

  let createdMemberId: string | undefined;

  const updated = await mutateRoom(id, (draft) => {
    if (isJoinFlow && body.join) {
      const cleanName =
        typeof body.join.name === "string"
          ? body.join.name.replace(/[<>]/g, "").trim().slice(0, 24) || "Squadie"
          : "Squadie";
      const diet: DietType = body.join.diet === "NON_VEG" ? "NON_VEG" : "VEG";
      const avatar =
        typeof body.join.avatar === "string" && AVATAR_SET.has(body.join.avatar)
          ? body.join.avatar
          : "🦊";
      const claimHost = body.join.claimHost === true;
      if (claimHost) {
        draft.members = draft.members.filter(
          (existing) => !(existing.isHost && !existing.verifiedEmail),
        );
        for (const existing of draft.members) {
          existing.isHost = false;
        }
      }
      const member: SquadMember = {
        id: newId("member"),
        name: cleanName,
        avatar,
        diet,
        isStudentRewardsVerified: true,
        verifiedEmail: check.maskedEmail,
        isHost: claimHost,
        joinedAt: new Date().toISOString(),
      };
      draft.members.push(member);
      createdMemberId = member.id;
    } else {
      const member = draft.members.find((m) => m.id === memberId);
      if (!member) return;
      member.isStudentRewardsVerified = true;
      member.verifiedEmail = check.maskedEmail;
    }

    draft.options = buildOptions({
      brief: draft.brief,
      members: draft.members,
      engine: draft.engine,
    });
  });

  if (!updated) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  return NextResponse.json({
    ok: true,
    memberId: createdMemberId ?? memberId,
    maskedEmail: check.maskedEmail,
    room: updated,
  });
}
