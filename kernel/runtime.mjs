const $ = (id) => document.getElementById(id);
const labels = { home: '概览', manager: '插件管理' };
const icon = { profile: '◎', projects: '◇', blog: '≡', lab: '⊞', home: '⌂', manager: '⚙' };
const storageKey = 'mann.workspace.disabled.v1';
let catalog = [], frame = null, timer = null, generation = 0;
const runtimeErrors = new Map();
let disabled = new Set();
try { const stored = JSON.parse(localStorage.getItem(storageKey) || '[]'); if (Array.isArray(stored)) disabled = new Set(stored.filter(x => typeof x === 'string')); } catch { /* storage unavailable */ }
function save() { try { localStorage.setItem(storageKey, JSON.stringify([...disabled])); } catch { /* still applies for this visit */ } }
function node(tag, className, text) { const n = document.createElement(tag); if (className) n.className = className; if (text !== undefined) n.textContent = text; return n; }
function isEnabled(p) { return p.status === 'ready' && !disabled.has(p.id); }
function route() { const id = location.hash.slice(1); return id || 'home'; }
function link(id, label, cls) { const n = node('a', cls, label); n.href = '#' + id; return n; }
function stopFrame() { generation++; clearTimeout(timer); frame?.remove(); frame = null; $('frame-slot').replaceChildren(); }
function navigate(id) { if (route() === id) renderRoute(); else location.hash = id; }
function status(text, error = false) { $('module-status').textContent = text; $('module-status').classList.toggle('error', error); $('module-status').hidden = !text; }
function frameFailed(p, reason) { stopFrame(); runtimeErrors.set(p.id, reason); status(reason + '。其他插件仍可使用；可尝试重新加载。', true); renderCards(); renderManager(); }
function mount(p) {
  stopFrame();
  status('正在加载独立插件…');
  runtimeErrors.delete(p.id);
  const current = generation;
  const f = node('iframe', 'plugin-frame');
  f.title = p.title; f.setAttribute('sandbox', 'allow-scripts allow-popups allow-popups-to-escape-sandbox');
  f.referrerPolicy = 'no-referrer';
  f.src = p.url;
  frame = f;
  f.addEventListener('error', () => { if (generation === current) frameFailed(p, '插件页面加载失败'); });
  $('frame-slot').append(f);
  timer = setTimeout(() => { if (generation === current) frameFailed(p, '插件未在 8 秒内完成就绪握手'); }, 8000);
}
window.addEventListener('message', (event) => {
  if (!frame || event.source !== frame.contentWindow || event.origin !== 'null') return;
  const p = catalog.find(x => x.id === route());
  if (!p || !event.data || typeof event.data !== 'object') return;
  if (event.data.type === 'mann:plugin-ready') { clearTimeout(timer); status(''); renderCards(); renderManager(); }
  if (event.data.type === 'mann:plugin-error') frameFailed(p, '插件运行异常');
});
function renderNav() {
  const nav = $('navigation'); nav.replaceChildren();
  for (const [id, title] of [['home', labels.home], ...catalog.filter(isEnabled).map(p => [p.id, p.title]), ['manager', labels.manager]]) {
    const a = link(id, ''); a.append(node('span', 'nav-icon', icon[id] || '·'), document.createTextNode(title));
    if (route() === id) a.setAttribute('aria-current', 'page'); nav.append(a);
  }
}
function renderCards() {
  const container = $('cards'); container.replaceChildren();
  const enabled = catalog.filter(isEnabled);
  $('home-status').textContent = enabled.length + ' 个插件启用 · 管理 →';
  for (const p of enabled) {
    const a = link(p.id, '', 'plugin-card');
    const top = node('div', 'card-top');
    top.append(node('span', 'plugin-type', p.subtitle), node('span', runtimeErrors.has(p.id) ? 'tag failed' : 'tag', runtimeErrors.has(p.id) ? '运行异常' : 'v' + p.version));
    a.append(top, node('h3', '', p.title), node('p', '', p.description), node('span', 'plugin-type', p.tags.join(' / ')), node('span', 'card-arrow', '↗'));
    container.append(a);
  }
  if (!enabled.length) container.append(node('div', 'empty', '暂无可用插件。请在插件管理中检查状态或恢复启用。'));
}
function renderManager() {
  $('count-all').textContent = catalog.length; $('count-on').textContent = catalog.filter(isEnabled).length; $('count-bad').textContent = catalog.filter(p => p.status === 'failed').length;
  const container = $('manager-list'); container.replaceChildren();
  for (const p of catalog) {
    const row = node('div', 'manager-item'), info = node('div'), actions = node('div', 'manager-action');
    info.append(node('h3', '', p.title), node('p', '', p.id + ' · ' + p.description));
    const on = isEnabled(p), failed = p.status === 'failed' || runtimeErrors.has(p.id);
    actions.append(node('span', 'tag ' + (failed ? 'failed' : on ? '' : 'off'), failed ? (p.status === 'failed' ? '构建失败' : '运行异常') : p.status === 'disabled' ? '仓库级停用' : on ? '启用' : '已停用'));
    if (p.status === 'ready') {
      const toggle = node('button', 'toggle', on ? '停用' : '启用'); toggle.type = 'button'; toggle.setAttribute('aria-label', (on ? '停用 ' : '启用 ') + p.title);
      toggle.addEventListener('click', () => { if (on) disabled.add(p.id); else disabled.delete(p.id); save(); renderNav(); renderCards(); renderManager(); renderCommands(); });
      actions.append(toggle);
      if (on) actions.append(link(p.id, '打开 ↗', 'text-link'));
    }
    row.append(info, actions); container.append(row);
  }
  if (!catalog.length) container.append(node('div', 'empty', '插件清单为空或不可用。宿主仍然正常运行。'));
}
function renderRoute() {
  const id = route();
  const p = catalog.find(x => x.id === id);
  stopFrame(); renderNav();
  $('home').hidden = id !== 'home'; $('manager').hidden = id !== 'manager'; $('module').hidden = id === 'home' || id === 'manager';
  $('crumb').textContent = id === 'home' ? 'overview' : id;
  if (id === 'manager') { renderManager(); return; }
  if (id === 'home') { renderCards(); return; }
  $('module-label').textContent = p?.subtitle || 'PLUGIN';
  $('module-title').textContent = p?.title || '插件不存在';
  $('module-desc').textContent = p?.description || '这个插件未安装或已移除。';
  $('reload').hidden = !p || !isEnabled(p);
  if (!p || !isEnabled(p)) status('插件不可用。请返回概览或前往插件管理。', true);
  else mount(p);
}
function renderCommands() {
  const filter = $('command-query').value.trim().toLowerCase();
  $('command-list').replaceChildren();
  for (const p of [{id:'home',title:'概览',description:'overview'},{id:'manager',title:'插件管理',description:'manager'}, ...catalog.filter(isEnabled)]) {
    if (!(p.id + ' ' + p.title + ' ' + p.description + ' ' + (p.tags || []).join(' ')).toLowerCase().includes(filter)) continue;
    const b = node('button', 'command-result', p.title + ' — ' + p.id); b.type = 'button';
    b.addEventListener('click', () => { $('commands').close(); navigate(p.id); }); $('command-list').append(b);
  }
  if (!$('command-list').children.length) $('command-list').append(node('p', 'muted', '没有匹配的可用插件。'));
}
function openCommands() { if (!$('commands').open) $('commands').showModal(); $('command-query').value = ''; renderCommands(); $('command-query').focus(); }
$('command-open').addEventListener('click', openCommands);
$('command-close').addEventListener('click', () => $('commands').close());
$('command-query').addEventListener('input', renderCommands);
$('command-query').addEventListener('keydown', e => { if(e.key === 'Enter') $('command-list').querySelector('button')?.click(); });
document.addEventListener('keydown', e => { if((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openCommands(); } });
$('reset').addEventListener('click', () => { disabled.clear(); save(); renderNav(); renderCards(); renderManager(); renderCommands(); });
$('reload').addEventListener('click', () => renderRoute());
window.addEventListener('hashchange', renderRoute);
async function boot() {
  try {
    const res = await fetch('/plugins/catalog.json', {cache: 'no-cache'});
    if (!res.ok) throw new Error('catalog unavailable');
    const data = await res.json();
    if (data.schemaVersion !== 1 || !Array.isArray(data.plugins)) throw new Error('invalid catalog');
    catalog = data.plugins.filter(p => p && typeof p.id === 'string' && /^[a-z][a-z0-9-]*$/.test(p.id) && typeof p.title === 'string' && typeof p.subtitle === 'string' && typeof p.description === 'string' && typeof p.version === 'string' && Array.isArray(p.tags) && ['ready','failed','disabled'].includes(p.status) && (p.status !== 'ready' || (typeof p.url === 'string' && p.url.startsWith('/plugins/' + p.id + '/') && /^\/plugins\/[a-z0-9-]+\/[a-zA-Z0-9._-]+\.html$/.test(p.url))));
  } catch { catalog = []; }
  renderCards(); renderManager(); renderRoute();
}
boot();
