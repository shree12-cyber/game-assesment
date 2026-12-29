export type Vec3 = [number, number, number];

export interface CheckpointGate {
  id: string;
  center: Vec3;
  /** Unit direction of travel through the gate. */
  normal: Vec3;
  halfWidth: number;
  height: number;
}

export interface RaceMapLayout {
  version: 1;
  routeType?: "circuit" | "point-to-point";
  /** Must match the installed GLB. Prevents using old calibration with a new model. */
  modelSha256: string;
  transform: { scale: number; rotationY: number; offset: Vec3 };
  startGrid: { position: Vec3; yaw: number }[];
  /** Gate zero is the finish line. Every other gate must be crossed first. */
  checkpoints: CheckpointGate[];
  /** Measured from the imported road, in transformed world coordinates. */
  centerline: Vec3[];
  collisionNodes: string[];
  roadNodes: string[];
  bounds: { min: Vec3; max: Vec3 };
  difficulty: "Club" | "Sport" | "Expert";
  verified: { geometry: boolean; collisions: boolean; fullLap: boolean };
}

export interface MapDefinition {
  id: string;
  name: string;
  subtitle: string;
  author: string;
  sourceUrl: string;
  downloadUrl: string;
  license: string;
  description: string;
  publisherSpecs: string;
}

export interface InstalledMap extends MapDefinition {
  kind?: "builtin" | "custom" | "library";
  status: "missing" | "invalid" | "needs-calibration" | "ready";
  message: string;
  assetUrl: string | null;
  previewUrl: string | null;
  bytes: number | null;
  layout: RaceMapLayout | null;
}
