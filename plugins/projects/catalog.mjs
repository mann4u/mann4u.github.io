import { readFileSync } from 'node:fs';
const catalog = JSON.parse(readFileSync(new URL('./projects.json', import.meta.url),'utf8'));
const projectView = ({id,name,summary,tags,url}) => ({id,name,summary,tags:[...tags],url});
export const toolNames = Object.freeze(['list_projects','search_projects','get_project_details']);
export function listProjects() { return catalog.map(projectView); }
export function searchProjects(query) {
  if (typeof query !== 'string' || !query.trim() || query.length > 200) throw Error('Invalid search query');
  const term = query.trim().toLowerCase();
  return catalog.filter(p => [p.id,p.name,p.summary,...p.tags].some(s=>s.toLowerCase().includes(term))).map(projectView);
}
export function getProjectDetails(id) {
  if (typeof id !== 'string' || id.length > 100) throw Error('Invalid project ID');
  const found = catalog.find(p => p.id === id);
  return found ? projectView(found) : null;
}
