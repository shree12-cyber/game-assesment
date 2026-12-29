import type { TrackRuntime } from "./tracks.ts";
import type { Vec3 } from "../maps/types";

export type SceneryKind = "building" | "tree" | "palm" | "rock" | "billboard";
export interface SceneryPlacement { kind: SceneryKind; sampleIndex: number; lateral: number; groundY: number; slope: number; footprintRadius: number; height: number; roadClearance:number; position: Vec3; yaw: number; valid: boolean; reason?: string }

/** Height of the analytic terrain surface used to build the scenic terrain mesh. */
export function sampleTerrainHeight(runtime: TrackRuntime, sampleIndex: number, lateral: number) {
  const sample = runtime.samples[((sampleIndex % runtime.samples.length) + runtime.samples.length) % runtime.samples.length];
  if (runtime.definition.theme === "city") return 0;
  const distance = Math.max(0, Math.abs(lateral) - runtime.definition.width * .5), falloff = runtime.definition.theme === "mountain" ? .085 : .19;
  const drop = .08 + distance * falloff + Math.sin(sampleIndex * .013 + lateral * .035) * Math.min(2, distance * .02);
  return sample.position[1] + Math.sin(sample.bank) * lateral - drop;
}

/** Deterministic track-relative placement with explicit ground contact and road clearance. */
export function placeScenery(runtime: TrackRuntime, kind: SceneryKind, sampleIndex: number, lateral: number, footprintRadius: number, height: number): SceneryPlacement {
  const n = runtime.samples.length, index = ((sampleIndex % n) + n) % n, sample = runtime.samples[index], groundY = sampleTerrainHeight(runtime, index, lateral);
  const before = runtime.samples[(index - 1 + n) % n], after = runtime.samples[(index + 1) % n];
  const beforeGround = sampleTerrainHeight(runtime, index - 1, lateral), afterGround = sampleTerrainHeight(runtime, index + 1, lateral);
  const segment = Math.max(.01, Math.hypot(after.position[0] - before.position[0], after.position[2] - before.position[2]));
  const slope = Math.abs(afterGround - beforeGround) / segment, minClearance = runtime.definition.width * .5 + 30;
  const rightX = Math.cos(sample.yaw), rightZ = -Math.sin(sample.yaw), position: Vec3 = [sample.position[0] + rightX * lateral, groundY, sample.position[2] + rightZ * lateral];
  // A local offset alone misses nearby switchbacks and self-approaching straights.
  // Check every sampled segment in the circuit's shared world space.
  let nearestRoad=Infinity;
  for(const routeSample of runtime.samples){const dx=position[0]-routeSample.position[0],dz=position[2]-routeSample.position[2];nearestRoad=Math.min(nearestRoad,Math.hypot(dx,dz));}
  const roadClearance = nearestRoad - footprintRadius - minClearance;
  const slopeLimit = kind === "building" ? .3 : kind === "palm" || kind === "tree" ? 1.05 : 1.5;
  let reason: string | undefined;
  if (!position.every(Number.isFinite) || !Number.isFinite(groundY) || !Number.isFinite(slope) || !Number.isFinite(roadClearance) || !Number.isFinite(height) || height <= 0 || !Number.isFinite(footprintRadius) || footprintRadius <= 0) reason = "invalid-transform";
  else if (roadClearance < 0) reason = "road-clearance";
  else if (slope > slopeLimit) reason = "slope";
  return { kind, sampleIndex: index, lateral, groundY, slope, footprintRadius, height, roadClearance, position, yaw: sample.yaw, valid: !reason, ...(reason ? { reason } : {}) };
}

export function sceneryPlacementErrors(placements: readonly SceneryPlacement[]) {
  return placements.filter(placement => !placement.valid).map(placement => ({ kind: placement.kind, sampleIndex: placement.sampleIndex, reason: placement.reason ?? "invalid" }));
}
