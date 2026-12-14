import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
const [mount] = process.argv.slice(2);
const projects = JSON.parse(await readFile(new URL('./projects.json',import.meta.url),'utf8'));
const escape = value => String(value).replace(/[&<>"']/g,x => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const cards = projects.map(p => {
  if (!/^https:\/\/github\.com\/mann4u\/[\w.-]+$/.test(p.url)) throw Error('Unexpected project URL');
  return `<a class="tile" href="${escape(p.url)}" target="_blank" rel="noopener noreferrer"><span class="tag">${escape(p.label)}</span><strong>${escape(p.name)} ↗</strong><p>${escape(p.summary)}</p></a>`;
}).join('\n');
const html = await readFile(join(mount,'index.html'),'utf8');
if (!html.includes('<!-- PROJECT_CARDS -->')) throw Error('Missing project card placeholder');
await writeFile(join(mount,'index.html'),html.replace('<!-- PROJECT_CARDS -->',()=>cards));
