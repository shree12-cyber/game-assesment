import { spawn } from "node:child_process";
import path from "node:path";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const app=path.join(root,"game-assesment"),mode=process.argv[2]==="start"?"start":"dev";
const frontendEnv={...process.env};if(!frontendEnv.NEXT_PUBLIC_RACE_SERVER_URL&&frontendEnv.VITE_RACE_SERVER_URL)frontendEnv.NEXT_PUBLIC_RACE_SERVER_URL=frontendEnv.VITE_RACE_SERVER_URL;
const localNext=path.join(app,"node_modules/next/dist/bin/next"),rootNext=path.join(root,"node_modules/next/dist/bin/next"),nextBin=existsSync(localNext)?localNext:rootNext;
const children=[spawn(process.execPath,[nextBin,mode,"--hostname","0.0.0.0"],{cwd:app,stdio:"inherit",windowsHide:true,env:frontendEnv}),spawn(process.execPath,[path.join(root,"server/index.mjs")],{cwd:root,stdio:"inherit",windowsHide:true})];
let closing=false;function close(code=0){if(closing)return;closing=true;for(const child of children)child.kill();process.exitCode=code;}
children[0].on("error",error=>{console.error(error.message);close(1);});children[0].on("exit",code=>close(code??0));
children[1].on("error",error=>console.error(`Multiplayer server unavailable: ${error.message}. Solo racing remains available.`));
children[1].on("exit",code=>{if(!closing&&code)console.error("Multiplayer server stopped. Solo racing remains available; check the server port.");});
process.on("SIGINT",()=>close());process.on("SIGTERM",()=>close());
