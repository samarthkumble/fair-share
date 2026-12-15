// Thin wrapper around requestTeamworkGraph that handles the API's sharp edges:
// - pages of 25: keep going until hasNextPage is false (with a cap)
// - rate limits (~128 calls / 20 s) can look like empty results: retry with backoff
// - GraphQL errors arrive with HTTP 200: surface them as notes, don't hide them
//
// requestFn is api.asUser().requestTeamworkGraph in Forge, or a fake in tests.

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function isRateLimit(status, body) {
  if (status === 429) return true;
  const errs = (body && body.errors) || [];
  return errs.some((e) => /rate.?limit|too many requests|throttl/i.test(JSON.stringify(e)));
}

class TwgClient {
  constructor(requestFn, { maxPages = 8, retries = 3, baseDelayMs = 400 } = {}) {
    this.requestFn = requestFn;
    this.maxPages = maxPages;
    this.retries = retries;
    this.baseDelayMs = baseDelayMs;
    this.notes = [];
    this.calls = 0;
  }

  async once(def, variables) {
    for (let attempt = 0; ; attempt += 1) {
      this.calls += 1;
      const res = await this.requestFn(def.query, variables, def.name);
      const status = res.status || 200;
      const body = typeof res.json === 'function' ? await res.json() : res;
      if (isRateLimit(status, body) && attempt < this.retries) {
        await sleep(this.baseDelayMs * 2 ** attempt);
        continue;
      }
      if (status >= 400) {
        this.notes.push(`${def.name}: HTTP ${status}`);
        return null;
      }
      if (body.errors && body.errors.length) {
        const msg = body.errors.map((e) => e.message).join('; ').slice(0, 300);
        this.notes.push(`${def.name}: ${msg}`);
        if (!body.data) return null;
      }
      return body.data;
    }
  }

  // Returns all nodes for a curated query, following pages.
  async all(def, variables) {
    const out = [];
    let after = null;
    for (let page = 0; page < this.maxPages; page += 1) {
      const data = await this.once(def, { ...variables, after });
      const conn = data && data[def.field];
      if (!conn) break;
      for (const e of conn.edges || []) if (e && e.node) out.push(e.node);
      if (!conn.pageInfo || !conn.pageInfo.hasNextPage) return out;
      after = conn.pageInfo.endCursor;
    }
    if (after) this.notes.push(`${def.name}: stopped after ${this.maxPages} pages`);
    return out;
  }
}

module.exports = { TwgClient, isRateLimit };
