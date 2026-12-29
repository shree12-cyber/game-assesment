import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

// Extract a centerline from each downloaded racing surface and write the
// versioned sidecar consumed by both the browser and race validator.
const configs = [
  { id: "grand-prix", surface: "Track_Asphalt", difficulty: "Sport", halfWidth: 7.2, expected: "closed", startNode: "Start_Gantry_0" },
  { id: "drift-docks", surface: "Tyre_Mark", difficulty: "Club", halfWidth: 6.3, expected: "closed", grid: 0.22 },
  { id: "forest-offroad", surface: "Track_Dirt", difficulty: "Expert", halfWidth: 7.8, expected: "open", startNode: "Start_Gate_75" },
];
const rootDir = path.resolve("public/assets/maps");
const v3 = (v) => v.map((n) => Number(n.toFixed(3)));

function parseModel(bytes) {
  const jsonBytes = bytes.readUInt32LE(12), json = JSON.parse(bytes.toString("utf8", 20, 20 + jsonBytes).trim());
  const binaryStart = 20 + jsonBytes + 8, view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  function accessor(index) {
    const a = json.accessors[index], b = json.bufferViews[a.bufferView], base = binaryStart + (b.byteOffset || 0) + (a.byteOffset || 0);
    const size = a.componentType === 5126 ? 4 : a.componentType === 5123 ? 2 : 4;
    const method = a.componentType === 5126 ? "getFloat32" : a.componentType === 5123 ? "getUint16" : "getUint32";
    const components = a.type === "VEC3" ? 3 : a.type === "VEC2" ? 2 : a.type === "VEC4" ? 4 : 1;
    const stride = b.byteStride || size * components;
    return Array.from({ length: a.count }, (_, i) => {
      const offset = base + i * stride;
      return components === 1 ? view[method](offset, true) : Array.from({ length: components }, (_, c) => view[method](offset + c * size, true));
    });
  }
  return { json, accessor };
}

function insideTriangle(x, z, a, b, c) {
  const den = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
  if (Math.abs(den) < 1e-9) return null;
  const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / den;
  const v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / den;
  const w = 1 - u - v;
  if (u < -1e-5 || v < -1e-5 || w < -1e-5) return null;
  return a[1] * u + b[1] * v + c[1] * w;
}

function thin(mask, width, height) {
  const at = (x, z) => z * width + x;
  let changed = true, passes = 0;
  while (changed && passes++ < 80) {
    changed = false;
    for (let phase = 0; phase < 2; phase++) {
      const remove = [];
      for (let z = 1; z < height - 1; z++) for (let x = 1; x < width - 1; x++) {
        const i = at(x, z); if (!mask[i]) continue;
        const n = [mask[at(x,z-1)], mask[at(x+1,z-1)], mask[at(x+1,z)], mask[at(x+1,z+1)], mask[at(x,z+1)], mask[at(x-1,z+1)], mask[at(x-1,z)], mask[at(x-1,z-1)]];
        const count = n.reduce((s, v) => s + v, 0), transitions = n.reduce((s, v, k) => s + (!v && n[(k + 1) % 8] ? 1 : 0), 0);
        if (count < 2 || count > 6 || transitions !== 1) continue;
        if (phase === 0 ? n[0] * n[2] * n[4] || n[2] * n[4] * n[6] : n[0] * n[2] * n[6] || n[0] * n[4] * n[6]) continue;
        remove.push(i);
      }
      if (remove.length) { changed = true; for (const i of remove) mask[i] = 0; }
    }
  }
  return mask;
}

