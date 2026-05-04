const { Notification, User } = require('../models');
const { Op } = require('sequelize');
const logger = require('../logger');

let _io = null;
function setIo(io) { _io = io; }

function attachId(n) {
  if (!n) return n;
  const o = n.toJSON ? n.toJSON() : n;
  o._id = o.id;
  return o;
}

// notify({ userIds, type, title, body, entityType, entityId, link })
// Inserts one Notification row per userId and emits `notification:new` to
// each `user:<id>` socket room. Errors are logged but never thrown — a
// notification failure must not break the originating request.
async function notify({ userIds, type, title, body, entityType, entityId, link }) {
  if (!Array.isArray(userIds) || userIds.length === 0) return [];
  try {
    const rows = userIds.map((userId) => ({
      userId, type, title,
      body: body || null,
      entityType: entityType || null,
      entityId: entityId ? String(entityId) : null,
      link: link || null,
    }));
    const created = await Notification.bulkCreate(rows, { returning: true });
    if (_io) {
      for (const n of created) {
        _io.to('user:' + n.userId).emit('notification:new', attachId(n));
      }
    }
    return created;
  } catch (e) {
    logger.error(e, 'notify() failed');
    return [];
  }
}

// Convenience: resolve all support+admin user IDs for fan-out.
async function staffUserIds() {
  const rows = await User.findAll({
    where: { role: { [Op.in]: ['support', 'admin'] } },
    attributes: ['id'],
  });
  return rows.map((r) => r.id);
}

module.exports = { notify, staffUserIds, setIo, attachId };
