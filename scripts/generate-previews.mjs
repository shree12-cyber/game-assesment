import { mkdir, writeFile } from "node:fs/promises";
import { buildTrack, ACTIVE_TRACK_IDS } from "../lib/content/tracks.ts";

await mkdir("public/previews", { recursive: true });
for (const id of ACTIVE_TRACK_IDS) {
  const runtime = buildTrack(id), samples = runtime.samples.filter((_, i) => i % 4 === 0), points = samples.map(s => s.position);
  const xs = points.map(p => p[0]), zs = points.map(p => p[2]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  const scale = Math.min(790 / (Math.max(...xs) - Math.min(...xs)), 330 / (Math.max(...zs) - Math.min(...zs)));
  const project = p => [480 + (p[0] - cx) * scale, 270 + (p[2] - cz) * scale];
  const route = points.map((p, i) => `${i ? "L" : "M"}${project(p).map(n => n.toFixed(1)).join(",")}`).join(" ") + " Z";
  const theme = runtime.definition.theme;
  const background = theme === "city" ? "#28394c" : theme === "coast" ? "#d98b66" : "#59766a";
  const distant = theme === "city"
    ? Array.from({ length: 38 }, (_, i) => { const x=(i*149+31)%960,y=435,w=18+i%5*8,h=32+i%8*13;return `<path d="M${x} ${y}v-${h}h${w}v${h}" fill="#344656" stroke="#819296" stroke-opacity=".45"/><path d="M${x+4} ${y-h+7}h${w-8}" stroke="#d8ad78" stroke-opacity=".55"/>`; }).join("")
    : theme === "coast"
      ? `<circle cx="770" cy="125" r="48" fill="#f2c18b" opacity=".72"/><path d="M0 320 Q180 260 360 325 T720 310 T960 345V540H0Z" fill="#286c7c"/><path d="M0 395 Q180 345 360 400 T720 390 T960 425V540H0Z" fill="#9c806d"/>`
      : `<path d="M0 430 170 190 315 390 480 130 700 390 840 210 960 410V540H0Z" fill="#425c55"/><path d="m112 271 58-81 54 77 255-137 60 116 161 144" fill="none" stroke="#c8d1c2" stroke-opacity=".55" stroke-width="9"/>`;
  const label = theme === "city" ? "EVENING EXPRESSWAY / RIVERFRONT" : theme === "coast" ? "CLIFFSIDE HIGHWAY / SUNSET COVES" : "PINE VALLEY / SUMMIT HAIRPINS";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="${background}"/><stop offset="1" stop-color="#172b35"/></linearGradient><filter id="soft"><feGaussianBlur stdDeviation="9"/></filter><pattern id="grain" width="48" height="48" patternUnits="userSpaceOnUse"><circle cx="7" cy="8" r=".6" fill="#fff" opacity=".16"/><circle cx="32" cy="29" r=".7" fill="#fff" opacity=".1"/></pattern></defs><rect width="960" height="540" fill="url(#sky)"/>${distant}<rect width="960" height="540" fill="url(#grain)"/><path d="${route}" fill="none" stroke="${runtime.definition.accent}" stroke-opacity=".28" stroke-width="42" filter="url(#soft)"/><path d="${route}" fill="none" stroke="#121d23" stroke-width="32" stroke-linecap="round" stroke-linejoin="round"/><path d="${route}" fill="none" stroke="#697476" stroke-width="25" stroke-linecap="round" stroke-linejoin="round"/><path d="${route}" fill="none" stroke="#e7dfcc" stroke-opacity=".82" stroke-width="1.5" stroke-dasharray="8 12"/><text x="42" y="54" fill="#e0e6e2" font-size="12" font-family="Arial,sans-serif" letter-spacing="5">APEX MOTORFEST / ${runtime.definition.name.toUpperCase()}</text><text x="42" y="490" fill="#f4f4ed" font-size="25" font-weight="700" font-family="Arial,sans-serif" letter-spacing="2">${label}</text><text x="42" y="520" fill="#d1d8d6" font-size="11" font-family="Arial,sans-serif" letter-spacing="3">${(runtime.length / 1000).toFixed(2)} KM / 40 ORDERED GATES / CIRCUIT</text></svg>`;
  await writeFile(`public/previews/${id}.svg`, svg);
  console.log(`${runtime.definition.name}: ${(runtime.length / 1000).toFixed(2)} km / ${samples.length} preview samples`);
}
