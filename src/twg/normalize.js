// Converts Teamwork Graph nodes into the evidence shape the engine uses:
// { id, kind, role, memberId, memberName, title, text, url, at, key, number, status, source }

const uid = (u) => (u && (u.accountId || (u.user && u.user.accountId))) || null;
const uname = (u) => (u && (u.name || (u.user && u.user.name))) || null;

function prNumber(node) {
  const d = String(node.displayId || '').match(/(\d+)/);
  return d ? d[1] : null;
}

// One graph node can produce several evidence items: a PR yields an
// "authored" item for its author and a "review" item for each reviewer.
function fromNode(node, members) {
  const known = new Map(members.map((m) => [m.id, m.name]));
  const keep = (id) => id && known.has(id);
  const items = [];
  const t = node.__typename;

  if (t === 'JiraWorkItem') {
    const a = uid(node.assignee);
    const r = uid(node.reporter);
    const base = {
      kind: 'work_item',
      title: node.summary,
      text: node.summary,
      url: node.webUrl,
      at: node.resolvedAt || node.createdAt,
      key: node.key,
      status: node.status && node.status.name,
      source: 'jira',
      reporterId: r,
    };
    if (keep(a)) items.push({ ...base, id: `${node.id}#assignee`, role: 'assignee', memberId: a, memberName: known.get(a) });
    if (keep(r) && r !== a) items.push({ ...base, id: `${node.id}#reporter`, role: 'reporter', memberId: r, memberName: known.get(r) });
  } else if (t === 'ExternalPullRequest') {
    const a = uid(node.author);
    const base = {
      title: node.title,
      text: node.title,
      url: node.url,
      number: prNumber(node),
      status: node.status,
      source: (node.provider || 'git').toLowerCase(),
    };
    if (keep(a)) items.push({ ...base, id: `${node.id}#author`, kind: 'pull_request', role: 'author', memberId: a, memberName: known.get(a), at: node.createdAt });
    for (const rv of node.reviewers || []) {
      const r = uid(rv.user || rv);
      if (keep(r) && r !== a) {
        items.push({
          ...base,
          id: `${node.id}#review:${r}`,
          kind: 'review',
          role: 'reviewer',
          memberId: r,
          memberName: known.get(r),
          at: node.lastUpdatedAt || node.createdAt,
          title: `Review of "${node.title}"`,
          approval: rv.approvalStatus,
        });
      }
    }
  } else if (t === 'ConfluencePage') {
    const a = uid(node.author);
    const e = uid(node.lastEditor);
    const base = { kind: 'page', title: node.title, text: node.title, url: node.webUrl, source: 'confluence' };
    if (keep(a)) items.push({ ...base, id: `${node.id}#author`, role: 'author', memberId: a, memberName: known.get(a), at: node.createdAt });
    if (keep(e) && e !== a) items.push({ ...base, id: `${node.id}#editor`, role: 'editor', memberId: e, memberName: known.get(e), at: node.lastUpdatedAt });
  } else if (t === 'ExternalCommit') {
    const a = uid(node.author);
    if (keep(a)) {
      const msg = String(node.message || '').split('\n')[0];
      items.push({ id: node.id, kind: 'commit', role: 'author', memberId: a, memberName: known.get(a), title: msg, text: node.message, url: node.url, at: node.createdAt, source: 'git' });
    }
  } else if (t === 'JiraWorkItemComment') {
    const a = uid(node.author);
    if (keep(a)) {
      const body = typeof node.body === 'string' ? node.body : JSON.stringify(node.body || '');
      items.push({ id: node.id, kind: 'comment', role: 'commenter', memberId: a, memberName: known.get(a), title: `Comment on ${node.parentKey || 'a work item'}`, text: body.slice(0, 500), url: node.webUrl, at: node.createdAt, source: 'jira' });
    }
  }
  return items;
}

function dedupe(items) {
  const seen = new Map();
  for (const it of items) if (!seen.has(it.id)) seen.set(it.id, it);
  return [...seen.values()];
}

module.exports = { fromNode, dedupe };
