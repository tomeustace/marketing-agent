# Marketing Agent — Implementation Plan

**Products:** snap-flash, snap-recipe (consumer apps)  
**Channels:** Email, X (Twitter), Reddit, Facebook — **draft-only** (no auto-send without approval)  
**Stack:** Mastra + Mastra Studio, Railway hosting  
**Context:** Google Analytics (basic), Zoho Mail, no CRM. Industry/platform rules must be respected.

---

## 1. Overview

The agent helps drive engagement by:

1. **Discovering** relevant conversations (Reddit first: “alternative to X”, “how to [problem]”, “app for…”).
2. **Qualifying** posts with a value-first LLM (suitability score, skip “No Promo” threads).
3. **Drafting** non-marketing replies (acknowledge pain → value/tip → app link).
4. **Human gate:** send draft + link + reasoning to Discord for review.
5. **Execution (Reddit only):** after manual “Approve”, post the comment via Reddit API.

Email, X, and Facebook are **draft-only** for now (no execution step; same qualify → draft → notify pattern, with approval/review outside the system or in a later phase).

---

## 2. Architecture: Mastra Mapping

| Phase       | Component       | Mastra artifact   | Logic / tooling |
|------------|-----------------|-------------------|------------------|
| Discovery  | reddit-scout    | **Tool**          | snoowrap (or PRAW): search target subreddits for keywords. |
| Analysis   | qualifierAgent  | **Agent**         | LLM, value-first prompt, suitability 0–10, ignore No Promo, prioritize genuine pain. |
| Generation | copywriterAgent | **Agent**         | LLM: draft reply (acknowledge pain → value/tip → app link). |
| Human-Gate | discord-notifier| **Tool**          | POST to Discord webhook: draft, post link, agent reasoning. |
| Execution  | social-post     | **Tool** + **suspend/resume** | Workflow suspends after Discord; on `resume` with `approved: true`, call Reddit API to post. |

- **Workflow:** Single Mastra workflow that runs: Discovery → Analysis (filter low score) → Generation → Discord notify → **Suspend** → (human approves in Discord/UI) → **Resume** → social-post.
- **Mastra Studio:** Use `mastra dev` for local runs; Studio shows the workflow graph and step-by-step execution for debugging and visibility.

---

## 3. Phase-by-Phase Specification

### 3.1 Discovery — `reddit-scout` (Tool)

- **Inputs:** list of subreddits (e.g. `r/androidapps`, `r/sideproject`, `r/recipes`, product-specific subs), list of keyword patterns.
- **Keyword patterns (examples):**
  - “alternative to [competitor]”
  - “how to [problem]”
  - “app for [use case]”
  - Product-related: e.g. “flashcards”, “spaced repetition”, “recipe manager”, “meal plan”.
- **Output:** list of candidate posts: `{ id, subreddit, title, selftext, url, permalink, createdUtc }`.
- **Implementation:** Mastra tool that uses **snoowrap** (or PRAW via a small adapter). Use Reddit API search or subreddit `.getNew()` / `.getHot()` and filter client-side by keywords if search API is limited.
- **Platform rules:** Respect rate limits (snoowrap can help); do not scrape in a way that violates Reddit ToS; store minimal data needed for qualification and drafting.

### 3.2 Analysis — `qualifierAgent` (Agent)

- **Input:** one candidate post (title + body + subreddit).
- **Output:** `{ score: number (0–10), reasoning: string, skip: boolean }`.
- **Logic:**
  - **Value-first prompt:** “Is this a genuine pain point or question where a helpful, non-promo reply would be welcome?”
  - **Hard rules in prompt/system:**
    - If post or subreddit rules say “No Promo” / “No self-promotion” / “No advertising” → `skip: true`, score 0.
    - Prioritize: clear problem statement, request for recommendations, “how do I”, “looking for an app”.
  - **Scoring:** 0–10; only pass to Generation if score ≥ threshold (e.g. 7) and `!skip`.
- **Implementation:** Mastra agent with one LLM call (or a small chain). Return structured output (e.g. JSON) for `score`, `reasoning`, `skip`.

### 3.3 Generation — `copywriterAgent` (Agent)

- **Input:** original post, product context (snap-flash or snap-recipe), qualifier reasoning.
- **Output:** draft reply (plain text).
- **Format (enforced in prompt):**
  1. Acknowledge the specific pain or question.
  2. Offer generic value or tip (not just “use our app”).
  3. Mention app as one possible solution, with link.
