// A made-up student team ("Campus Canteen" ordering app, Jira project CANT)
// for one two-week sprint. Nodes are shaped like Teamwork Graph results so the
// normaliser is tested too. Names, keys and links are fictional.

const members = [
  { id: 'acc-aarav', name: 'Aarav Shetty' },
  { id: 'acc-priya', name: 'Priya Nair' },
  { id: 'acc-rohan', name: 'Rohan Gowda' },
  { id: 'acc-meera', name: 'Meera Iyer' },
];
const U = Object.fromEntries(members.map((m) => [m.id.split('-')[1], { accountId: m.id, name: m.name }]));
const window = { id: 's3', name: 'Sprint 3', from: '2026-11-30', to: '2026-12-13' };
const J = (n) => `https://campus.atlassian.net/browse/CANT-${n}`;
const G = (n) => `https://github.com/campus-canteen/app/pull/${n}`;
const C = (s) => `https://campus.atlassian.net/wiki/spaces/CANT/pages/${s}`;

const wi = (n, summary, status, assignee, reporter, at) => ({
  __typename: 'JiraWorkItem', id: `wi-${n}`, key: `CANT-${n}`, summary, webUrl: J(n), createdAt: '2026-11-29T09:00:00Z',
  resolvedAt: /done/i.test(status) ? at : null, status: { name: status }, assignee: U[assignee] || null, reporter: U[reporter] || null,
});
const pr = (n, title, author, reviewers, at) => ({
  __typename: 'ExternalPullRequest', id: `pr-${n}`, displayId: `#${n}`, title, url: G(n), createdAt: at, lastUpdatedAt: at, status: 'MERGED', provider: 'GitHub',
  author: U[author], reviewers: reviewers.map((r) => ({ approvalStatus: 'APPROVED', user: U[r] })),
});
const page = (s, title, author, editor, at) => ({
  __typename: 'ConfluencePage', id: `pg-${s}`, title, webUrl: C(s), createdAt: at, lastUpdatedAt: at, author: U[author], lastEditor: U[editor] || U[author],
});
const commit = (h, message, author, at) => ({ __typename: 'ExternalCommit', id: `cm-${h}`, hash: h, message, url: `https://github.com/campus-canteen/app/commit/${h}`, createdAt: at, author: U[author] });
const comment = (id, parentKey, body, author, at) => ({ __typename: 'JiraWorkItemComment', id: `co-${id}`, parentKey, body, author: U[author], createdAt: at, webUrl: `${J(parentKey.split('-')[1])}?focusedCommentId=${id}` });

const nodes = [
  // Jira work items
  wi(12, 'Menu API: list items with prices and stock', 'Done', 'aarav', 'meera', '2026-12-03T10:00:00Z'),
  wi(13, 'Cart page UI with quantity stepper', 'Done', 'priya', 'meera', '2026-12-05T10:00:00Z'),
  wi(14, 'Razorpay test-mode checkout integration', 'In Progress', 'rohan', 'meera', null),
  wi(15, 'Fix order total rounding bug', 'Done', 'aarav', 'priya', '2026-12-08T10:00:00Z'),
  wi(16, 'Unit tests for cart reducer', 'Done', 'priya', 'priya', '2026-12-09T10:00:00Z'),
  wi(17, 'Login with college email OTP', 'Done', 'rohan', 'meera', '2026-12-04T10:00:00Z'),
  wi(18, 'Database schema for orders and canteen stalls', 'Done', 'meera', 'meera', '2026-12-01T10:00:00Z'),
  wi(19, 'Order status notifications', 'To Do', 'aarav', 'meera', null),
  wi(20, 'Accessibility pass on menu page', 'Done', 'priya', 'priya', '2026-12-11T10:00:00Z'),
  wi(9, 'Project setup and CI pipeline', 'Done', 'rohan', 'rohan', '2026-11-20T10:00:00Z'), // last sprint
  // Pull requests (author + reviewers)
  pr(31, 'Add menu API endpoints with price and stock', 'aarav', ['rohan'], '2026-12-02T12:00:00Z'),
  pr(32, 'Cart page with quantity stepper', 'priya', ['aarav', 'meera'], '2026-12-04T12:00:00Z'),
  pr(33, 'College email OTP login', 'rohan', ['priya'], '2026-12-04T15:00:00Z'),
  pr(34, 'Fix rounding in order total', 'aarav', ['priya'], '2026-12-08T12:00:00Z'),
  pr(35, 'Cart reducer unit tests', 'priya', ['meera'], '2026-12-09T12:00:00Z'),
  pr(36, 'Orders and stalls database schema migration', 'meera', ['aarav'], '2026-12-01T12:00:00Z'),
  pr(37, 'Menu page accessibility fixes: labels and contrast', 'priya', ['meera'], '2026-12-11T12:00:00Z'),
  pr(38, 'WIP Razorpay checkout', 'rohan', [], '2026-12-12T12:00:00Z'),
  // Confluence pages
  page('101', 'Local setup guide', 'meera', 'meera', '2026-12-02T08:00:00Z'),
  page('102', 'Sprint 3 retrospective notes', 'priya', 'priya', '2026-12-13T08:00:00Z'),
  page('103', 'API design: menu and orders', 'aarav', 'meera', '2026-12-01T08:00:00Z'),
  page('104', 'User interview notes with canteen staff', 'meera', 'meera', '2026-12-06T08:00:00Z'),
  // Commits
  commit('a1b2c3d', 'CANT-12 add stock field to menu response', 'aarav', '2026-12-02T09:00:00Z'),
  commit('e4f5a6b', 'CANT-14 razorpay test keys and order create call', 'rohan', '2026-12-12T09:00:00Z'),
  commit('c7d8e9f', 'seed script for demo canteen stalls', 'meera', '2026-12-07T09:00:00Z'),
  // Comments
  comment('901', 'CANT-14', 'Razorpay webhook needs a public URL, try ngrok for the demo', 'meera', '2026-12-10T09:00:00Z'),
  comment('902', 'CANT-17', 'OTP expiry should be 5 minutes, not 15', 'priya', '2026-12-04T09:00:00Z'),
  comment('903', 'CANT-15', 'Use paise integers instead of floats for totals', 'meera', '2026-12-07T09:00:00Z'),
];

