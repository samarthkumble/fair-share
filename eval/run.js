// Evaluation: Fair Share's matcher vs two simple baselines on labelled claims.
// Usage: node eval/run.js [fixture]   (default: campus-canteen)
// Writes eval/results.json and prints a table.

const fs = require('fs');
const path = require('path');
const { checkClaims } = require('../src/engine/match');
const { fromNode, dedupe } = require('../src/twg/normalize');
const { coverage } = require('../src/engine/text');

const name = process.argv[2] || 'campus-canteen';
const fx = require(`../test/fixtures/${name}`);
const evidence = dedupe(fx.nodes.flatMap((n) => fromNode(n, fx.members)));

const LABELS = ['supported', 'partly', 'no_evidence_found', 'not_trackable'];

// Baseline 1: what an activity dashboard implies. Anyone with any activity
// has every claim "supported".
function activityBaseline(claim, memberId) {
  return evidence.some((e) => e.memberId === memberId) ? 'supported' : 'no_evidence_found';
}

// Baseline 2: plain text similarity against all team evidence, ignoring who
// owns it and what role they played. Roughly what "ask an LLM to compare the
// update with Jira" does without ownership checks.
function textBaseline(claim) {
  let best = 0;
  for (const e of evidence) best = Math.max(best, coverage(claim.text, [e.key, e.title, e.text].filter(Boolean).join(' ')));
  return best >= 0.6 ? 'supported' : best >= 0.34 ? 'partly' : 'no_evidence_found';
}

const rows = [];
for (const m of fx.members) {
  const claims = fx.updates[m.id].map((c, i) => ({ id: `${m.id}-${i}`, ...c }));
  const checked = checkClaims(claims, evidence, m.id, fx.window);
  checked.forEach((c, i) => {
    rows.push({
      member: m.name,
      claim: c.claim.text,
      gold: claims[i].gold,
      fairShare: c.label,
      activity: activityBaseline(c.claim, m.id),
      text: textBaseline(c.claim),
      why: c.why,
    });
  });
}

function score(key) {
  const n = rows.length;
  const correct = rows.filter((r) => r[key] === r.gold).length;
  // The two mistakes that hurt people most:
  // a real contribution shown as "no evidence" (unfair to the student), and
  // an unsupported claim shown as "supported" (unfair to their teammates).
  const realHidden = rows.filter((r) => r.gold === 'supported' && (r[key] === 'no_evidence_found')).length;
  const paddingPassed = rows.filter((r) => (r.gold === 'no_evidence_found' || r.gold === 'partly') && r[key] === 'supported').length;
  const confusion = {};
  for (const g of LABELS) {
    confusion[g] = {};
    for (const p of LABELS) confusion[g][p] = rows.filter((r) => r.gold === g && r[key] === p).length;
  }
  return { accuracy: +(correct / n).toFixed(3), correct, n, realHidden, paddingPassed, confusion };
}

const results = {
  fixture: name,
  claims: rows.length,
  goldMix: Object.fromEntries(LABELS.map((l) => [l, rows.filter((r) => r.gold === l).length])),
  fairShare: score('fairShare'),
  activityBaseline: score('activity'),
  textBaseline: score('text'),
  errors: rows.filter((r) => r.fairShare !== r.gold).map(({ member, claim, gold, fairShare, why }) => ({ member, claim, gold, got: fairShare, why })),
};

fs.writeFileSync(path.join(__dirname, `results-${name}.json`), JSON.stringify(results, null, 2));

const line = (k, s) => `${k.padEnd(18)} ${String(s.correct).padStart(3)}/${s.n}  ${(s.accuracy * 100).toFixed(1).padStart(5)}%   real work hidden: ${s.realHidden}   padding passed: ${s.paddingPassed}`;
console.log(`Fixture ${name}: ${rows.length} claims, gold ${JSON.stringify(results.goldMix)}`);
console.log(line('Fair Share', results.fairShare));
console.log(line('Activity baseline', results.activityBaseline));
console.log(line('Text baseline', results.textBaseline));
if (process.env.SHOW_ERRORS) for (const e of results.errors) console.log(`- [${e.gold} -> ${e.got}] ${e.member}: ${e.claim}\n    ${e.why}`);