- **Tone:** Helpful, non-marketing-speak, no hype. Respect Reddit’s 10% rule and subreddit culture.
- **Implementation:** Mastra agent; prompt includes product one-liner, app store / web link, and “do not exaggerate; do not be salesy”.

### 3.4 Human-Gate — `discord-notifier` (Tool)

- **Input:** draft reply, original post link, qualifier reasoning, copywriter “reasoning” (optional).
- **Action:** POST to Discord webhook (e.g. embed or structured message) with:
  - Original post title + permalink.
  - Draft reply (in a code block or quote).
  - Suitability score + qualifier reasoning.
  - Optional: copywriter reasoning.
  - **Actions:** “Approve” / “Reject” — for v1, “Approve” can be a link that hits your API to `resume` the workflow (see below).
- **Implementation:** Mastra tool; env var `DISCORD_WEBHOOK_URL`.

### 3.5 Execution — `social-post` (Tool) + workflow suspend/resume

- **Flow:**
  1. After Discord notify, workflow calls **suspend** with a `resumeSchema` e.g. `{ approved: boolean, runId: string }`.
  2. User reviews in Discord (or in Mastra Studio); to approve, call your API with `runId` + `approved: true`.
  3. Backend calls `run.resume({ step: 'human-gate', resumeData: { approved: true } })`.
  4. Next step runs **social-post** only if `approved === true`; otherwise **bail** (no post).
- **social-post (Reddit):**
  - **Input:** `subreddit`, `parentId` (post or comment id), `text` (draft body).
  - **Action:** Reddit API “comment” (reply to post or comment). Use snoowrap’s `.reply()` or equivalent.
  - **Auth:** Reddit OAuth2 (script or web app); store refresh token in env / secrets.
- **Platform rules:** One reply per discovered post; no cross-posting the same copy; respect subreddit rules (e.g. no link in first comment if local rules forbid it — can be encoded in qualifier/copywriter prompts).

---

## 4. Platform & Industry Rules (Respect in Prompts and Code)

- **Reddit:**
  - 10% rule: treat as “most activity must be non-promo”; this agent only replies when qualified and approved.
  - Skip “No Promo” / “No self-promotion” threads (qualifierAgent).
  - No spam: one reply per thread; no copy-paste to many threads.
  - Subreddit-specific rules: mention in system prompt that agent should assume “follow subreddit rules”; no automated bypass of mod rules.
- **X / Facebook:** Draft-only; when you add execution later, respect each platform’s automation and promotion policies (encode in future tools).
- **Email (Zoho):** Draft-only; no sending from the agent; CAN-SPAM etc. when you add sending later.

---

## 5. Project Structure (Mastra)

```
marketing-agent/
├── src/
│   └── mastra/
│       ├── index.ts              # Export agents, tools, workflows
│       ├── agents/
│       │   ├── qualifier-agent.ts
│       │   └── copywriter-agent.ts
│       ├── tools/
│       │   ├── reddit-scout.ts
│       │   ├── discord-notifier.ts
│       │   └── social-post.ts
│       └── workflows/
│           └── reddit-engagement-workflow.ts
├── .env.example
├── package.json
├── tsconfig.json
└── docs/
    └── IMPLEMENTATION_PLAN.md
```

- **Config:** Product context (snap-flash, snap-recipe) can live in a small JSON or in env (e.g. `PRODUCT_APP_LINKS`) and be passed into agents.

---

## 6. Environment & Secrets

- `REDDIT_CLIENT_ID`, `REDDIT_CLIENT_SECRET`, `REDDIT_REFRESH_TOKEN` (or username/password for script app).
- `DISCORD_WEBHOOK_URL` (for human-gate).
- `OPENAI_API_KEY` or `ANTHROPIC_API_KEY` (or other LLM provider) for agents.
- Optional: `REDDIT_TARGET_SUBREDDITS`, `REDDIT_KEYWORD_PATTERNS` (or load from config file).
- Railway: set all of the above in Railway project variables.

---

## 7. Railway Deployment

- **Build:** `npm install && npm run build` (or Mastra’s recommended build).
- **Start:** Run Mastra server (e.g. `npx mastra dev` for dev; production use the framework’s server entry, e.g. Hono/Express).
- **Resume endpoint:** Expose an HTTP endpoint (e.g. `POST /workflows/reddit-engagement/resume`) that:
  - Accepts `runId` + `approved`.
  - Loads the run (from Mastra’s persistence), then calls `run.resume(...)`.
  - Secured with a secret token or Discord webhook verification so only your “Approve” action can trigger it.
