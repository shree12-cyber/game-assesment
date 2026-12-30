import { ACTIVE_TRACK_IDS, buildTrack } from "./tracks.ts";
import type { InstalledMap } from "../maps/types";

const previewPath: Record<(typeof ACTIVE_TRACK_IDS)[number], string> = {
  "horizon-city": "/previews/horizon-city-race.jpg",
  "coastal-escape": "/previews/coastal-escape-race.jpg",
  "mountain-rush": "/previews/mountain-rush-race.jpg",
};

/** The map cards and racing scene consume the same procedural TrackRuntime. */
export function builtinMaps(): InstalledMap[] {
  return ACTIVE_TRACK_IDS.map((id) => {
    const runtime = buildTrack(id);
    return {
      id, name: runtime.definition.name,
      subtitle: id === "horizon-city" ? "EVENING / METROPOLITAN EXPRESSWAY" : id === "coastal-escape" ? "PACIFIC / CLIFFSIDE HIGHWAY" : "ALPINE / FOREST HAIRPINS",
      author: "Original procedural environment", sourceUrl: "", downloadUrl: "", license: "Original project geometry and generated materials",
      description: runtime.definition.description,
      publisherSpecs: `${(runtime.length / 1000).toFixed(2)} km / ${runtime.layout.checkpoints.length} ordered gates`,
      status: "ready", message: "Road, collision, racing line, grid and checkpoints share one spline definition.",
      assetUrl: null, previewUrl: previewPath[id], bytes: null, layout: runtime.layout, kind: "builtin",
    };
  });
}
