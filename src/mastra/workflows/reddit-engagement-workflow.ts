/**
 * Reddit engagement workflow: qualify → copywrite → notify → suspend → (resume) → post or bail.
 * One run = one post. Discovery (reddit-scout) runs separately and starts a run per candidate.
 */

import { createStep, createWorkflow } from '@mastra/core/workflows';
import { z } from 'zod';
import { runQualifier } from '../agents/qualifier-agent.js';
import { runCopywriter } from '../agents/copywriter-agent.js';
import { getProductContext } from '../../config/products.js';
import { discordNotifierTool } from '../tools/discord-notifier.js';
import { socialPostTool } from '../tools/social-post.js';
import type { RedditCandidatePost } from '../../types/reddit.js';
import type { WorkflowProduct } from '../../types/workflow.js';

const QUALIFIER_THRESHOLD = 7;

const redditPostSchema = z.object({
  id: z.string(),
  subreddit: z.string(),
  title: z.string(),
  body: z.string(),
  url: z.string(),
  permalink: z.string(),
  createdUtc: z.number(),
  score: z.number(),
  author: z.string(),
});

const qualifierOutputSchema = z.object({
  score: z.number(),
  skip: z.boolean(),
  rationale: z.string(),
  notes: z.string().optional(),
});

const copywriterOutputSchema = z.object({
  draftReply: z.string(),
  summary: z.string().optional(),
});

// --- Step 1: Qualify
const qualifyStep = createStep({
  id: 'qualify',
  inputSchema: z.object({
    product: z.enum(['snap-flash', 'snap-recipe']),
    post: redditPostSchema,
  }),
  outputSchema: z.object({
    product: z.enum(['snap-flash', 'snap-recipe']),
    post: redditPostSchema,
    qualifierOutput: qualifierOutputSchema,
  }),
  execute: async ({ inputData }) => {
    const { product, post } = inputData;
    const qualifierOutput = await runQualifier(post, product);
    return { product, post, qualifierOutput };
  },
});

// --- Step 2: Copywrite (no-op when score < threshold or skip)
const copywriteStep = createStep({
  id: 'copywrite',
  inputSchema: z.object({
    product: z.enum(['snap-flash', 'snap-recipe']),
    post: redditPostSchema,
    qualifierOutput: qualifierOutputSchema,
  }),
  outputSchema: z.object({
    product: z.enum(['snap-flash', 'snap-recipe']),
    post: redditPostSchema,
    qualifierOutput: qualifierOutputSchema,
    copywriterOutput: copywriterOutputSchema,
    skipped: z.boolean(),
  }),
  execute: async ({ inputData }) => {
    const { product, post, qualifierOutput } = inputData;
    if (qualifierOutput.skip || qualifierOutput.score < QUALIFIER_THRESHOLD) {
      return {
        product,
        post,
        qualifierOutput,
        copywriterOutput: { draftReply: '', summary: 'Skipped: below threshold or no-promo' },
        skipped: true,
      };
    }
    const productContext = getProductContext(product);
    const copywriterOutput = await runCopywriter({
      post: inputData.post as RedditCandidatePost,
      productContext,
      qualifier: qualifierOutput as import('../../types/qualifier.js').QualifierOutput,
    });
    return { product, post, qualifierOutput, copywriterOutput, skipped: false };
  },
});

// --- Step 3: Notify Discord (no-op when skipped)
const notifyStep = createStep({
  id: 'notify',
  inputSchema: z.object({
    product: z.enum(['snap-flash', 'snap-recipe']),
    post: redditPostSchema,
    qualifierOutput: qualifierOutputSchema,
    copywriterOutput: copywriterOutputSchema,
    skipped: z.boolean(),
  }),
  outputSchema: z.object({
    product: z.enum(['snap-flash', 'snap-recipe']),
    post: redditPostSchema,
    qualifierOutput: qualifierOutputSchema,
    copywriterOutput: copywriterOutputSchema,
    skipped: z.boolean(),
    notified: z.boolean(),
  }),
  execute: async ({ inputData }) => {
    const { post, qualifierOutput, copywriterOutput, skipped } = inputData;
    let notified = false;
    if (!skipped && copywriterOutput.draftReply) {
      const payload = {
        draftReply: copywriterOutput.draftReply,
        postTitle: post.title,
        postPermalink: `https://reddit.com${post.permalink.startsWith('/') ? '' : '/'}${post.permalink}`,
        qualifierScore: qualifierOutput.score,
        qualifierRationale: qualifierOutput.rationale,
        copywriterSummary: copywriterOutput.summary,
      };
      const result = await (discordNotifierTool as unknown as { execute: (x: typeof payload, ctx?: unknown) => Promise<{ sent: boolean }> }).execute(payload, undefined);
      notified = result.sent;
    }
    return { ...inputData, notified };
  },
});

