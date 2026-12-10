import { getStore } from "@netlify/blobs";

export const defaultData = { players: [], tournaments: [], staff: [], activeTournamentId: null };
export const stateStore = getStore("trip-data");

export async function readState() {
  const entry = await stateStore.getWithMetadata("state");
  return {
    data: entry ? JSON.parse(entry.data) : structuredClone(defaultData),
    revision: entry?.etag ?? null,
  };
}

export function writeState(data, revision) {
  return stateStore.setJSON("state", data, revision
    ? { onlyIfMatch: revision }
    : { onlyIfNew: true });
}

function advanceTimer(timer, now) {
  let changed = false;
  for (let steps = 0; timer.running && Number(timer.dueAt) <= now && steps < 1000; steps += 1) {
    const transitionTime = Number(timer.dueAt);
    if (timer.isBreak) {
      timer.isBreak = false;
      timer.level += 1;
      timer.remainingSeconds = timer.levelMinutes * 60 || 1200;
    } else if (timer.level === 4) {
      timer.isBreak = true;
      timer.remainingSeconds = timer.breakMinutes * 60 || 900;
    } else {
      timer.level += 1;
      timer.remainingSeconds = timer.levelMinutes * 60 || 1200;
    }
    timer.dueAt = transitionTime + timer.remainingSeconds * 1000;
    changed = true;
  }
  return changed;
}

export async function readCurrentState() {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const { data, revision } = await readState();
    const now = Date.now();
    let changed = false;
    for (const tournament of data.tournaments) {
      if (tournament.timer?.running && Number(tournament.timer.dueAt) <= now) {
        changed = advanceTimer(tournament.timer, now) || changed;
      }
    }
    if (!changed) return { data, revision };
    const result = await writeState(data, revision);
    if (result.modified) return { data, revision: result.etag };
  }
  return readState();
}
