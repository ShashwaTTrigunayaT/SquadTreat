import { cookies } from "next/headers";

export const USER_SESSION_COOKIE = "squadtreat_uid";

/**
 * Reads the per-user session ID from the incoming request cookies.
 * Returns null if called outside a request context or if no cookie is set yet.
 */
export async function getRequestUserId(): Promise<string | null> {
  try {
    const cookieStore = await cookies();
    const uid = cookieStore.get(USER_SESSION_COOKIE)?.value?.trim();
    return uid && uid.length >= 8 ? uid : null;
  } catch {
    return null;
  }
}

export function generateUserId(): string {
  return crypto.randomUUID();
}
