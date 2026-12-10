import { createHmac, timingSafeEqual } from "node:crypto";

const TOKEN_LIFETIME_SECONDS = 8 * 60 * 60;

function sign(payload, secret) {
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", secret).update(encoded).digest("base64url");
  return `${encoded}.${signature}`;
}

export function createSession(password) {
  const secret = process.env.TD_ADMIN_PASSWORD;
  if (!secret || secret.length < 16 || typeof password !== "string") return null;
  const expected = Buffer.from(secret);
  const supplied = Buffer.from(password);
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return null;
  return sign({ exp: Math.floor(Date.now() / 1000) + TOKEN_LIFETIME_SECONDS }, secret);
}

export function hasSession(event) {
  const secret = process.env.TD_ADMIN_PASSWORD;
  const token = event.headers?.authorization?.replace(/^Bearer\s+/i, "");
  if (!secret || secret.length < 16 || !token) return false;
  const [encoded, supplied] = token.split(".");
  if (!encoded || !supplied) return false;
  const expected = createHmac("sha256", secret).update(encoded).digest();
  let actual;
  try {
    actual = Buffer.from(supplied, "base64url");
  } catch {
    return false;
  }
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return false;
  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString());
    return Number.isInteger(payload.exp) && payload.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

export function jsonResponse(statusCode, body) {
  return {
    statusCode,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
    body: JSON.stringify(body),
  };
}

export function parseBody(event) {
  try {
    if (!event.body || event.body.length > 1000000) return null;
    return JSON.parse(event.body);
  } catch {
    return null;
  }
}
