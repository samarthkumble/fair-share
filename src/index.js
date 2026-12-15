// Forge entry points: UI resolvers, Rovo actions (also exposed as MCP tools)
// and a diagnostics resolver. Business logic lives in ./engine, ./twg and ./llm.

import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';
import { kvs } from '@forge/kvs';
import { chat } from '@forge/llm';

const { TwgClient } = require('./twg/client');
const { collectTeamEvidence } = require('./twg/collect');
const { DIAGNOSTICS } = require('./twg/queries');
const { extractClaims } = require('./llm/extract');
const { buildTeamReport } = require('./engine/report');
const { checkClaims } = require('./engine/match');

const MODEL = 'claude-haiku-5-5';

const keys = {
  team: (p) => `team:${p}`,
  update: (p, s, a) => `update:${p}:${s}:${a}`,
  report: (p, s) => `report:${p}:${s}`,
};

const twg = () => new TwgClient((q, v, name) => api.asUser().requestTeamworkGraph(q, v, name));

async function isProjectAdmin(projectKey) {
  const res = await api
    .asUser()
    .requestJira(route`/rest/api/3/mypermissions?projectKey=${projectKey}&permissions=ADMINISTER_PROJECTS`);
  if (!res.ok) return false;
  const body = await res.json();
  return Boolean(body.permissions && body.permissions.ADMINISTER_PROJECTS && body.permissions.ADMINISTER_PROJECTS.havePermission);
}

const projectKeyOf = (context) =>
  (context.extension && context.extension.project && context.extension.project.key) ||
  (context.extension && context.extension.issue && context.extension.issue.key && context.extension.issue.key.split('-')[0]);

async function getTeam(projectKey) {
  return (await kvs.get(keys.team(projectKey))) || null;
}

async function runCheck(projectKey, { deep = false } = {}) {
  const team = await getTeam(projectKey);
  if (!team) return { error: 'Set up the team and sprint dates first.' };
  const claimsByMember = {};
  for (const m of team.members) {
    const u = await kvs.get(keys.update(projectKey, team.sprint.id, m.id));
    claimsByMember[m.id] = (u && u.claims) || [];
  }
  const { evidence, notes, calls } = await collectTeamEvidence(twg(), {
    members: team.members,
    window: team.sprint,
    spaceId: deep ? team.spaceId : null,
    maxItemsForComments: 20,
  });
  const report = buildTeamReport({ members: team.members, claimsByMember, evidence, window: team.sprint });
  report.notes = notes;
  report.calls = calls;
  report.evidenceCount = evidence.length;
  await kvs.set(keys.report(projectKey, team.sprint.id), report);
  return report;
}

// ---------- UI resolvers ----------
const resolver = new Resolver();

resolver.define('bootstrap', async ({ context }) => {
  const projectKey = projectKeyOf(context);
  const [team, admin] = await Promise.all([getTeam(projectKey), isProjectAdmin(projectKey)]);
  const mine = team ? await kvs.get(keys.update(projectKey, team.sprint.id, context.accountId)) : null;
  const report = admin && team ? await kvs.get(keys.report(projectKey, team.sprint.id)) : null;
  return { projectKey, team, admin, accountId: context.accountId, mine, report };
});

resolver.define('saveTeam', async ({ payload, context }) => {
  const projectKey = projectKeyOf(context);
  if (!(await isProjectAdmin(projectKey))) return { error: 'Only project admins can set up the team.' };
  const { members, sprint, spaceId } = payload;
  if (!Array.isArray(members) || !members.length || !sprint || !sprint.from || !sprint.to) return { error: 'Add members and sprint dates.' };
  const team = {
    members: members.map((m) => ({ id: String(m.id), name: String(m.name || 'Member').slice(0, 80) })).slice(0, 15),
    sprint: { id: sprint.id || `${sprint.from}_${sprint.to}`, name: String(sprint.name || 'Sprint').slice(0, 60), from: sprint.from, to: sprint.to },
    spaceId: spaceId || null,
  };
  await kvs.set(keys.team(projectKey), team);
  return { team };
});

