import type { RapierContext, RapierRigidBody } from "@react-three/rapier";
import type { CarSpec } from "../content/cars";
type World = RapierContext["world"];
export type VehicleController = ReturnType<World["createVehicleController"]>;

// Shared by the browser and the headless physics tests. All values are SI units.
export const WHEEL_CONNECTIONS = [
  [-0.94, 0.02, 1.36], [0.94, 0.02, 1.36],
  [-0.94, 0.02, -1.34], [0.94, 0.02, -1.34],
] as const;
export function createVehicle(world: World, body: RapierRigidBody, car?: CarSpec): VehicleController {
  const vehicle = world.createVehicleController(body);
  vehicle.indexUpAxis = 1;
  vehicle.setIndexForwardAxis = 2;
  for (const [x, y, z] of WHEEL_CONNECTIONS) {
    const i = vehicle.numWheels();
    vehicle.addWheel({ x: x*(car?.width??1), y, z:z*(car?.length??1) }, { x: 0, y: -1, z: 0 }, { x: -1, y: 0, z: 0 }, 0.34, 0.37);
    vehicle.setWheelSuspensionStiffness(i, 38);
    vehicle.setWheelSuspensionCompression(i, 4.4);
    vehicle.setWheelSuspensionRelaxation(i, 5.2);
    vehicle.setWheelMaxSuspensionTravel(i, 0.24);
    vehicle.setWheelMaxSuspensionForce(i, 18000);
    vehicle.setWheelFrictionSlip(i, 2.4);
    vehicle.setWheelSideFrictionStiffness(i, 1);
  }
  return vehicle;
}

export interface DrivingInput {
  accelerate: boolean; brake: boolean; left: boolean; right: boolean; drift: boolean; nitro: boolean;
  steering?: number; throttle?: number;
}
export function forwardSpeed(vehicle: VehicleController) {
  const body = vehicle.chassis(), q = body.rotation(), v = body.linvel();
  // Rapier's reported vehicle speed includes vertical suspension impulses at rest.
  // Project onto the horizontal nose direction for pedals and speed-dependent steering.
  return v.x * (2 * (q.x * q.z + q.w * q.y)) + v.z * (1 - 2 * (q.x * q.x + q.y * q.y));
}
export function recoverAi(body:RapierRigidBody,mass:number,center:readonly number[]){
  const p=body.translation(),q=body.rotation(),dx=center[0]-p.x,dz=center[2]-p.z,d=Math.hypot(dx,dz)||1;
  const upY=1-2*(q.x*q.x+q.z*q.z);
  body.applyImpulse({x:dx/d*mass*2.5,y:mass*(upY<.25?5:.7),z:dz/d*mass*2.5},true);
  if(upY<.25){
    let ax=-2*(q.y*q.z+q.w*q.x),az=2*(q.x*q.y-q.w*q.z);
    if(Math.hypot(ax,az)<.15){const yaw=Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.y*q.y+q.x*q.x));ax=Math.sin(yaw);az=Math.cos(yaw);}
    const n=Math.hypot(ax,az)||1;body.applyTorqueImpulse({x:ax/n*mass*4,y:0,z:az/n*mass*4},true);
  }
}
export function driveVehicle(vehicle: VehicleController, input: DrivingInput, dt: number, energy: number, steering: number, parked = false, car?: CarSpec, surface=1) {
  const speed = forwardSpeed(vehicle);
  const boosting = !parked && input.nitro && input.accelerate && energy > 0;
  const maxSpeed = (car ? car.maxSpeed * (boosting?1.2:1) : boosting ? 66 : 52)*surface;
  const steeringTarget = (input.steering ?? (Number(input.left) - Number(input.right))) * ((car?.steering??.48) / (1 + Math.abs(speed) * (car ? .025 : .035)));
  const nextSteering = steering + (steeringTarget - steering) * (1 - Math.exp(-9 * dt));
  let force = input.accelerate ? (car ? car.engineForce*(boosting?1.4:1):boosting?6600:4300)*(input.throttle??1)*surface : 0;
  // Brake first; holding the pedal near rest engages reverse.
  const braking = input.brake && speed > 1;
  if (input.brake && !braking && !input.accelerate) force = car ? -car.engineForce*.6 : -2400;
  if (parked || (speed > maxSpeed && force > 0) || (speed < -12 && force < 0)) force = 0;
  for (let i = 0; i < 4; i++) {
    vehicle.setWheelSteering(i, i < 2 ? nextSteering : 0);
    vehicle.setWheelEngineForce(i, force / 4);
    vehicle.setWheelBrake(i, parked ? 55 : braking ? (car?.brake??38) : input.drift && i >= 2 ? 16 : 0);
    vehicle.setWheelFrictionSlip(i, (input.drift && i >= 2 ? 0.85 : 2.4)*(car?.grip??1));
    vehicle.setWheelSideFrictionStiffness(i, input.drift && i >= 2 ? 0.32 : 1);
  }
  // Exclude our own chassis from suspension ray casts.
  vehicle.updateVehicle(dt, undefined, undefined, (collider) => collider.parent()?.handle !== vehicle.chassis().handle);
  return {
    steering: nextSteering,
    energy: Math.max(0, Math.min(100, energy + (boosting ? -27 : input.nitro ? 0 : 11) * dt)),
    boosting,
  };
}
