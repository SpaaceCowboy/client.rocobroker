const { sequelize, ChatMessage, ChatRoom, User, GuestChatSession } = require('../models');
const { Op } = require('sequelize');
const logger = require('../logger');
const { audit } = require('../lib/audit');
const { notify } = require('../lib/notify');

function attachId(m) {
  if (!m) return m;
  const o = m.toJSON ? m.toJSON() : m;
  o._id = o.id;
  if (o.client) o.client._id = o.client.id;
  if (o.assignedTo) o.assignedTo._id = o.assignedTo.id;
  if (o.guest) o.guest._id = o.guest.id;
  o.conversationKey = o.clientId || (o.guestSessionId ? `guest:${o.guestSessionId}` : null);
  return o;
}

function roomWhereFromKey(key) {
  return key.startsWith('guest:') ? { guestSessionId: key.slice(6) } : { clientId: key };
}

exports.history = async (req, res) => {
  const { room } = req.params;
  // Clients can only read their own room (room id == client id).
  if (req.user.role === 'client' && req.user.id !== room)
    return res.status(403).json({ error: 'دسترسی ندارید' });
  // SEC9 — support reps can read only chats they own or that are still
  // pending pickup. Admins remain unrestricted. Without this, any support
  // who guessed/knew a client id could fetch the full conversation.
  if (req.user.role === 'support') {
    const r = await ChatRoom.findOne({ where: roomWhereFromKey(room) });
    if (!r) return res.status(404).json({ error: 'چت یافت نشد' });
    const owns   = r.assignedToId === req.user.id;
    const isOpen = r.status === 'pending';
    if (!owns && !isOpen) return res.status(403).json({ error: 'دسترسی ندارید' });
  }
  const messages = await ChatMessage.findAll({ where: { room }, order: [['createdAt', 'ASC']], limit: 500 });
  res.json({ messages: messages.map(attachId) });
};

// #4: List rooms with assignment info
exports.rooms = async (req, res) => {
  const { filter, page = 1, limit = 20 } = req.query;
  const whereClause = {};

  if (filter === 'pending') {
    whereClause.status = 'pending';
  } else if (filter === 'mine') {
    // Admin sees all active chats, support sees only their own
    if (req.user.role === 'admin') {
      whereClause.status = 'active';
    } else {
      whereClause.assignedToId = req.user.id;
      whereClause.status = 'active';
    }
  } else if (filter === 'closed') {
    whereClause.status = 'closed';
  }

  const offset = (Math.max(1, +page) - 1) * +limit;
  const { count, rows } = await ChatRoom.findAndCountAll({
    where: whereClause,
    include: [
      { model: User, as: 'client', attributes: ['id', 'firstName', 'lastName', 'mobile', 'email'] },
      { model: GuestChatSession, as: 'guest', attributes: ['id', 'name', 'mobile', 'email'] },
      { model: User, as: 'assignedTo', attributes: ['id', 'firstName', 'lastName'] },
    ],
    order: filter === 'pending' ? [['createdAt', 'ASC'], ['id', 'ASC']] : [['updatedAt', 'DESC'], ['id', 'ASC']],
    limit: +limit,
    offset,
  });

  const result = await Promise.all(rows.map(async (r) => {
    const last = await ChatMessage.findOne({
      where: { room: r.clientId || `guest:${r.guestSessionId}` },
      order: [['createdAt', 'DESC']],
    });
    const o = attachId(r);
    if (o.guest) {
      const matched = await User.findOne({ where: { email: { [Op.iLike]: o.guest.email } }, attributes: ['id'] });
      o.guest.matchedClientId = matched?.id || null;
    }
    o.lastMessage = last?.body || '';
    o.lastAt = last?.createdAt || r.createdAt;
    return o;
  }));

  res.json({ rooms: result, total: count, page: +page, limit: +limit });
};

// #4: Accept chat
exports.accept = async (req, res) => {
  const room = await ChatRoom.findByPk(req.params.id);
  if (!room) return res.status(404).json({ error: 'چت یافت نشد' });
  if (room.assignedToId && room.assignedToId !== req.user.id && req.user.role !== 'admin')
    return res.status(409).json({ error: 'این چت قبلاً پذیرفته شده' });
  await room.update({ assignedToId: req.user.id, status: 'active' });
  logger.info({ roomId: room.id, agentId: req.user.id }, 'Chat accepted');
  await audit({ actorId: req.user.id, action: 'chat.accepted', entity: 'chat', entityId: room.id, ip: req.ip });
  const io = req.app.locals.io;
  if (io) {
    const key = room.clientId || `guest:${room.guestSessionId}`;
    io.to(key).emit('chat:room-status', { room: key, status: 'active' });
    io.to('staff').emit('dashboard:update', { type: 'chat' });
  }
  res.json({ ok: true, room: attachId(room) });
};

