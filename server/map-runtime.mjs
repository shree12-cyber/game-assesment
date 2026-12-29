import { ACTIVE_TRACK_IDS, buildTrack, nearestSample } from "../game-assesment/lib/content/tracks.ts";

/** The server imports the same deterministic definitions as the browser. */
export function buildMapRuntime(id) {
  if (!ACTIVE_TRACK_IDS.includes(id)) throw new Error(`Unknown race map ${id}`);
  return buildTrack(id);
}

export function nearestMapSample(samples, position, hint, closed = true) {
  return nearestSample(samples, position, hint, closed);
}
