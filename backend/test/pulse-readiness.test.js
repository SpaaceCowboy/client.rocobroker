const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createPulseReadiness } = require('../src/lib/pulse-readiness');

const token = 'fixture-only';
const logger = { info() {} };

async function call(handler, supplied) {
  const result = {};
  await handler({ get: () => supplied }, {
    set() {},
    status(code) { result.status = code; return this; },
    json(body) { result.body = body; },
  });
  return result;
}

test('readiness requires its own token before touching the database', async () => {
  let pings = 0;
  const handler = createPulseReadiness({ token, ping: async () => { pings++; }, logger });
  assert.equal((await call(handler, 'wrong')).status, 404);
  assert.equal(pings, 0);
  const result = await call(handler, token);
  assert.equal(result.status, 200);
  assert.equal(result.body.checks.db.status, 'ok');
  assert.equal(result.body.checks.axis.status, 'unknown');
  assert.equal(pings, 1);
});

test('readiness returns a sanitized 503 for DB errors and bounds concurrent stalled probes', async () => {
  const failure = createPulseReadiness({ token, ping: async () => { throw new Error('fixture private detail'); }, logger });
  const failed = await call(failure, token);
  assert.equal(failed.status, 503);
  assert.deepEqual(failed.body.errors, [{ code: 'DB_UNAVAILABLE' }]);
  assert.doesNotMatch(JSON.stringify(failed), /fixture private detail/);

  let release;
  let pings = 0;
  const stalled = createPulseReadiness({ token, ping: () => { pings++; return new Promise(resolve => { release = resolve; }); }, timeoutMs: 5, logger });
  const responses = await Promise.all([call(stalled, token), call(stalled, token)]);
  assert.deepEqual(responses.map(response => response.status), [503, 503]);
  assert.equal(pings, 1);
  release();
});
