import { createSession, jsonResponse, parseBody } from "./_auth.mjs";
import { isRateLimited } from "./_rate-limit.mjs";

export default async function handler(event) {
  if (event.httpMethod !== "POST") return jsonResponse(405, { error: "Method not allowed" });
  if (await isRateLimited(event, "auth")) return jsonResponse(429, { error: "Too many attempts" });
  const body = parseBody(event);
  if (typeof body?.password !== "string" || body.password.length > 256) {
    return jsonResponse(400, { error: "Invalid request" });
  }
  const token = createSession(body.password);
  if (!token) return jsonResponse(401, { error: "Unauthorized" });
  return jsonResponse(200, { token });
}
