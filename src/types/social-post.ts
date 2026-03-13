/**
 * Social post tool (Reddit execution).
 */

export type SocialPostPlatform = 'reddit';

export interface SocialPostInput {
  platform: SocialPostPlatform;
  subreddit: string;
  parentId: string;
  text: string;
}

export interface SocialPostOutput {
  success: boolean;
  commentId?: string;
  permalink?: string;
  error?: string;
}
