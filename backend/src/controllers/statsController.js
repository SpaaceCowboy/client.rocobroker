const { User, Kyc, Ticket, ChatRoom } = require('../models');
const { Op } = require('sequelize');

exports.dashboardStats = async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [pendingKyc, openTickets, pendingChats, totalClientsToday, totalClients] = await Promise.all([
      Kyc.count({ where: { status: 'pending' } }),
      Ticket.count({ where: { status: { [Op.in]: ['open', 'in_progress'] } } }),
      ChatRoom.count({ where: { status: 'pending' } }),
      User.count({ where: { role: 'client', createdAt: { [Op.gte]: today } } }),
      User.count({ where: { role: 'client' } }),
    ]);

    res.json({
      pendingKyc,
      openTickets,
      pendingChats,
      totalClientsToday,
      totalClients,
    });
  } catch (e) { res.status(500).json({ error: e.message }); }
};

// #10: Audit log viewer for admins
exports.auditLog = async (req, res) => {
  try {
    const { AuditLog, User } = require('../models');
    const { page = 1, limit = 50, entity, action } = req.query;
    const where = {};
    if (entity) where.entity = entity;
    if (action) where.action = { [Op.like]: `%${action}%` };
    const offset = (Math.max(1, +page) - 1) * +limit;
    const { count, rows } = await AuditLog.findAndCountAll({
      where,
      include: [{ model: User, as: 'actor', attributes: ['id', 'firstName', 'lastName', 'email', 'role'] }],
      order: [['createdAt', 'DESC']],
      limit: +limit,
      offset,
    });
    const items = rows.map((r) => {
      const o = r.toJSON();
      o._id = o.id;
      if (o.actor) o.actor._id = o.actor.id;
      return o;
    });
    res.json({ items, total: count, page: +page, limit: +limit });
  } catch (e) { res.status(500).json({ error: e.message }); }
};