// #4: Transfer chat
exports.transfer = async (req, res) => {
  const { toUserId } = req.body;
  const room = await ChatRoom.findByPk(req.params.id);
  if (!room) return res.status(404).json({ error: 'چت یافت نشد' });
  const target = await User.findByPk(toUserId);
  if (!target || !['support', 'admin'].includes(target.role))
    return res.status(400).json({ error: 'کارشناس مقصد نامعتبر' });
  const prevAssignedToId = room.assignedToId;
  await room.update({ assignedToId: toUserId });
  logger.info({ roomId: room.id, from: req.user.id, to: toUserId }, 'Chat transferred');
  await audit({ actorId: req.user.id, action: 'chat.transferred', entity: 'chat', entityId: room.id, details: { to: toUserId, from: prevAssignedToId || null }, ip: req.ip });

  // Look up names once; reused for both notifications below.
  const client = room.clientId
    ? await User.findByPk(room.clientId, { attributes: ['firstName', 'lastName', 'mobile'] })
    : await GuestChatSession.findByPk(room.guestSessionId, { attributes: ['name', 'mobile'] });
  const clientName = client
    ? (client.name || [client.firstName, client.lastName].filter(Boolean).join(' ') || client.mobile)
    : '';
  const assignerName = [req.user.firstName, req.user.lastName].filter(Boolean).join(' ') || req.user.username || req.user.email || '';

  if (toUserId !== req.user.id) {
    await notify({
      userIds: [toUserId],
      type: 'assignment_chat',
      title: 'چت به شما واگذار شد',
      body: assignerName ? `${clientName} — از طرف ${assignerName}` : clientName,
      entityType: 'chat',
      entityId: room.id,
      link: '/dashboard?tab=chat',
    });
  }

  const io = req.app.locals.io;
  if (io) {
    const key = room.clientId || `guest:${room.guestSessionId}`;
    io.to(key).emit('chat:room-status', { room: key, status: room.status });
  }

  // SEC11 — courtesy ping to the prior owner so they know they no longer
  // own the conversation. Skip if there was no prior owner, if they're the
  // new owner, or if they're the one initiating the transfer.
  if (prevAssignedToId && prevAssignedToId !== toUserId && prevAssignedToId !== req.user.id) {
    await notify({
      userIds: [prevAssignedToId],
      type: 'assignment_chat_taken',
      title: 'چت از شما گرفته شد',
      body: assignerName ? `${clientName} — توسط ${assignerName}` : clientName,
      entityType: 'chat',
      entityId: room.id,
      link: '/dashboard?tab=chat',
    });
  }

  res.json({ ok: true, room: attachId(room) });
};

// #8: Close chat
exports.close = async (req, res) => {
  const room = await ChatRoom.findByPk(req.params.id);
  if (!room) return res.status(404).json({ error: 'چت یافت نشد' });
  await room.update({ status: 'closed' });
  await audit({ actorId: req.user.id, action: 'chat.closed', entity: 'chat', entityId: room.id, ip: req.ip });
  // System message
  const msg = await ChatMessage.create({
    room: room.clientId || `guest:${room.guestSessionId}`, senderId: req.user.id, senderRole: 'system',
    body: `چت توسط ${req.user.role === 'client' ? 'کاربر' : 'پشتیبانی'} بسته شد.`,
  });
  const io = req.app.locals.io;
  if (io) {
    const out = msg.toJSON(); out._id = out.id;
    const key = room.clientId || `guest:${room.guestSessionId}`;
    io.to(key).emit('message', out);
    io.to(key).emit('chat:closed', { room: key });
  }
  res.json({ ok: true });
};

// Support/admin: fetch the most recent (non-closed first) room for a client.
// Resolve a deep link directly, including pending/closed rooms beyond the first page.
exports.getRoom = async (req, res) => {
  try {
  const room = await ChatRoom.findByPk(req.params.id, { include: [
    { model: User, as: 'client', attributes: ['id', 'firstName', 'lastName', 'mobile', 'email'] },
    { model: User, as: 'assignedTo', attributes: ['id', 'firstName', 'lastName', 'username', 'email', 'role'] },
    { model: GuestChatSession, as: 'guest', attributes: ['id', 'name', 'mobile', 'email'] },
  ] });
  if (!room) return res.status(404).json({ error: 'گفتگو یافت نشد' });
  if (req.user.role === 'support' && room.status !== 'pending' && room.assignedToId !== req.user.id)
    return res.status(403).json({ error: 'دسترسی ندارید' });
  res.json({ ok: true, room: attachId(room) });
  } catch (error) { serverError(res, error); }
};

exports.byClient = async (req, res) => {
  const room = await ChatRoom.findOne({
    where: { clientId: req.params.clientId },
    include: [
      { model: User, as: 'client', attributes: ['id', 'firstName', 'lastName', 'mobile', 'email'] },
      { model: User, as: 'assignedTo', attributes: ['id', 'firstName', 'lastName', 'email', 'username', 'role'] },
    ],
    order: [
      [sequelize.literal(`CASE WHEN status = 'closed' THEN 1 ELSE 0 END`), 'ASC'],
      ['updatedAt', 'DESC'],
    ],
  });
  res.json({ ok: true, room: attachId(room) });
};

// Get or create room for a client (called when client starts chatting)
exports.getOrCreateRoom = async (req, res) => {
  let room = await ChatRoom.findOne({
    where: { clientId: req.user.id, status: { [Op.ne]: 'closed' } },
  });
  if (!room) {
    room = await ChatRoom.create({ clientId: req.user.id, status: 'pending' });
  }
  res.json({ room: attachId(room) });
};

// Support: list of support agents (for transfer dropdown)
exports.agents = async (req, res) => {
  const agents = await User.findAll({
    where: { role: { [Op.in]: ['support', 'admin'] } },
    attributes: ['id', 'firstName', 'lastName', 'email', 'username', 'role'],
  });
  res.json({ agents: agents.map((a) => { const o = a.toJSON(); o._id = o.id; return o; }) });
};
