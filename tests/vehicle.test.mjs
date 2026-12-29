import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createVehicle, driveVehicle, forwardSpeed } from "../lib/game/vehicle.ts";

// Resolve the exact Rapier version owned by R3F, rather than a second root version.
const require = createRequire(import.meta.url);
const rapierRequire = createRequire(require.resolve("@react-three/rapier"));
const RAPIER = rapierRequire("@dimforge/rapier3d-compat");
await RAPIER.init();
const neutral = { accelerate: false, brake: false, left: false, right: false, drift: false, nitro: false };

function setup() {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = 1 / 60;
  const ground = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  world.createCollider(RAPIER.ColliderDesc.cuboid(1000, 1, 1000).setTranslation(0, -1, 0), ground);
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 1.2, 0).setLinearDamping(0.035).setAngularDamping(2.6).setCanSleep(false));
  world.createCollider(RAPIER.ColliderDesc.cuboid(0.88, 0.28, 1.95).setTranslation(0, 0.05, 0).setMass(1050).setFriction(0.35), body);
  const vehicle = createVehicle(world, body);
  let energy = 100, steering = 0;
  function step(frames, input = neutral) {
    for (let i = 0; i < frames; i++) {
      const result = driveVehicle(vehicle, { ...neutral, ...input }, 1 / 60, energy, steering);
      energy = result.energy; steering = result.steering;
      world.step();
    }
    return { energy, steering, speed: forwardSpeed(vehicle), position: body.translation() };
  }
  step(120);
  return { world, body, vehicle, step };
}

test("suspension settles above the ground with four wheel contacts", () => {
  const { world, body, vehicle } = setup();
  try {
    assert.ok(body.translation().y > 0.35 && body.translation().y < 0.9, `chassis height ${body.translation().y}`);
    assert.ok([0, 1, 2, 3].every((i) => vehicle.wheelIsInContact(i)));
  } finally { world.free(); }
});
test("accelerator drives forward, brake slows down, held brake reverses", () => {
  const { world, step } = setup();
  try {
    const forward = step(240, { accelerate: true });
    assert.ok(forward.speed > 8, `forward speed ${forward.speed}`);
    assert.ok(forward.position.z > 12, `forward distance ${forward.position.z}`);
    const braking = step(45, { brake: true });
    assert.ok(braking.speed < forward.speed * 0.6, `brake ${braking.speed}, before ${forward.speed}`);
    const reverse = step(240, { brake: true });
    assert.ok(reverse.speed < -2, `reverse speed ${reverse.speed}`);
  } finally { world.free(); }
});
test("steering changes heading and remains stable", () => {
  const { world, step, body } = setup();
  try {
    step(100, { accelerate: true });
    const result = step(180, { accelerate: true, left: true });
    assert.ok(Math.abs(result.position.x) > 3, `steering displacement ${result.position.x}`);
    const q = body.rotation();
    assert.ok(1 - 2 * (q.x * q.x + q.z * q.z) > 0.8, "car remains upright");
  } finally { world.free(); }
});
test("nitro increases speed, drains a bounded tank, then recharges", () => {
  const normal = setup(), boost = setup();
  try {
    const a = normal.step(180, { accelerate: true });
    const b = boost.step(180, { accelerate: true, nitro: true });
    assert.ok(b.speed > a.speed * 1.1, `boost ${b.speed} vs normal ${a.speed}`);
    assert.ok(b.energy < 25 && b.energy >= 0);
    const depleted = boost.step(180, { accelerate: true, nitro: true });
    assert.ok(depleted.energy >= 0 && depleted.energy <= 1);
    const recharge = boost.step(600);
    assert.equal(recharge.energy, 100);
  } finally { normal.world.free(); boost.world.free(); }
});
test("handbrake releases rear tire grip and restores it on release", () => {
  const { world, step, vehicle } = setup();
  try {
    step(60, { accelerate: true, drift: true });
    assert.ok(vehicle.wheelFrictionSlip(2) < vehicle.wheelFrictionSlip(0));
    step(1);
    assert.equal(vehicle.wheelFrictionSlip(2), vehicle.wheelFrictionSlip(0));
  } finally { world.free(); }
});
test("menu parking stops the chassis without engaging reverse", () => {
  const { world, body, vehicle } = setup();
  try {
    for (let i = 0; i < 600; i++) { driveVehicle(vehicle, neutral, 1 / 60, 100, 0, true); world.step(); }
    assert.ok(Math.abs(body.translation().z) < 0.05);
    assert.ok(Math.abs(forwardSpeed(vehicle)) < 0.01);
  } finally { world.free(); }
});
