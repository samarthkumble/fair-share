# Fair Share

**Evidence-backed sprint contributions for student software teams, built on Atlassian Teamwork Graph.**

In team projects, grades often hang on who says they did what. Students tend to overestimate their own share, and the work that keeps a team going (reviews, docs, helping a teammate) rarely gets mentioned. A TUM study of 23 student teams found a strong link between contribution gaps and grades (r = -0.83, [arXiv 2501.11965](https://arxiv.org/html/2501.11965v1)).

Fair Share lets each student write their sprint update in plain words. It splits the update into claims and checks each one against what Teamwork Graph knows: Jira work items, Confluence pages, pull requests, reviews, commits and comments. Every claim gets one of four labels, with the links and the reasons behind it:

| Label | Meaning |
|---|---|
| Supported | Their own item backs it (a key they named, or matching work they authored, reviewed or were assigned). |
| Partly | Related evidence exists, but it belongs to a teammate, it is unfinished, it is from another sprint, or their role was different. |
| No evidence found | Nothing in the tools matches. Not proof the work didn't happen. |
| Not trackable here | Meetings, calls and helping teammates, which the tools can't show. Never counted against anyone. |

The TA or mentor sees one row per member, in name order. **There is no score and no ranking.** The team view also surfaces work nobody mentioned (for example, "3 code reviews were done but not mentioned in anyone's update") and suggests a friendly team check-in for anyone who looks quiet, before involving the instructor.

## How it works

```
Student update (free text)
   │  @forge/llm (Claude, tool calling): split into claims, tag kind, keep only refs the student wrote
   ▼
Claims ──────────────┐
                     ▼
Teamwork Graph  ──►  Deterministic matcher (src/engine/match.js)
(asUser, curated     ├─ explicit key / PR number match
 queries, paged)     ├─ word coverage of the claim
                     ├─ owner check (yours or a teammate's)
                     ├─ role check (author vs reviewer vs reporter)
                     ├─ status check (In Progress can't back "finished")
                     └─ sprint window
                     ▼
               Label + reasons + links  ──►  UI Kit page, Rovo agent, MCP tools
```

- **The model never decides a label.** It only splits text. Code assigns every label, so the same claim and evidence always get the same answer, and the reason is always shown.
- **The model can't invent evidence.** Any Jira key or PR number it returns that the student didn't write is dropped.
- **Permission-aware.** All graph calls run `asUser`, so people only see what Jira and Confluence already let them see. Students see their own claims; only project admins see the team view.
- **Works without the model.** If the LLM is unavailable, a rule-based splitter takes over and the page says which path ran.

### Atlassian features used

- Teamwork Graph curated queries: `atlassianUserWorkItems`, `atlassianUserPullRequests`, `atlassianUserContent`, `jiraSpaceWorkItems`, `jiraWorkItemComments`, `jiraWorkItemDevelopmentArtifacts`
- Forge LLMs (`@forge/llm`, Claude) with tool calling for structured output
- Rovo agent with three GET actions, also exposed as Atlassian MCP tools (`rovo:mcp`)
- UI Kit project page, Forge KVS storage

## Evaluation

Two hand-labelled fictional teams. The matcher was tuned on the first; the second was written afterwards and never used for tuning.

| Fixture | Claims | Fair Share | Activity baseline | Text-only baseline |
|---|---|---|---|---|
| Campus Canteen (tuning set) | 60 | **91.7%** | 48.3% | 55.0% |
| Lab Booking (held out) | 30 | **90.0%** | 53.3% | 63.3% |

Two mistakes matter most, so we count them separately:

| Fixture | Real work shown as "no evidence" (unfair to the student) | Unbacked claim shown as "supported" (unfair to teammates) |
|---|---|---|
| Campus Canteen: Fair Share / activity / text | 1 / 0 / 2 | 0 / 24 / 14 |
| Lab Booking: Fair Share / activity / text | 0 / 0 / 1 | 1 / 10 / 5 |

- *Activity baseline*: what an activity dashboard implies. Any member with activity has every claim "supported".
- *Text-only baseline*: word similarity against all team evidence, ignoring who owns it and their role.

Honest limits: both fixtures and their labels were written by the builders, so these numbers show the method works as designed, not real-world accuracy. The change log, including a change that made results worse and was reverted, is in [`docs/eval-log.md`](docs/eval-log.md). Run it yourself with `npm run eval` and `npm run eval -- lab-booking`.

## Setup

Requirements: Node.js 22, Forge CLI (`npm install -g @forge/cli`), an Atlassian site with Jira, Confluence and Rovo (for Codegeist, run `forge site provision`).

```bash
npm install
forge register          # gives the app its own id in manifest.yml
forge deploy
forge install --site <your-site>.atlassian.net --product jira
```

Then:

1. In Jira, open the team's project and choose **Fair Share** in the sidebar.
2. As a project admin, open **Setup**: pick the team members and the sprint dates, then save.
3. Each student opens **My update**, writes what they did, and presses **Submit and check**.
4. The admin opens **Team view** and presses **Check evidence**.
5. In Rovo, chat with the **Fair Share** agent: "Which of my sprint claims have evidence?" or "Summarise my team's sprint for grading".

To show pull requests, reviews and commits, connect GitHub for Jira or Bitbucket to the site and link the repository.

After a scope change, run `forge deploy` and then `forge install --upgrade`. An org admin has to approve the new Teamwork Graph scopes.

## Tests

```bash
npm test            # 20 unit tests, no Atlassian site needed
npm run eval        # labelled evaluation against two baselines
```

## Privacy

Fair Share stores each student's update text and its checked claims in Forge storage on the customer's site. It sends the update text to the Forge-hosted model to split it into claims, and stores no data outside Atlassian.
