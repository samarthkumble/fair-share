// Teamwork Graph curated queries used by Fair Share.
// Operation names must look like company_operation, or the API answers HTTP 200
// with a DataFetchingException. Every field pages 25 at a time.
//
// Fields marked "verify" are documented on the object type but their nested
// user type is not; the diagnostics resolver introspects them on first deploy.

const USER = '... on AtlassianUser { accountId name }';

const WORK_ITEM = `... on JiraWorkItem {
  id key summary webUrl createdAt resolvedAt
  status { name }
  assignee { ${USER} }
  reporter { ${USER} }
}`;

const PULL_REQUEST = `... on ExternalPullRequest {
  id displayId title url createdAt lastUpdatedAt status provider
  author { ${USER} }
  reviewers { approvalStatus user { ${USER} } }
}`;

const PAGE = `... on ConfluencePage {
  id title webUrl createdAt lastUpdatedAt
  author { ${USER} }
  lastEditor { ${USER} }
}`;

const COMMIT = `... on ExternalCommit { id hash message url createdAt author { ${USER} } }`;

const PAGE_INFO = 'pageInfo { hasNextPage endCursor }';

const Q = {
  userWorkItems: {
    name: 'fairshare_userWorkItems',
    field: 'atlassianUserWorkItems',
    query: `query fairshare_userWorkItems($userId: ID!, $since: String, $after: String) {
      atlassianUserWorkItems(userId: $userId, since: $since, first: 25, after: $after) {
        edges { node { __typename ${WORK_ITEM} } } ${PAGE_INFO}
      }
    }`,
  },
  userPullRequests: {
    name: 'fairshare_userPullRequests',
    field: 'atlassianUserPullRequests',
    query: `query fairshare_userPullRequests($userId: ID!, $since: String, $after: String) {
      atlassianUserPullRequests(userId: $userId, since: $since, first: 25, after: $after) {
        edges { node { __typename ${PULL_REQUEST} } } ${PAGE_INFO}
      }
    }`,
  },
  userContent: {
    name: 'fairshare_userContent',
    field: 'atlassianUserContent',
    query: `query fairshare_userContent($userId: ID!, $since: String, $after: String) {
      atlassianUserContent(userId: $userId, since: $since, first: 25, after: $after) {
        edges { node { __typename ${PAGE} ${WORK_ITEM} } } ${PAGE_INFO}
      }
    }`,
  },
  spaceWorkItems: {
    name: 'fairshare_spaceWorkItems',
    field: 'jiraSpaceWorkItems',
    query: `query fairshare_spaceWorkItems($spaceId: ID!, $after: String) {
      jiraSpaceWorkItems(id: $spaceId, first: 25, after: $after) {
        edges { node { __typename ${WORK_ITEM} } } ${PAGE_INFO}
      }
    }`,
  },
  workItemComments: {
    name: 'fairshare_workItemComments',
    field: 'jiraWorkItemComments',
    query: `query fairshare_workItemComments($id: ID!, $since: String, $after: String) {
      jiraWorkItemComments(id: $id, since: $since, first: 25, after: $after) {
        edges { node { __typename ... on JiraWorkItemComment { id createdAt webUrl body author { ${USER} } } } } ${PAGE_INFO}
      }
    }`,
  },
  workItemDev: {
    name: 'fairshare_workItemDev',
    field: 'jiraWorkItemDevelopmentArtifacts',
    query: `query fairshare_workItemDev($id: ID!, $after: String) {
      jiraWorkItemDevelopmentArtifacts(id: $id, first: 25, after: $after) {
        edges { node { __typename ${PULL_REQUEST} ${COMMIT} } } ${PAGE_INFO}
      }
    }`,
  },
};

// Introspection used once by the diagnostics resolver, so we can see the real
// shape of user and role types on Samarth's site and adjust without guessing.
const DIAGNOSTICS = {
  name: 'fairshare_diagnostics',
  query: `query fairshare_diagnostics {
    user: __type(name: "AtlassianUser") { name fields { name } }
    pr: __type(name: "ExternalPullRequest") { name fields { name type { name kind ofType { name kind } } } }
    item: __type(name: "JiraWorkItem") { name fields { name type { name kind ofType { name kind } } } }
    page: __type(name: "ConfluencePage") { name fields { name type { name kind ofType { name kind } } } }
  }`,
};

const userAri = (accountId) => `ari:cloud:identity::user/${accountId}`;

module.exports = { Q, DIAGNOSTICS, userAri };
