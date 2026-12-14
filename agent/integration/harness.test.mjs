import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { runProjectsAgent } from '../harness.mjs';
import { createAgentServer } from '../server.mjs';
import { toolNames } from '../../plugins/projects/catalog.mjs';

function reply(res, model, block, reason, index) {
  const events=[
    {type:'message_start',message:{id:'msg_'+index,model,usage:{input_tokens:12,output_tokens:1}}},
    {type:'content_block_start',index:0,content_block:block},
    {type:'content_block_stop',index:0},
    {type:'message_delta',delta:{stop_reason:reason},usage:{output_tokens:5}},
    {type:'message_stop'}
  ];
  res.writeHead(200,{'content-type':'text/event-stream'});
  res.end(events.map(e=>'event: '+e.type+'\ndata: '+JSON.stringify(e)+'\n\n').join(''));
}
test('real DSH runtime executes only portfolio tools using a scripted loopback model', {timeout:90000},async()=>{
  const requests=[], events=[];
  const model=createServer(async(req,res)=>{
    try{
      const parts=[];for await(const chunk of req)parts.push(chunk);
      const body=JSON.parse(Buffer.concat(parts).toString());
      requests.push(body);
      if(requests.length===1) reply(res,body.model,{type:'tool_use',id:'call_projects',name:'list_projects',input:{}},'tool_use',1);
      else if(requests.length===2) reply(res,body.model,{type:'tool_use',id:'call_search',name:'search_projects',input:{query:'插件'}},'tool_use',2);
      else if(requests.length===3) reply(res,body.model,{type:'tool_use',id:'call_detail',name:'get_project_details',input:{id:'mann4u.github.io'}},'tool_use',3);
      else reply(res,body.model,{type:'text',text:'Fixture response: https://github.com/mann4u/mann4u.github.io'},'end_turn',4);
    }catch(e){res.writeHead(500);res.end(String(e));}
  });
  model.listen(0,'127.0.0.1');await once(model,'listening');
  const endpoint='http://127.0.0.1:'+model.address().port+'/anthropic';
  const gateway=createAgentServer({configured:true,run:(question,options)=>runProjectsAgent(question,{...options,apiKey:'sk-local-fixture',endpoint})});
  gateway.listen(0,'127.0.0.1');await once(gateway,'listening');
  const base='http://127.0.0.1:'+gateway.address().port;
  try {
    const response=await fetch(base+'/api/chat',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify({question:'List projects and describe the website.'})});
    assert.equal(response.status,200);
    events.push(...(await response.text()).trim().split('\n\n').map(frame=>JSON.parse(frame.slice(6))));
    const result=events.find(e=>e.type==='answer');
    assert.equal(requests.length,4);
    for(const r of requests) assert.deepEqual(r.tools.map(t=>t.name).sort(),[...toolNames].sort());
    assert.match(JSON.stringify(requests[1].messages),/pybingwallpaper/);
    assert.match(JSON.stringify(requests[2].messages),/插件式个人网站/);
    assert.match(JSON.stringify(requests[3].messages),/mann4u.github.io/);
    assert.equal(result?.finishReason,'completed');
    assert.match(result.answer,/Fixture response/);
    assert.deepEqual(result.tools,['list_projects','search_projects','get_project_details']);
    assert.deepEqual(events.filter(e=>e.type==='tool_result').map(e=>e.ok),[true,true,true]);
  }finally{gateway.closeAllConnections();await new Promise(r=>gateway.close(r));model.closeAllConnections();await new Promise(r=>model.close(r));}
});
