// Held-out fixture, written after the matcher was tuned on campus-canteen and
// never used for tuning. A 3-person team building a lab slot booking system (Jira LAB).

const members = [
  { id: 'acc-kiran', name: 'Kiran Rao' },
  { id: 'acc-sana', name: 'Sana Sheikh' },
  { id: 'acc-dev', name: 'Dev Menon' },
];
const U = Object.fromEntries(members.map((m) => [m.id.split('-')[1], { accountId: m.id, name: m.name }]));
const window = { id: 's2', name: 'Sprint 2', from: '2026-11-16', to: '2026-11-29' };
const J = (n) => `https://lab.atlassian.net/browse/LAB-${n}`;
const G = (n) => `https://bitbucket.org/labteam/booking/pull-requests/${n}`;

const wi = (n, summary, status, assignee, reporter, at) => ({
  __typename: 'JiraWorkItem', id: `wi-${n}`, key: `LAB-${n}`, summary, webUrl: J(n), createdAt: '2026-11-15T09:00:00Z',
  resolvedAt: /done/i.test(status) ? at : null, status: { name: status }, assignee: U[assignee] || null, reporter: U[reporter] || null,
});
const pr = (n, title, author, reviewers, at) => ({
  __typename: 'ExternalPullRequest', id: `pr-${n}`, displayId: `#${n}`, title, url: G(n), createdAt: at, lastUpdatedAt: at, status: 'MERGED', provider: 'Bitbucket',
  author: U[author], reviewers: reviewers.map((r) => ({ approvalStatus: 'APPROVED', user: U[r] })),
});
const page = (s, title, author, editor, at) => ({
  __typename: 'ConfluencePage', id: `pg-${s}`, title, webUrl: `https://lab.atlassian.net/wiki/pages/${s}`, createdAt: at, lastUpdatedAt: at, author: U[author], lastEditor: U[editor] || U[author],
});
const comment = (id, parentKey, body, author, at) => ({ __typename: 'JiraWorkItemComment', id: `co-${id}`, parentKey, body, author: U[author], createdAt: at, webUrl: `${J(parentKey.split('-')[1])}?c=${id}` });

const nodes = [
  wi(4, 'Slot calendar view for each lab', 'Done', 'sana', 'kiran', '2026-11-20T10:00:00Z'),
  wi(5, 'Booking conflict check on the server', 'Done', 'kiran', 'kiran', '2026-11-22T10:00:00Z'),
  wi(6, 'Admin dashboard to approve bookings', 'In Review', 'dev', 'kiran', null),
  wi(7, 'Email confirmation after booking', 'Done', 'dev', 'sana', '2026-11-25T10:00:00Z'),
  wi(8, 'Timezone bug in slot times', 'Done', 'sana', 'dev', '2026-11-27T10:00:00Z'),
  pr(11, 'Slot calendar view', 'sana', ['kiran'], '2026-11-19T12:00:00Z'),
  pr(12, 'Server side booking conflict check', 'kiran', ['dev', 'sana'], '2026-11-21T12:00:00Z'),
  pr(13, 'Send booking confirmation emails', 'dev', ['kiran'], '2026-11-24T12:00:00Z'),
  pr(14, 'Fix timezone offset in slot times', 'sana', ['dev'], '2026-11-27T12:00:00Z'),
  pr(15, 'Admin approval dashboard', 'dev', [], '2026-11-28T12:00:00Z'),
  page('201', 'Booking rules agreed with lab staff', 'kiran', 'kiran', '2026-11-17T08:00:00Z'),
  page('202', 'Deployment guide', 'dev', 'sana', '2026-11-26T08:00:00Z'),
  comment('501', 'LAB-8', 'Store all times in UTC and convert in the browser', 'kiran', '2026-11-26T09:00:00Z'),
];

const updates = {
  'acc-kiran': [
    { text: 'Built the server side booking conflict check (LAB-5)', kind: 'build', refs: ['LAB-5'], gold: 'supported' },
    { text: 'Reviewed the slot calendar view', kind: 'review', refs: [], gold: 'supported' },
    { text: 'Reviewed the confirmation emails PR', kind: 'review', refs: [], gold: 'supported' },
    { text: 'Wrote down the booking rules agreed with the lab staff', kind: 'docs', refs: [], gold: 'supported' },
    { text: 'Met the lab in-charge to agree booking rules', kind: 'meeting', refs: [], gold: 'not_trackable' },
    { text: 'Created the backlog for sprint 2', kind: 'planning', refs: [], gold: 'supported' },
    { text: 'Fixed the timezone bug', kind: 'fix', refs: [], gold: 'partly' },
    { text: 'Set up the Postgres database on Railway', kind: 'build', refs: [], gold: 'no_evidence_found' },
    { text: 'Built the admin approval dashboard', kind: 'build', refs: [], gold: 'partly' },
    { text: 'Suggested storing times in UTC', kind: 'support', refs: [], gold: 'supported' },
  ],
  'acc-sana': [
    { text: 'Built the slot calendar view for each lab, PR #11', kind: 'build', refs: ['#11'], gold: 'supported' },
    { text: 'Fixed the timezone offset bug in slot times', kind: 'fix', refs: [], gold: 'supported' },
    { text: 'Reviewed the booking conflict check', kind: 'review', refs: [], gold: 'supported' },
    { text: 'Updated the deployment guide', kind: 'docs', refs: [], gold: 'supported' },
    { text: 'Made the app work on mobile screens', kind: 'build', refs: [], gold: 'no_evidence_found' },
    { text: 'Wrote the booking confirmation emails', kind: 'build', refs: [], gold: 'partly' },
    { text: 'Helped Dev understand the calendar library', kind: 'support', refs: [], gold: 'not_trackable' },
    { text: 'Collected feedback from ten students in the lab', kind: 'test', refs: [], gold: 'no_evidence_found' },
    { text: 'Reported the email confirmation task', kind: 'planning', refs: ['LAB-7'], gold: 'supported' },
    { text: 'Joined the weekly sync with our mentor', kind: 'meeting', refs: [], gold: 'not_trackable' },
  ],
  'acc-dev': [
    { text: 'Sent booking confirmation emails after each booking (LAB-7)', kind: 'build', refs: ['LAB-7'], gold: 'supported' },
    { text: 'Finished the admin approval dashboard', kind: 'build', refs: ['LAB-6'], gold: 'partly' },
    { text: 'Reviewed the timezone fix', kind: 'review', refs: [], gold: 'supported' },
    { text: 'Reviewed the booking conflict check PR', kind: 'review', refs: [], gold: 'supported' },
    { text: 'Wrote the deployment guide', kind: 'docs', refs: [], gold: 'supported' },
    { text: 'Reported the timezone bug', kind: 'planning', refs: ['LAB-8'], gold: 'supported' },
    { text: 'Added rate limiting to the booking API', kind: 'build', refs: [], gold: 'no_evidence_found' },
    { text: 'Built the slot calendar', kind: 'build', refs: [], gold: 'partly' },
    { text: 'Presented sprint 2 demo to the class', kind: 'meeting', refs: [], gold: 'not_trackable' },
    { text: 'Wrote integration tests for bookings', kind: 'test', refs: [], gold: 'no_evidence_found' },
  ],
};

module.exports = { members, window, nodes, updates };
