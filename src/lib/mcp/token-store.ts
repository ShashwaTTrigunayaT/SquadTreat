import { promises as fs } from "node:fs";
import path from "node:path";
import type { OAuthClientProvider } from "@modelcontextprotocol/sdk/client/auth.js";
import type {
  OAuthClientInformationMixed,
  OAuthClientMetadata,
  OAuthTokens,
} from "@modelcontextprotocol/sdk/shared/auth.js";
import type { McpServerName } from "@/types/squadtreat";
import { getMongoDb } from "@/lib/mongo";

interface ServerCredentials {
  clientInformation?: OAuthClientInformationMixed;
  tokens?: OAuthTokens;
  codeVerifier?: string;
}

type VaultFile = Partial<Record<"food" | "dineout", ServerCredentials>>;

interface TokenVaultDoc {
  _id: string;
  vault: VaultFile;
  updatedAt?: Date;
}

const TOKEN_FILE = path.resolve(
  process.cwd(),
  process.env.MCP_TOKEN_FILE ?? ".mcp-tokens.json"
);
const CALLBACK_URL =
  process.env.MCP_AUTH_CALLBACK_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}/api/mcp/auth`
    : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}/api/mcp/auth`
      : "http://localhost:3000/api/mcp/auth");

interface TokenGlobals {
  __squadtreatVaults?: Map<string, VaultFile>;
}

const store = globalThis as unknown as TokenGlobals;
const vaults = (store.__squadtreatVaults ??= new Map<string, VaultFile>());

function hasMongo(): boolean {
  return Boolean(
    process.env.MONGO_ATLAS_URL ?? process.env.MONGODB_URI ?? process.env.MONGO_URL
  );
}

function vaultDocId(userId: string): string {
  return `oauth_vault:${userId}`;
}

async function loadVault(userId: string): Promise<VaultFile> {
  if (!userId) return {};
  if (hasMongo()) {
    try {
      const db = await getMongoDb();
      const col = db.collection<TokenVaultDoc>("mcp_tokens");
      const doc = await col.findOne({ _id: vaultDocId(userId) });
      if (doc?.vault) {
        vaults.set(userId, doc.vault);
        return doc.vault;
      }
      return vaults.get(userId) ?? {};
    } catch (error) {
      console.error("[token-store] Mongo load failed, falling back to memory vault", error);
    }
  }
  return vaults.get(userId) ?? {};
}

async function saveVault(userId: string, vault: VaultFile): Promise<void> {
  if (!userId) return;
  vaults.set(userId, vault);
  if (hasMongo()) {
    try {
      const db = await getMongoDb();
      const col = db.collection<TokenVaultDoc>("mcp_tokens");
      await col.updateOne(
        { _id: vaultDocId(userId) },
        { $set: { vault, updatedAt: new Date() } },
        { upsert: true }
      );
      return;
    } catch (error) {
      console.error("[token-store] Mongo save failed, kept in memory vault", error);
    }
  }
}

function keyFor(server: McpServerName): "food" | "dineout" {
  return server === "FOOD" ? "food" : "dineout";
}

/**
 * OAuth 2.1 PKCE provider backed by `.mcp-tokens.json`, so a dev-server restart
 * does not force a re-login in the middle of a demo.
 */
export class FileOAuthProvider implements OAuthClientProvider {
  private readonly key: "food" | "dineout";
  private readonly serverUrl: URL;
  private readonly userId: string;
  private readonly callbackUrl: string;
  private authorizationUrl: URL | null = null;

  constructor(
    server: McpServerName,
    serverUrl: URL,
    userId: string,
    callbackUrl?: string
  ) {
    this.key = keyFor(server);
    this.serverUrl = serverUrl;
    this.userId = userId;
    this.callbackUrl = callbackUrl ?? CALLBACK_URL;
  }

  get redirectUrl(): string {
    return this.callbackUrl;
  }

  get clientMetadata(): OAuthClientMetadata {
    return {
      client_name: `SquadTreat ${this.key === "food" ? "Food" : "Dineout"} Agent`,
      redirect_uris: [this.callbackUrl],
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
      scope: "mcp:tools mcp:resources mcp:prompts",
      software_id: "squadtreat",
      software_version: "0.1.0",
    };
  }

  get serverEndpoint(): URL {
    return this.serverUrl;
  }

  async state(): Promise<string> {
    return this.key;
  }

  async clientInformation(): Promise<OAuthClientInformationMixed | undefined> {
    const vault = await loadVault(this.userId);
    return vault[this.key]?.clientInformation;
  }

  async saveClientInformation(
    clientInformation: OAuthClientInformationMixed
  ): Promise<void> {
    const vault = await loadVault(this.userId);
    vault[this.key] = {
      ...(vault[this.key] ?? {}),
      clientInformation,
    };
    await saveVault(this.userId, vault);
  }

  async tokens(): Promise<OAuthTokens | undefined> {
    const vault = await loadVault(this.userId);
    return vault[this.key]?.tokens;
  }

  async saveTokens(tokens: OAuthTokens): Promise<void> {
    const vault = await loadVault(this.userId);
    vault[this.key] = { ...(vault[this.key] ?? {}), tokens };
    await saveVault(this.userId, vault);
  }

  async saveCodeVerifier(codeVerifier: string): Promise<void> {
    const vault = await loadVault(this.userId);
    vault[this.key] = { ...(vault[this.key] ?? {}), codeVerifier };
    await saveVault(this.userId, vault);
  }

  async codeVerifier(): Promise<string> {
    const vault = await loadVault(this.userId);
    const verifier = vault[this.key]?.codeVerifier;
    if (!verifier) {
      throw new Error(
        `No PKCE code verifier stored for ${this.key}. Restart the login at /api/mcp/auth?server=${this.key}.`
      );
    }
    return verifier;
  }

  async redirectToAuthorization(authorizationUrl: URL): Promise<void> {
    this.authorizationUrl = new URL(authorizationUrl.toString());
  }

  consumeAuthorizationUrl(): URL | null {
    const url = this.authorizationUrl;
    this.authorizationUrl = null;
    return url;
  }

  async invalidateCredentials(
    scope: "all" | "client" | "tokens" | "verifier" | "discovery"
  ): Promise<void> {
    if (scope === "discovery") return;
    const vault = await loadVault(this.userId);
    if (scope === "all") {
      delete vault[this.key];
    } else {
      const current = vault[this.key];
      if (!current) return;
      if (scope === "tokens") delete current.tokens;
      if (scope === "client") delete current.clientInformation;
      if (scope === "verifier") delete current.codeVerifier;
      vault[this.key] = { ...current };
    }
    await saveVault(this.userId, vault);
  }
}
