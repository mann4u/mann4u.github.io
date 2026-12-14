import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, cp, rm, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
const source = resolve('scripts/build.mjs');
test('host discovers, isolates, disables and removes plugins independently', async () => {
  const root = await mkdtemp(join(tmpdir(),'mann-test-'));
  try {
    await mkdir(join(root,'kernel'));
    await writeFile(join(root,'kernel/index.html'),'<h1>Host</h1>');
    await mkdir(join(root,'scripts'));
    await cp(source,join(root,'scripts/build.mjs'));
    await writeFile(join(root,'plugins.config.json'),JSON.stringify({disabled:['off']}));
    const add = async (id, raw, html=true) => {
      await mkdir(join(root,'plugins',id,'site'),{recursive:true});
      await writeFile(join(root,'plugins',id,'plugin.json'),typeof raw==='string'?raw:JSON.stringify(raw));
      if(html) await writeFile(join(root,'plugins',id,'site','index.html'),id);
    };
    const manifest=id=>({id,title:id,subtitle:'TEST',description:'Test',version:'1',entry:'index.html',tags:[],order:1});
    await add('healthy',manifest('healthy'));
    await add('off',manifest('off'));
    await add('broken',{...manifest('broken'),build:'build.mjs'});
    await writeFile(join(root,'plugins/broken/build.mjs'),'throw Error("intentional failure")');
    await add('invalid','{');
    await add('missing',manifest('missing'),false);
    await add('unsafe',{...manifest('unsafe'),entry:'../index.html'});
    const run=()=>spawnSync(process.execPath,[join(root,'scripts/build.mjs')],{encoding:'utf8'});
    const catalog=async()=>JSON.parse(await readFile(join(root,'dist/plugins/catalog.json'),'utf8')).plugins;
    let result=run(); assert.equal(result.status,0,result.stderr);
    let records=await catalog();
    assert.deepEqual(Object.fromEntries(records.map(p=>[p.id,p.status])),{broken:'failed',healthy:'ready',off:'disabled',missing:'failed',unsafe:'failed',invalid:'failed'});
    assert.equal(await readFile(join(root,'dist/index.html'),'utf8'),'<h1>Host</h1>');
    assert.equal(await readFile(join(root,'dist/plugins/healthy/index.html'),'utf8'),'healthy');
    await assert.rejects(stat(join(root,'dist/plugins/broken')));
    await assert.rejects(stat(join(root,'dist/plugins/off')));
    // Adding/deleting directories requires no kernel edits.
    await rm(join(root,'plugins/healthy'),{recursive:true});
    await add('new-plugin',manifest('new-plugin'));
    result=run(); assert.equal(result.status,0,result.stderr);
    records=await catalog(); assert.equal(records.find(p=>p.id==='new-plugin').status,'ready');
    assert.equal(records.find(p=>p.id==='healthy'),undefined);
  } finally { await rm(root,{recursive:true,force:true}); }
});
