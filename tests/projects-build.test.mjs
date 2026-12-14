import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, copyFile, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';

test('Projects static cards match shared catalog without Harness dependencies',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'projects-build-'));
  try{
    await copyFile('plugins/projects/site/index.html',join(dir,'index.html'));
    const catalog=JSON.parse(await readFile('plugins/projects/projects.json','utf8'));
    const run=spawnSync(process.execPath,['plugins/projects/build.mjs',dir],{encoding:'utf8'});
    assert.equal(run.status,0,run.stderr);
    const html=await readFile(join(dir,'index.html'),'utf8');
    for(const project of catalog) assert.ok(html.includes(project.url));
    assert.ok(!html.includes('PROJECT_CARDS'));
  }finally{await rm(dir,{recursive:true,force:true});}
});
