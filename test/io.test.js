const test = require('node:test');
const assert = require('node:assert');
const { TwgClient } = require('../src/twg/client');
const { Q } = require('../src/twg/queries');
const { extractClaims, sanitise, ruleBasedClaims } = require('../src/llm/extract');
const { collectTeamEvidence } = require('../src/twg/collect');
const fx = require('./fixtures/campus-canteen');

const res = (body, status = 200) => ({ status, json: async () => body });

test('every query has a company_operation name', () => {
  for (const def of Object.values(Q)) {
    assert.match(def.name, /^[a-z]{3,}_[A-Za-z]{4,}$/);
    assert.ok(def.query.includes(`query ${def.name}`));
  }
});

test('client follows pages until hasNextPage is false', async () => {
  const pages = [
    { data: { atlassianUserWorkItems: { edges: [{ node: { id: 1 } }], pageInfo: { hasNextPage: true, endCursor: 'c1' } } } },
    { data: { atlassianUserWorkItems: { edges: [{ node: { id: 2 } }], pageInfo: { hasNextPage: false } } } },
  ];
  const seen = [];
  const c = new TwgClient(async (q, v) => { seen.push(v.after); return res(pages.shift()); });
  const nodes = await c.all(Q.userWorkItems, { userId: 'u' });
  assert.deepStrictEqual(nodes.map((n) => n.id), [1, 2]);
  assert.deepStrictEqual(seen, [null, 'c1']);
});

test('client retries on rate limit and records GraphQL errors as notes', async () => {
  let n = 0;
  const c = new TwgClient(async () => {
    n += 1;
    if (n === 1) return res({}, 429);
    return res({ errors: [{ message: 'DataFetchingException: missing scope' }], data: null });
  }, { baseDelayMs: 1 });
  const nodes = await c.all(Q.userPullRequests, { userId: 'u' });
  assert.strictEqual(nodes.length, 0);
  assert.strictEqual(n, 2);
  assert.match(c.notes[0], /missing scope/);
});

test('collect builds team evidence from fake graph responses', async () => {
  const byField = {
    atlassianUserWorkItems: fx.nodes.filter((x) => x.__typename === 'JiraWorkItem'),
    atlassianUserPullRequests: fx.nodes.filter((x) => x.__typename === 'ExternalPullRequest'),
    atlassianUserContent: fx.nodes.filter((x) => x.__typename === 'ConfluencePage'),
  };
  const c = new TwgClient(async (q) => {
    const field = Object.keys(byField).find((f) => q.includes(f));
    return res({ data: { [field]: { edges: byField[field].map((node) => ({ node })), pageInfo: { hasNextPage: false } } } });
  });
  const { evidence } = await collectTeamEvidence(c, { members: fx.members, window: fx.window });
  assert.ok(evidence.length > 30);
  assert.strictEqual(new Set(evidence.map((e) => e.id)).size, evidence.length);
});

test('rule-based splitter separates bullet points and skips plans', () => {
  const claims = ruleBasedClaims('- Built the menu API (CANT-12)\n- Reviewed PR #32\n- Next sprint: notifications');
  assert.strictEqual(claims.length, 2);
  assert.deepStrictEqual(claims[0].refs, ['CANT-12']);
  assert.strictEqual(claims[1].kind, 'review');
});

test('model output is cleaned: invented refs are dropped', () => {
  const out = sanitise([{ text: 'Built menu API', kind: 'build', refs: ['CANT-12', 'CANT-99'] }], 'I built the menu API CANT-12');
  assert.deepStrictEqual(out[0].refs, ['CANT-12']);
});

test('uses the model when it answers with a tool call', async () => {
  const chatFn = async (req) => {
    assert.deepStrictEqual(req.tool_choice, { type: 'function', function: { name: 'record_claims' } });
    return { choices: [{ message: { role: 'assistant', content: '', tool_calls: [{ id: 't', type: 'function', index: 0, function: { name: 'record_claims', arguments: { claims: [{ text: 'Fixed rounding', kind: 'fix', refs: ['#34'] }] } } }] } }] };
  };
  const r = await extractClaims('Fixed rounding in #34', { chatFn, model: 'm' });
  assert.strictEqual(r.via, 'llm');
  assert.deepStrictEqual(r.claims[0], { id: 'c1', text: 'Fixed rounding', kind: 'fix', refs: ['#34'] });
});

test('falls back to rules when the model fails', async () => {
  const r = await extractClaims('Built the cart page', { chatFn: async () => { throw new Error('quota'); } });
  assert.strictEqual(r.via, 'rules');
  assert.match(r.note, /quota/);
  assert.strictEqual(r.claims.length, 1);
});
