const { createHash, randomUUID, timingSafeEqual } = require('node:crypto');
const { performance } = require('node:perf_hooks');

function digest(value) {
  return createHash('sha256').update(value).digest();
}

function createPulseReadiness({ token, ping, logger, timeoutMs = 1500 }) {
  const expected = token ? digest(token) : null;
  let pending;

  return async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const supplied = req.get('x-pulse-health-token');
    if (!expected || !supplied || !timingSafeEqual(expected, digest(supplied))) {
      return res.status(404).json({ status: 'unknown' });
    }

    const started = performance.now();
    if (!pending) {
      pending = Promise.resolve().then(ping).then(() => true, () => false).finally(() => { pending = undefined; });
    }
    let timer;
    const ready = await Promise.race([
      pending,
      new Promise((resolve) => { timer = setTimeout(() => resolve(false), timeoutMs); }),
    ]);
    clearTimeout(timer);
    const correlationId = req.id ?? randomUUID();
    const healthStatus = ready ? 200 : 503;
    logger.info({ status: healthStatus, latencyMs: Math.round(performance.now() - started), correlationId }, 'Pulse readiness');
    return res.status(healthStatus).json({
      status: ready ? 'ok' : 'down',
      checks: {
        db: { status: ready ? 'ok' : 'down' },
        redis: { status: 'unknown' },
        axis: { status: 'unknown' },
        mt5: { status: 'unknown' },
        payments: { status: 'unknown' },
      },
      errors: ready ? [] : [{ code: 'DB_UNAVAILABLE' }],
    });
  };
}

module.exports = { createPulseReadiness };
