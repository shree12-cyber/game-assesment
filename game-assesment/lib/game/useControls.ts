"use client";
import { useEffect } from "react";
import { clearControls, setControlSource, InputAction, useGame } from "./store";

const bindings: Record<string, InputAction> = {
  KeyW: "accelerate", ArrowUp: "accelerate", KeyS: "brake", ArrowDown: "brake",
  KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right",
  Space: "drift", ShiftLeft: "nitro", ShiftRight: "nitro",
};
export function useControls() {
  useEffect(() => {
    function keyboard(e: KeyboardEvent) {
      if ((e.target as HTMLElement)?.closest("input, textarea, select")) return;
      const state = useGame.getState();
      if (state.screen !== "drive") return;
      const pressed = e.type === "keydown";
      if (pressed && state.paused && e.code !== "Escape") return;
      if (bindings[e.code]) {
        e.preventDefault();
        const action = bindings[e.code];
        setControlSource(action, `key:${e.code}`, pressed);
      }
      if (!pressed || e.repeat) return;
      if (e.code === "KeyR") state.reset();
      if (e.code === "KeyC") useGame.setState({ camera: state.camera === "chase" ? "close" : "chase" });
      if (e.code === "Escape") { clearControls(); useGame.setState({ paused: !state.paused }); }
    }
    function blur() {
      clearControls();
      if (useGame.getState().screen === "drive") useGame.setState({ paused: true, boosting: false });
    }
    function visibility() { if (document.hidden) blur(); }
    window.addEventListener("keydown", keyboard); window.addEventListener("keyup", keyboard);
    window.addEventListener("blur", blur); document.addEventListener("visibilitychange", visibility);
    const unsubscribe = useGame.subscribe((state, previous) => {
      if (state.screen !== previous.screen || state.paused !== previous.paused) {
        clearControls();
        // Solo physics stops while paused, so it cannot publish boost-off for us.
        if(state.boosting)useGame.setState({boosting:false});
      }
    });
    return () => {
      window.removeEventListener("keydown", keyboard); window.removeEventListener("keyup", keyboard);
      window.removeEventListener("blur", blur); document.removeEventListener("visibilitychange", visibility);
      clearControls();
      unsubscribe();
    };
  }, []);
}
