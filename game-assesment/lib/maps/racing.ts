import type { CheckpointGate, RaceMapLayout, Vec3 } from "./types";

export function validateLayout(value: unknown): asserts value is RaceMapLayout {
  if (!value || typeof value !== "object") throw new Error("A calibrated layout.json is required.");
  const v = value as Partial<RaceMapLayout>;
  const vec = (p: unknown): p is Vec3 => Array.isArray(p) && p.length === 3 && p.every((n) => typeof n === "number" && Number.isFinite(n));
  if (v.version !== 1 || !/^[a-f0-9]{64}$/i.test(v.modelSha256 ?? "")) throw new Error("Invalid layout version or model hash.");
  if (!v.transform || !Number.isFinite(v.transform.scale) || v.transform.scale <= 0 || !Number.isFinite(v.transform.rotationY) || !vec(v.transform.offset)) throw new Error("Invalid model transform.");
  if (!Array.isArray(v.startGrid) || v.startGrid.length < 1 || v.startGrid.length > 8 || !v.startGrid.every((s) => vec(s?.position) && Number.isFinite(s.yaw))) throw new Error("Define one to eight measured grid positions.");
  if (!Array.isArray(v.checkpoints) || v.checkpoints.length < 3) throw new Error("At least three ordered checkpoint gates are required.");
  const ids = new Set<string>();
  for (const gate of v.checkpoints) {
    if (!gate || typeof gate.id !== "string" || !gate.id || ids.has(gate.id) || !vec(gate.center) || !vec(gate.normal) || Math.abs(Math.hypot(...gate.normal) - 1) > 0.01 || Math.abs(gate.normal[1]) > 0.01 || !Number.isFinite(gate.halfWidth) || gate.halfWidth <= 0 || !Number.isFinite(gate.height) || gate.height <= 0) throw new Error("Invalid, duplicated or unnormalised checkpoint gate.");
    ids.add(gate.id);
  }
  if (!Array.isArray(v.centerline) || v.centerline.length < 8 || !v.centerline.every(vec)) throw new Error("A measured centerline with at least eight points is required.");
  for (const names of [v.collisionNodes, v.roadNodes]) {
    if (!Array.isArray(names) || !names.length || names.some((n) => typeof n !== "string" || !n.trim()) || new Set(names).size !== names.length) throw new Error("Specify unique collision and road node names from the actual GLB.");
  }
  if (!v.bounds || !vec(v.bounds.min) || !vec(v.bounds.max) || v.bounds.min.some((n, i) => n >= v.bounds!.max[i])) throw new Error("Invalid world bounds.");
  const inside = (p: Vec3) => p.every((n, i) => n >= v.bounds!.min[i] && n <= v.bounds!.max[i]);
  if (!v.startGrid.every((s) => inside(s.position)) || !v.checkpoints.every((g) => inside(g.center)) || !v.centerline.every(inside)) throw new Error("Grid, gates and centerline must lie inside the calibrated world bounds.");
  if (!["Club", "Sport", "Expert"].includes(v.difficulty ?? "")) throw new Error("Unknown difficulty.");
  if (!v.verified || typeof v.verified.geometry !== "boolean" || typeof v.verified.collisions !== "boolean" || typeof v.verified.fullLap !== "boolean") throw new Error("Explicit geometry, collision and full-lap verification flags are required.");
}

export function crossedGate(from: Vec3, to: Vec3, gate: CheckpointGate): boolean {
  const signed = (p: Vec3) => p.reduce((sum, n, i) => sum + (n - gate.center[i]) * gate.normal[i], 0);
  const a = signed(from), b = signed(to);
  if (a > 0 || b <= 0 || b - a < 0.000001) return false;
  const t = -a / (b - a);
  const x = from[0] + (to[0] - from[0]) * t - gate.center[0];
  const y = from[1] + (to[1] - from[1]) * t - gate.center[1];
  const z = from[2] + (to[2] - from[2]) * t - gate.center[2];
  return Math.abs(x * gate.normal[2] - z * gate.normal[0]) <= gate.halfWidth && Math.abs(y) <= gate.height / 2;
}

export function advanceCheckpoint(next: number, from: Vec3, to: Vec3, gates: CheckpointGate[]) {
  if (!gates[next] || !crossedGate(from, to, gates[next])) return { next, finishedLap: false };
  return { next: (next + 1) % gates.length, finishedLap: next === 0 };
}

export function routeLength(points: readonly Vec3[], closed = true) {
  if (points.length < 2) return 0;
  const segments = closed ? points.length : points.length - 1;
  return points.slice(0, segments).reduce((sum, p, i) => {
    const q = points[(i + 1) % points.length];
    return sum + Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  }, 0);
}

export function mapProjection(points: readonly Vec3[], closed = true) {
  const xs = points.map((p) => p[0]), zs = points.map((p) => p[2]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
  const scale = Math.min(190 / Math.max(1, maxX - minX), 140 / Math.max(1, maxZ - minZ));
  const project = (x: number, z: number): [number, number] => [110 + (x - (minX + maxX) / 2) * scale, 85 + (z - (minZ + maxZ) / 2) * scale];
  const path = points.map((p, i) => `${i ? "L" : "M"}${project(p[0], p[2]).map((n) => n.toFixed(1)).join(",")}`).join(" ") + (closed ? " Z" : "");
  return { project, path };
}
