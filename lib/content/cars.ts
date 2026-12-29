export interface CarSpec {
  id: string; name: string; category: string; maxSpeed: number; engineForce: number;
  mass: number; grip: number; brake: number; steering: number;
  width: number; length: number; roof: number; spoiler: boolean; shape: "coupe" | "wedge" | "muscle" | "rally" | "classic" | "gt";
}
export const CARS: readonly CarSpec[] = [
  { id: "street", name: "GT Race Car", category: "Balanced / GT Racing", maxSpeed: 65, engineForce: 9300, mass: 1050, grip: 1.05, brake: 46, steering: .51, width: 1, length: 1, roof: 1, spoiler: true, shape: "gt" },
  { id: "hyper", name: "Hypercar", category: "Hypercar / AWD", maxSpeed: 82, engineForce: 11200, mass: 1220, grip: .99, brake: 50, steering: .45, width: 1.12, length: 1.13, roof: .65, spoiler: true, shape: "wedge" },
  { id: "muscle", name: "Muscle Car", category: "Muscle / High torque", maxSpeed: 67, engineForce: 13500, mass: 1490, grip: .89, brake: 44, steering: .48, width: 1.12, length: 1.1, roof: 1.12, spoiler: false, shape: "muscle" },
  { id: "drift", name: "Drift Car", category: "Drift / Rear drive", maxSpeed: 64, engineForce: 10000, mass: 1080, grip: .86, brake: 44, steering: .6, width: 1.05, length: 1, roof: .9, spoiler: true, shape: "coupe" },
  { id: "rally", name: "Rally Sedan", category: "Rally / AWD", maxSpeed: 61, engineForce: 10900, mass: 1230, grip: 1.18, brake: 50, steering: .54, width: 1.02, length: .92, roof: 1.35, spoiler: true, shape: "rally" },
  { id: "super", name: "Formula Racer", category: "Open-wheel / Track", maxSpeed: 77, engineForce: 11100, mass: 1210, grip: 1.08, brake: 52, steering: .49, width: 1.09, length: 1.05, roof: .73, spoiler: true, shape: "wedge" },
  { id: "classic", name: "Tuner Coupe", category: "Tuner / Street", maxSpeed: 62, engineForce: 8500, mass: 980, grip: 1.02, brake: 42, steering: .55, width: .94, length: 1.04, roof: .95, spoiler: false, shape: "classic" },
  { id: "electric", name: "Trophy Truck", category: "Off-road / Long travel", maxSpeed: 70, engineForce: 15000, mass: 1530, grip: 1.1, brake: 54, steering: .49, width: 1.09, length: 1.12, roof: 1.03, spoiler: false, shape: "gt" },
];
export function getCar(id: string) { return CARS.find((c) => c.id === id) ?? CARS[0]; }
export function carStats(car: CarSpec) {
  return { topSpeed: Math.round(car.maxSpeed * 3.6), acceleration: Math.round(car.engineForce / car.mass * 10), handling: Math.round(car.grip * 75), braking: Math.round(car.brake / 54 * 100) };
}
