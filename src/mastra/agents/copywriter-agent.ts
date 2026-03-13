/**
 * Generation agent: draft a non-marketing-speak Reddit reply.
 * Format: acknowledge pain → value/tip → soft app mention with link.
 */

import { Agent } from '@mastra/core/agent';
import type { CopywriterInput, CopywriterOutput } from '../../types/copywriter.js';

const COPYWRITER_SYSTEM = `You are writing a Reddit comment as a helpful peer, not as a marketer.
Goals:
1. Acknowledge the original poster's pain or question.
2. Offer at least one practical tip or alternative they can try without any specific app.
3. Optionally mention the given app as one possible solution, in a soft, non-salesy way.

Constraints:
- Do NOT sound like an ad.
- Avoid hype words: "revolutionary", "game-changer", "best ever", etc.
- Keep it under ~3 short paragraphs or bullet points.
- Output ONLY the comment text. No JSON, no markdown code block, no preamble.`;

function buildUserMessage(input: CopywriterInput): string {
  const { post, productContext, qualifier } = input;
  return `Subreddit: r/${post.subreddit}
Title: ${post.title}
Body: ${post.body}

Product context:
- Name: ${productContext.name}
- Elevator pitch: ${productContext.elevatorPitch}
- Best fit: ${productContext.whenToRecommend}
- Link: ${productContext.link}

Qualifier rationale: ${qualifier.rationale}

Write a single helpful reply:
1. Brief empathy + rephrase their problem.
2. 1–3 concrete tips they can try.
3. Optional: short mention of the app above as one option.`;
}

export const copywriterAgent = new Agent({
  id: 'copywriter-agent',
  name: 'Reddit Copywriter',
  instructions: COPYWRITER_SYSTEM,
  model: 'openai/gpt-4o',
});

export async function runCopywriter(input: CopywriterInput): Promise<CopywriterOutput> {
  const response = await copywriterAgent.generate(buildUserMessage(input));
  const draftReply = typeof response.text === 'string' ? response.text : String(response.text ?? '');
  return { draftReply: draftReply.trim() };
}