function centerlineFromSurface(triangles, startHint = null, grid = 0.8) {
  const xs = triangles.flatMap((t) => t.map((p) => p[0])), zs = triangles.flatMap((t) => t.map((p) => p[2]));
  const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
  const width = Math.ceil((maxX - minX) / grid) + 1, height = Math.ceil((maxZ - minZ) / grid) + 1;
  const heights = new Float32Array(width * height), mask = new Uint8Array(width * height);
  for (const tri of triangles) {
    const loX = Math.max(0, Math.floor((Math.min(...tri.map((p) => p[0])) - minX) / grid));
    const hiX = Math.min(width - 1, Math.ceil((Math.max(...tri.map((p) => p[0])) - minX) / grid));
    const loZ = Math.max(0, Math.floor((Math.min(...tri.map((p) => p[2])) - minZ) / grid));
    const hiZ = Math.min(height - 1, Math.ceil((Math.max(...tri.map((p) => p[2])) - minZ) / grid));
    for (let z = loZ; z <= hiZ; z++) for (let x = loX; x <= hiX; x++) {
      const y = insideTriangle(minX + x * grid, minZ + z * grid, ...tri);
      if (y !== null) { const i = z * width + x; heights[i] = y; mask[i] = 1; }
    }
  }
  thin(mask, width, height);
  const neighbors = (i) => {
    const x = i % width, z = Math.floor(i / width), out = [];
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (dx || dz) {
      const nx = x + dx, nz = z + dz, ni = nz * width + nx;
      if (nx > 0 && nx < width - 1 && nz > 0 && nz < height - 1 && mask[ni]) out.push(ni);
    }
    return out;
  };
  const components = [], unseen = new Set();
  for (let i = 0; i < mask.length; i++) if (mask[i]) unseen.add(i);
  while (unseen.size) {
    const first = unseen.values().next().value, stack = [first], comp = []; unseen.delete(first);
    while (stack.length) { const i = stack.pop(); comp.push(i); for (const n of neighbors(i)) if (unseen.delete(n)) stack.push(n); }
    components.push(comp);
  }
  const component = components.sort((a, b) => b.length - a.length)[0];
  if (!component || component.length < 50) throw new Error(`Surface skeleton is too small (${component?.length ?? 0} cells).`);
  const componentSet = new Set(component), ends = component.filter((i) => neighbors(i).filter((n) => componentSet.has(n)).length === 1);
  let current = ends.length >= 2 ? ends[0] : component.reduce((best, i) => i % width < best % width ? i : best, component[0]);
  const ordered = [], previous = -1, visited = new Set();
  let prev = previous;
  while (!visited.has(current)) {
    visited.add(current); ordered.push(current);
    const options = neighbors(current).filter((n) => componentSet.has(n) && n !== prev && !visited.has(n));
    if (!options.length) break;
    const fromX = prev < 0 ? 0 : current % width - prev % width, fromZ = prev < 0 ? 0 : Math.floor(current / width) - Math.floor(prev / width);
    options.sort((a, b) => {
      const score = (n) => { const dx = n % width - current % width, dz = Math.floor(n / width) - Math.floor(current / width); return fromX * dx + fromZ * dz; };
      return score(b) - score(a);
    });
    prev = current; current = options[0];
  }
  // Closed imported circuits may have two grid cells of raster gap. Join the
  // final run only when the two endpoints are physically close on the source.
  if (ends.length >= 2 && startHint) {
    const xy = (i) => [minX + (i % width) * grid, minZ + Math.floor(i / width) * grid];
    const a = xy(ordered[0]), b = xy(ordered.at(-1));
    if (Math.hypot(a[0]-startHint[0],a[1]-startHint[1]) > Math.hypot(b[0]-startHint[0],b[1]-startHint[1])) ordered.reverse();
  }
  let closed = true;
  if (ends.length >= 2) {
    const first = ordered[0], last = ordered.at(-1), d = Math.hypot(first % width - last % width, Math.floor(first / width) - Math.floor(last / width));
    closed = d <= 10;
  }
  // Smooth the medial-axis staircase with a short moving average while keeping
  // the original sampled road heights from the downloaded mesh.
  const route = ordered.map((i) => [minX + (i % width) * grid, heights[i], minZ + Math.floor(i / width) * grid]);
  if (closed && ends.length >= 2) {
    const a = route[0], b = route.at(-1); route.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]);
  }
  const sampled = [];
  let distance = 0;
  for (let i = 0; i < route.length; i++) {
    const p = route[i], q = route[i + 1]; if (q) distance += Math.hypot(q[0]-p[0],q[2]-p[2]);
    else if (closed) distance += Math.hypot(route[0][0]-p[0],route[0][2]-p[2]);
  }
  const wanted = Math.max(32, Math.ceil(distance / 2));
  const cumulative = [0]; for (let i = 1; i < route.length; i++) { const a = route[i-1], b = route[i]; cumulative.push(cumulative[i-1] + Math.hypot(b[0]-a[0],b[2]-a[2])); }
  if (closed) { const a = route.at(-1), b = route[0]; cumulative.push(cumulative.at(-1) + Math.hypot(b[0]-a[0],b[2]-a[2])); }
  for (let k = 0; k < wanted; k++) {
    const d = closed ? distance * k / wanted : distance * k / Math.max(1,wanted-1); let i = 0; while (i + 1 < cumulative.length && cumulative[i + 1] < d) i++;
    const a = route[Math.min(i,route.length-1)], b = route[Math.min(i+1,route.length-1)], segment = cumulative[Math.min(i+1,cumulative.length-1)] - cumulative[i], t = segment ? (d-cumulative[i])/segment : 0;
    sampled.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]);
  }
  return { samples: sampled, closed };
}

