import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useGame } from "@/lib/game/store";

/** Slow, bounded resolution adaptation. Physics ticks and input never depend on it. */
export function RenderPerformance() {
  const { gl, setDpr, size } = useThree(), quality = useGame(s => s.quality);
  const sample = useRef({ seconds: 0, frames: 0, warmup: 4, scale: 1, fast: 0 });
  useEffect(() => {
    try {
      const saved = localStorage.getItem("apex.quality");
      if (saved === "low" || saved === "medium" || saved === "high") useGame.setState({ quality: saved });
      else if (matchMedia("(pointer:coarse)").matches) useGame.setState({ quality: navigator.hardwareConcurrency <= 4 ? "low" : "medium" });
    } catch { /* Defaults remain usable without storage. */ }
  }, []);
  useEffect(() => {
    sample.current = { seconds: 0, frames: 0, warmup: 4, scale: 1, fast: 0 };
  }, [quality, size.width, size.height]);
  useFrame((_, dt) => {
    const s = sample.current;
    if (s.warmup > 0) { s.warmup -= dt; return; }
    if (document.hidden) return;
    s.seconds += dt; s.frames++;
    if (s.seconds < 2.5) return;
    const fps = s.frames / s.seconds, mobile = matchMedia("(pointer:coarse)").matches;
    const cap = quality === "low" ? .9 : quality === "medium" ? (mobile ? 1.15 : 1.35) : (mobile ? 1.5 : 1.85);
    if (fps < 38) { s.scale = Math.max(.65, s.scale - .1); s.fast = 0; }
    else if (fps > 56 && ++s.fast >= 3) { s.scale = Math.min(1, s.scale + .05); s.fast = 0; }
    else if (fps <= 56) s.fast = 0;
    const dpr = Math.min(devicePixelRatio || 1, cap) * s.scale;
    setDpr(dpr);
    gl.domElement.setAttribute("data-fps", fps.toFixed(1));
    gl.domElement.setAttribute("data-render-dpr", dpr.toFixed(2));
    gl.domElement.setAttribute("data-draw-calls", String(gl.info.render.calls));
    gl.domElement.setAttribute("data-triangles", String(gl.info.render.triangles));
    s.seconds = 0; s.frames = 0;
  });
  return null;
}
