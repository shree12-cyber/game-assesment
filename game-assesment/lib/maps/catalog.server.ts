import { builtinMaps } from "../content/maps.ts";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { validateLayout } from "./racing.ts";
import { readGlb } from "./glb.ts";
import type { InstalledMap, MapDefinition, RaceMapLayout } from "./types.ts";

/** Inspect a local GLB without advertising it as driveable until a matching
 * sidecar has a valid route and an explicit full-lap verification. */
export async function inspectInstalledMap(definition: MapDefinition, root: string): Promise<InstalledMap> {
  const directory = path.join(root, "assets", "maps", definition.id);
  const modelPath = path.join(directory, "scene.glb");
  const base: InstalledMap = { ...definition, kind: "builtin", status: "missing", message: "The bundled scene.glb is missing.", assetUrl: null, previewUrl: null, bytes: null, layout: null };
  let bytes: Buffer;
  try { bytes = await readFile(modelPath); }
  catch { return base; }
  let file;
  try { file = readGlb(bytes); }
  catch (error) { return { ...base, status: "invalid", message: error instanceof Error ? error.message : "Invalid GLB." }; }
  const modelSha256 = createHash("sha256").update(bytes).digest("hex");
  const model: InstalledMap = { ...base, bytes: bytes.byteLength, assetUrl: `/assets/maps/${definition.id}/scene.glb`, previewUrl: `/assets/maps/${definition.id}/preview.svg`, status: "needs-calibration", message: "The GLB is valid. Matching road and race metadata is required before driving." };
  try {
    const raw = JSON.parse(await readFile(path.join(directory, "layout.json"), "utf8")) as unknown;
    validateLayout(raw);
    const layout = raw as RaceMapLayout;
    if (layout.modelSha256 !== modelSha256) return { ...model, message: "layout.json belongs to a different GLB. Recalibrate this exact file." };
    if (!layout.verified.fullLap || !layout.verified.geometry || !layout.verified.collisions) return { ...model, layout, message: "Route metadata is present but road, collision, and full-lap checks are not all verified." };
    const meshGroups = Array.isArray(file.json.meshes) ? file.json.meshes.length : 0;
    return { ...model, status: "ready", layout, message: `Validated ${meshGroups} scene mesh groups and verified route metadata.` };
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") return model;
    return { ...model, message: error instanceof Error ? `layout.json: ${error.message}` : "layout.json is invalid." };
  }
}

/** Catalog data is local and deterministic; no map download is needed to race. */
export async function getMapCatalog() {
  // Downloaded/imported environments are deliberately excluded from active
  // selection. Keep their files untouched; gameplay is generated from the
  // deterministic definitions shared with the race server.
  return builtinMaps();
}
