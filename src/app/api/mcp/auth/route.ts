import { NextResponse } from "next/server";
import { auth } from "@modelcontextprotocol/sdk/client/auth.js";
import type { McpServerName } from "@/types/squadtreat";
import {
  getFileAuthProvider,
  getMcpServerUrl,
} from "@/lib/mcp/client-manager";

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

  const provider = getFileAuthProvider(server.mcp);
  const serverUrl = getMcpServerUrl(server.mcp);

  try {
    const result = await auth(provider, {
      serverUrl,
      ...(code ? { authorizationCode: code } : {}),
    });

    if (result === "AUTHORIZED") {
      return NextResponse.redirect(
        new URL(`/?mcp=${server.key}-authorized`, url.origin)
      );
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

    return NextResponse.redirect(authorizationUrl);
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
