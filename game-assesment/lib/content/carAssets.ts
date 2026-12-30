import type { CarSpec } from "./cars";

export interface CarAsset {
  carId: CarSpec["id"];
  file: string;
  /** Optional licensed visual replacement; the original source asset remains available. */
  presentationFile?: string;
  presentationLODs?: readonly [string,string,string];
  /** The Mint exports are +Z forward and Y up. */
  rotationY: number;
  targetLength: number;
}

const premium=(slug:string)=>{
  const files=[0,1,2].map(lod=>`/assets/cars/premium/${slug}-lod${lod}.glb`) as [string,string,string];
  return {presentationFile:files[0],presentationLODs:files};
};
export function getCarModelFile(asset:CarAsset,quality:"low"|"medium"|"high",showroom=false){
  const lod=showroom?(quality==="low"?1:0):quality==="low"?2:quality==="medium"?1:0;
  return asset.presentationLODs?.[lod]??asset.presentationFile??asset.file;
}

/** One source of truth for the bundled, inspected vehicle models. */
export const CAR_ASSETS: readonly CarAsset[] = [
  { carId: "street", file: "/assets/cars/gt-race-car.glb", ...premium("apex-gt"), rotationY: 0, targetLength: 4.4 },
  { carId: "hyper", file: "/assets/cars/hypercar.glb", ...premium("apex-hyper"), rotationY: 0, targetLength: 4.4 },
  { carId: "drift", file: "/assets/cars/drift-car.glb", ...premium("apex-rs"), rotationY: Math.PI, targetLength: 4.4 },
  { carId: "muscle", file: "/assets/cars/muscle-car.glb", ...premium("apex-muscle"), rotationY: Math.PI, targetLength: 4.4 },
  { carId: "rally", file: "/assets/cars/rally-sedan.glb", ...premium("apex-rally"), rotationY: 0, targetLength: 4.4 },
  { carId: "super", file: "/assets/cars/formula-race-car.glb", ...premium("apex-hyper"), rotationY: 0, targetLength: 4.4 },
  { carId: "classic", file: "/assets/cars/tuner-coupe.glb", ...premium("apex-muscle"), rotationY: Math.PI, targetLength: 4.4 },
  { carId: "electric", file: "/assets/cars/trophy-truck.glb", ...premium("apex-rally"), rotationY: 0, targetLength: 4.8 },
];

export function getCarAsset(id: string): CarAsset {
  const asset = CAR_ASSETS.find((entry) => entry.carId === id);
  if (!asset) throw new Error(`No bundled GLB registered for vehicle: ${id}`);
  return asset;
}
