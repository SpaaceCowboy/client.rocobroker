const fs = require('fs');
const path = require('path');
const { Op } = require('sequelize');
const { GuestChatSession, ChatRoom, ChatMessage } = require('../models');
const { chatUploadDir } = require('../middleware/chatUpload');
const logger = require('../logger');

const DAY = 24 * 60 * 60 * 1000;
const conversationDays = Math.max(Number(process.env.GUEST_CHAT_RETENTION_DAYS) || 180, 1);
const attachmentDays = Math.max(Number(process.env.GUEST_CHAT_ATTACHMENT_RETENTION_DAYS) || 30, 1);
const abandonedDays = Math.max(Number(process.env.GUEST_CHAT_ABANDONED_DAYS) || 7, 1);

async function deleteAttachment(message) {
  if (!message.attachment) return;
  const filePath = path.join(chatUploadDir, path.basename(message.attachment));
  await fs.promises.unlink(filePath).catch((error) => {
    if (error.code !== 'ENOENT') logger.warn({ error, messageId: message.id }, 'Guest chat attachment cleanup failed');
  });
  await message.update({ attachment: null, attachmentName: null, attachmentMime: null, attachmentSize: null });
}

async function messagesForRooms(rooms, attachmentOnly = false) {
  const keys = rooms.map((room) => `guest:${room.guestSessionId}`);
  if (!keys.length) return [];
  return ChatMessage.findAll({
    where: { room: { [Op.in]: keys }, ...(attachmentOnly ? { attachment: { [Op.ne]: null } } : {}) },
  });
}

async function runGuestChatRetention() {
  const now = Date.now();

  const expiredSessions = await GuestChatSession.findAll({ where: { expiresAt: { [Op.lt]: new Date(now) } }, attributes: ['id'] });
  if (expiredSessions.length) {
    await ChatRoom.update(
      { status: 'closed' },
      { where: { guestSessionId: { [Op.in]: expiredSessions.map((session) => session.id) }, status: { [Op.ne]: 'closed' } } },
    );
  }

  const attachmentRooms = await ChatRoom.findAll({
    where: {
      guestSessionId: { [Op.ne]: null },
      status: 'closed',
      updatedAt: { [Op.lt]: new Date(now - attachmentDays * DAY) },
    },
    attributes: ['id', 'guestSessionId'],
  });
  const oldAttachments = await messagesForRooms(attachmentRooms, true);
  for (const message of oldAttachments) await deleteAttachment(message);

  const expiredRooms = await ChatRoom.findAll({
    where: {
      guestSessionId: { [Op.ne]: null },
      status: 'closed',
      updatedAt: { [Op.lt]: new Date(now - conversationDays * DAY) },
    },
    attributes: ['id', 'guestSessionId'],
  });
  const expiredMessages = await messagesForRooms(expiredRooms);
  for (const message of expiredMessages) await deleteAttachment(message);
  if (expiredMessages.length) await ChatMessage.destroy({ where: { id: { [Op.in]: expiredMessages.map((message) => message.id) } } });
  if (expiredRooms.length) {
    const sessionIds = expiredRooms.map((room) => room.guestSessionId);
    await ChatRoom.destroy({ where: { id: { [Op.in]: expiredRooms.map((room) => room.id) } } });
    await GuestChatSession.destroy({ where: { id: { [Op.in]: sessionIds } } });
  }

  const abandonedRooms = await ChatRoom.findAll({
    where: {
      guestSessionId: { [Op.ne]: null },
      createdAt: { [Op.lt]: new Date(now - abandonedDays * DAY) },
    },
    attributes: ['id', 'guestSessionId'],
  });
  for (const room of abandonedRooms) {
    const messageCount = await ChatMessage.count({ where: { room: `guest:${room.guestSessionId}` } });
    if (messageCount === 0) {
      await room.destroy();
      await GuestChatSession.destroy({ where: { id: room.guestSessionId } });
    }
  }

  logger.info({
    expiredConversations: expiredRooms.length,
    expiredAttachments: oldAttachments.length,
  }, 'Guest chat retention completed');
}

module.exports = { runGuestChatRetention };
