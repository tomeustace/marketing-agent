/**
 * Analysis agent: score Reddit posts for suitability (0–10), skip no-promo threads.
 * Returns structured QualifierOutput for use by copywriter and workflow.
 */

import { Agent } from '@mastra/core/agent';
import type { RedditCandidatePost } from '../../types/reddit.js';
import type { ProductContextId, QualifierOutput } from '../../types/qualifier.js';
import { getProductContext } from '../../config/products.js';

const QUALIFIER_SYSTEM = `You are a marketing qualifier for consumer apps (snap-flash, snap-recipe).
Your job is to decide if replying to a Reddit post with a helpful answer that mentions one of these apps would be welcome and compliant with Reddit norms.

Rules:
- Prioritize genuine questions and pain points where a practical answer is clearly helpful.
- If the post or subreddit rules say "no promo", "no self-promotion", "no advertising", or similar, you MUST skip.
- Do not chase drama, rants, or off-topic posts.
- Respect Reddit's culture against spam and aggressive promotion.

Respond ONLY with valid JSON matching this shape (no markdown, no extra text):
{"score": number, "skip": boolean, "rationale": string, "notes": string | null}

- score: 0-10 (0-3: bad fit, 4-6: marginal, 7-8: good fit, 9-10: excellent fit).
- skip: true if we must not reply (e.g. no-promo rule, unrelated, rant).
- rationale: short explanation.
- notes: optional flag e.g. "no-promo-rule-detected" or null.`;

function buildUserMessage(post: RedditCandidatePost, productContextId: ProductContextId): string {
  const ctx = getProductContext(productContextId);
  return `Subreddit: r/${post.subreddit}
Title: ${post.title}
Body: ${post.body}

Product context: ${ctx.elevatorPitch}

Questions:
1. How suitable is it to reply with a helpful answer that optionally mentions this product, on a 0–10 scale?
2. Should we skip this post entirely?

Remember: Skip if rules or content indicate "no promo" or "no self-promotion". Favor posts clearly asking for tools, apps, or workflows.`;
}

function parseQualifierResponse(text: string): QualifierOutput {
  const trimmed = text.replace(/^```json?\s*|\s*```$/g, '').trim();
  const parsed = JSON.parse(trimmed) as unknown;
  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    typeof (parsed as { score: unknown }).score !== 'number' ||
    typeof (parsed as { skip: unknown }).skip !== 'boolean' ||
    typeof (parsed as { rationale: unknown }).rationale !== 'string'
  ) {
    throw new Error('Invalid qualifier response shape');
  }
  const p = parsed as { score: number; skip: boolean; rationale: string; notes?: string | null };
  return {
    score: Math.min(10, Math.max(0, p.score)),
    skip: p.skip,
    rationale: p.rationale,
    notes: p.notes ?? undefined,
  };
}

export const qualifierAgent = new Agent({
  id: 'qualifier-agent',
  name: 'Reddit Qualifier',
  instructions: QUALIFIER_SYSTEM,
  model: 'openai/gpt-4o',
});

export async function runQualifier(
  post: RedditCandidatePost,
  productContextId: ProductContextId,
): Promise<QualifierOutput> {
  const response = await qualifierAgent.generate(buildUserMessage(post, productContextId));
  const text = typeof response.text === 'string' ? response.text : String(response.text ?? '');
  return parseQualifierResponse(text);
}
