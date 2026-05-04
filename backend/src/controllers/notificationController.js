const { Notification } = require('../models');
const { attachId } = require('../lib/notify');

exports.list = async (req, res) => {
  const { unread, limit = 50, offset = 0 } = req.query;
  const where = { userId: req.user.id };
  if (unread === '1' || unread === 'true') where.readAt = null;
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
  const n = await Notification.findOne({
    where: { id: req.params.id, userId: req.user.id },
  });
  if (!n) return res.status(404).json({ error: 'یافت نشد' });
  if (!n.readAt) await n.update({ readAt: new Date() });
  res.json({ ok: true, notification: attachId(n) });
};

exports.markAllRead = async (req, res) => {
  await Notification.update(
    { readAt: new Date() },
    { where: { userId: req.user.id, readAt: null } },
  );
  res.json({ ok: true });
};
