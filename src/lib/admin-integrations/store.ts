import { createClient } from "@supabase/supabase-js";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

function getAdminDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is required for secure integration storage.");
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

function encryptionKey() {
  const raw = process.env.INTEGRATION_TOKEN_ENCRYPTION_KEY;
  if (!raw) throw new Error("INTEGRATION_TOKEN_ENCRYPTION_KEY is not configured.");
  const key = Buffer.from(raw, "base64");
  if (key.length !== 32) throw new Error("INTEGRATION_TOKEN_ENCRYPTION_KEY must be a Base64-encoded 32-byte key.");
  return key;
}

export function encryptSecret(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), encrypted].map((part) => part.toString("base64")).join(".");
}

export function decryptSecret(value: string) {
  const [iv, tag, encrypted] = value.split(".").map((part) => Buffer.from(part, "base64"));
  if (!iv || !tag || !encrypted) throw new Error("Stored integration credential is invalid.");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
}

export async function saveIntegration(provider: "google" | "bing", secret: string, metadata: Record<string, unknown> = {}) {
  const db = getAdminDb();
  const { error } = await db.from("admin_external_integrations").upsert({
    provider,
    encrypted_secret: encryptSecret(secret),
    metadata,
    connected_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }, { onConflict: "provider" });
  if (error) throw new Error("Could not securely save the integration. Check the integration storage migration.");
}

export async function readIntegration(provider: "google" | "bing") {
  const db = getAdminDb();
  const { data, error } = await db.from("admin_external_integrations")
    .select("provider, encrypted_secret, metadata, connected_at, updated_at")
    .eq("provider", provider).maybeSingle();
  if (error) throw new Error("Could not read integration status.");
  return data ? { ...data, secret: decryptSecret(data.encrypted_secret) } : null;
}

export async function deleteIntegration(provider: "google" | "bing") {
  const db = getAdminDb();
  const { error } = await db.from("admin_external_integrations").delete().eq("provider", provider);
  if (error) throw new Error("Could not disconnect integration.");
}
