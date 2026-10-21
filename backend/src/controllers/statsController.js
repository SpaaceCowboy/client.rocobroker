const { User, Kyc, Ticket, ChatRoom } = require('../models');
const { Op } = require('sequelize');
const { serverError } = require('../lib/errors');

exports.dashboardStats = async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [pendingKyc, openTickets, pendingChats, pendingGuestChats, totalClientsToday, totalClients] = await Promise.all([
      Kyc.count({ where: { status: 'pending' } }),
      Ticket.count({ where: { assignedToId: null, status: { [Op.notIn]: ['resolved', 'closed'] } } }),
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
    const { AuditLog, User, Wallet, SocialTradingAccount, ClientAccount, Task } = require('../models');
    const { page = 1, limit = 50, entity, action } = req.query;
    const where = {};
    // `entity` may be a comma-separated group (the panel filters by area, not one table).
    const entities = String(entity || '').split(',').map((e) => e.trim()).filter(Boolean).slice(0, 12);
    if (entities.length) where.entity = entities.length === 1 ? entities[0] : { [Op.in]: entities };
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
    const walletIds = [];
    const socialIds = [];
    const accountIds = [];
    const taskIds = [];
    for (const r of rows) {
      if (!r.entityId) continue;
      if (r.entity === 'ticket') ticketIds.push(r.entityId);
      else if (r.entity === 'chat') chatRoomIds.push(r.entityId);
      else if (r.entity === 'kyc') kycIds.push(r.entityId);
      else if (r.entity === 'wallet') walletIds.push(r.entityId);
      else if (r.entity === 'social_trading_account') socialIds.push(r.entityId);
      else if (r.entity === 'client_account') accountIds.push(r.entityId);
      else if (r.entity === 'task') taskIds.push(r.entityId);
    }

    // Batch-fetch related entities
    const [tickets, chatRooms, kycs, wallets, socials, accounts, tasks] = await Promise.all([
      ticketIds.length ? Ticket.findAll({ where: { id: ticketIds }, attributes: ['id', 'subject'], include: [{ model: User, as: 'client', attributes: ['id', 'firstName', 'lastName'] }] }) : [],
      chatRoomIds.length ? ChatRoom.findAll({ where: { id: chatRoomIds }, include: [{ model: User, as: 'client', attributes: ['id', 'firstName', 'lastName'] }] }) : [],
      kycIds.length ? Kyc.findAll({ where: { id: kycIds }, include: [{ model: User, as: 'user', attributes: ['id', 'firstName', 'lastName'] }] }) : [],
      walletIds.length ? Wallet.findAll({ where: { id: walletIds }, attributes: ['id', 'userId'] }) : [],
      socialIds.length ? SocialTradingAccount.findAll({ where: { id: socialIds }, attributes: ['id', 'userId'] }) : [],
      accountIds.length ? ClientAccount.findAll({ where: { id: accountIds }, attributes: ['id', 'userId'] }) : [],
      taskIds.length ? Task.findAll({ where: { id: taskIds }, attributes: ['id', 'customerId'] }) : [],
    ]);

    const ticketMap = Object.fromEntries(tickets.map((t) => [t.id, t.toJSON()]));
    const chatMap = Object.fromEntries(chatRooms.map((c) => [c.id, c.toJSON()]));
    const kycMap = Object.fromEntries(kycs.map((k) => [k.id, k.toJSON()]));
    const ownerOf = {
      wallet: Object.fromEntries(wallets.map((w) => [w.id, w.userId])),
      social_trading_account: Object.fromEntries(socials.map((a) => [a.id, a.userId])),
      client_account: Object.fromEntries(accounts.map((a) => [a.id, a.userId])),
      task: Object.fromEntries(tasks.map((t) => [t.id, t.customerId])),
    };

    // The client an entry is about, so the panel can link to their profile.
    // Falls back to ids stored in `details` for rows whose record was deleted.
    const customerIdOf = (r) => {
      const d = r.details || {};
      if (r.entity === 'user') return r.entityId;
      if (r.entity === 'ticket') return ticketMap[r.entityId]?.client?.id || d.clientId;
      if (r.entity === 'chat') return chatMap[r.entityId]?.client?.id;
      if (r.entity === 'kyc') return kycMap[r.entityId]?.user?.id || d.userId;
      return ownerOf[r.entity]?.[r.entityId] || d.userId || d.customerId || d.clientId || null;
    };
    const customerIds = [...new Set(rows.map(customerIdOf).filter((id) => typeof id === 'string'))];
    const customerRows = customerIds.length
      ? await User.findAll({ where: { id: customerIds, role: 'client' }, attributes: ['id', 'firstName', 'lastName'] })
      : [];
    const customerMap = Object.fromEntries(customerRows.map((u) => [u.id, { id: u.id, name: [u.firstName, u.lastName].filter(Boolean).join(' ') }]));

    const items = rows.map((r) => {
      const o = r.toJSON();
      o._id = o.id;
      if (o.actor) o.actor._id = o.actor.id;
      o.customer = customerMap[customerIdOf(o)] || null;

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
