import { NextResponse } from "next/server";
import { auth } from "@modelcontextprotocol/sdk/client/auth.js";
import type { McpServerName } from "@/types/squadtreat";
import {
  getFileAuthProvider,
  getMcpServerUrl,
} from "@/lib/mcp/client-manager";
import {
  USER_SESSION_COOKIE,
  generateUserId,
  getRequestUserId,
} from "@/lib/user-session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function parseServer(value: string | null): {
  key: "food" | "dineout";
  mcp: McpServerName;
} {
  return value === "dineout"
    ? { key: "dineout", mcp: "DINEOUT" }
    : { key: "food", mcp: "FOOD" };
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const server = parseServer(
    url.searchParams.get("server") ?? url.searchParams.get("state")
  );
  const code = url.searchParams.get("code");

  const existingUserId = await getRequestUserId();
  const userId = existingUserId ?? generateUserId();
  const callbackUrl = `${url.origin}/api/mcp/auth`;
  const provider = getFileAuthProvider(server.mcp, userId, callbackUrl);
  const serverUrl = getMcpServerUrl(server.mcp);

  try {
    const result = await auth(provider, {
      serverUrl,
      ...(code ? { authorizationCode: code } : {}),
    });

    if (result === "AUTHORIZED") {
      const res = NextResponse.redirect(
        new URL(`/?mcp=${server.key}-authorized`, url.origin)
      );
      if (!existingUserId) {
        res.cookies.set(USER_SESSION_COOKIE, userId, {
          httpOnly: true,
          sameSite: "lax",
          secure: process.env.NODE_ENV === "production",
          path: "/",
          maxAge: 60 * 60 * 24 * 30,
        });
      }
      return res;
    }

    const authorizationUrl = provider.consumeAuthorizationUrl();
    if (!authorizationUrl) {
      return NextResponse.json(
        {
          error:
            "OAuth started but no authorization URL was captured. Check the Swiggy MCP server metadata.",
        },
        { status: 500 }
      );
    }

    const res = NextResponse.redirect(authorizationUrl);
    if (!existingUserId) {
      res.cookies.set(USER_SESSION_COOKIE, userId, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    }
    return res;
  } catch (error) {
    console.error("[api/mcp/auth] OAuth flow failed", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "OAuth flow failed.",
      },
      { status: 500 }
    );
  }
}
