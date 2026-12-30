import { test } from "node:test";
import assert from "node:assert/strict";
import { controls, clearControls, setControlSource } from "../lib/game/input.ts";

test("releasing a boost finger keeps a separately held accelerator and keyboard input", () => {
  clearControls();
  setControlSource("accelerate", "pointer:1", true);
  setControlSource("accelerate", "boost:2", true);
  setControlSource("nitro", "pointer:2", true);
  setControlSource("nitro", "key:ShiftLeft", true);
  setControlSource("accelerate", "boost:2", false);
  setControlSource("nitro", "pointer:2", false);
  assert.equal(controls.accelerate, true);
  assert.equal(controls.nitro, true);
  setControlSource("nitro", "key:ShiftLeft", false);
  assert.equal(controls.nitro, false);
  setControlSource("accelerate", "pointer:1", false);
  assert.equal(controls.accelerate, false);
});

test("pause/focus cleanup clears source ownership and late capture events cannot re-engage boost", () => {
  setControlSource("accelerate", "boost:3", true);
  setControlSource("nitro", "pointer:3", true);
  setControlSource("left", "pointer:4", true);
  clearControls();
  setControlSource("nitro", "pointer:3", false);
  setControlSource("accelerate", "boost:3", false);
  assert.ok(Object.values(controls).every(value => !value));
  setControlSource("left", "key:KeyA", true);
  setControlSource("left", "key:KeyA", false);
  assert.equal(controls.left, false);
});
