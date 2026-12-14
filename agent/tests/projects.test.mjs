import test from 'node:test';
import assert from 'node:assert/strict';
import { listProjects, searchProjects, getProjectDetails } from '../../plugins/projects/catalog.mjs';

test('only curated public records, no mutable shared objects',()=>{
  const result=listProjects();
  assert.equal(result.length,3);
  assert.ok(result.every(p=>p.url.startsWith('https://github.com/mann4u/')));
  result[0].tags.push('tampered');
  assert.ok(!listProjects()[0].tags.includes('tampered'));
});
test('case-insensitive keyword, unknown ID, invalid input',()=>{
  assert.deepEqual(searchProjects(' 插件 ').map(p=>p.id),['mann4u.github.io']);
  assert.deepEqual(searchProjects('PYBING').map(p=>p.id),['pybingwallpaper']);
  assert.deepEqual(searchProjects('not-listed'),[]);
  assert.equal(getProjectDetails('../private'),null);
  assert.equal(getProjectDetails('claude-code-cli').name,'claude-code-cli');
  assert.throws(()=>searchProjects(''));assert.throws(()=>getProjectDetails(1));
});
