import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { listProjects, toolNames } from '../plugins/projects/catalog.mjs';
const page = await readFile(new URL('./index.html',import.meta.url),'utf8');
const MAX_BODY=4096;
function json(res,code,value) {
  res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  res.end(JSON.stringify(value));
}
export function createAgentServer({run,configured=false}={}) {
  let busy=false;
  return createServer(async(req,res)=>{
    const port=req.socket.localPort, expectedHost='127.0.0.1:'+port;
    if(req.headers.host!==expectedHost) return json(res,403,{error:'Invalid host'});
    const expectedOrigin='http://'+expectedHost;
    if(req.headers.origin && req.headers.origin!==expectedOrigin) return json(res,403,{error:'Invalid origin'});
    if(req.method==='GET' && req.url==='/'){
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Frame-Options':'DENY'});return res.end(page);
    }
    if(req.method==='GET' && req.url==='/api/health') return json(res,200,{status:'ok',modelConfigured:configured,mode:'local-dsh',busy});
    if(req.method==='GET' && req.url==='/api/capabilities') return json(res,200,{tools:toolNames,scope:'curated public projects',sessions:'single-turn'});
    if(req.method==='GET' && req.url==='/api/projects') return json(res,200,listProjects());
    if(req.method!=='POST'||req.url!=='/api/chat') return json(res,404,{error:'Not found'});
    if(req.headers.origin!==expectedOrigin) return json(res,403,{error:'Same-origin browser required'});
    if(!String(req.headers['content-type']).split(';')[0].trim().match(/^application\/json$/i)) return json(res,415,{error:'JSON required'});
    if(!configured||!run) return json(res,503,{error:'Set DEEPSEEK_API_KEY on the local server and restart.'});
    if(Number(req.headers['content-length'])>MAX_BODY) return json(res,413,{error:'Request too large'});
    if(busy) return json(res,429,{error:'An agent task is already running.'});
    const controller=new AbortController();
    busy=true;
    try {
      let bytes=0;const parts=[];
      for await(const chunk of req){bytes+=chunk.length;if(bytes>MAX_BODY){json(res,413,{error:'Request too large'});return;}parts.push(chunk);}
      const body=Buffer.concat(parts).toString('utf8');
      let input;
      try{input=JSON.parse(body);}catch{return json(res,400,{error:'Invalid JSON'});}
      if(!input||typeof input.question!=='string'||!input.question.trim()||input.question.length>1000) return json(res,400,{error:'Question must contain 1–1000 characters'});
      res.writeHead(200,{'Content-Type':'text/event-stream; charset=utf-8','Cache-Control':'no-store','X-Accel-Buffering':'no'});
      res.flushHeaders();
      res.on('close',()=>controller.abort());
      const send=event=>{if(!res.destroyed&&!res.writableEnded)res.write('data: '+JSON.stringify(event)+'\n\n');};
      send({type:'status',message:'Starting DeepSeek Harness'});
      try{
        const result=await run(input.question,{signal:controller.signal,onEvent:send});
        send({type:'answer',...result});
      }catch{send({type:'error',message:'Agent failed or timed out. Check local configuration; no private diagnostics are returned.'});}
      res.end();
    }catch{if(!res.destroyed&&!res.headersSent)json(res,400,{error:'Request interrupted'});else if(!res.destroyed)res.end();}
    finally{busy=false;}
  });
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const {runProjectsAgent}=await import('./harness.mjs');
  const server=createAgentServer({run:runProjectsAgent,configured:Boolean(process.env.DEEPSEEK_API_KEY)});
  server.requestTimeout=10000;
  server.headersTimeout=10000;
  server.listen(4318,'127.0.0.1',()=>console.log('Local Projects Agent: http://127.0.0.1:4318'));
}
