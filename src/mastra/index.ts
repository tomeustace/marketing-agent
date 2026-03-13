/**
 * Mastra entry: agents, tools, workflows.
 * Use with Mastra Studio (mastra dev) and your server (e.g. Hono/Express).
 */

import { Mastra } from '@mastra/core';
import { qualifierAgent } from './agents/qualifier-agent.js';
import { copywriterAgent } from './agents/copywriter-agent.js';
import { redditScoutTool, discordNotifierTool, socialPostTool } from './tools/index.js';
import { redditEngagementWorkflow } from './workflows/reddit-engagement-workflow.js';

export { humanGateStep } from './workflows/reddit-engagement-workflow.js';

export const mastra = new Mastra({
  agents: {
    qualifierAgent,
    copywriterAgent,
  },
  tools: {
    redditScout: redditScoutTool,
    discordNotifier: discordNotifierTool,
    socialPost: socialPostTool,
  },
  workflows: {
    redditEngagementWorkflow,
  },
});
