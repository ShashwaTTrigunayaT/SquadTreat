import crypto from "node:crypto";
import nodemailer from "nodemailer";
import { getMongoDb } from "@/lib/mongo";

const NITRR_EMAIL_RE = /^[a-z0-9._%+-]+@([a-z0-9-]+\.)*nitrr\.ac\.in$/i;
const OTP_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 30 * 1000;
const MAX_OTP_ATTEMPTS = 5;

export interface OtpRecord {
  _id: string;
  roomId: string;
  memberId: string;
  email: string;
  otpHash: string;
  attempts: number;
  expiresAt: Date;
  createdAt: Date;
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isNitrrEmail(raw: string): boolean {
  return NITRR_EMAIL_RE.test(normalizeEmail(raw));
}

export function maskEmail(raw: string): string {
  const email = normalizeEmail(raw);
  const [local = "", domain = "nitrr.ac.in"] = email.split("@");
  const prefix = local.slice(0, Math.min(2, local.length));
  return `${prefix}***@${domain}`;
}

function hashOtp(otp: string, email: string, roomId: string): string {
  const secret = process.env.GMAIL_APP_PASSWORD ?? "squadtreat-nitrr-otp";
  return crypto
    .createHmac("sha256", secret)
    .update(`${roomId}:${normalizeEmail(email)}:${otp.trim()}`)
    .digest("hex");
}

interface OtpGlobals {
  __squadtreatOtpIndexEnsured?: boolean;
}

const g = globalThis as unknown as OtpGlobals;

async function getOtpCollection() {
  const db = await getMongoDb();
  const col = db.collection<OtpRecord>("email_otps");
  if (!g.__squadtreatOtpIndexEnsured) {
    g.__squadtreatOtpIndexEnsured = true;
    col.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }).catch(() => {});
  }
  return col;
}

export async function createAndStoreOtp(
  roomId: string,
  memberId: string,
  rawEmail: string,
): Promise<{ otp: string; maskedEmail: string }> {
  const email = normalizeEmail(rawEmail);
  if (!isNitrrEmail(email)) {
    throw new Error("Please use your official @nitrr.ac.in student email.");
  }

  const col = await getOtpCollection();
  const key = `${roomId}:${memberId}`;
  const existing = await col.findOne({ _id: key });
  if (
    existing &&
    existing.createdAt &&
    Date.now() - new Date(existing.createdAt).getTime() < RESEND_COOLDOWN_MS
  ) {
    const waitSec = Math.ceil(
      (RESEND_COOLDOWN_MS - (Date.now() - new Date(existing.createdAt).getTime())) / 1000,
    );
    throw new Error(`Please wait ${waitSec}s before requesting another OTP.`);
  }

  const otp = crypto.randomInt(100000, 1000000).toString();
  const now = new Date();
  await col.updateOne(
    { _id: key },
    {
      $set: {
        roomId,
        memberId,
        email,
        otpHash: hashOtp(otp, email, roomId),
        attempts: 0,
        createdAt: now,
        expiresAt: new Date(now.getTime() + OTP_TTL_MS),
      },
    },
    { upsert: true },
  );

  return { otp, maskedEmail: maskEmail(email) };
}

export async function verifyStoredOtp(
  roomId: string,
  memberId: string,
  rawEmail: string,
  rawOtp: string,
): Promise<{ ok: true; maskedEmail: string } | { ok: false; error: string }> {
  const email = normalizeEmail(rawEmail);
  const otp = rawOtp.trim();
  if (!isNitrrEmail(email)) {
    return { ok: false, error: "Please use your official @nitrr.ac.in student email." };
  }
  if (!/^\d{6}$/.test(otp)) {
    return { ok: false, error: "Enter the 6-digit verification code." };
  }

  const col = await getOtpCollection();
  const key = `${roomId}:${memberId}`;
  const record = await col.findOne({ _id: key });

  if (!record || new Date(record.expiresAt).getTime() <= Date.now()) {
    return { ok: false, error: "OTP expired or not requested. Send a fresh code." };
  }
  if (record.email !== email) {
    return { ok: false, error: "Email does not match the address the OTP was sent to." };
  }
  if (record.attempts >= MAX_OTP_ATTEMPTS) {
    return { ok: false, error: "Too many incorrect attempts. Request a new OTP." };
  }

  const expectedBuf = Buffer.from(record.otpHash, "hex");
  const actualBuf = Buffer.from(hashOtp(otp, email, roomId), "hex");
  const matches =
    expectedBuf.length === actualBuf.length &&
    crypto.timingSafeEqual(expectedBuf, actualBuf);

  if (!matches) {
    await col.updateOne({ _id: key }, { $inc: { attempts: 1 } });
    const left = MAX_OTP_ATTEMPTS - (record.attempts + 1);
    return {
      ok: false,
      error: left > 0 ? `Invalid OTP. ${left} attempt${left === 1 ? "" : "s"} left.` : "Too many incorrect attempts. Request a new OTP.",
    };
  }

  await col.deleteOne({ _id: key });
  return { ok: true, maskedEmail: maskEmail(email) };
}

export async function sendStudentOtpEmail(
  toEmail: string,
  otp: string,
  roomId: string,
): Promise<void> {
  const user = process.env.GMAIL_USER?.trim();
  const pass = process.env.GMAIL_APP_PASSWORD?.trim();
  if (!user || !pass) {
    throw new Error("Email verification is not configured on this server (missing GMAIL_USER / GMAIL_APP_PASSWORD).");
  }

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass },
  });

  await transporter.sendMail({
    from: `"SquadTreat · NIT Raipur" <${user}>`,
    to: normalizeEmail(toEmail),
    subject: `${otp} is your SquadTreat NIT Raipur verification code`,
    text: [
      `Your SquadTreat Student Rewards verification code for room ${roomId} is: ${otp}`,
      "",
      "This code expires in 10 minutes. If you didn't request this, you can ignore this email.",
    ].join("\n"),
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px; background: #ffffff;">
        <div style="font-size: 13px; font-weight: 700; letter-spacing: 0.06em; color: #fc8019; text-transform: uppercase;">SquadTreat · NIT Raipur</div>
        <h2 style="margin: 8px 0 12px; font-size: 20px; color: #1c1917;">Verify your student email</h2>
        <p style="margin: 0 0 20px; font-size: 14px; color: #57534e; line-height: 1.5;">
          Enter this 6-digit code in treat room <strong>${roomId}</strong> to unlock Squad Student Rewards:
        </p>
        <div style="font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 32px; font-weight: 700; letter-spacing: 8px; text-align: center; padding: 16px; border-radius: 10px; background: #fff7ed; color: #c2410c; border: 1px solid #fed7aa;">
          ${otp}
        </div>
        <p style="margin: 20px 0 0; font-size: 12px; color: #78716c;">
          Expires in 10 minutes. Only @nitrr.ac.in addresses are eligible.
        </p>
      </div>
    `,
  });
}
