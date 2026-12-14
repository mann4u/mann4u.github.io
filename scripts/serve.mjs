import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { join, resolve, extname, sep } from 'node:path';
const root = resolve('dist');
const mime = {'.html':'text/html; charset=utf-8','.css':'text/css','.mjs':'text/javascript','.js':'text/javascript','.json':'application/json','.svg':'image/svg+xml','.txt':'text/plain; charset=utf-8'};
createServer(async (req,res) => {
  try {
    const url = new URL(req.url,'http://localhost');
    let path = resolve(root,'.'+decodeURIComponent(url.pathname));
    if (path!==root && !path.startsWith(root+sep)) throw Error('Invalid path');
    if ((await stat(path)).isDirectory()) path=join(path,'index.html');
    if (!(await stat(path)).isFile()) throw Error('Not found');
    res.setHeader('Content-Type',mime[extname(path)]||'application/octet-stream');
    createReadStream(path).pipe(res);
  } catch {res.writeHead(404);res.end('Not found');}
}).listen(Number(process.env.PORT||4321),'127.0.0.1',()=>console.log('http://127.0.0.1:'+(process.env.PORT||4321)));