// Each student's free-text update, and the claims with a hand-written gold label.
// Gold labels were written by reading the evidence above as a TA would.
const updates = {
  'acc-aarav': [
    { text: 'Built the menu API with prices and stock (CANT-12)', kind: 'build', refs: ['CANT-12'], gold: 'supported' },
    { text: 'Fixed the order total rounding bug in PR #34', kind: 'fix', refs: ['#34'], gold: 'supported' },
    { text: 'Reviewed the cart page PR', kind: 'review', refs: [], gold: 'supported' },
    { text: 'Reviewed the database schema migration', kind: 'review', refs: [], gold: 'supported' },
    { text: 'Implemented order status notifications', kind: 'build', refs: [], gold: 'partly' },
    { text: 'Wrote the API design doc for menu and orders', kind: 'docs', refs: [], gold: 'supported' },
    { text: 'Set up the CI pipeline', kind: 'build', refs: [], gold: 'partly' },
    { text: 'Attended all standups and the sprint planning meeting', kind: 'meeting', refs: [], gold: 'not_trackable' },
    { text: 'Optimised image loading on the home screen', kind: 'build', refs: [], gold: 'no_evidence_found' },
    { text: 'Built the Razorpay checkout', kind: 'build', refs: [], gold: 'partly' },
    { text: 'Added stock field to the menu response', kind: 'build', refs: [], gold: 'supported' },
    { text: 'Researched push notification services', kind: 'other', refs: [], gold: 'no_evidence_found' },
    { text: 'Wrote unit tests for the cart reducer', kind: 'test', refs: [], gold: 'partly' },
    { text: 'Helped Rohan debug the OTP login', kind: 'support', refs: [], gold: 'not_trackable' },
    { text: 'Deployed the backend to Render', kind: 'build', refs: [], gold: 'no_evidence_found' },
  ],
  'acc-priya': [
    { text: 'Built the cart page UI with a quantity stepper (CANT-13)', kind: 'build', refs: ['CANT-13'], gold: 'supported' },
    { text: 'Wrote unit tests for the cart reducer', kind: 'test', refs: [], gold: 'supported' },
    { text: 'Did an accessibility pass on the menu page: labels and contrast', kind: 'fix', refs: [], gold: 'supported' },
    { text: 'Reviewed Rohan’s OTP login PR and suggested a shorter expiry', kind: 'review', refs: [], gold: 'supported' },
    { text: 'Reviewed the rounding fix', kind: 'review', refs: [], gold: 'supported' },
    { text: 'Wrote the sprint 3 retrospective notes', kind: 'docs', refs: [], gold: 'supported' },
    { text: 'Ran the sprint retrospective meeting', kind: 'meeting', refs: [], gold: 'not_trackable' },
    { text: 'Designed the cart and checkout wireframes in Figma', kind: 'design', refs: [], gold: 'no_evidence_found' },
    { text: 'Reported the rounding bug', kind: 'planning', refs: ['CANT-15'], gold: 'supported' },
    { text: 'Fixed the order total rounding bug', kind: 'fix', refs: [], gold: 'partly' },
    { text: 'Built the menu API', kind: 'build', refs: [], gold: 'partly' },
    { text: 'Mentored Meera on React hooks', kind: 'support', refs: [], gold: 'not_trackable' },
    { text: 'Added dark mode', kind: 'build', refs: [], gold: 'no_evidence_found' },
    { text: 'Created tickets for the accessibility and test work', kind: 'planning', refs: [], gold: 'supported' },
    { text: 'Wrote the local setup guide', kind: 'docs', refs: [], gold: 'partly' },
  ],
  'acc-rohan': [
    { text: 'Built college email OTP login (CANT-17)', kind: 'build', refs: ['CANT-17'], gold: 'supported' },
    { text: 'Finished the Razorpay checkout integration', kind: 'build', refs: ['CANT-14'], gold: 'partly' },
    { text: 'Reviewed the menu API PR', kind: 'review', refs: [], gold: 'supported' },
    { text: 'Set up the project and CI pipeline', kind: 'build', refs: [], gold: 'partly' },
    { text: 'Added razorpay test keys and the order create call', kind: 'build', refs: [], gold: 'supported' },
    { text: 'Wrote the local setup guide in Confluence', kind: 'docs', refs: [], gold: 'partly' },
    { text: 'Reviewed the cart reducer tests', kind: 'review', refs: [], gold: 'partly' },
    { text: 'Load tested the menu API with k6', kind: 'test', refs: [], gold: 'no_evidence_found' },
    { text: 'Joined the call with the canteen manager', kind: 'meeting', refs: [], gold: 'not_trackable' },
    { text: 'Built the cart page', kind: 'build', refs: [], gold: 'partly' },
    { text: 'Configured the Razorpay webhook with ngrok', kind: 'build', refs: [], gold: 'partly' },
    { text: 'Wrote end to end tests with Playwright', kind: 'test', refs: [], gold: 'no_evidence_found' },
    { text: 'Fixed the OTP expiry time', kind: 'fix', refs: [], gold: 'supported' },
    { text: 'Refactored the auth middleware', kind: 'build', refs: [], gold: 'no_evidence_found' },
    { text: 'Paired with Aarav on the menu API', kind: 'support', refs: [], gold: 'not_trackable' },
  ],
  'acc-meera': [
    { text: 'Designed the database schema for orders and canteen stalls (CANT-18)', kind: 'design', refs: ['CANT-18'], gold: 'supported' },
    { text: 'Wrote the orders and stalls schema migration, PR #36', kind: 'build', refs: ['#36'], gold: 'supported' },
    { text: 'Wrote the local setup guide', kind: 'docs', refs: [], gold: 'supported' },
    { text: 'Interviewed canteen staff and wrote up the notes', kind: 'docs', refs: [], gold: 'supported' },
    { text: 'Reviewed the cart page and the cart reducer tests', kind: 'review', refs: [], gold: 'supported' },
    { text: 'Reviewed the accessibility fixes PR', kind: 'review', refs: [], gold: 'supported' },
    { text: 'Wrote a seed script for demo canteen stalls', kind: 'build', refs: [], gold: 'supported' },
    { text: 'Suggested paise integers for order totals', kind: 'support', refs: [], gold: 'supported' },
    { text: 'Planned the sprint and wrote most of the tickets', kind: 'planning', refs: [], gold: 'supported' },
    { text: 'Edited the API design doc', kind: 'docs', refs: [], gold: 'supported' },
    { text: 'Ran usability tests with five students', kind: 'test', refs: [], gold: 'no_evidence_found' },
    { text: 'Presented the demo to our professor', kind: 'meeting', refs: [], gold: 'not_trackable' },
    { text: 'Built the OTP login', kind: 'build', refs: [], gold: 'partly' },
    { text: 'Made the app logo', kind: 'design', refs: [], gold: 'no_evidence_found' },
    { text: 'Helped Rohan with the Razorpay webhook', kind: 'support', refs: [], gold: 'supported' },
  ],
};

module.exports = { members, window, nodes, updates };
