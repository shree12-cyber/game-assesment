/** Validate the binary container before exposing a model URL to the browser. */
export function readGlb(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 20 || view.getUint32(0, true) !== 0x46546c67 || view.getUint32(4, true) !== 2 || view.getUint32(8, true) !== bytes.length) throw new Error("Expected a complete glTF 2.0 binary model.");
  const jsonLength = view.getUint32(12, true);
  if (view.getUint32(16, true) !== 0x4e4f534a || jsonLength + 20 > bytes.length) throw new Error("Invalid GLB JSON chunk.");
  const json = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + jsonLength)).trim()) as Record<string, unknown>;
  if (!Array.isArray(json.meshes) || !json.meshes.length || !Array.isArray(json.nodes) || !json.nodes.length) throw new Error("The GLB does not contain an environment mesh.");
  // Maps must be self-contained: do not fetch unreviewed remote resources from a model.
  for (const list of [json.buffers, json.images]) {
    if (!Array.isArray(list)) continue;
    for (const resource of list) {
      if (resource && typeof resource.uri === "string" && !resource.uri.startsWith("data:")) throw new Error("Export a self-contained GLB with embedded buffers and textures.");
    }
  }
  return { json, jsonLength };
}
