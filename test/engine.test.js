const test = require('node:test');
const assert = require('node:assert');
const { issueKeys, prNumbers, coverage } = require('../src/engine/text');
const { checkClaims, LABELS } = require('../src/engine/match');
const { buildTeamReport } = require('../src/engine/report');
const { fromNode, dedupe } = require('../src/twg/normalize');
const fx = require('./fixtures/campus-canteen');

const evidence = dedupe(fx.nodes.flatMap((n) => fromNode(n, fx.members)));
const one = (memberId, text, kind, refs = []) => checkClaims([{ id: 'x', text, kind, refs }], evidence, memberId, fx.window)[0];

test('finds Jira keys and PR numbers', () => {
  assert.deepStrictEqual([...issueKeys('did CANT-12 and ABC-3')], ['CANT-12', 'ABC-3']);
  assert.deepStrictEqual([...prNumbers('fixed in PR #34 and #35')].sort(), ['34', '35']);
  assert.strictEqual(prNumbers('C# code').size, 0);
});

test('coverage is about the claim, not the evidence length', () => {
  assert.ok(coverage('fixed rounding bug', 'Fix order total rounding bug in the checkout service') >= 0.6);
});

test('explicit key on own work item is supported', () => {
  assert.strictEqual(one('acc-aarav', 'Built the menu API (CANT-12)', 'build', ['CANT-12']).label, LABELS.SUPPORTED);
});

test('claiming a teammate’s work is only partly, and names the owner', () => {
  const r = one('acc-priya', 'Built the menu API', 'build');
  assert.strictEqual(r.label, LABELS.PARTLY);
  assert.match(r.why, /Aarav Shetty/);
});

test('an unfinished work item does not back a "finished" claim', () => {
  assert.strictEqual(one('acc-rohan', 'Finished the Razorpay checkout integration', 'build', ['CANT-14']).label, LABELS.PARTLY);
});

test('reviews count as evidence for review claims', () => {
  assert.strictEqual(one('acc-meera', 'Reviewed the accessibility fixes PR', 'review').label, LABELS.SUPPORTED);
});

test('offline work is "not trackable", never "no evidence"', () => {
  assert.strictEqual(one('acc-meera', 'Presented the demo to our professor', 'meeting').label, LABELS.OFFLINE);
});

test('nothing found says so without accusing', () => {
  const r = one('acc-priya', 'Added dark mode', 'build');
  assert.strictEqual(r.label, LABELS.NONE);
  assert.match(r.why, /not proof/);
});

test('team report is sorted by name, has no score field, and finds unclaimed reviews', () => {
  const report = buildTeamReport({
    members: fx.members,
    claimsByMember: { 'acc-aarav': [{ id: 'a', text: 'Built the menu API (CANT-12)', kind: 'build', refs: ['CANT-12'] }] },
    evidence,
    window: fx.window,
  });
  const names = report.rows.map((r) => r.member.name);
  assert.deepStrictEqual(names, [...names].sort());
  for (const r of report.rows) assert.ok(!('rank' in r) && !('score' in r));
  const aarav = report.rows.find((r) => r.member.id === 'acc-aarav');
  assert.ok(aarav.invisible.some((i) => i.kind === 'review'));
  assert.ok(report.teamNotes.some((n) => /review/.test(n)));
});

test('quiet member gets a team-first check-in suggestion', () => {
  const members = [...fx.members, { id: 'acc-new', name: 'Nikhil Joshi' }];
  const report = buildTeamReport({ members, claimsByMember: {}, evidence, window: fx.window });
  const row = report.rows.find((r) => r.member.id === 'acc-new');
  assert.ok(row.quiet);
  assert.match(row.quiet.suggestedTeamMessage, /^Hey Nikhil/);
});

test('normaliser splits a PR into author and reviewer evidence', () => {
  const ids = evidence.filter((e) => e.id.startsWith('pr-32')).map((e) => e.role).sort();
  assert.deepStrictEqual(ids, ['author', 'reviewer', 'reviewer']);
});

test('normaliser drops people outside the team', () => {
  const node = { __typename: 'ExternalPullRequest', id: 'pr-x', title: 't', author: { accountId: 'stranger', name: 'S' }, reviewers: [] };
  assert.strictEqual(fromNode(node, fx.members).length, 0);
});
