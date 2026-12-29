import { createHash } from "node:crypto";
export async function POST(request:Request){
  const reader=request.body?.getReader();if(!reader)return Response.json({error:"No model supplied"},{status:400});
  let bytes=0;const hash=createHash("sha256");
  while(true){const {value,done}=await reader.read();if(done)break;bytes+=value.length;if(bytes>128*1024*1024){await reader.cancel();return Response.json({error:"Model exceeds 128 MB"},{status:413});}hash.update(value);}
  return Response.json({sha256:hash.digest("hex")});
}
