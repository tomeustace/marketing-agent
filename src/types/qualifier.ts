/**
 * Qualifier agent input/output.
 */

import type { RedditCandidatePost } from './reddit.js';

export type ProductContextId = 'snap-flash' | 'snap-recipe';

export interface QualifierInput {
  post: RedditCandidatePost;
  productContext: ProductContextId;
}

export interface QualifierOutput {
  score: number;
  skip: boolean;
  rationale: string;
  notes?: string;
}
