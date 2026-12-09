import { NextResponse } from "next/server";
import { getRoom } from "@/lib/store/squad-store";
import {
  createAndStoreOtp,
  isNitrrEmail,
  maskEmail,
  normalizeEmail,
  sendStudentOtpEmail,
} from "@/lib/verify-email";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  let body: { memberId?: unknown; email?: unknown };
  try {
    body = (await request.json()) as { memberId?: unknown; email?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const memberId = typeof body.memberId === "string" ? body.memberId.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim() : "";

  if (!isNitrrEmail(email)) {
    return NextResponse.json(
      { error: "Use your official NIT Raipur email (@nitrr.ac.in)." },
      { status: 400 },
    );
  }

  const room = await getRoom(id);
  if (!room) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  if (memberId) {
    const member = room.members.find((m) => m.id === memberId);
    if (!member) {
      return NextResponse.json(
        { error: "Squad member not found in this room" },
        { status: 404 },
      );
    }
    if (member.isStudentRewardsVerified) {
      return NextResponse.json({
        ok: true,
        alreadyVerified: true,
        maskedEmail: member.verifiedEmail ?? maskEmail(email),
      });
    }
  }

  const masked = maskEmail(email);
  const duplicateMember = room.members.find(
    (m) => m.id !== memberId && m.isStudentRewardsVerified && m.verifiedEmail === masked,
  );
  if (duplicateMember) {
    return NextResponse.json(
      { error: "This student email is already verified on another squad slot." },
      { status: 409 },
    );
  }

  const otpKey = memberId || `pending:${normalizeEmail(email)}`;

  try {
    const { otp, maskedEmail } = await createAndStoreOtp(id, otpKey, email);
    await sendStudentOtpEmail(email, otp, id);
    return NextResponse.json({ ok: true, maskedEmail, expiresInSec: 600 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not send verification email.";
    const status = message.startsWith("Please wait") ? 429 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
