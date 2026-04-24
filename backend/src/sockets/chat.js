const jwt = require('jsonwebtoken');
const { User, ChatMessage, ChatRoom } = require('../models');
function attachChat(io) {
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('No token'));
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findByPk(payload.sub);
      if (!user) return next(new Error('Invalid user'));
      socket.user = user;
      next();
    } catch (e) { next(new Error('Auth failed')); }
  });
  io.on('connection', (socket) => {
    const u = socket.user;
    socket.on('join', (room) => {
      if (u.role === 'client' && room !== u.id) return;
      socket.join(room);
      socket.emit('joined', { room });
    });
    socket.on('message', async ({ room, body }) => {
      if (!body?.trim()) return;
      if (u.role === 'client' && room !== u.id) return;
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
    });
    socket.on('ticket:join', (ticketId) => { if (ticketId) socket.join('ticket:' + ticketId); });
    socket.on('ticket:leave', (ticketId) => { if (ticketId) socket.leave('ticket:' + ticketId); });
  });
}
module.exports = { attachChat };
