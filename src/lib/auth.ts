import crypto from "crypto";

export const SESSION_COOKIE_NAME = "kasku_session";

const SESSION_DURATION_MS = 1000 * 60 * 60 * 24 * 7; // 7 hari

export function getExpectedCredentials() {
  const username = process.env.KASKU_USERNAME?.trim() || "admin";
  const password =
    process.env.KASKU_PASSWORD?.trim() ||
    (process.env.NODE_ENV !== "production" ? "kasku123" : "");
  return { username, password };
}

function getSessionSecret(): string {
  const secret = process.env.KASKU_SESSION_SECRET?.trim();
  if (secret) return secret;
  // Derive deterministic fallback from password so sessions stay valid across serverless invocations
  const { password } = getExpectedCredentials();
  return crypto
    .createHash("sha256")
    .update(`kasku-session-v1:${password || "dev-local-only"}`)
    .digest("hex");
}

function signPayload(payloadB64: string): string {
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(payloadB64)
    .digest("base64url");
}

export function createSessionToken(username: string): string {
  const exp = Date.now() + SESSION_DURATION_MS;
  const payloadB64 = Buffer.from(JSON.stringify({ u: username, exp })).toString(
    "base64url"
  );
  const sig = signPayload(payloadB64);
  return `${payloadB64}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payloadB64, sig] = parts;
  if (!payloadB64 || !sig) return false;

  const expectedSig = signPayload(payloadB64);
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8")
    ) as { u?: string; exp?: number };
    if (!parsed.exp || Date.now() > parsed.exp) return false;
    return Boolean(parsed.u);
  } catch {
    return false;
  }
}

export function verifyCredentials(username: string, password: string): boolean {
  const expected = getExpectedCredentials();
  if (!expected.password) return false;

  const uA = Buffer.from(username.trim());
  const uB = Buffer.from(expected.username);
  const pA = Buffer.from(password);
  const pB = Buffer.from(expected.password);

  const userOk = uA.length === uB.length && crypto.timingSafeEqual(uA, uB);
  const passOk = pA.length === pB.length && crypto.timingSafeEqual(pA, pB);
  return userOk && passOk;
}
