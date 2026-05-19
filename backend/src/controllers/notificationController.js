const { Op } = require('sequelize');
const { Notification } = require('../models');
const { attachId } = require('../lib/notify');

exports.list = async (req, res) => {
  const { unread, limit = 50, offset = 0, typePrefix } = req.query;
  const where = { userId: req.user.id };
  if (unread === '1' || unread === 'true') where.readAt = null;
  // SEC12 — let callers (e.g. AssignmentPopup) filter server-side by type
  // prefix instead of pulling 20 of every type and filtering on the client.
  if (typePrefix) where.type = { [Op.like]: `${typePrefix}%` };
  const { count, rows } = await Notification.findAndCountAll({
    where,
    order: [['createdAt', 'DESC']],
    limit: Math.min(+limit, 200),
    offset: +offset,
  });
  const unreadCount = await Notification.count({
    where: { userId: req.user.id, readAt: null },
  });
  res.json({
    ok: true,
    notifications: rows.map(attachId),
    total: count,
    unread: unreadCount,
  });
};

exports.markRead = async (req, res) => {
  // SEC7 — atomic mark-read. `findOne` + `update` could race on a fast
  // double-click; the conditional update keeps writes idempotent without
  // a transaction. The re-fetch after is just for the response payload.
  await Notification.update(
    { readAt: new Date() },
    { where: { id: req.params.id, userId: req.user.id, readAt: null } },
  );
  const n = await Notification.findOne({
    where: { id: req.params.id, userId: req.user.id },
  });
  if (!n) return res.status(404).json({ error: 'یافت نشد' });
  res.json({ ok: true, notification: attachId(n) });
};

exports.markAllRead = async (req, res) => {
  await Notification.update(
    { readAt: new Date() },
    { where: { userId: req.user.id, readAt: null } },
  );
  res.json({ ok: true });
};
