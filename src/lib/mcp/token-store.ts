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
  __squadtreatVault?: VaultFile;
  __squadtreatVaultWrite?: Promise<void>;
}

const store = globalThis as unknown as TokenGlobals;

function hasMongo(): boolean {
  return Boolean(
    process.env.MONGO_ATLAS_URL ?? process.env.MONGODB_URI ?? process.env.MONGO_URL
  );
}

async function readLocalVaultFile(): Promise<VaultFile> {
  try {
    const text = await fs.readFile(TOKEN_FILE, "utf8");
    return JSON.parse(text) as VaultFile;
  } catch {
    return {};
  }
}

async function loadVault(): Promise<VaultFile> {
  if (hasMongo()) {
    try {
      const db = await getMongoDb();
      const col = db.collection<TokenVaultDoc>("mcp_tokens");
      const doc = await col.findOne({ _id: "oauth_vault" });
      if (doc?.vault) {
        store.__squadtreatVault = doc.vault;
        return doc.vault;
      }
      // Seed Mongo once from local file if it exists (migrates local dev tokens).
      const local = await readLocalVaultFile();
      if (Object.keys(local).length > 0) {
        await col.updateOne(
          { _id: "oauth_vault" },
          { $set: { vault: local, updatedAt: new Date() } },
          { upsert: true }
        );
      }
      store.__squadtreatVault = local;
      return local;
    } catch (error) {
      console.error("[token-store] Mongo load failed, falling back to local vault", error);
    }
  }
  if (store.__squadtreatVault) return store.__squadtreatVault;
  store.__squadtreatVault = await readLocalVaultFile();
  return store.__squadtreatVault;
}

async function saveVault(vault: VaultFile): Promise<void> {
  store.__squadtreatVault = vault;
  if (hasMongo()) {
    try {
      const db = await getMongoDb();
      const col = db.collection<TokenVaultDoc>("mcp_tokens");
      await col.updateOne(
        { _id: "oauth_vault" },
        { $set: { vault, updatedAt: new Date() } },
        { upsert: true }
      );
      return;
    } catch (error) {
      console.error("[token-store] Mongo save failed, trying local vault", error);
    }
  }
  const snapshot = JSON.stringify(vault, null, 2);
  const previous = store.__squadtreatVaultWrite ?? Promise.resolve();
  const next = previous
    .catch(() => undefined)
    .then(() => fs.writeFile(TOKEN_FILE, snapshot, { encoding: "utf8", mode: 0o600 }))
    .catch((error) => {
      console.error("[token-store] failed to save OAuth vault", error);
    });
  store.__squadtreatVaultWrite = next;
  await next;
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
  private authorizationUrl: URL | null = null;

  constructor(server: McpServerName, serverUrl: URL) {
    this.key = keyFor(server);
    this.serverUrl = serverUrl;
  }

  get redirectUrl(): string {
    return CALLBACK_URL;
  }

  get clientMetadata(): OAuthClientMetadata {
    return {
      client_name: `SquadTreat ${this.key === "food" ? "Food" : "Dineout"} Agent`,
      redirect_uris: [CALLBACK_URL],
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
    const vault = await loadVault();
    return vault[this.key]?.clientInformation;
  }

  async saveClientInformation(
    clientInformation: OAuthClientInformationMixed
  ): Promise<void> {
    const vault = await loadVault();
    vault[this.key] = {
      ...(vault[this.key] ?? {}),
      clientInformation,
    };
    await saveVault(vault);
  }

  async tokens(): Promise<OAuthTokens | undefined> {
    const vault = await loadVault();
    return vault[this.key]?.tokens;
  }

  async saveTokens(tokens: OAuthTokens): Promise<void> {
    const vault = await loadVault();
    vault[this.key] = { ...(vault[this.key] ?? {}), tokens };
    await saveVault(vault);
  }

  async saveCodeVerifier(codeVerifier: string): Promise<void> {
    const vault = await loadVault();
    vault[this.key] = { ...(vault[this.key] ?? {}), codeVerifier };
    await saveVault(vault);
  }

  async codeVerifier(): Promise<string> {
    const vault = await loadVault();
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
    const vault = await loadVault();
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
    await saveVault(vault);
  }
}
