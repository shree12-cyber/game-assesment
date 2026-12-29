import { CatmullRomCurve3, Vector3 } from "three";
import type { RaceMapLayout, Vec3 } from "../maps/types";

export interface TrackDefinition {
  id: string; name: string; description: string; theme: "city" | "coast" | "mountain" | "desert" | "alpine";
  difficulty: "Club" | "Sport" | "Expert"; targetLength: number; width: number;
  sky: string; fog: string; ground: string; accent: string; points: Vec3[];
}
/** Only the three deterministic, spline-generated maps ship in the race catalog. */
export const ACTIVE_TRACK_IDS = ["horizon-city", "coastal-escape", "mountain-rush"] as const;
export const TRACKS: readonly TrackDefinition[] = [
  { id: "horizon-city", name: "Horizon City", theme: "city", difficulty: "Sport", targetLength: 4200, width: 26, sky: "#293a54", fog: "#6c8491", ground: "#263640", accent: "#e6a468", description: "An evening expressway run through the financial district, riverfront viaduct and a long downtown finish straight.", points: [[0,3,0],[0,4,330],[100,7,650],[360,13,790],[700,21,650],[850,25,350],[760,18,40],[910,12,-300],[760,8,-650],[390,7,-820],[-20,8,-760],[-400,12,-850],[-740,17,-580],[-870,20,-180],[-760,15,210],[-540,12,470],[-290,17,650],[-120,13,400],[-260,9,90],[-400,7,-220],[-200,6,-430],[0,5,-390],[150,4,-240],[120,3,-80]] },
  { id: "coastal-escape", name: "Coastal Escape", theme: "coast", difficulty: "Club", targetLength: 5200, width: 23, sky: "#b0d9ec", fog: "#c2e0e5", ground: "#b7b083", accent: "#e2a46e", description: "A sunset highway follows sea cliffs, coves, headlands and a tunnel before returning along the bluff road.", points: [[0,12,0],[0,14,330],[160,28,560],[400,42,660],[650,55,430],[620,58,180],[420,44,20],[650,32,-200],[600,20,-440],[300,12,-620],[40,12,-430],[-180,18,-620],[-430,30,-400],[-420,40,-80],[-270,25,160],[-180,16,-300],[0,12,-180]] },
  { id: "mountain-rush", name: "Mountain Rush", theme: "mountain", difficulty: "Expert", targetLength: 5600, width: 22, sky: "#a4bbc3", fog: "#abbac0", ground: "#65765d", accent: "#bad2a2", description: "A high-country climb through pine valleys, a stone viaduct and tight summit hairpins.", points: [[0,14,0],[0,22,320],[230,45,500],[520,70,460],[650,95,220],[410,110,170],[300,125,10],[530,135,-100],[640,120,-330],[350,105,-500],[80,85,-400],[-130,65,-570],[-410,48,-410],[-520,35,-140],[-330,25,30],[-180,18,-300],[0,14,-180]] },
];
export interface TrackSample { position: Vec3; tangent: Vec3; yaw: number; distance: number; bank: number }
export interface TrackRuntime { definition: TrackDefinition; samples: TrackSample[]; length: number; layout: RaceMapLayout; closed: boolean }
const cache = new Map<string, TrackRuntime>();
export function buildTrack(id: string): TrackRuntime {
  const existing = cache.get(id); if (existing) return existing;
  const definition = TRACKS.find((t) => t.id === id); if (!definition) throw new Error(`Unknown built-in circuit: ${id}`);
  let points = definition.points.map((p) => new Vector3(...p));
  const raw = new CatmullRomCurve3(points, true, "centripetal");
  const scale = definition.targetLength / raw.getLength();
  points = points.map((p) => new Vector3(p.x * scale, p.y, p.z * scale));
  const curve = new CatmullRomCurve3(points, true, "centripetal");
  curve.arcLengthDivisions = 4096; curve.updateArcLengths();
  const length = curve.getLength(), count = 1200;
  const samples = Array.from({ length: count }, (_, i): TrackSample => {
    const p = curve.getPointAt(i / count), t = curve.getTangentAt(i / count);
    const ahead = curve.getTangentAt((i / count + .004) % 1);
    const bend = t.x * ahead.z - t.z * ahead.x;
    const bankLimit=definition.theme==="mountain"?.12:definition.theme==="coast"?.075:0;
    return { position: p.toArray() as Vec3, tangent: t.toArray() as Vec3, yaw: Math.atan2(t.x, t.z), distance: length * i / count, bank: Math.max(-bankLimit,Math.min(bankLimit,bend*(definition.theme==="mountain"?1.25:.8))) };
  });
  const start = samples[0];
  const layout: RaceMapLayout = {
    version: 1, modelSha256: "0".repeat(64), transform: { scale: 1, rotationY: 0, offset: [0,0,0] },
    startGrid: Array.from({ length: 6 }, (_, i) => {
      const along = 10 + Math.floor(i / 2) * 8, side = i % 2 ? 3 : -3;
      return { position: [start.position[0] - start.tangent[0] * along + Math.cos(start.yaw) * side, start.position[1] + 1.2, start.position[2] - start.tangent[2] * along - Math.sin(start.yaw) * side] as Vec3, yaw: start.yaw };
    }),
    checkpoints: Array.from({ length: 40 }, (_, i) => { const s = samples[i * 30]; return { id: `sector-${i}`, center: s.position, normal: [Math.sin(s.yaw),0,Math.cos(s.yaw)] as Vec3, halfWidth: definition.width / 2 + 2, height: 7 }; }),
    centerline: samples.map((s) => s.position), collisionNodes: ["GeneratedRoad", "GeneratedBarriers"], roadNodes: ["GeneratedRoad"],
    bounds: { min: [Math.min(...samples.map(s=>s.position[0]))-150,-20,Math.min(...samples.map(s=>s.position[2]))-150], max: [Math.max(...samples.map(s=>s.position[0]))+150,Math.max(...samples.map(s=>s.position[1]))+80,Math.max(...samples.map(s=>s.position[2]))+150] },
    difficulty: definition.difficulty, verified: { geometry: true, collisions: true, fullLap: true },
  };
  const result = { definition, samples, length, layout, closed: true }; cache.set(id, result); return result;
}
export function nearestSample(samples: readonly TrackSample[], position: Vec3, hint?: number, closed = true) {
  if (!samples.length) return { index: 0, distance: Infinity };
  const usableHint = Number.isFinite(hint) ? ((Math.trunc(hint!) % samples.length) + samples.length) % samples.length : undefined;
  let best = usableHint ?? 0, distance = Infinity;
  const check = (i: number) => {
    const sample = samples[i];
    if (!sample) return;
    const p = sample.position;
    const d = (p[0]-position[0])**2+(p[2]-position[2])**2;
    if (Number.isFinite(d) && d < distance) { best=i; distance=d; }
  };
  if (usableHint !== undefined) for (let offset=-35; offset<=65; offset++) {
    const index = closed ? (usableHint+offset+samples.length)%samples.length : usableHint+offset;
    if (index >= 0 && index < samples.length) check(index);
  }
  if (distance > 10000 || usableHint === undefined) for (let i=0;i<samples.length;i++) check(i);
  return { index: best, distance: Math.sqrt(distance) };
}
export function sampleAt(runtime: TrackRuntime, distance: number) {
  if (!runtime.samples.length) throw new Error(`Track ${runtime.definition.id} has no racing waypoints.`);
  if (!Number.isFinite(runtime.length) || runtime.length <= 0) return runtime.samples[0];
  if (!runtime.closed) return runtime.samples[Math.max(0,Math.min(runtime.samples.length-1,Math.floor(distance/runtime.length*(runtime.samples.length-1))))];
  return runtime.samples[((Math.floor(distance/runtime.length*runtime.samples.length)%runtime.samples.length)+runtime.samples.length)%runtime.samples.length];
}

