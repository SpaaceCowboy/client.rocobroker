const { Ticket, TicketReply, User } = require('../models');
const logger = require('../logger');
const { audit } = require('../lib/audit');
const {uploadFile} = require('../lib/storage');

function attachId(t) {
  if (!t) return t;
  const o = t.toJSON ? t.toJSON() : t;
  o._id = o.id;
  if (o.client) o.client._id = o.client.id;
  if (o.assignedTo) o.assignedTo._id = o.assignedTo.id;
  if (Array.isArray(o.replies)) o.replies.forEach((r) => (r._id = r.id));
  return o;
}

const includes = [
  { model: User, as: 'client' },
  { model: User, as: 'assignedTo', attributes: ['id', 'firstName', 'lastName', 'email'] },
  { model: TicketReply, as: 'replies', separate: true, order: [['createdAt', 'ASC']] },
];

function stripInternalReplies(ticket) {
  if (!ticket || !Array.isArray(ticket.replies)) return ticket;
  ticket.replies = ticket.replies.filter((r) => !r.internal);
  return ticket;
}

exports.create = async (req, res) => {
  const { subject, body, category, source } = req.body;
  if (!subject || !body) return res.status(400).json({ error: 'موضوع و توضیحات الزامی' });
  const ticket = await Ticket.create({
    clientId: req.user.id, subject, body,
    category: category || 'general',
    source: source && ['platform', 'social_trading'].includes(source) ? source : null,
    attachment: req.files?.attachment ? await uploadFile(req.files.attachment[0]) : null,
  });
  const io = req.app.locals.io; if (io) io.emit('dashboard:update', { type: 'ticket' });
  res.json({ ticket: attachId(ticket) });
};

exports.mine = async (req, res) => {
  const tickets = await Ticket.findAll({ where: { clientId: req.user.id }, order: [['updatedAt', 'DESC']] });
  res.json({ tickets: tickets.map(attachId) });
};

// #4: Support list — split by assigned/unassigned/closed
exports.list = async (req, res) => {
  const { status, assigned, page = 1, limit = 50 } = req.query;
  const where = {};
  const { Op } = require('sequelize');

  if (assigned === 'none') {
    where.assignedToId = null;
  } else if (assigned === 'mine') {
    // Admin sees all active (assigned) tickets, support sees only their own
    if (req.user.role === 'admin') {
      where.assignedToId = { [Op.ne]: null };
      where.status = { [Op.notIn]: ['resolved', 'closed'] };
    } else {
      where.assignedToId = req.user.id;
    }
  } else if (assigned === 'closed') {
    where.status = { [Op.in]: ['resolved', 'closed'] };
  }

  if (status) where.status = status;
  if (req.query.category) where.category = req.query.category;

  const offset = (Math.max(1, +page) - 1) * +limit;
  const { count, rows } = await Ticket.findAndCountAll({
    where,
    include: [
      { model: User, as: 'client' },
      { model: User, as: 'assignedTo', attributes: ['id', 'firstName', 'lastName', 'email'] },
    ],
    order: [['updatedAt', 'DESC']],
    limit: +limit,
    offset,
  });
  res.json({ tickets: rows.map(attachId), total: count, page: +page, limit: +limit });
};

exports.getOne = async (req, res) => {
  const t = await Ticket.findByPk(req.params.id, { include: includes });
  if (!t) return res.status(404).json({ error: 'یافت نشد' });
  if (req.user.role === 'client' && t.clientId !== req.user.id)
    return res.status(403).json({ error: 'دسترسی ندارید' });
  const payload = attachId(t);
  if (req.user.role === 'client') stripInternalReplies(payload);
  res.json({ ticket: payload });
};

