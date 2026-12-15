// Builds the team view a TA or mentor sees. It shows evidence per person,
// never a score or a rank: the goal is a fair conversation, not a leaderboard.

const { checkClaims, LABELS } = require('./match');

const INVISIBLE_KINDS = ['review', 'page', 'comment'];

function countBy(items, f) {
  const out = {};
  for (const it of items) {
    const k = f(it);
    out[k] = (out[k] || 0) + 1;
  }
  return out;
}

// Work the member did but didn't mention: reviews, docs, help in comments.
// These are the things peer-assessment surveys most often miss.
function invisibleWork(memberEvidence, checked) {
  const used = new Set();
  for (const c of checked) for (const e of c.evidence) if (e.score >= 0.4) used.add(e.id);
  return memberEvidence.filter((ev) => INVISIBLE_KINDS.includes(ev.kind) && !used.has(ev.id));
}

function summarise(checked) {
  const by = countBy(checked, (c) => c.label);
  return {
    total: checked.length,
    supported: by[LABELS.SUPPORTED] || 0,
    partly: by[LABELS.PARTLY] || 0,
    noEvidence: by[LABELS.NONE] || 0,
    notTrackable: by[LABELS.OFFLINE] || 0,
  };
}

// A member is "quiet" when the tools show nothing from them and they
// claimed nothing. The suggested step is a message to the team, not the TA:
// most quiet members are stuck, sick or out of the loop, not freeloading.
function quietNote(member, memberEvidence, claims) {
  if (memberEvidence.length > 0 || claims.length > 0) return null;
  return {
    memberId: member.id,
    message:
      `Nothing from ${member.name} shows up this sprint, and they haven't written an update yet. ` +
      'A friendly check-in from the team usually helps more than a flag to the instructor.',
    suggestedTeamMessage:
      `Hey ${member.name.split(' ')[0]}, we're putting together this sprint's update. ` +
      'Is there anything you worked on that isn’t in Jira yet, or anything blocking you? Happy to help.',
  };
}

function buildTeamReport({ members, claimsByMember, evidence, window }) {
  const people = [...members].sort((a, b) => a.name.localeCompare(b.name));
  const rows = people.map((m) => {
    const claims = claimsByMember[m.id] || [];
    const mine = evidence.filter((e) => e.memberId === m.id);
    const checked = checkClaims(claims, evidence, m.id, window);
    return {
      member: m,
      wroteUpdate: claims.length > 0,
      summary: summarise(checked),
      checked,
      evidenceMix: countBy(mine, (e) => e.kind),
      invisible: invisibleWork(mine, checked).map((e) => ({ id: e.id, title: e.title, url: e.url, kind: e.kind })),
      quiet: quietNote(m, mine, claims),
    };
  });

  return {
    window,
    generatedAt: new Date().toISOString(),
    rows,
    teamNotes: teamNotes(rows),
  };
}

function teamNotes(rows) {
  const notes = [];
  const unclaimedReviews = rows.reduce((n, r) => n + r.invisible.filter((i) => i.kind === 'review').length, 0);
  if (unclaimedReviews > 0) {
    notes.push(`${unclaimedReviews} code review${unclaimedReviews > 1 ? 's were' : ' was'} done but not mentioned in anyone's update.`);
  }
  const missing = rows.filter((r) => !r.wroteUpdate).map((r) => r.member.name);
  if (missing.length) notes.push(`Still waiting on an update from ${missing.join(', ')}.`);
  return notes;
}

module.exports = { buildTeamReport, invisibleWork, quietNote, summarise };
