const { Op } = require('sequelize');
const {
  StaffChatRoom,
  StaffChatMessage,
  StaffChatRead,
  User,
  Ticket,
  Task,
  ClientAccount,
} = require('../models');
const logger = require('../logger');
const { notify } = require('../lib/notify');

const SENDER_ATTRIBUTES = ['id', 'firstName', 'lastName', 'username', 'avatarUrl', 'role'];
const MESSAGE_INCLUDES = [
  { model: User, as: 'sender', attributes: SENDER_ATTRIBUTES },
  {
    model: StaffChatMessage,
    as: 'replyTo',
    attributes: ['id', 'body', 'senderId'],
    include: [{ model: User, as: 'sender', attributes: SENDER_ATTRIBUTES }],
  },
];

function attachId(value) {
  if (!value) return value;
  const out = value.toJSON ? value.toJSON() : value;
  out._id = out.id;
  if (out.sender) out.sender._id = out.sender.id;
  return out;
}

async function findRoom(roomId) {
  return StaffChatRoom.findByPk(roomId);
}

async function buildContextSnapshot(type, id) {
  if (!type && !id) return null;
  if (!['customer', 'ticket', 'task', 'account_request'].includes(type) || !id) {
    throw Object.assign(new Error('رکورد اشتراکی نامعتبر است'), { status: 400 });
  }
  if (type === 'customer') {
    const user = await User.findOne({
      where: { id, role: 'client' },
      attributes: ['id', 'firstName', 'lastName', 'email', 'mobile', 'externalClientId', 'kycStatus'],
    });
    if (!user) throw Object.assign(new Error('مشتری یافت نشد'), { status: 404 });
    return { type, id: user.id, snapshot: user.toJSON() };
  }
  if (type === 'ticket') {
    const ticket = await Ticket.findByPk(id, {
      attributes: ['id', 'subject', 'status', 'clientId'],
      include: [{ model: User, as: 'client', attributes: ['id', 'firstName', 'lastName', 'email'] }],
    });
    if (!ticket) throw Object.assign(new Error('تیکت یافت نشد'), { status: 404 });
    return { type, id: ticket.id, snapshot: ticket.toJSON() };
  }
  if (type === 'task') {
    const task = await Task.findByPk(id, {
      attributes: ['id', 'title', 'status', 'category', 'customerId'],
      include: [{ model: User, as: 'customer', attributes: ['id', 'firstName', 'lastName', 'email'] }],
    });
    if (!task) throw Object.assign(new Error('یادداشت داخلی یافت نشد'), { status: 404 });
    return { type, id: task.id, snapshot: task.toJSON() };
  }
  const account = await ClientAccount.findByPk(id, {
    attributes: ['id', 'accountType', 'status', 'source', 'requestTicketId', 'userId'],
    include: [{ model: User, as: 'user', attributes: ['id', 'firstName', 'lastName', 'email'] }],
  });
  if (!account || account.source !== 'portal_request') {
    throw Object.assign(new Error('درخواست حساب یافت نشد'), { status: 404 });
  }
  return { type, id: account.id, snapshot: account.toJSON() };
}

async function notifyMentions({ body, sender, room, messageId }) {
  const usernames = [...new Set(
    [...body.matchAll(/@([؀-ۿ‌‏a-zA-Z0-9._-]{3,30})/g)].map((match) => match[1].toLowerCase()),
  )];
  if (!usernames.length) return;
  const mentioned = await User.findAll({
    where: {
      role: { [Op.in]: ['support', 'admin'] },
      [Op.or]: usernames.map((username) => ({ username: { [Op.iLike]: username } })),
      id: { [Op.ne]: sender.id },
    },
    attributes: ['id'],
  });
  await notify({
    userIds: mentioned.map((user) => user.id),
    type: 'staff_chat_mention',
    title: `نام شما در ${room.name} ذکر شد`,
    body: body.slice(0, 120),
    entityType: 'staff_chat_message',
    entityId: messageId,
    link: `/dashboard?tab=staff_chat&roomId=${room.id}`,
  });
}

exports.rooms = async (req, res) => {
  const rooms = await StaffChatRoom.findAll({ order: [['name', 'ASC']] });
  const result = await Promise.all(rooms.map(async (room) => {
    const read = await StaffChatRead.findOne({ where: { roomId: room.id, userId: req.user.id } });
    const unread = await StaffChatMessage.count({
      where: {
        roomId: room.id,
        senderId: { [Op.ne]: req.user.id },
        ...(read ? { createdAt: { [Op.gt]: read.lastReadAt } } : {}),
      },
    });
    const lastMessage = await StaffChatMessage.findOne({
      where: { roomId: room.id },
      include: MESSAGE_INCLUDES,
      order: [['createdAt', 'DESC']],
    });
    return {
      ...attachId(room),
      unread,
      lastMessage: attachId(lastMessage),
    };
  }));
  res.json({ ok: true, rooms: result });
};

