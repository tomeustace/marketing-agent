/**
 * Discovery tool: find Reddit posts matching keyword patterns in target subreddits.
 * Uses snoowrap; filters by age, score, and keyword match.
 */

import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import type { RedditCandidatePost } from '../../types/reddit.js';

const inputSchema = z.object({
  subreddits: z.array(z.string()).optional().describe('Subreddit names without r/ (default from env/config)'),
  keywords: z.array(z.string()).optional().describe('Keyword patterns to match in title/body'),
  limitPerSubreddit: z.number().min(1).max(100).default(25).describe('Max posts to fetch per subreddit'),
});

const outputSchema = z.object({
  posts: z.array(z.object({
    id: z.string(),
    subreddit: z.string(),
    title: z.string(),
    body: z.string(),
    url: z.string(),
    permalink: z.string(),
    createdUtc: z.number(),
    score: z.number(),
    author: z.string(),
  })),
});

export const redditScoutTool = createTool({
  id: 'reddit-scout',
  description: 'Search target subreddits for posts matching keyword patterns (e.g. "alternative to", "app for", "how do I"). Returns candidate posts for qualification.',
  inputSchema,
  outputSchema,
  execute: async (inputData): Promise<{ posts: RedditCandidatePost[] }> => {
    const subreddits = inputData.subreddits ?? getDefaultSubreddits();
    const keywords = inputData.keywords ?? getDefaultKeywords();
    const limit = inputData.limitPerSubreddit;
    const _maxAgeHours = getMaxPostAgeHours();
    const _minScore = getMinScore();
    void limit;
    void keywords;
    void subreddits;
    void _maxAgeHours;
    void _minScore;

    // TODO: create snoowrap client from env (REDDIT_CLIENT_ID, REDDIT_CLIENT_SECRET, REDDIT_REFRESH_TOKEN)
    // const r = new Snoowrap({ ... })
    // const posts: RedditCandidatePost[] = []
    // for (const sub of subreddits) {
    //   const listing = await r.getSubreddit(sub).getNew({ limit })
    //   for (const post of listing) {
    //     if (post.created_utc < cutoffUtc || post.score < minScore) continue
    //     const text = `${post.title} ${post.selftext ?? ''}`.toLowerCase()
    //     if (!keywords.some(k => text.includes(k.toLowerCase()))) continue
    //     posts.push({ id: post.name, subreddit: sub, title: post.title, body: post.selftext ?? '', ... })
    //   }
    // }
    // return { posts }

    return { posts: [] };
  },
});

function getDefaultSubreddits(): string[] {
  const raw = process.env.REDDIT_TARGET_SUBREDDITS;
  if (!raw) return ['androidapps', 'sideproject', 'GetStudying', 'recipes', 'MealPrepSunday'];
  return raw.split(',').map(s => s.trim()).filter(Boolean);
}

function getDefaultKeywords(): string[] {
  const raw = process.env.REDDIT_KEYWORD_PATTERNS;
  if (!raw) return ['alternative to', 'app for', 'how do I', 'flashcards', 'recipe app', 'meal plan'];
  return raw.split(',').map(s => s.trim()).filter(Boolean);
}

function getMaxPostAgeHours(): number {
  const v = process.env.REDDIT_MAX_POST_AGE_HOURS;
  return v ? parseInt(v, 10) : 72;
}

function getMinScore(): number {
  const v = process.env.REDDIT_MIN_SCORE;
  return v ? parseInt(v, 10) : 1;
}