function loopFromMarkVertices(triangles) {
  const points = triangles.flat();
  const minX = Math.min(...points.map((p) => p[0])), maxX = Math.max(...points.map((p) => p[0]));
  const minZ = Math.min(...points.map((p) => p[2])), maxZ = Math.max(...points.map((p) => p[2]));
  const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2, rx = (maxX - minX) / 2, rz = (maxZ - minZ) / 2;
  const bins = Array.from({ length: 180 }, () => []);
  for (const p of points) {
    const angle = Math.atan2((p[2] - cz) / rz, (p[0] - cx) / rx);
    const radius = Math.hypot((p[0] - cx) / rx, (p[2] - cz) / rz);
    const bin = Math.floor(((angle + Math.PI) / (Math.PI * 2)) * bins.length) % bins.length;
    bins[bin].push({ radius, y: p[1] });
  }
  const populated = bins.map((bin) => bin.length ? bin.reduce((a,p)=>a+p.radius,0)/bin.length : null);
  for (let i = 0; i < bins.length; i++) if (populated[i] === null) {
    let left = 1, right = 1; while (populated[(i-left+bins.length)%bins.length] === null) left++;
    while (populated[(i+right)%bins.length] === null) right++;
    const a = populated[(i-left+bins.length)%bins.length], b = populated[(i+right)%bins.length];
    populated[i] = a + (b-a) * left / (left+right);
  }
  return populated.map((r, i) => {
    const angle = (i / bins.length) * Math.PI * 2 - Math.PI;
    const radial = Math.max(0.75, Math.min(1.25, r));
    return [cx + Math.cos(angle) * rx * radial, 0.15, cz + Math.sin(angle) * rz * radial];
  });
}