// #4: Accept ticket
exports.accept = async (req, res) => {
  const t = await Ticket.findByPk(req.params.id);
  if (!t) return res.status(404).json({ error: 'یافت نشد' });
  if (t.assignedToId && t.assignedToId !== req.user.id && req.user.role !== 'admin')
    return res.status(409).json({ error: 'این تیکت قبلاً توسط کارشناس دیگری پذیرفته شده' });
  await t.update({ assignedToId: req.user.id, status: t.status === 'open' ? 'in_progress' : t.status });
  logger.info({ ticketId: t.id, agentId: req.user.id }, 'Ticket accepted');
  await audit({ actorId: req.user.id, action: 'ticket.accepted', entity: 'ticket', entityId: t.id, ip: req.ip });
  const io = req.app.locals.io; if (io) io.emit('dashboard:update', { type: 'ticket' });
  const fresh = await Ticket.findByPk(t.id, { include: includes });
  res.json({ ticket: attachId(fresh) });
};

// #4: Transfer ticket
exports.transfer = async (req, res) => {
  const { toUserId } = req.body;
  if (!toUserId) return res.status(400).json({ error: 'کارشناس مقصد مشخص نشده' });
  const t = await Ticket.findByPk(req.params.id);
  if (!t) return res.status(404).json({ error: 'یافت نشد' });
  const target = await User.findByPk(toUserId);
  if (!target || !['support', 'admin'].includes(target.role))
    return res.status(400).json({ error: 'کارشناس مقصد نامعتبر' });
  await t.update({ assignedToId: toUserId });
  logger.info({ ticketId: t.id, from: req.user.id, to: toUserId }, 'Ticket transferred');
  await audit({ actorId: req.user.id, action: 'ticket.transferred', entity: 'ticket', entityId: t.id, details: { to: toUserId }, ip: req.ip });
  const fresh = await Ticket.findByPk(t.id, { include: includes });
  res.json({ ticket: attachId(fresh) });
};

// Reply — only assigned agent (or admin) can reply
exports.reply = async (req, res) => {
  const { body } = req.body;
  const t = await Ticket.findByPk(req.params.id);
  if (!t) return res.status(404).json({ error: 'یافت نشد' });
  if (req.user.role === 'client' && t.clientId !== req.user.id)
    return res.status(403).json({ error: 'دسترسی ندارید' });
  // #4: only assigned support or admin can reply
  if (req.user.role !== 'client' && req.user.role !== 'admin' && t.assignedToId && t.assignedToId !== req.user.id)
    return res.status(403).json({ error: 'این تیکت به کارشناس دیگری اختصاص یافته' });

  const internal = req.user.role !== 'client' && (req.body.internal === 'true' || req.body.internal === true);
  await TicketReply.create({
    ticketId: t.id, authorId: req.user.id, authorRole: req.user.role, body,
    attachment: req.files?.attachment ? await uploadFile(req.files.attachment[0]) : null,
    internal,
  });
  // Internal notes don't bump status or notify the client side
  if (!internal && req.user.role !== 'client' && t.status === 'open') await t.update({ status: 'in_progress' });
  else { t.changed('updatedAt', true); await t.save(); }
  const fresh = await Ticket.findByPk(t.id, { include: includes });
  const payload = attachId(fresh);
  if (req.user.role === 'client') stripInternalReplies(payload);
  const io = req.app.locals.io;
  if (io) {
    io.to('ticket:' + t.id).emit('ticket:updated', { ticketId: t.id });
    io.emit('dashboard:update', { type: 'ticket' });
  }
  res.json({ ticket: payload });
};

exports.setStatus = async (req, res) => {
  const { status } = req.body;
  const t = await Ticket.findByPk(req.params.id);
  if (!t) return res.status(404).json({ error: 'یافت نشد' });
  await t.update({ status });
  await audit({ actorId: req.user.id, action: 'ticket.status.' + status, entity: 'ticket', entityId: t.id, ip: req.ip });
  const io = req.app.locals.io; if (io) io.emit('dashboard:update', { type: 'ticket' });
  res.json({ ticket: attachId(t) });
};
