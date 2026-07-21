const { User, Kyc, Ticket, ChatRoom } = require('../models');
const { Op } = require('sequelize');
const { serverError } = require('../lib/errors');

exports.dashboardStats = async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [pendingKyc, openTickets, pendingChats, pendingGuestChats, totalClientsToday, totalClients] = await Promise.all([
      Kyc.count({ where: { status: 'pending' } }),
      Ticket.count({ where: { status: { [Op.in]: ['open', 'in_progress'] } } }),
      ChatRoom.count({ where: { status: 'pending' } }),
      ChatRoom.count({ where: { status: 'pending', guestSessionId: { [Op.ne]: null } } }),
      User.count({ where: { role: 'client', createdAt: { [Op.gte]: today } } }),
      User.count({ where: { role: 'client' } }),
    ]);

    res.json({
      pendingKyc,
      openTickets,
      pendingChats,
      pendingGuestChats,
      totalClientsToday,
      totalClients,
    });
  } catch (e) { serverError(res, e); }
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
      include: [{ model: User, as: 'actor', attributes: ['id', 'firstName', 'lastName', 'email', 'username', 'role'] }],
      order: [['createdAt', 'DESC']],
      limit: +limit,
      offset,
    });

    // Collect entity IDs per type for batch enrichment
    const ticketIds = [];
    const chatRoomIds = [];
    const kycIds = [];
    for (const r of rows) {
      if (!r.entityId) continue;
      if (r.entity === 'ticket') ticketIds.push(r.entityId);
      else if (r.entity === 'chat') chatRoomIds.push(r.entityId);
      else if (r.entity === 'kyc') kycIds.push(r.entityId);
    }

    // Batch-fetch related entities
    const [tickets, chatRooms, kycs] = await Promise.all([
      ticketIds.length ? Ticket.findAll({ where: { id: ticketIds }, attributes: ['id', 'subject'], include: [{ model: User, as: 'client', attributes: ['id', 'firstName', 'lastName'] }] }) : [],
      chatRoomIds.length ? ChatRoom.findAll({ where: { id: chatRoomIds }, include: [{ model: User, as: 'client', attributes: ['id', 'firstName', 'lastName'] }] }) : [],
      kycIds.length ? Kyc.findAll({ where: { id: kycIds }, include: [{ model: User, as: 'user', attributes: ['id', 'firstName', 'lastName'] }] }) : [],
    ]);

    const ticketMap = Object.fromEntries(tickets.map((t) => [t.id, t.toJSON()]));
    const chatMap = Object.fromEntries(chatRooms.map((c) => [c.id, c.toJSON()]));
    const kycMap = Object.fromEntries(kycs.map((k) => [k.id, k.toJSON()]));

    const items = rows.map((r) => {
      const o = r.toJSON();
      o._id = o.id;
      if (o.actor) o.actor._id = o.actor.id;

      // Attach enriched entity info
      if (o.entity === 'ticket' && ticketMap[o.entityId]) {
        const t = ticketMap[o.entityId];
        o.entityInfo = { subject: t.subject, clientName: [t.client?.firstName, t.client?.lastName].filter(Boolean).join(' ') };
      } else if (o.entity === 'chat' && chatMap[o.entityId]) {
        const c = chatMap[o.entityId];
        o.entityInfo = { clientName: [c.client?.firstName, c.client?.lastName].filter(Boolean).join(' ') };
      } else if (o.entity === 'kyc' && kycMap[o.entityId]) {
        const k = kycMap[o.entityId];
        o.entityInfo = { clientName: [k.user?.firstName, k.user?.lastName].filter(Boolean).join(' ') };
      }

      return o;
    });
    res.json({ items, total: count, page: +page, limit: +limit });
  } catch (e) { serverError(res, e); }
};
