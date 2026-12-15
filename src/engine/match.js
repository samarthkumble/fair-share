// The evidence engine. Pure functions, no Forge imports, so it runs in tests.
//
// The LLM only splits a free-text sprint update into claims. Everything below
// is deterministic code: the same claim and evidence always get the same label,
// and every label carries the reasons and links that produced it.

const { coverage, issueKeys, prNumbers } = require('./text');

const LABELS = {
  SUPPORTED: 'supported',
  PARTLY: 'partly',
  NONE: 'no_evidence_found',
  OFFLINE: 'not_trackable',
};

// Which evidence fits which kind of claim. Roles outside this list still count,
// but weaker: "I built the login page" backed only by a review of it is partly.
const FIT = {
  build: { kinds: ['pull_request', 'commit', 'work_item'], roles: ['author', 'assignee'] },
  fix: { kinds: ['pull_request', 'commit', 'work_item'], roles: ['author', 'assignee'] },
  test: { kinds: ['pull_request', 'commit', 'work_item'], roles: ['author', 'assignee'] },
  review: { kinds: ['review', 'comment'], roles: ['reviewer', 'commenter'] },
  docs: { kinds: ['page', 'work_item'], roles: ['author', 'editor', 'assignee'] },
  design: { kinds: ['page', 'work_item', 'comment'], roles: ['author', 'editor', 'assignee', 'commenter'] },
  support: { kinds: ['comment', 'review', 'page'], roles: ['commenter', 'reviewer', 'author'] },
  planning: { kinds: ['work_item', 'page', 'comment'], roles: ['reporter', 'author', 'assignee', 'commenter'] },
  other: { kinds: null, roles: null },
};

// Work that happens in rooms, calls and chats. If nothing in the tools matches,
// we say it can't be checked here, instead of implying it didn't happen.
const OFFLINE_KINDS = new Set(['meeting', 'support']);

const DONE = /^(done|closed|resolved|merged|complete|completed|fixed)$/i;

const T = {
  supported: 0.75,
  partly: 0.4,
};

function inWindow(at, window) {
  if (!window || !at) return true;
  const t = Date.parse(at);
  if (Number.isNaN(t)) return true;
  // One day of slack each side: students log work late, CI merges early.
  const day = 24 * 3600 * 1000;
  return t >= Date.parse(window.from) - day && t <= Date.parse(window.to) + day;
}

function evidenceText(ev) {
  return [ev.key, ev.title, ev.text].filter(Boolean).join(' ');
}

// Score one claim against one evidence item. Returns null when there is no link.
function scorePair(claim, ev, memberId, window) {
  const reasons = [];
  let score = 0;

  const keys = issueKeys(claim.text);
  for (const r of claim.refs || []) for (const k of issueKeys(r)) keys.add(k);
  const prs = prNumbers(claim.text);
  for (const r of claim.refs || []) for (const n of prNumbers(r)) prs.add(n);

  const keyHit = ev.key && keys.has(ev.key);
  const prHit = ev.number && prs.has(String(ev.number));
  if (keyHit || prHit) {
    score = 1.0;
    reasons.push(`names ${keyHit ? ev.key : 'PR #' + ev.number} directly`);
  } else {
    const cov = coverage(claim.text, evidenceText(ev));
    if (cov >= 0.6) {
      score = 0.85;
      reasons.push(`wording matches "${ev.title}"`);
    } else if (cov >= 0.34) {
      score = 0.5;
      reasons.push(`wording partly matches "${ev.title}"`);
    } else {
      return null;
    }
  }

  const mine = ev.memberId === memberId;
  if (!mine) {
    score *= 0.5;
    reasons.push(`but this item belongs to ${ev.memberName || 'someone else'}`);
  }

  const fit = FIT[claim.kind] || FIT.other;
  if (fit.kinds && !fit.kinds.includes(ev.kind)) {
    score *= 0.6;
    reasons.push(`the evidence is a ${ev.kind.replace('_', ' ')}, not the kind of work claimed`);
  } else if (mine && fit.roles && ev.role && !fit.roles.includes(ev.role)) {
    score *= 0.6;
    reasons.push(`they were the ${ev.role} here, not the ${fit.roles[0]}`);
  }

  if (ev.kind === 'work_item' && ev.status && !DONE.test(ev.status) && /^(build|fix|test)$/.test(claim.kind)) {
    score *= 0.7;
    reasons.push(`the work item is still ${ev.status}`);
  }

  if (!inWindow(ev.at, window)) {
    score *= 0.7;
    reasons.push('it falls outside this sprint');
  }

  return { score: Math.round(score * 100) / 100, reasons };
}

function labelFor(score, claim) {
  if (score >= T.supported) return LABELS.SUPPORTED;
  if (score >= T.partly) return LABELS.PARTLY;
  return OFFLINE_KINDS.has(claim.kind) ? LABELS.OFFLINE : LABELS.NONE;
}

// Check every claim of one member against the whole team's evidence.
// Team evidence is passed in so we can say "this PR is Priya's, not yours".
function checkClaims(claims, teamEvidence, memberId, window) {
  return claims.map((claim) => {
    const scored = [];
    for (const ev of teamEvidence) {
      const s = scorePair(claim, ev, memberId, window);
      if (s) scored.push({ ev, ...s });
    }
    // Planning work shows up as tickets the member created, not as one item
    // whose title matches the claim. Count those instead.
    if (claim.kind === 'planning') {
      const byKey = new Map();
      for (const e of teamEvidence) if (e.kind === 'work_item' && e.reporterId === memberId && inWindow(e.at || window && window.from, window)) byKey.set(e.key, e);
      const reported = [...byKey.values()];
      if (reported.length >= 2) {
        scored.push({
          ev: { ...reported[0], id: `${memberId}#reported`, title: `${reported.length} work items they created`, memberName: reported[0].memberName },
          score: 0.8,
          reasons: [`they created ${reported.length} work items in this project (${reported.slice(0, 4).map((r) => r.key).join(', ')})`],
        });
      }
    }
    scored.sort((a, b) => b.score - a.score);
    const best = scored[0];
    const score = best ? best.score : 0;
    const label = labelFor(score, claim);
    return {
      claim,
      label,
      score,
      evidence: scored.slice(0, 3).map((s) => ({
        id: s.ev.id,
        title: s.ev.title,
        url: s.ev.url,
        kind: s.ev.kind,
        owner: s.ev.memberName,
        score: s.score,
        reasons: s.reasons,
      })),
      why: explain(label, best, claim),
    };
  });
}

function explain(label, best, claim) {
  switch (label) {
    case LABELS.SUPPORTED:
      return `Backed by "${best.ev.title}": ${best.reasons.join(', ')}.`;
    case LABELS.PARTLY:
      return `Related to "${best.ev.title}", ${best.reasons.join(', ')}.`;
    case LABELS.OFFLINE:
      return 'This kind of work usually happens in calls or chat, so Jira, Confluence and the repo can’t show it. Ask the team.';
    default:
      return claim.refs && claim.refs.length
        ? `No item matching ${claim.refs.join(', ')} was found for this sprint. It may live somewhere the app can't see.`
        : 'No matching item was found in Jira, Confluence or the linked repo for this sprint. That is not proof it didn’t happen.';
  }
}

module.exports = { checkClaims, scorePair, labelFor, LABELS, FIT, T, inWindow };
