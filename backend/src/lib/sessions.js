const jwt = require('jsonwebtoken');
const { literal } = require('sequelize');

function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role, ver: user.sessionVersion }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES || '7d',
  });
}
function currentSession(payload, user) {
  // Existing JWTs remain usable until that user's first credential change.
  return payload.role === user.role && Number.isInteger(payload.ver ?? 0) && (payload.ver ?? 0) === user.sessionVersion;
}
async function changeCredentials(user, patch, transaction) {
  await user.update({ ...patch, sessionVersion: literal('session_version + 1') }, { transaction });
  await user.reload({ transaction });
}
function disconnectSessions(io, userId, reason) {
  if (!io) return;
  io.to('user:' + userId).emit('auth:invalidate', { reason });
  io.in('user:' + userId).disconnectSockets(true);
}
module.exports = { signToken, currentSession, changeCredentials, disconnectSessions };