// A student submits their own update. We extract claims once, at submit time,
// then check them against evidence so they see the result before the TA does.
resolver.define('submitUpdate', async ({ payload, context }) => {
  const projectKey = projectKeyOf(context);
  const team = await getTeam(projectKey);
  if (!team) return { error: 'Your instructor hasn’t set up this sprint yet.' };
  if (!team.members.some((m) => m.id === context.accountId)) return { error: 'You’re not on this team’s list. Ask your instructor to add you.' };
  const text = String(payload.text || '').slice(0, 6000);
  const { claims, via, note } = await extractClaims(text, { chatFn: chat, model: MODEL });
  const { evidence, notes } = await collectTeamEvidence(twg(), { members: team.members, window: team.sprint });
  const checked = checkClaims(claims, evidence, context.accountId, team.sprint);
  const record = { text, claims, via, note, submittedAt: new Date().toISOString(), preview: checked, notes };
  await kvs.set(keys.update(projectKey, team.sprint.id, context.accountId), record);
  return record;
});

resolver.define('runCheck', async ({ payload, context }) => {
  const projectKey = projectKeyOf(context);
  if (!(await isProjectAdmin(projectKey))) return { error: 'Only project admins can see the team view.' };
  return runCheck(projectKey, { deep: Boolean(payload && payload.deep) });
});

// Run once after deploy: shows the real schema of the types we query.
resolver.define('diagnostics', async ({ context }) => {
  const projectKey = projectKeyOf(context);
  if (!(await isProjectAdmin(projectKey))) return { error: 'Admins only.' };
  const res = await api.asUser().requestTeamworkGraph(DIAGNOSTICS.query, {}, DIAGNOSTICS.name);
  return res.json();
});

export const handler = resolver.getDefinitions();

// ---------- Rovo actions (GET, stateless reads of stored results) ----------
const accountOf = (payload) => (payload.context && payload.context.accountId) || payload.accountId;
const projectOf = (payload) =>
  payload.projectKey || (payload.context && payload.context.jira && payload.context.jira.issueKey && payload.context.jira.issueKey.split('-')[0]);

function compactChecked(checked) {
  return (checked || []).map((c) => ({
    claim: c.claim.text,
    label: c.label,
    why: c.why,
    links: c.evidence.slice(0, 2).map((e) => ({ title: e.title, url: e.url })),
  }));
}

export async function getMyCheck(payload) {
  const projectKey = projectOf(payload);
  if (!projectKey) return { error: 'Tell me which Jira project (its key, like CAMPUS).' };
  const team = await getTeam(projectKey);
  if (!team) return { error: 'This project has no Fair Share sprint set up.' };
  const mine = await kvs.get(keys.update(projectKey, team.sprint.id, accountOf(payload)));
  if (!mine) return { sprint: team.sprint.name, status: 'You haven’t submitted an update for this sprint yet.' };
  return { sprint: team.sprint.name, submittedAt: mine.submittedAt, claims: compactChecked(mine.preview) };
}

export async function getTeamSummary(payload) {
  const projectKey = projectOf(payload);
  if (!projectKey) return { error: 'Tell me which Jira project (its key).' };
  if (!(await isProjectAdmin(projectKey))) return { error: 'Only project admins can see the team summary.' };
  const team = await getTeam(projectKey);
  if (!team) return { error: 'No sprint set up.' };
  const report = await kvs.get(keys.report(projectKey, team.sprint.id));
  if (!report) return { status: 'No check has run yet. Open the Fair Share page and press Check evidence.' };
  return {
    sprint: team.sprint.name,
    checkedAt: report.generatedAt,
    teamNotes: report.teamNotes,
    members: report.rows.map((r) => ({
      name: r.member.name,
      wroteUpdate: r.wroteUpdate,
      summary: r.summary,
      unclaimedWork: r.invisible.slice(0, 5),
      quiet: r.quiet && r.quiet.message,
    })),
  };
}

export async function getMemberEvidence(payload) {
  const projectKey = projectOf(payload);
  if (!(await isProjectAdmin(projectKey))) return { error: 'Only project admins can see another member’s evidence.' };
  const team = await getTeam(projectKey);
  const report = team && (await kvs.get(keys.report(projectKey, team.sprint.id)));
  if (!report) return { status: 'No check has run yet.' };
  const q = String(payload.memberName || '').toLowerCase();
  const row = report.rows.find((r) => r.member.name.toLowerCase().includes(q));
  if (!row) return { error: `No team member matches "${payload.memberName}".` };
  return { name: row.member.name, claims: compactChecked(row.checked), unclaimedWork: row.invisible, evidenceMix: row.evidenceMix };
}
