// Small, dependency-free text helpers used by the matcher.
// Kept deterministic on purpose: the label a student sees must be explainable.

const STOPWORDS = new Set(
  (
    'a an the and or but of to in on for with by from at as is are was were be been being ' +
    'i me my we our us it its this that these those did do does done have has had will would ' +
    'can could should also just some more most very so then than into over under up down out ' +
    'about after before during while all any each few other such only own same too not no ' +
    'work worked working task tasks sprint week part bit lot things thing stuff helped help ' +
    'made make making added add adding team project ' +
    'doc docs document pr prs ticket tickets'
  ).split(' ')
);

// Light stemming: enough to make "fixed/fixing/fixes" and "tests/testing" meet.
function stem(word) {
  let w = word;
  for (const suf of ['ations', 'ation', 'ing', 'ers', 'er', 'ed', 'es', 's']) {
    if (w.length > suf.length + 2 && w.endsWith(suf)) {
      w = w.slice(0, -suf.length);
      break;
    }
  }
  return w;
}

function tokens(text) {
  if (!text) return [];
  return String(text)
    .toLowerCase()
    .replace(/[`*_#>\[\](){}"'.,;:!?/\\|=+~^<>-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t && t.length > 1 && !STOPWORDS.has(t) && !/^\d+$/.test(t))
    .map(stem);
}

function tokenSet(text) {
  return new Set(tokens(text));
}

// Share of the claim's words that the evidence covers. Asymmetric on purpose:
// a short claim ("fixed login bug") should match a long PR title fully.
function coverage(claimText, evidenceText) {
  const c = tokenSet(claimText);
  if (c.size === 0) return 0;
  const e = tokenSet(evidenceText);
  let hit = 0;
  for (const t of c) if (e.has(t)) hit += 1;
  return hit / c.size;
}

const ISSUE_KEY_RE = /\b([A-Z][A-Z0-9]{1,9}-\d{1,6})\b/g;
const PR_REF_RE = /(?:\bPR\s*#?|\bpull request\s*#?|(?<![A-Za-z0-9])#)(\d{1,6})\b/gi;

function issueKeys(text) {
  const out = new Set();
  if (!text) return out;
  for (const m of String(text).matchAll(ISSUE_KEY_RE)) out.add(m[1]);
  return out;
}

function prNumbers(text) {
  const out = new Set();
  if (!text) return out;
  for (const m of String(text).matchAll(PR_REF_RE)) out.add(m[1]);
  return out;
}

module.exports = { tokens, tokenSet, coverage, issueKeys, prNumbers, stem, STOPWORDS };
