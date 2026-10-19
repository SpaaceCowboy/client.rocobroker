const jwt = require('jsonwebtoken');
const { User, ChatMessage, ChatRoom } = require('../models');
const { currentSession } = require('../lib/sessions');
const { findGuestByToken } = require('../middleware/guestChatAuth');
const { notify, staffUserIds } = require('../lib/notify');
function attachChat(io) {
  const onlineStaff = new Map();
  const staffChatEnabled = false;

  function presencePayload() {
    return [...onlineStaff.values()].map(({ user, connections }) => ({
      id: user.id,
      _id: user.id,
      username: user.username,
      firstName: user.firstName,
      lastName: user.lastName,
      avatarUrl: user.avatarUrl,
      role: user.role,
      connections,
    }));
  }

  function broadcastAvailability() {
    io.to('guest-chat').emit('chat:availability', { onlineStaff: onlineStaff.size });
  }

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('No token'));
      if (token.startsWith('gch_')) {
        const guest = await findGuestByToken(token);
        if (!guest) return next(new Error('Invalid guest session'));
        socket.user = {
          id: guest.id,
          role: 'guest',
          name: guest.name,
          email: guest.email,
          mobile: guest.mobile,
          guestSession: guest,
        };
        return next();
      }
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findByPk(payload.sub);
      if (!user || !currentSession(payload, user)) return next(new Error('Invalid session'));
      if (payload.scope || user.mustVerifyLoginOtp || user.mustChangePassword) {
        return next(new Error('Onboarding required'));
      }
      socket.user = user;
      next();
    } catch (e) { next(new Error('Auth failed')); }
  });
  
  // s
  io.on('connection', (socket) => {
    const u = socket.user;
    if (u.role !== 'guest') socket.join('user:' + u.id);
    if (u.role === 'guest') {
      socket.join('guest-chat');
      socket.emit('chat:availability', { onlineStaff: onlineStaff.size });
    }
    if (u.role === 'support' || u.role === 'admin') {
      socket.join('staff');
      const current = onlineStaff.get(u.id);
      onlineStaff.set(u.id, { user: u, connections: (current?.connections || 0) + 1 });
      if (staffChatEnabled) io.to('staff').emit('staff-chat:presence', presencePayload());
      broadcastAvailability();
    }
    socket.on('join', (room) => {
      if (u.role === 'client' && room !== u.id) return;
      if (u.role === 'guest' && room !== `guest:${u.id}`) return;
      socket.join(room);
      socket.emit('joined', { room });
    });
    socket.on('message', async ({ room, body }, acknowledge) => {
      const deny = (message) => {
        socket.emit('chat:denied', { room, message });
        if (typeof acknowledge === 'function') acknowledge({ ok: false, error: message });
      };
      if (!body?.trim()) return deny('پیام خالی است');
      if (body.trim().length > 4000) return deny('پیام بیش از حد طولانی است');
      if (u.role === 'client' && room !== u.id) return deny('دسترسی ندارید');
      if (u.role === 'guest' && room !== `guest:${u.id}`) return deny('دسترسی ندارید');
      if (u.role === 'guest') {
        const now = Date.now();
        const recent = (socket.data.guestMessageTimes || []).filter((time) => now - time < 60_000);
        if (recent.length >= 8 || (recent.length && now - recent[recent.length - 1] < 750)) {
          return deny('پیام‌ها را با فاصله بیشتری ارسال کنید');
        }
        const guestRoom = await ChatRoom.findOne({ where: { guestSessionId: u.id } });
        if (!guestRoom || guestRoom.status === 'closed') {
          socket.emit('chat:closed', { room });
          return deny('این گفتگو بسته شده است');
        }
        socket.data.guestMessageTimes = [...recent, now];
      }
      // Support must accept the chat before replying. Admin bypasses.
      if (u.role === 'support') {
        const cr = await ChatRoom.findOne({
          where: room.startsWith('guest:') ? { guestSessionId: room.slice(6) } : { clientId: room },
        });
        if (!cr || cr.assignedToId !== u.id) {
          return deny(cr?.assignedToId
            ? 'این چت به کارشناس دیگری اختصاص یافته'
            : 'ابتدا چت را پذیرش کنید');
        }
      }
      const msg = await ChatMessage.create({
        room,
        senderId: u.role === 'guest' ? null : u.id,
        senderRole: u.role === 'guest' ? 'client' : u.role,
        body: body.trim(),
      });
      const out = msg.toJSON(); out._id = out.id;
      out.senderAvatar = u.avatarUrl || null;
      out.senderName = u.name || [u.firstName, u.lastName].filter(Boolean).join(' ');
      io.to(room).emit('message', out);
      if (typeof acknowledge === 'function') acknowledge({ ok: true, messageId: msg.id });
      const activeRoom = await ChatRoom.findOne({
        where: room.startsWith('guest:') ? { guestSessionId: room.slice(6) } : { clientId: room },
        order: [['createdAt', 'DESC']],
      });
      if (activeRoom) await activeRoom.update({ updatedAt: new Date() });
      if (u.role === 'client' || u.role === 'guest') {
        io.to('staff').emit('dashboard:update', {
          type: 'chat',
          guest: u.role === 'guest',
          roomId: activeRoom?.id || null,
          guestName: u.role === 'guest' ? u.name : null,
        });
      }
      // Auto-create chat room if client sends first message
      if (u.role === 'client') {
        const { Op } = require('sequelize');
        const existing = await ChatRoom.findOne({ where: { clientId: u.id, status: { [Op.ne]: 'closed' } } });
        if (!existing) await ChatRoom.create({ clientId: u.id, status: 'pending' });
      }
      try {
        const senderName = u.name || [u.firstName, u.lastName].filter(Boolean).join(' ') || 'کاربر';
        const preview = body.trim().slice(0, 80);
        if (u.role === 'client' || u.role === 'guest') {
          const chatRoom = await ChatRoom.findOne({
            where: u.role === 'guest' ? { guestSessionId: u.id } : { clientId: u.id },
            order: [['createdAt', 'DESC']],
          });
          if (chatRoom?.status === 'active' && chatRoom.assignedToId) {
            await notify({
              userIds: [chatRoom.assignedToId],
              type: 'chat',
              title: 'پیام جدید از ' + senderName,
              body: preview,
              entityType: 'chat_room',
              entityId: chatRoom.id,
              link: '/dashboard?tab=chat',
            });
          } else {
            await notify({
              userIds: await staffUserIds(),
              type: 'chat',
              title: 'چت جدید از ' + senderName,
              body: preview,
              entityType: 'chat_room',
              entityId: chatRoom?.id || u.id,
              link: '/dashboard?tab=chat',
            });
          }
        } else {
          // Support/admin replied — notify the client. `room` is the client's user id.
          if (!room.startsWith('guest:')) {
            await notify({
              userIds: [room],
              type: 'chat',
              title: 'پاسخ پشتیبانی',
              body: preview,
              entityType: 'chat_room',
              entityId: room,
              link: '/chat',
            });
          }
        }
      } catch (e) { /* never break the socket flow on notify failure */ }
    });
    socket.on('chat:typing', async ({ room, typing }) => {
      if (!room) return;
      if (u.role === 'client' && room !== u.id) return;
      if (u.role === 'guest' && room !== `guest:${u.id}`) return;
      if (['support', 'admin'].includes(u.role)) {
        const chatRoom = await ChatRoom.findOne({
          where: room.startsWith('guest:') ? { guestSessionId: room.slice(6) } : { clientId: room },
        });
        if (!chatRoom || (u.role === 'support' && chatRoom.assignedToId !== u.id)) return;
      }
      socket.to(room).emit('chat:typing', {
        room,
        typing: Boolean(typing),
        senderRole: u.role === 'guest' ? 'client' : u.role,
        senderName: u.name || [u.firstName, u.lastName].filter(Boolean).join(' ') || 'کاربر',
      });
    });
    socket.on('ticket:join', (ticketId) => { if (ticketId) socket.join('ticket:' + ticketId); });
    socket.on('ticket:leave', (ticketId) => { if (ticketId) socket.leave('ticket:' + ticketId); });
    socket.on('staff-chat:join', (roomId) => {
      if (!staffChatEnabled || !['support', 'admin'].includes(u.role) || !roomId) return;
      socket.join('staff-chat:' + roomId);
      socket.emit('staff-chat:presence', presencePayload());
    });
    socket.on('staff-chat:leave', (roomId) => {
      if (!staffChatEnabled || !['support', 'admin'].includes(u.role) || !roomId) return;
      socket.leave('staff-chat:' + roomId);
    });
    socket.on('staff-chat:typing', ({ roomId, typing }) => {
      if (!staffChatEnabled || !['support', 'admin'].includes(u.role) || !roomId) return;
      socket.to('staff-chat:' + roomId).emit('staff-chat:typing', {
        roomId,
        user: {
          id: u.id,
          _id: u.id,
          username: u.username,
          firstName: u.firstName,
          lastName: u.lastName,
          role: u.role,
        },
        typing: Boolean(typing),
      });
    });
    socket.on('disconnect', () => {
      if (!['support', 'admin'].includes(u.role)) return;
      const current = onlineStaff.get(u.id);
      if (!current || current.connections <= 1) onlineStaff.delete(u.id);
      else onlineStaff.set(u.id, { ...current, connections: current.connections - 1 });
      if (staffChatEnabled) io.to('staff').emit('staff-chat:presence', presencePayload());
      broadcastAvailability();
    });
  });
}
module.exports = { attachChat };