- **Cron / scheduler:** Use Railway cron or external scheduler to trigger the workflow periodically (e.g. “run discovery every 6 hours”), or trigger manually from Studio during development.

---

## 8. Implementation Order

| Order | Task | Notes |
|-------|------|--------|
| 1 | Mastra project init (`npm create mastra@latest`) | Choose TypeScript, add to existing repo. |
| 2 | `reddit-scout` tool | snoowrap, configurable subreddits + keywords, return candidate list. |
| 3 | `qualifierAgent` | LLM + structured output (score, reasoning, skip); enforce No Promo. |
| 4 | `copywriterAgent` | LLM, reply format, product context from config. |
| 5 | `discord-notifier` tool | Webhook POST with draft, link, reasoning. |
| 6 | `reddit-engagement-workflow` | Chain: scout → for each candidate: qualify → [if pass] copywrite → notify → suspend. |
| 7 | `social-post` tool + suspend/resume | After suspend, resume with approval; then post via snoowrap. |
| 8 | Resume API + Discord “Approve” | Endpoint to resume run; link from Discord to that endpoint. |
| 9 | Config + env | Product links, subreddits, keywords, thresholds. |
| 10 | Deploy to Railway | Build, env vars, resume endpoint, optional cron. |

---

## 9. Later: Email, X, Facebook (Draft-Only)

- **Same pattern:** Discovery (per-channel: inbox/social search or manual list) → Qualify → Copywriter → Notify (Discord or internal UI) → **No execution**; you copy draft into Zoho / X / Facebook manually.
- **New pieces:**
  - **Email:** “Discovery” could be “list of segments or campaigns we want to draft for”; copywriter produces subject + body for Zoho; discord-notifier (or email-to-self) for review.
  - **X / Facebook:** Discovery could be “scheduled posts” or “reply to mentions”; qualifier + copywriter; output draft only.
- **Mastra:** Reuse `qualifierAgent` and `copywriterAgent` with channel-specific prompts; add tools only for discovery/notify per channel; workflows stay draft-only until you add explicit send steps and compliance checks.

---

## 10. Success Criteria (MVP)

- [ ] Reddit: scout finds candidates; qualifier scores and skips No Promo; copywriter produces a compliant draft.
- [ ] Discord: draft + link + reasoning delivered; Approve triggers resume and one Reddit comment posts.
- [ ] Mastra Studio: workflow visible and debuggable step-by-step.
- [ ] Deployed on Railway with resume endpoint and secrets configured.
- [ ] No auto-send without human approval; Reddit and Discord usage respect platform rules.

---

*Next step: implement the TODOs in the tool/agent skeletons (snoowrap in reddit-scout and social-post, Discord fetch in discord-notifier), then wire the resume API and approval UI.*

---

## 11. TypeScript skeletons (ready to paste)

Concrete interfaces and Mastra skeletons are in the repo:

| Path | Description |
|------|-------------|
| `src/types/*.ts` | All shared types: `RedditCandidatePost`, `QualifierInput/Output`, `CopywriterInput/Output`, `SocialPostInput/Output`, `RedditDraftRecord`, `DecisionBody` |
| `src/config/products.ts` | Product context for snap-flash and snap-recipe (edit links and copy) |
| `src/mastra/tools/reddit-scout.ts` | Discovery tool (snoowrap TODO) |
| `src/mastra/tools/discord-notifier.ts` | Discord webhook (fetch TODO) |
| `src/mastra/tools/social-post.ts` | Reddit comment post (snoowrap TODO) |
| `src/mastra/agents/qualifier-agent.ts` | Qualifier agent + `runQualifier()` |
| `src/mastra/agents/copywriter-agent.ts` | Copywriter agent + `runCopywriter()` |
| `src/mastra/workflows/reddit-engagement-workflow.ts` | Full workflow with suspend/resume; exports `humanGateStep` for resume API |
| `src/mastra/index.ts` | Mastra instance (agents, tools, workflows) |
| `src/api/reddit-drafts.ts` | API types and helpers for `GET/POST .../reddit-drafts` and `buildDraftRecord` |

Run `npm install` and `npm run typecheck`. Use `mastra dev` for Mastra Studio once the Mastra server is wired.
