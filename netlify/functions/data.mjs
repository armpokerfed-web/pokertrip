import { hasSession, jsonResponse, parseBody } from "./_auth.mjs";
import { readCurrentState, readState, writeState } from "./_state.mjs";

export default async function handler(event) {
  if (event.httpMethod === "GET") {
    const { data, revision } = await readCurrentState();
    if (hasSession(event)) return jsonResponse(200, { ...data, _revision: revision });
    return jsonResponse(200, {
      activeTournamentId: data.activeTournamentId,
      tournaments: data.tournaments.map((tournament) => ({
        id: tournament.id,
        name: tournament.name,
        date: tournament.date,
        timer: tournament.timer,
        finished: tournament.finished,
        entrants: tournament.entrants.map(({ status }) => ({ status })),
      })),
    });
  }
  if (event.httpMethod !== "PUT") return jsonResponse(405, { error: "Method not allowed" });
  if (!hasSession(event)) return jsonResponse(401, { error: "Unauthorized" });
  const body = parseBody(event);
  if (!body || !Array.isArray(body.players) || !Array.isArray(body.tournaments) ||
      !Array.isArray(body.staff) || body.players.length > 10000 ||
      body.tournaments.length > 1000 || body.staff.length > 1000) {
    return jsonResponse(400, { error: "Invalid data" });
  }
  const { revision } = await readState();
  const expectedRevision = body._revision || null;
  if (revision !== expectedRevision) return jsonResponse(409, { error: "Conflict" });
  const result = await writeState({
    players: body.players,
    tournaments: body.tournaments,
    staff: body.staff,
    activeTournamentId: typeof body.activeTournamentId === "string" ? body.activeTournamentId : null,
  }, revision);
  if (!result.modified) return jsonResponse(409, { error: "Conflict" });
  return jsonResponse(200, { ok: true, revision: result.etag });
}
