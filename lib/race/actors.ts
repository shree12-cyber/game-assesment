import type { RapierRigidBody } from "@react-three/rapier";
import type { Vec3 } from "../maps/types";
export interface ActorState { body:RapierRigidBody; previous:Vec3|null; nearest:number; reset:boolean }
export const actors=new Map<string,ActorState>();
