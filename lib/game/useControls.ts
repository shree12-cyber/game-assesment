"use client";
import { useEffect } from "react";
import { clearControls, controls, InputAction, useGame } from "./store";

const bindings: Record<string, InputAction> = {
  KeyW: "accelerate", ArrowUp: "accelerate", KeyS: "brake", ArrowDown: "brake",
  KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right",
  Space: "drift", ShiftLeft: "nitro", ShiftRight: "nitro",
};
export function useControls() {
  useEffect(() => {
    const held = new Set<string>();
    function keyboard(e: KeyboardEvent) {
      if ((e.target as HTMLElement)?.closest("input, textarea, select")) return;
      const state = useGame.getState();
      if (state.screen !== "drive") return;
      const pressed = e.type === "keydown";
      if (bindings[e.code]) {
        e.preventDefault();
        if (pressed) held.add(e.code); else held.delete(e.code);
        const action = bindings[e.code];
        controls[action] = [...held].some((key) => bindings[key] === action);
      }
      if (!pressed || e.repeat) return;
      if (e.code === "KeyR") state.reset();
      if (e.code === "KeyC") useGame.setState({ camera: state.camera === "chase" ? "close" : "chase" });
      if (e.code === "Escape") { clearControls(); useGame.setState({ paused: !state.paused }); }
    }
    function blur() {
      held.clear(); clearControls();
      if (useGame.getState().screen === "drive") useGame.setState({ paused: true });
    }
    function visibility() { if (document.hidden) blur(); }
    window.addEventListener("keydown", keyboard); window.addEventListener("keyup", keyboard);
    window.addEventListener("blur", blur); document.addEventListener("visibilitychange", visibility);
    return () => {
      window.removeEventListener("keydown", keyboard); window.removeEventListener("keyup", keyboard);
      window.removeEventListener("blur", blur); document.removeEventListener("visibilitychange", visibility);
      clearControls();
    };
  }, []);
}
