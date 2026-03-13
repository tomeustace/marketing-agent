/**
 * API contract for internal approval UI (Option C).
 *
 * Implement these routes in your server (e.g. Hono/Express) and persist
 * RedditDraftRecord when a workflow suspends at human-gate (see workflow step).
 */

import type { RedditDraftRecord, RedditDraftStatus } from '../types/workflow.js';
import type { DecisionBody } from '../types/api.js';

// --- List pending drafts
// GET /api/reddit-drafts?status=pending
export type ListRedditDraftsQuery = { status?: RedditDraftStatus };
export type ListRedditDraftsResponse = RedditDraftRecord[];

// --- Approve or reject a draft (triggers workflow resume)
// POST /api/reddit-drafts/:id/decision
export type RedditDraftDecisionParams = { id: string };
export type RedditDraftDecisionBody = DecisionBody;
export type RedditDraftDecisionResponse =
  | { ok: true; status: RedditDraftStatus }
  | { ok: false; error: string };

/**
 * When a workflow run suspends at human-gate, persist a draft record so the UI can list it.
 * Call this from the human-gate step (or a hook) with the runId and draft payload.
 */
export function buildDraftRecord(params: {
  id: string;
  workflowRunId: string;
  product: RedditDraftRecord['product'];
  post: RedditDraftRecord['post'];
  qualifier: RedditDraftRecord['qualifier'];
  draft: RedditDraftRecord['draft'];
  status?: RedditDraftRecord['status'];
}): RedditDraftRecord {
  const now = new Date().toISOString();
  return {
    id: params.id,
    workflowRunId: params.workflowRunId,
    product: params.product,
    post: params.post,
    qualifier: params.qualifier,
    draft: params.draft,
    status: params.status ?? 'pending',
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Example: resume workflow after approval (call from POST /api/reddit-drafts/:id/decision).
 *
 * const workflow = mastra.getWorkflow('redditEngagementWorkflow');
 * const run = workflow.createRun({ runId: record.workflowRunId });
 * await run.resume({
 *   step: humanGateStep,
 *   resumeData: { approved: body.approved },
 * });
 */
export const RESUME_STEP_ID = 'human-gate';
