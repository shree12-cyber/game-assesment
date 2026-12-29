import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { createRaceServer } from "./index.mjs";

process.env.NODE_ENV="production";
const port=Number(process.env.PORT||3000);
if(!Number.isInteger(port)||port<1||port>65535)throw new Error("PORT must be an integer between 1 and 65535");
const require=createRequire(new URL("../game-assesment/package.json",import.meta.url));
const next=require("next");
const frontend=next({dev:false,dir:fileURLToPath(new URL("../game-assesment",import.meta.url)),hostname:"0.0.0.0",port});
let server;
let stopping=false;
async function shutdown(code=0){
  if(stopping)return;
  stopping=true;
  const deadline=setTimeout(()=>process.exit(1),10000);
  deadline.unref();
  try{await server?.close();await frontend.close();process.exitCode=code;}
  catch(error){console.error(error);process.exitCode=1;}
  finally{clearTimeout(deadline);}
}
process.on("SIGINT",()=>void shutdown());
process.on("SIGTERM",()=>void shutdown());
try{
  await frontend.prepare();
  server=createRaceServer({requestHandler:frontend.getRequestHandler()});
  if(stopping)await server.close();
  else console.log(`Office Grand Prix listening on 0.0.0.0:${await server.listen(port)}`);
}catch(error){console.error(error);await shutdown(1);}
