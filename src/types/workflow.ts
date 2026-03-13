/**
 * Workflow input/output and draft record for approval UI.
 */

import type { RedditCandidatePost } from './reddit.js';
import type { QualifierOutput } from './qualifier.js';
import type { CopywriterOutput } from './copywriter.js';

export type WorkflowProduct = 'snap-flash' | 'snap-recipe';

export interface RedditEngagementWorkflowInput {
  product: WorkflowProduct;
  maxPosts?: number;
}

export interface RedditEngagementWorkflowOutput {
  processed: number;
  drafted: number;
  posted: number;
  skipped: number;
  runIds: string[];
}

export type RedditDraftStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'posted'
  | 'failed';

export interface RedditDraftRecord {
  id: string;
  workflowRunId: string;
  product: WorkflowProduct;
  post: RedditCandidatePost;
  qualifier: QualifierOutput;
  draft: CopywriterOutput;
  status: RedditDraftStatus;
  createdAt: string;
  updatedAt: string;
  postedCommentId?: string;
  postedPermalink?: string;
}
