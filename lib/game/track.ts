import { BufferGeometry, CatmullRomCurve3, Float32BufferAttribute, Vector3 } from "three";

export const TRACK_WIDTH = 17;
export const trackCurve = new CatmullRomCurve3([
  new Vector3(-65, 0.035, 58), new Vector3(10, 0.035, 65),
  new Vector3(82, 0.035, 44), new Vector3(92, 0.035, -20),
  new Vector3(50, 0.035, -70), new Vector3(-28, 0.035, -67),
  new Vector3(-88, 0.035, -26), new Vector3(-94, 0.035, 25),
], true, "catmullrom", 0.35);
export const TRACK_LENGTH = Math.round(trackCurve.getLength());
export const START = trackCurve.getPointAt(0.015);
const tangent = trackCurve.getTangentAt(0.015);
// The original car's nose points along local +Z.
export const START_YAW = Math.atan2(tangent.x, tangent.z);
export const CHECKPOINTS = Array.from({ length: 8 }, (_, i) => trackCurve.getPointAt(i / 8));

export function roadGeometry() {
  const positions: number[] = [], indices: number[] = [];
  const steps = 256;
  for (let i = 0; i <= steps; i++) {
    const p = trackCurve.getPointAt(i / steps);
    const t = trackCurve.getTangentAt(i / steps);
    for (const side of [-1, 1]) {
      positions.push(p.x + t.z * TRACK_WIDTH / 2 * side, p.y, p.z - t.x * TRACK_WIDTH / 2 * side);
    }
    if (i < steps) {
      const a = i * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function mapPoint(x: number, z: number): [number, number] {
  return [110 + x * 0.85, 85 + z * 0.85];
}
export const MAP_PATH = Array.from({ length: 129 }, (_, i) => {
  const p = trackCurve.getPointAt(i / 128);
  const [x, y] = mapPoint(p.x, p.z);
  return `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`;
}).join(" ");
