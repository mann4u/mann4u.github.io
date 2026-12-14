import { readdir, readFile, writeFile, mkdir, rm, cp, stat, mkdtemp } from 'node:fs/promises';
import { resolve, join, basename, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const output = join(root, 'dist');
const pluginRoot = join(root, 'plugins');
const safeId = /^[a-z][a-z0-9-]*$/;
const safeEntry = /^[a-zA-Z0-9_-]+\.html$/;
const legacyAllowed = new Set(['archive', 'posts', 'about', '_astro', 'weekend-route.svg', 'favicon.svg']);
const readJson = async file => JSON.parse(await readFile(file, 'utf8'));
function validate(raw, id) {
  if (!raw || raw.id !== id || !safeId.test(id) || ['home','manager','catalog'].includes(id)) throw Error('Invalid or reserved plugin ID');
  for (const key of ['title', 'subtitle', 'description', 'version', 'entry']) if (typeof raw[key] !== 'string' || !raw[key].trim()) throw Error('Missing ' + key);
  if (!safeEntry.test(raw.entry)) throw Error('Entry must be a local top-level HTML file');
  if (!Array.isArray(raw.tags) || raw.tags.some(x => typeof x !== 'string')) throw Error('Invalid tags');
  if (!Number.isFinite(raw.order)) throw Error('Invalid order');
  if (raw.build !== undefined && raw.build !== 'build.mjs') throw Error('Optional build entry must be build.mjs');
  if (raw.legacyRoutes !== undefined && (!Array.isArray(raw.legacyRoutes) || raw.legacyRoutes.some(x => !legacyAllowed.has(x)) || id !== 'blog')) throw Error('Legacy routes are reserved for the blog migration');
  return { id, title: raw.title, subtitle: raw.subtitle, description: raw.description, version: raw.version, order: raw.order, entry: raw.entry, tags: raw.tags, build: raw.build, legacyRoutes: raw.legacyRoutes ?? [] };
}
function publicRecord(m, status) {
  const { id, title, subtitle, description, version, order, tags, entry } = m;
  return { id, title, subtitle, description, version, order, tags, status, ...(status === 'ready' ? { url: '/plugins/' + id + '/' + entry } : {}) };
}
await rm(output, { recursive: true, force:true });
await mkdir(join(output, 'plugins'), {recursive:true});
await cp(join(root, 'kernel'), join(output, 'kernel'), {recursive:true});
await cp(join(root, 'kernel/index.html'), join(output, 'index.html'));
await writeFile(join(output, '.nojekyll'), '');
let config = {disabled:[]};
try {
  const parsed = await readJson(join(root,'plugins.config.json'));
  if (!Array.isArray(parsed.disabled) || parsed.disabled.some(x => typeof x !== 'string')) throw Error('invalid disabled list');
  config = parsed;
} catch (e) { console.warn('Invalid plugin configuration; defaulting to enabled:', e.message); }
const results = [];
for (const dir of await readdir(pluginRoot, {withFileTypes:true})) {
  if (!dir.isDirectory() || !safeId.test(dir.name)) continue;
  const id = dir.name, base = join(pluginRoot,id);
  let m;
  try { m = validate(await readJson(join(base, 'plugin.json')), id); }
  catch (e) {
    console.warn('Skipping invalid plugin manifest:', id, e.message);
    if (!['home','manager','catalog'].includes(id)) results.push({id,title:id,subtitle:'INVALID MANIFEST',description:'插件声明有误。',version:'0',order:999,tags:[],status:'failed'});
    continue;
  }
  if (config.disabled.includes(id)) { results.push(publicRecord(m,'disabled')); continue; }
  const stage = await mkdtemp(join(root, '.plugin-build-'));
  try {
    const mount = join(stage,'mount'), legacy = join(stage,'legacy');
    await mkdir(mount); await mkdir(legacy);
    await cp(join(base,'site'),mount,{recursive:true});
    if (m.build) {
      const built = spawnSync(process.execPath, [join(base,m.build),mount,legacy], {cwd:base,stdio:'inherit',timeout:120000});
      if (built.status !== 0 || built.error) throw Error('Plugin build did not complete: ' + (built.error?.message || built.status));
    }
    if (!(await stat(join(mount,m.entry))).isFile()) throw Error('Missing plugin entry');
    for (const path of m.legacyRoutes) if (!(await stat(join(legacy,path)))) throw Error('Missing legacy route ' + path);
    await cp(mount,join(output,'plugins',id),{recursive:true});
    for (const path of m.legacyRoutes) await cp(join(legacy,path),join(output,path),{recursive:true});
    results.push(publicRecord(m,'ready')); console.log('Ready:',id);
  } catch (e) {
    console.error('Plugin failed independently:',id,e.message);
    await rm(join(output,'plugins',id),{recursive:true,force:true});
    for (const path of m.legacyRoutes) await rm(join(output,path),{recursive:true,force:true});
    results.push(publicRecord(m,'failed'));
  } finally { await rm(stage,{recursive:true,force:true}); }
}
results.sort((a,b)=>a.order-b.order || a.id.localeCompare(b.id));
await writeFile(join(output,'plugins/catalog.json'),JSON.stringify({schemaVersion:1,plugins:results},null,2)+'\n');
const ready = results.filter(x=>x.status==='ready');
await writeFile(join(output,'llms.txt'), '# Mann · Personal Workspace\n\nPublic static portfolio. No live AI backend is connected.\n\n## Available plugins\n'+ ready.map(x=>'- ['+x.title+'](https://mann4u.github.io/#'+x.id+'): '+x.description).join('\n')+'\n\n[Machine-readable catalog](https://mann4u.github.io/plugins/catalog.json)\n');
console.log('Host built:',ready.length,'ready /',results.length,'discovered');
