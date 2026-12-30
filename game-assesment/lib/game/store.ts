import { create } from "zustand";
import type { InstalledMap, RaceMapLayout } from "../maps/types";
import { builtinMaps } from "../content/maps";
import { clearControls } from "./input";
export { controls, clearControls, setControlSource, type InputAction } from "./input";

export type Screen = "menu" | "drive" | "garage" | "settings" | "help" | "maps" | "online" | "setup" | "results" | "import";

interface GameState {
  carId:string;
  maps: InstalledMap[];
  catalogStatus: "checking" | "loaded" | "error";
  catalogError: string | null;
  selectedMapId: string;
  activeMapId: string;
  activeMapLayout: RaceMapLayout | null;
  mapError: string | null;
  drifting: boolean;
  slipAngle: number;
  boosting: boolean;
  gear: string;
  screen: Screen;
  ready: boolean;
  paused: boolean;
  color: string;
  nickname: string;
  quality: "low" | "medium" | "high";
  trackDebug: boolean;
  sceneryDebug: boolean;
  camera: "chase" | "close";
  resetId: number;
  speed: number;
  nitro: number;
  elapsed: number;
  bestLap: number | null;
  lap: number;
  checkpoint: number;
  position: [number, number];
  heading: number;
  airborne: boolean;
  offroad: boolean;
  setScreen: (screen: Screen) => void;
  reset: () => void;
}

export const useGame = create<GameState>((set) => ({
  carId:"street", maps: builtinMaps(), catalogStatus: "checking", catalogError: null, selectedMapId: "horizon-city",
  activeMapId: "horizon-city", activeMapLayout: null, mapError: null,
  drifting: false, slipAngle: 0, boosting: false, gear: "N",
  screen: "menu", ready: false, paused: false, color: "#ff5b24", nickname: "Driver",
  quality: "medium", trackDebug: false, sceneryDebug: false, camera: "chase", resetId: 0, speed: 0, nitro: 100,
  elapsed: 0, bestLap: null, lap: 1, checkpoint: 1, position: [0, 0], heading: 0, airborne: false, offroad:false,
  setScreen: (screen) => { clearControls(); set({ screen, paused: false }); },
  reset: () => { clearControls(); set((s) => ({ resetId: s.resetId + 1, speed: 0, elapsed: 0, lap: 1, checkpoint: 1, nitro: 100, drifting: false, slipAngle: 0, boosting: false, gear: "N" })); },
}));

export function formatTime(seconds: number) {
  const minutes = Math.floor(seconds / 60).toString().padStart(2, "0");
  return `${minutes}:${(seconds % 60).toFixed(2).padStart(5, "0")}`;
}
