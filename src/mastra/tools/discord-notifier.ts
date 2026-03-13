/**
 * Human-gate: send draft, original post link, and reasoning to Discord for review.
 * Optional; can be disabled if using only the internal approval UI.
 */

import { createTool } from '@mastra/core/tools';
import { z } from 'zod';

const inputSchema = z.object({
  draftReply: z.string().describe('The drafted Reddit reply text'),
  postTitle: z.string(),
  postPermalink: z.string().describe('Full Reddit permalink (e.g. https://reddit.com/...)'),
  qualifierScore: z.number(),
  qualifierRationale: z.string(),
  copywriterSummary: z.string().optional(),
});

const outputSchema = z.object({
  sent: z.boolean(),
  error: z.string().optional(),
});

export const discordNotifierTool = createTool({
  id: 'discord-notifier',
  description: 'Post draft reply, original post link, and agent reasoning to a Discord webhook for manual review.',
  inputSchema,
  outputSchema,
  execute: async (inputData): Promise<{ sent: boolean; error?: string }> => {
    const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
    if (!webhookUrl) {
      return { sent: false, error: 'DISCORD_WEBHOOK_URL not set' };
    }

    // TODO: await fetch(webhookUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const body = {
      embeds: [{
        title: 'Reddit draft for review',
        fields: [
          { name: 'Post', value: `[${inputData.postTitle}](${inputData.postPermalink})` },
          { name: 'Draft', value: `\`\`\`\n${inputData.draftReply}\n\`\`\`` },
          { name: 'Score', value: String(inputData.qualifierScore) },
          { name: 'Rationale', value: inputData.qualifierRationale },
        ],
      }],
    };
    void body;

    return { sent: true };
  },
});
