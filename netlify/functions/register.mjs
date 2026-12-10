import { randomUUID } from "node:crypto";
import { jsonResponse, parseBody } from "./_auth.mjs";
import { readState, writeState } from "./_state.mjs";
import { isRateLimited } from "./_rate-limit.mjs";

export default async function handler(event) {
  if (event.httpMethod !== "POST") return jsonResponse(405, { error: "Method not allowed" });
  if (await isRateLimited(event, "registration", 10, 15 * 60 * 1000)) {
    return jsonResponse(429, { error: "Too many requests" });
  }
  const body = parseBody(event);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const phone = typeof body?.phone === "string" ? body.phone.trim() : "";
  const normalizedPhone = phone.replace(/\D/g, "");
  if (name.length < 2 || name.length > 80 || normalizedPhone.length < 5 || normalizedPhone.length > 18 || phone.length > 32) {
    return jsonResponse(400, { error: "Invalid registration" });
  }
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const { data, revision } = await readState();
    const duplicate = data.players.some((player) => player.phone?.replace(/\D/g, "") === normalizedPhone);
    if (duplicate) return jsonResponse(202, { ok: true });
    data.players.push({ id: randomUUID(), name, phone, registeredAt: new Date().toISOString() });
    const result = await writeState(data, revision);
    if (result.modified) return jsonResponse(202, { ok: true });
  }
  return jsonResponse(503, { error: "Please retry" });
}
