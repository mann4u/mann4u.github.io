import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createAgentServer } from '../server.mjs';

async function withServer(options,fn){
  const server=createAgentServer(options);server.listen(0,'127.0.0.1');await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port;
  try{await fn(base);}finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
}
const post=(base,question,origin=base)=>fetch(base+'/api/chat',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({question})});
test('unconfigured gateway refuses paid calls but serves catalog and local UI',async()=>{
  await withServer({},async base=>{
    assert.match(await (await fetch(base)).text(),/Projects Agent/);
    assert.equal((await (await fetch(base+'/api/health')).json()).modelConfigured,false);
    assert.equal((await (await fetch(base+'/api/projects')).json()).length,3);
    assert.equal((await post(base,'hello')).status,503);
    assert.equal((await post(base,'hello','https://evil.example')).status,403);
    assert.equal((await fetch(base+'/api/private')).status,404);
  });
});
test('gateway validates input, prevents concurrent requests, streams only projected events',async()=>{
  let resolve;
  const wait=new Promise(r=>{resolve=r;});
  await withServer({configured:true,run:async(question,{onEvent})=>{
    assert.equal(question,'你好');onEvent({type:'tool_call',name:'list_projects'});await wait;
    return {answer:'test response',finishReason:'stop',tools:['list_projects']};
  }},async base=>{
    assert.equal((await post(base,'')).status,400);
    assert.equal((await post(base,'x'.repeat(5000))).status,413);
    assert.equal((await post(base,'hello','null')).status,403);
    const response=await post(base,'你好');
    assert.match(response.headers.get('content-type'),/text\/event-stream/);
    assert.equal((await post(base,'另一个')).status,429);
    resolve();
    const body=await response.text();
    assert.match(body,/"type":"tool_call"/);
    assert.match(body,/"answer":"test response"/);
  });
});
