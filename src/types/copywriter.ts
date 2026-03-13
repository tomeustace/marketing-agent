/**
 * Copywriter agent input/output.
 */

import type { RedditCandidatePost } from './reddit.js';
import type { QualifierOutput } from './qualifier.js';

export interface ProductContext {
  id: 'snap-flash' | 'snap-recipe';
  name: string;
  elevatorPitch: string;
  whenToRecommend: string;
  link: string;
}

export interface CopywriterInput {
  post: RedditCandidatePost;
  productContext: ProductContext;
  qualifier: QualifierOutput;
}

export interface CopywriterOutput {
  draftReply: string;
  summary?: string;
}
