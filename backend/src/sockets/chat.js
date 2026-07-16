const jwt = require('jsonwebtoken');
const { User, ChatMessage, ChatRoom } = require('../models');
const { notify, staffUserIds } = require('../lib/notify');
function attachChat(io) {
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('No token'));
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findByPk(payload.sub);
      if (!user) return next(new Error('Invalid user'));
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
    socket.join('user:' + u.id);
    if (u.role === 'support' || u.role === 'admin') socket.join('staff');
    socket.on('join', (room) => {
      if (u.role === 'client' && room !== u.id) return;
      socket.join(room);
      socket.emit('joined', { room });
    });
    socket.on('message', async ({ room, body }) => {
      if (!body?.trim()) return;
      if (u.role === 'client' && room !== u.id) return;
      // Support must accept the chat before replying. Admin bypasses.
      if (u.role === 'support') {
        const cr = await ChatRoom.findOne({ where: { clientId: room } });
        if (!cr || cr.assignedToId !== u.id) {
          socket.emit('chat:denied', {
            room,
            message: cr?.assignedToId
              ? 'این چت به کارشناس دیگری اختصاص یافته'
              : 'ابتدا چت را پذیرش کنید',
          });
          return;
        }
      }
      const msg = await ChatMessage.create({ room, senderId: u.id, senderRole: u.role, body: body.trim() });
      const out = msg.toJSON(); out._id = out.id;
      out.senderAvatar = u.avatarUrl || null;
      out.senderName = [u.firstName, u.lastName].filter(Boolean).join(' ');
      io.to(room).emit('message', out);
      // Auto-create chat room if client sends first message
      if (u.role === 'client') {
        const { Op } = require('sequelize');
        const existing = await ChatRoom.findOne({ where: { clientId: u.id, status: { [Op.ne]: 'closed' } } });
        if (!existing) await ChatRoom.create({ clientId: u.id, status: 'pending' });
      }
      try {
        const senderName = [u.firstName, u.lastName].filter(Boolean).join(' ') || 'کاربر';
        const preview = body.trim().slice(0, 80);
        if (u.role === 'client') {
          const chatRoom = await ChatRoom.findOne({ where: { clientId: u.id } });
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
      } catch (e) { /* never break the socket flow on notify failure */ }
    });
    socket.on('ticket:join', (ticketId) => { if (ticketId) socket.join('ticket:' + ticketId); });
    socket.on('ticket:leave', (ticketId) => { if (ticketId) socket.leave('ticket:' + ticketId); });
  });
}
module.exports = { attachChat };
