/**
 * Execution: post a comment to Reddit (after human approval).
 * Called from workflow only when resumeData.approved === true.
 */

import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import type { SocialPostInput, SocialPostOutput } from '../../types/social-post.js';

const inputSchema = z.object({
  platform: z.literal('reddit'),
  subreddit: z.string(),
  parentId: z.string().describe('Reddit fullname, e.g. t3_abc123'),
  text: z.string().describe('Comment body (draft reply)'),
});

const outputSchema = z.object({
  success: z.boolean(),
  commentId: z.string().optional(),
  permalink: z.string().optional(),
  error: z.string().optional(),
});

export const socialPostTool = createTool({
  id: 'social-post',
  description: 'Post a comment to Reddit (reply to a submission). Only call after human approval.',
  inputSchema,
  outputSchema,
  execute: async (inputData: SocialPostInput): Promise<SocialPostOutput> => {
    if (inputData.platform !== 'reddit') {
      return { success: false, error: 'Only platform "reddit" is supported' };
    }

    // TODO: create snoowrap client from env
    // const r = new Snoowrap({ ... })
    // const submission = r.getSubmission(inputData.parentId)
    // const comment = await submission.reply(inputData.text)
    // return { success: true, commentId: comment.name, permalink: comment.permalink }

    return { success: false, error: 'Not implemented' };
  },
});
