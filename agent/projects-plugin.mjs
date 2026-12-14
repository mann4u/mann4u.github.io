import { defineTool } from '@deepseek-ai/dsh-tools';
import { registerProjectsTools } from '../plugins/projects/agent-tools.mjs';
import { toolNames } from '../plugins/projects/catalog.mjs';
export const name = 'mann-projects';
export const inject = ['tools'];
export function apply(ctx) {
  // Deployment policy: a future profile extension cannot execute other tools.
  ctx.tools.guard(exec => toolNames.includes(exec.name) ? undefined : 'Tool is not in the project read-only allowlist.');
  registerProjectsTools(ctx, defineTool);
}
