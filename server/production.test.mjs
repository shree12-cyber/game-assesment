import { test } from "node:test";
import assert from "node:assert/strict";
import { isAllowedOrigin,createRaceServer } from "./index.mjs";

test("production permits same-origin HTTPS behind the proxy and rejects unrelated origins",async()=>{
  const previous=process.env.NODE_ENV;
  process.env.NODE_ENV="production";
  try{
    const request={headers:{host:"race.example","x-forwarded-proto":"https"},socket:{}};
    assert.equal(isAllowedOrigin("https://race.example",request),true);
    assert.equal(isAllowedOrigin("http://race.example",request),false);
    assert.equal(isAllowedOrigin("https://other.example",request),false);
    assert.equal(isAllowedOrigin("http://192.168.1.3:3000",request),false);
    assert.equal(isAllowedOrigin("null",request),false);
    assert.equal(isAllowedOrigin(undefined,request),true);
    const server=createRaceServer();
    try{
      const port=await server.listen(0);
      const headers={"X-Forwarded-Proto":"https",Origin:`https://127.0.0.1:${port}`};
      const allowed=await fetch(`http://127.0.0.1:${port}/socket.io/?EIO=4&transport=polling`,{headers});
      assert.equal(allowed.status,200);
      assert.equal(allowed.headers.get("access-control-allow-origin"),headers.Origin);
      const denied=await fetch(`http://127.0.0.1:${port}/socket.io/?EIO=4&transport=polling`,{headers:{...headers,Origin:"https://other.example"}});
      assert.equal(denied.status,403);
    }finally{await server.close();}
  }finally{if(previous===undefined)delete process.env.NODE_ENV;else process.env.NODE_ENV=previous;}
});
