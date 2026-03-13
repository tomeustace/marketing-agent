/**
 * Reddit discovery and posting types.
 */

export interface RedditCandidatePost {
  id: string;
  subreddit: string;
  title: string;
  body: string;
  url: string;
  permalink: string;
  createdUtc: number;
  score: number;
  author: string;
}
