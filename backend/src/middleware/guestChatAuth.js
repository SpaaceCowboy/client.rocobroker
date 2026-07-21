const crypto = require('crypto');
const { GuestChatSession } = require('../models');

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

async function findGuestByToken(token) {
  if (!token?.startsWith('gch_')) return null;
  const guest = await GuestChatSession.findOne({ where: { tokenHash: hashToken(token) } });
  if (!guest || guest.expiresAt <= new Date()) return null;
  return guest;
}

async function guestChatAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    const guest = await findGuestByToken(token);
    if (!guest) return res.status(401).json({ error: 'جلسه گفتگوی مهمان نامعتبر یا منقضی شده است' });
    req.guest = guest;
    req.guestToken = token;
    await guest.update({ lastSeenAt: new Date() });
    next();
  } catch (_) {
    return res.status(401).json({ error: 'جلسه گفتگوی مهمان نامعتبر است' });
  }
}

module.exports = { guestChatAuth, findGuestByToken, hashToken };
