import { createHash } from "node:crypto";
import { getStore } from "@netlify/blobs";

const store = getStore("trip-rate-limits");

export async function isRateLimited(event, scope, limit = 10, windowMs = 15 * 60 * 1000) {
  const ip = event.headers?.["x-nf-client-connection-ip"] ||
    event.requestContext?.identity?.sourceIp || "unknown";
  const fingerprint = createHash("sha256").update(ip).digest("hex");
  const key = `${scope}:${fingerprint}`;
  const now = Date.now();

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const entry = await store.getWithMetadata(key);
    const previous = entry ? JSON.parse(entry.data) : null;
    const withinWindow = previous && now - previous.startedAt < windowMs;
    if (withinWindow && previous.count >= limit) return true;
    const next = withinWindow
      ? { startedAt: previous.startedAt, count: previous.count + 1 }
      : { startedAt: now, count: 1 };
    const result = await store.setJSON(key, next, entry
      ? { onlyIfMatch: entry.etag }
      : { onlyIfNew: true });
    if (result.modified) return false;
  }
  return true;
}
