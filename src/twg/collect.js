// Gathers one team's evidence for one sprint from Teamwork Graph.
// Runs as the signed-in user, so a TA only sees what they are allowed to see.

const { Q, userAri } = require('./queries');
const { fromNode, dedupe } = require('./normalize');

function sinceFor(window) {
  const days = Math.ceil((Date.now() - Date.parse(window.from)) / 86400000) + 2;
  return `P${Math.min(Math.max(days, 1), 90)}D`;
}

async function pool(items, size, fn) {
  const out = [];
  let i = 0;
  const workers = Array.from({ length: Math.min(size, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      out[idx] = await fn(items[idx]);
    }
  });
  await Promise.all(workers);
  return out;
}

async function collectTeamEvidence(client, { members, window, spaceId, maxItemsForComments = 40 }) {
  const since = sinceFor(window);
  const nodes = [];

  await pool(members, 2, async (m) => {
    const vars = { userId: userAri(m.id), since };
    const [items, prs, content] = await Promise.all([
      client.all(Q.userWorkItems, vars),
      client.all(Q.userPullRequests, vars),
      client.all(Q.userContent, vars),
    ]);
    nodes.push(...items, ...prs, ...content);
  });

  // Comments and linked commits hang off work items, so walk the team's space.
  if (spaceId) {
    const spaceItems = await client.all(Q.spaceWorkItems, { spaceId });
    nodes.push(...spaceItems);
    const recent = spaceItems.slice(0, maxItemsForComments);
    await pool(recent, 3, async (wi) => {
      const [comments, dev] = await Promise.all([
        client.all(Q.workItemComments, { id: wi.id, since }),
        client.all(Q.workItemDev, { id: wi.id }),
      ]);
      for (const c of comments) nodes.push({ ...c, parentKey: wi.key });
      nodes.push(...dev);
    });
  }

  const evidence = dedupe(nodes.flatMap((n) => fromNode(n, members)));
  return { evidence, notes: client.notes, calls: client.calls };
}

module.exports = { collectTeamEvidence, sinceFor, pool };