/** Convert measured/imported layout points into the runtime shape shared by AI,
 * player progress, reset logic, minimap generation and multiplayer validation. */
export function runtimeFromLayout(id: string, name: string, layout: RaceMapLayout): TrackRuntime {
  const closed = layout.routeType !== "point-to-point", points = layout.centerline;
  let length = 0;
  const samples = points.map((position, i): TrackSample => {
    const previous = points[closed ? (i - 1 + points.length) % points.length : Math.max(0, i - 1)];
    const next = points[closed ? (i + 1) % points.length : Math.min(points.length - 1, i + 1)];
    const tangent = new Vector3(next[0] - previous[0], next[1] - previous[1], next[2] - previous[2]);
    if (tangent.lengthSq() < 1e-8) tangent.set(0, 0, 1); else tangent.normalize();
    const distance = length;
    if (i + 1 < points.length) length += Math.hypot(next[0] - position[0], next[1] - position[1], next[2] - position[2]);
    else if (closed) length += Math.hypot(points[0][0] - position[0], points[0][1] - position[1], points[0][2] - position[2]);
    return { position, tangent: tangent.toArray() as Vec3, yaw: Math.atan2(tangent.x, tangent.z), distance, bank: 0 };
  });
  return { definition: { ...TRACKS[0], id, name, targetLength: length, width: Math.max(8, layout.checkpoints[0].halfWidth * 2) }, samples, length, layout, closed };
}
