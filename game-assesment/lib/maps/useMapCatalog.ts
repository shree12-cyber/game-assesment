"use client";
import { useEffect } from "react";
import { clearControls, useGame } from "../game/store";
import type { InstalledMap } from "./types";
import { builtinMaps } from "../content/maps";
import { useRace } from "../race/store";

export async function refreshMapCatalog(signal?: AbortSignal) {
  useGame.setState({ catalogStatus: "checking", catalogError: null });
  try {
    const response = await fetch("/api/maps", { cache: "no-store", signal });
    if (!response.ok) throw new Error("The track library could not be checked. Try again.");
    const data = await response.json() as { maps: InstalledMap[] };
    if (!Array.isArray(data.maps)) throw new Error("Invalid track library response.");
    useGame.setState({ maps:data.maps, catalogStatus: "loaded" });
  } catch (error) {
    if (signal?.aborted) return;
    useGame.setState({ maps:useGame.getState().maps.length?useGame.getState().maps:builtinMaps(),catalogStatus: "error", catalogError: (error as Error).message });
  }
}

export function useMapCatalog() {
  useEffect(() => {
    const abort = new AbortController();
    void refreshMapCatalog(abort.signal);
    return () => abort.abort();
  }, []);
}

export function startDrive(map?: InstalledMap) {
  if (map && (map.status !== "ready" || !map.layout || (map.kind!=="builtin"&&!map.assetUrl))) return;
  useRace.setState({phase:"idle",autoDrive:false});
  clearControls();
  useGame.getState().reset();
  useGame.setState({
    activeMapId: map?.id ?? "legacy", activeMapLayout: map?.layout ?? null,
    mapError: null, ready: false, paused: false, bestLap: null, screen: "drive",
  });
}
