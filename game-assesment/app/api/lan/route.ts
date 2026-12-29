import { networkInterfaces } from "node:os";
import { connection } from "next/server";
export async function GET(request:Request){
  await connection();const url=new URL(request.url);
  if(process.env.NODE_ENV==="production")return Response.json({origins:[]},{headers:{"Cache-Control":"no-store"}});
  const addresses=Object.values(networkInterfaces()).flat().filter((entry):entry is NonNullable<typeof entry>=>!!entry&&entry.family==="IPv4"&&!entry.internal&&/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(entry.address)).map(entry=>entry.address);
  addresses.sort((a,b)=>(b.startsWith("192.168.")?2:b.startsWith("10.")?1:0)-(a.startsWith("192.168.")?2:a.startsWith("10.")?1:0));
  return Response.json({origins:[...new Set(addresses)].map(address=>`${url.protocol}//${address}:${url.port||3000}`)},{headers:{"Cache-Control":"no-store"}});
}
