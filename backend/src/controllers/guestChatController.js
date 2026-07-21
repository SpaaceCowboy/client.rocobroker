const crypto = require('crypto');
const { Op } = require('sequelize');
const { GuestChatSession, ChatRoom, ChatMessage } = require('../models');
const { hashToken } = require('../middleware/guestChatAuth');
const { notify, staffUserIds } = require('../lib/notify');

const SESSION_HOURS = Math.min(Math.max(Number(process.env.GUEST_CHAT_SESSION_HOURS) || 24, 1), 168);

function roomKey(guest) {
  return `guest:${guest.id}`;
}

function roomJson(room) {
  const out = room.toJSON ? room.toJSON() : room;
  out._id = out.id;
  out.conversationKey = out.clientId || (out.guestSessionId ? `guest:${out.guestSessionId}` : null);
  return out;
}

function cleanText(value, max) {
  return String(value || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function normalizeIranianMobile(value) {
  let digits = String(value || '').replace(/\D/g, '');
  if (digits.startsWith('0098')) digits = digits.slice(4);
  else if (digits.startsWith('98')) digits = digits.slice(2);
  if (digits.startsWith('0')) digits = digits.slice(1);
  return /^9\d{9}$/.test(digits) ? `+98 ${digits}` : null;
}

exports.start = async (req, res) => {
  const name = cleanText(req.body.name, 120);
  const email = cleanText(req.body.email, 254).toLowerCase();
  const mobile = normalizeIranianMobile(req.body.mobile);
  const website = String(req.body.website || '').trim();
  const startedAt = Number(req.body.startedAt);
  const elapsed = Date.now() - startedAt;

  if (website) return res.status(400).json({ error: 'درخواست نامعتبر است' });
  if (!Number.isFinite(startedAt) || elapsed < 2000 || elapsed > 60 * 60 * 1000) {
    return res.status(400).json({ error: 'لطفاً فرم گفتگو را دوباره باز کنید' });
  }
  if (name.length < 2) return res.status(400).json({ error: 'نام و نام خانوادگی را وارد کنید' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'ایمیل معتبر وارد کنید' });
  if (!mobile) return res.status(400).json({ error: 'شماره موبایل ایران را به‌صورت ۹XXXXXXXXX وارد کنید' });

  const rawToken = `gch_${crypto.randomBytes(32).toString('base64url')}`;
  const guest = await GuestChatSession.create({
    name,
    email,
    mobile,
    tokenHash: hashToken(rawToken),
    expiresAt: new Date(Date.now() + SESSION_HOURS * 60 * 60 * 1000),
    lastSeenAt: new Date(),
  });
  const room = await ChatRoom.create({ guestSessionId: guest.id, status: 'pending' });
  const queueAhead = await ChatRoom.count({
    where: { status: 'pending', createdAt: { [Op.lt]: room.createdAt } },
  });
  const io = req.app.locals.io;
  await notify({
    userIds: await staffUserIds(),
    type: 'guest_chat',
    title: 'مهمان جدید در صف چت',
    body: `${guest.name} · ${guest.mobile}`,
    entityType: 'chat_room',
    entityId: room.id,
    link: '/dashboard?tab=chat',
  });
  if (io) io.to('staff').emit('dashboard:update', {
    type: 'chat', guest: true, roomId: room.id, guestName: guest.name,
  });
  res.status(201).json({
    ok: true,
    token: rawToken,
    expiresAt: guest.expiresAt,
    guest: { name: guest.name, email: guest.email, mobile: guest.mobile },
    room: roomJson(room),
    queueAhead,
  });
};

exports.session = async (req, res) => {
  const room = await ChatRoom.findOne({
    where: { guestSessionId: req.guest.id },
    order: [['createdAt', 'DESC']],
  });
  const queueAhead = room?.status === 'pending'
    ? await ChatRoom.count({ where: { status: 'pending', createdAt: { [Op.lt]: room.createdAt } } })
    : 0;
  res.json({
    ok: true,
    guest: { name: req.guest.name, email: req.guest.email, mobile: req.guest.mobile },
    room: room ? roomJson(room) : null,
    queueAhead,
  });
};

exports.close = async (req, res) => {
  const room = await ChatRoom.findOne({ where: { id: req.params.roomId, guestSessionId: req.guest.id } });
  if (!room) return res.status(404).json({ error: 'گفتگو یافت نشد' });
  if (room.status !== 'closed') {
    await room.update({ status: 'closed' });
    const key = roomKey(req.guest);
    const message = await ChatMessage.create({
      room: key,
      senderRole: 'system',
      body: 'گفتگو توسط مهمان پایان یافت.',
    });
    const payload = { ...message.toJSON(), _id: message.id };
    const io = req.app.locals.io;
    if (io) {
      io.to(key).emit('message', payload);
      io.to(key).emit('chat:closed', { room: key });
      io.to('staff').emit('dashboard:update', { type: 'chat' });
    }
  }
  res.json({ ok: true });
};

exports.history = async (req, res) => {
  const room = await ChatRoom.findOne({ where: { id: req.params.roomId, guestSessionId: req.guest.id } });
  if (!room) return res.status(404).json({ error: 'گفتگو یافت نشد' });
  const messages = await ChatMessage.findAll({
    where: { room: roomKey(req.guest) },
    order: [['createdAt', 'ASC']],
    limit: 500,
  });
  res.json({
    ok: true,
    room: roomJson(room),
    messages: messages.map((message) => ({ ...message.toJSON(), _id: message.id })),
  });
};
