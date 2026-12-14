import { spawnSync } from 'node:child_process';
import { join, resolve, dirname } from 'node:path';
import { cp, mkdtemp, rm } from 'node:fs/promises';
const [, , mount, legacy] = process.argv;
const stage = await mkdtemp(join(dirname(mount),'astro-'));
try {
  const astro = resolve('../../node_modules/astro/bin/astro.mjs');
  const result = spawnSync(process.execPath,[astro,'build','--root',resolve('astro'),'--outDir',stage],{cwd:resolve('astro'),stdio:'inherit',timeout:100000,env:{...process.env,ASTRO_TELEMETRY_DISABLED:'1'}});
  if(result.status!==0 || result.error) throw Error('Astro blog build failed');
  for(const name of ['archive','posts','about','_astro','weekend-route.svg','favicon.svg']) await cp(join(stage,name),join(legacy,name),{recursive:true});
} finally { await rm(stage,{recursive:true,force:true}); }
