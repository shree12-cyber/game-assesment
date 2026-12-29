import { DataTexture, RGBAFormat, RepeatWrapping, SRGBColorSpace } from "three";

export function asphaltTexture() {
  const size = 256, data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const hash = Math.sin(x * 127.1 + y * 311.7) * 43758.5453, grain = hash - Math.floor(hash);
    const coarse = (Math.sin((x >> 4) * 12.7 + (y >> 4) * 42.3) * .5 + .5) * 7, shade = 76 + Math.floor(grain * 11 + coarse), i = (y * size + x) * 4;
    data.set([shade, shade, shade, 255], i);
  }
  const texture = new DataTexture(data, size, size, RGBAFormat); texture.wrapS = texture.wrapT = RepeatWrapping; texture.colorSpace = SRGBColorSpace; texture.anisotropy = 8; texture.needsUpdate = true; return texture;
}

export function windowTexture() {
  const width = 64, height = 128, data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const lit = x % 8 > 1 && x % 8 < 6 && y % 8 > 1 && y % 8 < 6 && ((Math.floor(x / 8) * 13 + Math.floor(y / 8) * 7) % 5 !== 0), warm = (Math.floor(y / 8) + Math.floor(x / 8)) % 3 === 0;
    data.set(lit ? (warm ? [235, 192, 114, 255] : [113, 180, 213, 255]) : [8, 15, 28, 255], (y * width + x) * 4);
  }
  const texture = new DataTexture(data, width, height, RGBAFormat); texture.colorSpace = SRGBColorSpace; texture.needsUpdate = true; return texture;
}

export function cityFacadeTexture() {
  const width = 256, height = 256, data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const col = Math.floor(x / 32), row = Math.floor(y / 32), lx = x % 32, ly = y % 32;
    const window = lx > 7 && lx < 25 && ly > 8 && ly < 25, lit = window && ((col * 13 + row * 19 + col * row * 7) % 11 < 3), warm = (col + row * 3) % 4 === 0;
    const base = window ? (lit ? (warm ? [201, 164, 111, 255] : [81, 132, 155, 255]) : [13, 23, 34, 255]) : [37 + (x % 4) * 2, 44 + (y % 3) * 2, 52, 255];
    data.set(base, (y * width + x) * 4);
  }
  const texture = new DataTexture(data, width, height, RGBAFormat); texture.wrapS = texture.wrapT = RepeatWrapping; texture.colorSpace = SRGBColorSpace; texture.anisotropy = 4; texture.needsUpdate = true; return texture;
}

export function terrainTexture(theme: "coast" | "mountain") {
  const size = 256, data = new Uint8Array(size * size * 4), base = theme === "coast" ? [112, 119, 97] : [76, 93, 75];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const n = Math.sin(x * 12.989 + y * 78.233) * 43758.5453, grain = n - Math.floor(n), rock = Math.max(0, Math.sin(x * .13 + y * .09) * .5 + .5), shade = (grain - .5) * 23 + rock * 9, i = (y * size + x) * 4;
    data.set([base[0] + shade, base[1] + shade, base[2] + shade, 255], i);
  }
  const texture = new DataTexture(data, size, size, RGBAFormat); texture.wrapS = texture.wrapT = RepeatWrapping; texture.colorSpace = SRGBColorSpace; texture.anisotropy = 4; texture.needsUpdate = true; return texture;
}
