import { CanvasTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, RepeatWrapping, SRGBColorSpace } from "three";

export function raceGateTexture(trackName:string) {
  const canvas=document.createElement("canvas");canvas.width=1024;canvas.height=64;
  const ctx=canvas.getContext("2d")!;ctx.fillStyle="#12222c";ctx.fillRect(0,0,1024,64);
  ctx.fillStyle="#f0f3e9";
  for(const side of [0,968])for(let x=0;x<7;x++)for(let y=0;y<8;y++)if((x+y)%2===0)ctx.fillRect(side+x*8,y*8,8,8);
  ctx.textAlign="center";ctx.font="bold 32px Arial";ctx.fillText("APEX MOTORFEST",512,33);
  ctx.fillStyle="#b1cbd4";ctx.font="bold 14px Arial";ctx.fillText(`START / FINISH  ·  ${trackName.toUpperCase()}`,512,55);
  const texture=new CanvasTexture(canvas);texture.colorSpace=SRGBColorSpace;texture.anisotropy=4;return texture;
}

function filtered(texture: DataTexture) {
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  return texture;
}

/** Original tileable aggregate normal and roughness data, in linear color space. */
export function surfaceDetail(terrain = false) {
  const size = 256, normal = new Uint8Array(size * size * 4), rough = new Uint8Array(normal.length);
  const noise = (x: number, y: number) => { const n = Math.sin((x & 255) * 127.1 + (y & 255) * 311.7) * 43758.5453; return n - Math.floor(n); };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4, power = terrain ? 36 : 22;
    normal.set([128 + (noise(x - 1, y) - noise(x + 1, y)) * power, 128 + (noise(x, y - 1) - noise(x, y + 1)) * power, 253, 255], i);
    const r = 195 + noise(x, y) * 55;
    rough.set([r, r, r, 255], i);
  }
  const make = (data: Uint8Array) => { const t = filtered(new DataTexture(data, size, size, RGBAFormat)); t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 4; t.needsUpdate = true; return t; };
  return { normal: make(normal), roughness: make(rough) };
}

export function asphaltTexture() {
  const size = 256, data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const hash = Math.sin(x * 127.1 + y * 311.7) * 43758.5453, grain = hash - Math.floor(hash);
    const coarse = (Math.sin(x/size*Math.PI*4) * Math.cos(y/size*Math.PI*6) * .5 + .5) * 11, shade = 62 + Math.floor(grain * 20 + coarse), i = (y * size + x) * 4;
    data.set([shade, shade, shade, 255], i);
  }
  const texture = filtered(new DataTexture(data, size, size, RGBAFormat)); texture.wrapS = texture.wrapT = RepeatWrapping; texture.colorSpace = SRGBColorSpace; texture.anisotropy = 8; texture.needsUpdate = true; return texture;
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
    const base = window ? (lit ? (warm ? [201, 174, 127, 255] : [106, 145, 160, 255]) : [39, 59, 72, 255]) : [126 + (x % 4) * 2, 132 + (y % 3) * 2, 131, 255];
    data.set(base, (y * width + x) * 4);
  }
  const texture = filtered(new DataTexture(data, width, height, RGBAFormat)); texture.wrapS = texture.wrapT = RepeatWrapping; texture.colorSpace = SRGBColorSpace; texture.anisotropy = 4; texture.needsUpdate = true; return texture;
}

export function terrainTexture(theme: "coast" | "mountain") {
  const size = 256, data = new Uint8Array(size * size * 4), base = theme === "coast" ? [112, 119, 97] : [76, 93, 75];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const n = Math.sin(x * 12.989 + y * 78.233) * 43758.5453, grain = n - Math.floor(n), rock = Math.max(0, Math.sin(x * .13 + y * .09) * .5 + .5), shade = (grain - .5) * 23 + rock * 9, i = (y * size + x) * 4;
    data.set([base[0] + shade, base[1] + shade, base[2] + shade, 255], i);
  }
  const texture = filtered(new DataTexture(data, size, size, RGBAFormat)); texture.wrapS = texture.wrapT = RepeatWrapping; texture.colorSpace = SRGBColorSpace; texture.anisotropy = 4; texture.needsUpdate = true; return texture;
}