// --- Step 4: Human gate (suspend until approval; when skipped, do not suspend)
const humanGateStep = createStep({
  id: 'human-gate',
  inputSchema: z.object({
    product: z.enum(['snap-flash', 'snap-recipe']),
    post: redditPostSchema,
    qualifierOutput: qualifierOutputSchema,
    copywriterOutput: copywriterOutputSchema,
    skipped: z.boolean(),
    notified: z.boolean(),
  }),
  outputSchema: z.object({
    product: z.enum(['snap-flash', 'snap-recipe']),
    post: redditPostSchema,
    qualifierOutput: qualifierOutputSchema,
    copywriterOutput: copywriterOutputSchema,
    skipped: z.boolean(),
    notified: z.boolean(),
    approved: z.boolean(),
  }),
  resumeSchema: z.object({
    approved: z.boolean(),
  }),
  suspendSchema: z.object({
    reason: z.string(),
    draftId: z.string().optional(),
  }),
  execute: async ({ inputData, resumeData, suspend }) => {
    const { approved } = resumeData ?? {};
    const { skipped } = inputData;
    if (skipped) {
      return { ...inputData, approved: false };
    }
    if (approved === undefined) {
      return await suspend({
        reason: 'Human approval required for Reddit reply',
        draftId: inputData.post.id,
      });
    }
    return { ...inputData, approved };
  },
});

// --- Step 5: Post to Reddit (only when approved)
const postStep = createStep({
  id: 'post',
  inputSchema: z.object({
    product: z.enum(['snap-flash', 'snap-recipe']),
    post: redditPostSchema,
    qualifierOutput: qualifierOutputSchema,
    copywriterOutput: copywriterOutputSchema,
    approved: z.boolean(),
    skipped: z.boolean().optional(),
    notified: z.boolean().optional(),
  }),
  outputSchema: z.object({
    product: z.enum(['snap-flash', 'snap-recipe']),
    post: redditPostSchema,
    qualifierOutput: qualifierOutputSchema,
    copywriterOutput: copywriterOutputSchema,
    approved: z.boolean(),
    postResult: z.object({
      success: z.boolean(),
      commentId: z.string().optional(),
      permalink: z.string().optional(),
      error: z.string().optional(),
    }),
  }),
  execute: async ({ inputData }) => {
    const { post, copywriterOutput, approved } = inputData;
    if (!approved) {
      return {
        ...inputData,
        postResult: { success: false, error: 'Rejected by human' },
      };
    }
    const postPayload = {
      platform: 'reddit' as const,
      subreddit: post.subreddit,
      parentId: post.id,
      text: copywriterOutput.draftReply,
    };
    const postResult = await (socialPostTool as unknown as { execute: (x: typeof postPayload, ctx?: unknown) => Promise<{ success: boolean; commentId?: string; permalink?: string; error?: string }> }).execute(postPayload, undefined);
    return { ...inputData, postResult };
  },
});

// --- Workflow definition
export const redditEngagementWorkflow = createWorkflow({
  id: 'reddit-engagement-workflow',
  inputSchema: z.object({
    product: z.enum(['snap-flash', 'snap-recipe']) as z.ZodType<WorkflowProduct>,
    post: redditPostSchema,
  }),
  outputSchema: z.object({
    product: z.enum(['snap-flash', 'snap-recipe']),
    post: redditPostSchema,
    qualifierOutput: qualifierOutputSchema,
    copywriterOutput: copywriterOutputSchema,
    approved: z.boolean(),
    postResult: z.object({
      success: z.boolean(),
      commentId: z.string().optional(),
      permalink: z.string().optional(),
      error: z.string().optional(),
    }),
  }),
})
  .then(qualifyStep)
  .then(copywriteStep)
  .then(notifyStep)
  .then(humanGateStep)
  .then(postStep)
  .commit();

// Export steps for resume API (need step reference for run.resume({ step }))
export { humanGateStep };