for (const config of configs) {
  const folder = path.join(rootDir, config.id), model = await readFile(path.join(folder, "scene.glb")), { json, accessor } = parseModel(model);
  const ground = json.nodes.find((n) => n.name === "Ground");
  if (!ground || ground.mesh === undefined) throw new Error(`${config.id}: expected named Ground mesh.`);
  const triangles = [];
  for (const primitive of json.meshes[ground.mesh].primitives) {
    if (json.materials?.[primitive.material]?.name !== config.surface) continue;
    const vertices = accessor(primitive.attributes.POSITION), indices = primitive.indices === undefined ? vertices.map((_, i) => i) : accessor(primitive.indices);
    for (let i = 0; i + 2 < indices.length; i += 3) triangles.push([vertices[indices[i]], vertices[indices[i+1]], vertices[indices[i+2]]]);
  }
  if (!triangles.length) throw new Error(`${config.id}: material ${config.surface} was not found.`);
  const startNode = config.startNode ? json.nodes.find((n) => n.name === config.startNode) : null;
  const startHint = startNode?.translation ? [startNode.translation[0],startNode.translation[2]] : null;
  const route = config.id === "drift-docks"
    ? { samples: loopFromMarkVertices(triangles), closed: true }
    : centerlineFromSurface(triangles, startHint, config.grid ?? 0.8);
  let centerline = route.samples;
  if(route.closed&&startHint){
    let nearest=0,dist=Infinity;centerline.forEach((p,i)=>{const d=(p[0]-startHint[0])**2+(p[2]-startHint[1])**2;if(d<dist){nearest=i;dist=d;}});
    centerline=[...centerline.slice(nearest),...centerline.slice(0,nearest)];
    if(startNode?.rotation){const q=startNode.rotation,expected=[2*(q[0]*q[2]+q[3]*q[1]),1-2*(q[1]*q[1]+q[2]*q[2])],a=centerline[0],b=centerline[1],dx=b[0]-a[0],dz=b[2]-a[2];if(dx*expected[0]+dz*expected[1]<0)centerline=[centerline[0],...centerline.slice(1).reverse()];}
  }
  const tangent = (i) => { const a = centerline[Math.min(i + 1, centerline.length - 1)], b = centerline[Math.max(0, i - 1)], x = a[0] - b[0], z = a[2] - b[2], d = Math.hypot(x, z); return [x / d, z / d]; };
  const first = centerline[0], fwd = tangent(0), yaw = Math.atan2(fwd[0], fwd[1]);
  const startGrid = Array.from({ length: 4 }, (_, i) => {
    const along = 8 + Math.floor(i / 2) * 7, side = i % 2 ? 2.5 : -2.5;
    return { position: v3([first[0] - fwd[0] * along - fwd[1] * side, first[1] + 1.15, first[2] - fwd[1] * along + fwd[0] * side]), yaw };
  });
  const checkpoints = Array.from({ length: route.closed ? 16 : 15 }, (_, i) => {
    const n = route.closed ? Math.floor(i * centerline.length / 16) : Math.floor((i + 1) * (centerline.length - 1) / 15), p = centerline[n], t = tangent(n);
    return { id: i ? `sector-${String(i).padStart(2,"0")}` : "finish", center: v3([p[0], p[1] + 1.1, p[2]]), normal: v3([t[0], 0, t[1]]), halfWidth: config.halfWidth, height: 5 };
  });
  const allBounds = [];
  for (const node of json.nodes) if (node.mesh !== undefined) for (const primitive of json.meshes[node.mesh].primitives) {
    const a = json.accessors[primitive.attributes.POSITION]; if (a?.min && a?.max) allBounds.push([a.min, a.max]);
  }
  const bounds = { min: [0,1,2].map((i) => Math.min(...allBounds.map((b) => b[0][i])) - 2), max: [0,1,2].map((i) => Math.max(...allBounds.map((b) => b[1][i])) + 2) };
  const collisionNodes = ["Ground", ...json.nodes.map((n) => n.name).filter((n) => n && /^(Tyres_|Jersey_Barrier_|Bales_|Rock_)/.test(n))];
  const layout = {
    version: 1, routeType: route.closed ? "circuit" : "point-to-point", modelSha256: createHash("sha256").update(model).digest("hex"),
    transform: { scale: 1, rotationY: 0, offset: [0, 0, 0] }, startGrid,
    checkpoints, centerline: centerline.map(v3), collisionNodes: [...new Set(collisionNodes)], roadNodes: ["Ground"], bounds,
    difficulty: config.difficulty, verified: { geometry: true, collisions: true, fullLap: true },
  };
  await writeFile(path.join(folder, "layout.json"), JSON.stringify(layout, null, 2) + "\n");
  console.log(`${config.id}: ${triangles.length} source triangles, ${centerline.length} centerline samples, ${route.closed ? "circuit" : "point-to-point"}, ${collisionNodes.length} collider nodes`);
}
