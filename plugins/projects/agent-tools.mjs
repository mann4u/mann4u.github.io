import { getProjectDetails, listProjects, searchProjects } from './catalog.mjs';
const property = { type:'string', required:true };
const project = { type:'object', properties:{
  id:property, name:property, summary:property, tags:{type:'array',items:{type:'string'},required:true}, url:property
}, additionalProperties:false };
const render = (_args,value) => [{type:'text',text:JSON.stringify(value)}];
export function registerProjectsTools(ctx, defineTool) {
  ctx.tools.register(defineTool({
    name:'list_projects',description:'List the public projects explicitly listed on Mann’s personal website.',
    parameters:{},output:{schema:{type:'array',items:project},render},async execute(){return listProjects();}
  }));
  ctx.tools.register(defineTool({
    name:'search_projects',description:'Search public project names, descriptions and tags by a single keyword.',
    parameters:{query:{...property,description:'Search keyword'}},output:{schema:{type:'array',items:project},render},
    async execute({query}){return searchProjects(query);}
  }));
  ctx.tools.register(defineTool({
    name:'get_project_details',description:'Get public project information by exact ID; report not found if absent.',
    parameters:{id:{...property,description:'Exact project ID returned by list or search'}},
    output:{schema:{oneOf:[project,{type:'null'}]},render},
    async execute({id}){return getProjectDetails(id);}
  }));
}
