const fs = require('fs');
const path = require('path');
const { ChatRoom, ChatMessage } = require('../models');
const { chatUploadDir } = require('../middleware/chatUpload');

function keyForRoom(room) {
  return room.clientId || `guest:${room.guestSessionId}`;
}

function messagePayload(message, sender) {
  const out = message.toJSON();
  out._id = out.id;
  out.senderAvatar = sender?.avatarUrl || null;
  out.senderName = sender?.name || [sender?.firstName, sender?.lastName].filter(Boolean).join(' ');
  return out;
}

async function discard(file) {
  if (!file?.path) return;
  await fs.promises.unlink(file.path).catch(() => {});
}

async function createAttachmentMessage({ room, senderRole, senderId, sender, file, io }) {
  const key = keyForRoom(room);
  const message = await ChatMessage.create({
    room: key,
    senderRole,
    senderId,
    body: 'پیوست ارسال شد.',
    attachment: file.filename,
    attachmentName: path.basename(file.originalname).slice(0, 255),
    attachmentMime: file.mimetype,
    attachmentSize: file.size,
  });
  await room.update({ updatedAt: new Date() });
  const payload = messagePayload(message, sender);
  io?.to(key).emit('message', payload);
  return payload;
}

exports.guestUpload = async (req, res) => {
  const room = await ChatRoom.findOne({ where: { id: req.params.roomId, guestSessionId: req.guest.id } });
  if (!room || room.status === 'closed') {
    await discard(req.file);
    return res.status(room ? 409 : 404).json({ error: room ? 'این گفتگو بسته شده است' : 'گفتگو یافت نشد' });
  }
  if (!req.file) return res.status(400).json({ error: 'فایل الزامی است' });
  const payload = await createAttachmentMessage({
    room,
    senderRole: 'client',
    senderId: null,
    sender: req.guest,
    file: req.file,
    io: req.app.locals.io,
  });
  req.app.locals.io?.to('staff').emit('dashboard:update', {
    type: 'chat', guest: true, roomId: room.id, guestName: req.guest.name,
  });
  res.status(201).json({ ok: true, message: payload });
};

exports.staffUpload = async (req, res) => {
  const room = await ChatRoom.findByPk(req.params.roomId);
  if (!room || room.status === 'closed') {
    await discard(req.file);
    return res.status(room ? 409 : 404).json({ error: room ? 'این گفتگو بسته شده است' : 'گفتگو یافت نشد' });
  }
  if (req.user.role === 'support' && room.assignedToId !== req.user.id) {
    await discard(req.file);
    return res.status(403).json({ error: 'این گفتگو به شما واگذار نشده است' });
  }
  if (!req.file) return res.status(400).json({ error: 'فایل الزامی است' });
  const payload = await createAttachmentMessage({
    room,
    senderRole: req.user.role,
    senderId: req.user.id,
    sender: req.user,
    file: req.file,
    io: req.app.locals.io,
  });
  res.status(201).json({ ok: true, message: payload });
};

function sendAttachment(message, res) {
  if (!message?.attachment) return res.status(404).json({ error: 'پیوست یافت نشد یا منقضی شده است' });
  const filename = path.basename(message.attachment);
  const fullPath = path.join(chatUploadDir, filename);
  if (!fs.existsSync(fullPath)) return res.status(404).json({ error: 'فایل منقضی شده است' });
  res.setHeader('Content-Type', message.attachmentMime || 'application/octet-stream');
  res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(message.attachmentName || 'attachment')}`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.sendFile(fullPath);
}

exports.guestDownload = async (req, res) => {
  const message = await ChatMessage.findByPk(req.params.messageId);
  if (!message || message.room !== `guest:${req.guest.id}`) return res.status(404).json({ error: 'پیوست یافت نشد' });
  return sendAttachment(message, res);
};

exports.staffDownload = async (req, res) => {
  const message = await ChatMessage.findByPk(req.params.messageId);
  if (!message) return res.status(404).json({ error: 'پیوست یافت نشد' });
  const room = await ChatRoom.findOne({
    where: message.room.startsWith('guest:')
      ? { guestSessionId: message.room.slice(6) }
      : { clientId: message.room },
  });
  if (!room) return res.status(404).json({ error: 'گفتگو یافت نشد' });
  if (req.user.role === 'support' && room.status !== 'pending' && room.assignedToId !== req.user.id) {
    return res.status(403).json({ error: 'دسترسی ندارید' });
  }
  return sendAttachment(message, res);
};