exports.messages = async (req, res) => {
  const room = await findRoom(req.params.roomId);
  if (!room) return res.status(404).json({ error: 'اتاق گفتگو یافت نشد' });

  const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 200);
  const where = { roomId: room.id };
  if (req.query.before) {
    const before = new Date(String(req.query.before));
    if (Number.isNaN(before.getTime())) return res.status(400).json({ error: 'زمان صفحه‌بندی نامعتبر است' });
    where.createdAt = { [Op.lt]: before };
  }

  const rows = await StaffChatMessage.findAll({
    where,
    include: MESSAGE_INCLUDES,
    order: [['createdAt', 'DESC']],
    limit,
  });
  res.json({
    ok: true,
    room: attachId(room),
    messages: rows.reverse().map(attachId),
    hasMore: rows.length === limit,
  });
};

exports.send = async (req, res) => {
  const room = await findRoom(req.params.roomId);
  if (!room) return res.status(404).json({ error: 'اتاق گفتگو یافت نشد' });
  const body = String(req.body.body || '').trim();
  if (!body && !req.body.contextType) return res.status(400).json({ error: 'متن پیام یا رکورد اشتراکی الزامی است' });
  if (body.length > 4000) return res.status(400).json({ error: 'پیام نمی‌تواند بیشتر از ۴۰۰۰ نویسه باشد' });

  let replyTo = null;
  if (req.body.replyToId) {
    replyTo = await StaffChatMessage.findOne({ where: { id: req.body.replyToId, roomId: room.id } });
    if (!replyTo) return res.status(400).json({ error: 'پیام پاسخ‌داده‌شده در این اتاق یافت نشد' });
  }
  let context = null;
  try {
    context = await buildContextSnapshot(req.body.contextType, req.body.contextId);
  } catch (error) {
    return res.status(error.status || 400).json({ error: error.message });
  }
  const message = await StaffChatMessage.create({
    roomId: room.id,
    senderId: req.user.id,
    body: body || 'رکوردی برای بررسی به اشتراک گذاشته شد.',
    replyToId: replyTo?.id || null,
    contextType: context?.type || null,
    contextId: context?.id || null,
    contextSnapshot: context?.snapshot || null,
  });
  await room.update({ updatedAt: new Date() });
  const fresh = await StaffChatMessage.findByPk(message.id, {
    include: MESSAGE_INCLUDES,
  });
  const payload = attachId(fresh);
  await notifyMentions({ body, sender: req.user, room, messageId: message.id });
  const io = req.app.locals.io;
  if (io) {
    io.to(`staff-chat:${room.id}`).emit('staff-chat:message', payload);
    io.to('staff').emit('staff-chat:unread', { roomId: room.id, senderId: req.user.id });
  }
  res.status(201).json({ ok: true, message: payload });
};

exports.search = async (req, res) => {
  const room = await findRoom(req.params.roomId);
  if (!room) return res.status(404).json({ error: 'اتاق گفتگو یافت نشد' });
  const query = String(req.query.q || '').trim();
  if (query.length < 2) return res.status(400).json({ error: 'عبارت جستجو باید حداقل ۲ نویسه باشد' });
  const messages = await StaffChatMessage.findAll({
    where: { roomId: room.id, body: { [Op.iLike]: `%${query.slice(0, 100)}%` } },
    include: MESSAGE_INCLUDES,
    order: [['createdAt', 'DESC']],
    limit: 50,
  });
  res.json({ ok: true, messages: messages.map(attachId) });
};

exports.edit = async (req, res) => {
  const message = await StaffChatMessage.findOne({
    where: { id: req.params.messageId, roomId: req.params.roomId },
  });
  if (!message) return res.status(404).json({ error: 'پیام یافت نشد' });
  if (message.senderId !== req.user.id) return res.status(403).json({ error: 'فقط فرستنده می‌تواند پیام را ویرایش کند' });
  const body = String(req.body.body || '').trim();
  if (!body) return res.status(400).json({ error: 'متن پیام نمی‌تواند خالی باشد' });
  if (body.length > 4000) return res.status(400).json({ error: 'پیام نمی‌تواند بیشتر از ۴۰۰۰ نویسه باشد' });
  await message.update({ body, editedAt: new Date() });
  const fresh = await StaffChatMessage.findByPk(message.id, { include: MESSAGE_INCLUDES });
  const payload = attachId(fresh);
  const io = req.app.locals.io;
  if (io) io.to(`staff-chat:${message.roomId}`).emit('staff-chat:message-edited', payload);
  res.json({ ok: true, message: payload });
};

exports.markRead = async (req, res) => {
  const room = await findRoom(req.params.roomId);
  if (!room) return res.status(404).json({ error: 'اتاق گفتگو یافت نشد' });
  const now = new Date();
  await StaffChatRead.upsert({ roomId: room.id, userId: req.user.id, lastReadAt: now });
  res.json({ ok: true, lastReadAt: now });
};

exports.unreadCount = async (req, res) => {
  try {
    const rooms = await StaffChatRoom.findAll({ attributes: ['id'] });
    let count = 0;
    for (const room of rooms) {
      const read = await StaffChatRead.findOne({ where: { roomId: room.id, userId: req.user.id } });
      count += await StaffChatMessage.count({
        where: {
          roomId: room.id,
          senderId: { [Op.ne]: req.user.id },
          ...(read ? { createdAt: { [Op.gt]: read.lastReadAt } } : {}),
        },
      });
    }
    res.json({ ok: true, count });
  } catch (error) {
    logger.error(error, 'Staff chat unread count failed');
    res.status(500).json({ error: 'خطا در دریافت پیام‌های خوانده‌نشده' });
  }
};
