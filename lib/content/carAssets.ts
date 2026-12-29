import type { CarSpec } from "./cars";

export interface CarAsset {
  carId: CarSpec["id"];
  file: string;
  /** The Mint exports are +Z forward and Y up. */
  rotationY: number;
  targetLength: number;
}

/** One source of truth for the bundled, inspected vehicle models. */
export const CAR_ASSETS: readonly CarAsset[] = [
  { carId: "street", file: "/assets/cars/gt-race-car.glb", rotationY: 0, targetLength: 4.4 },
  { carId: "hyper", file: "/assets/cars/hypercar.glb", rotationY: 0, targetLength: 4.4 },
  { carId: "drift", file: "/assets/cars/drift-car.glb", rotationY: 0, targetLength: 4.4 },
  { carId: "muscle", file: "/assets/cars/muscle-car.glb", rotationY: 0, targetLength: 4.4 },
  { carId: "rally", file: "/assets/cars/rally-sedan.glb", rotationY: 0, targetLength: 4.4 },
  { carId: "super", file: "/assets/cars/formula-race-car.glb", rotationY: 0, targetLength: 4.4 },
  { carId: "classic", file: "/assets/cars/tuner-coupe.glb", rotationY: 0, targetLength: 4.4 },
  { carId: "electric", file: "/assets/cars/trophy-truck.glb", rotationY: 0, targetLength: 4.8 },
];

export function getCarAsset(id: string): CarAsset {
  const asset = CAR_ASSETS.find((entry) => entry.carId === id);
  if (!asset) throw new Error(`No bundled GLB registered for vehicle: ${id}`);
  return asset;
}
