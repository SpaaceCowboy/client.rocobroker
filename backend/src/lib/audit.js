const { AuditLog } = require('../models');
const logger = require('../logger');

/**
 * Log an action to the audit trail.
 * @param {object} opts
 * @param {string} opts.actorId - who did it
 * @param {string} opts.action - what happened (e.g. 'kyc.approved', 'ticket.closed')
 * @param {string} opts.entity - entity type ('kyc', 'ticket', 'chat', 'user')
 * @param {string} opts.entityId - ID of the affected record
 * @param {object} opts.details - extra context
 * @param {string} opts.ip - request IP
 */
async function audit({ actorId, action, entity, entityId, details, ip }) {
  try {
    await AuditLog.create({ actorId, action, entity, entityId, details, ip });
    logger.info({ action, entity, entityId, actorId }, 'AUDIT');
  } catch (e) {
    logger.error(e, 'Audit log failed');
  }
}

module.exports = { audit };
