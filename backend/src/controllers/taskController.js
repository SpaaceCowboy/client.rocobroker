const { Op } = require('sequelize');
const { Task, TaskComment, TaskRead, TaskBodyRevision, User, sequelize } = require('../models');
const logger = require('../logger');
const { audit } = require('../lib/audit');
const { notify } = require('../lib/notify');
const { serverError } = require('../lib/errors');

const CATEGORIES = ['kyc', 'ticket', 'chat', 'social_trading', 'general'];
const STATUSES   = ['open', 'closed'];

function attachId(obj) {
  if (!obj) return obj;
  const o = obj.toJSON ? obj.toJSON() : obj;
  o._id = o.id;
  if (o.customer)     o.customer._id     = o.customer.id;
  if (o.createdBy)    o.createdBy._id    = o.createdBy.id;
  if (o.bodyEditedBy) o.bodyEditedBy._id = o.bodyEditedBy.id;
  if (o.assignedTo)   o.assignedTo._id   = o.assignedTo.id;
  if (o.assignedBy)   o.assignedBy._id   = o.assignedBy.id;
  if (o.author)       o.author._id       = o.author.id;
  if (Array.isArray(o.comments)) o.comments = o.comments.map(attachId);
  return o;
}

const USER_ATTRS = ['id', 'firstName', 'lastName', 'email', 'username', 'avatarUrl', 'role'];

function broadcast(req, payload) {
  const io = req.app.locals.io;
  if (io) io.to('staff').emit('tasks:update', payload || {});
}

// Persist an "assignment" notification. notify() already emits
// `notification:new` over socket.io to the user's room, so this
// covers both the real-time popup (when assignee is online) AND the
// replay-on-mount path (when assignee logs in afterwards) — the
// AssignmentPopup component just filters on type `assignment_*`.
async function sendAssignmentNotify(req, { assigneeId, kind, entityId, title, body, link }) {
  if (!assigneeId || assigneeId === req.user.id) return;
  const assignerName =
    [req.user.firstName, req.user.lastName].filter(Boolean).join(' ') ||
    req.user.username ||
    req.user.email ||
    '';
  const composedBody = assignerName ? `${body || ''}${body ? ' — ' : ''}از طرف ${assignerName}` : (body || null);
  await notify({
    userIds: [assigneeId],
    type: 'assignment_' + kind,
    title, body: composedBody,
    entityType: kind,
    entityId,
    link,
  });
}
exports.sendAssignmentNotify = sendAssignmentNotify;

async function unreadCountForUser(userId) {
  // Tasks where (no read row) OR (task.updatedAt > read.lastSeenAt).
  // Excludes tasks the user themselves just touched? No — we count by
  // updatedAt vs lastSeenAt only. When a user creates/updates a task, the
  // controller upserts their own read row to "now" so it isn't unread for them.
  const [rows] = await sequelize.query(
    `SELECT COUNT(*)::int AS n FROM tasks t
       LEFT JOIN task_reads r ON r.task_id = t.id AND r.user_id = :uid
      WHERE (r.last_seen_at IS NULL OR t.updated_at > r.last_seen_at)`,
    { replacements: { uid: userId } },
  );
  return rows[0]?.n || 0;
}

async function markRead(taskId, userId) {
  const now = new Date();
  const [row] = await TaskRead.findOrCreate({
    where: { taskId, userId },
    defaults: { taskId, userId, lastSeenAt: now },
  });
  if (row.lastSeenAt < now) await row.update({ lastSeenAt: now });
}

exports.list = async (req, res) => {
  try {
    const { status, category, customerId, q, limit = 50, offset = 0 } = req.query;
    const where = {};
    if (status && STATUSES.includes(status)) where.status = status;
    if (category && CATEGORIES.includes(category)) where.category = category;
    if (customerId) where.customerId = customerId;
    if (q) {
      const like = `%${q}%`;
      where[Op.or] = [{ title: { [Op.iLike]: like } }, { body: { [Op.iLike]: like } }];
    }

    const { count, rows } = await Task.findAndCountAll({
      where,
      include: [
        { model: User, as: 'customer',     attributes: USER_ATTRS },
        { model: User, as: 'createdBy',    attributes: USER_ATTRS },
        { model: User, as: 'bodyEditedBy', attributes: USER_ATTRS },
        { model: User, as: 'assignedTo',   attributes: USER_ATTRS },
        { model: User, as: 'assignedBy',   attributes: USER_ATTRS },
      ],
      order: [['updatedAt', 'DESC']],
      limit: Math.min(+limit, 200),
      // SEC10 — clamp offset; an unbounded value triggers a full-table scan.
      offset: Math.max(0, Math.min(+offset || 0, 10000)),
    });

    // Per-row unread flag for this support
    const reads = await TaskRead.findAll({
      where: { userId: req.user.id, taskId: { [Op.in]: rows.map((r) => r.id) } },
    });
    const seen = new Map(reads.map((r) => [r.taskId, r.lastSeenAt]));
    const tasks = rows.map((r) => {
      const last = seen.get(r.id);
      const unread = !last || r.updatedAt > last;
      return { ...attachId(r), unread };
    });

    res.json({ ok: true, tasks, total: count });
  } catch (e) { logger.error(e); serverError(res, e); }
};

exports.unreadCount = async (req, res) => {
  try {
    const count = await unreadCountForUser(req.user.id);
    res.json({ ok: true, count });
  } catch (e) { logger.error(e); serverError(res, e); }
};

exports.getOne = async (req, res) => {
  try {
    const task = await Task.findByPk(req.params.id, {
      include: [
        { model: User, as: 'customer',     attributes: USER_ATTRS },
        { model: User, as: 'createdBy',    attributes: USER_ATTRS },
        { model: User, as: 'bodyEditedBy', attributes: USER_ATTRS },
        { model: User, as: 'assignedTo',   attributes: USER_ATTRS },
        { model: User, as: 'assignedBy',   attributes: USER_ATTRS },
        {
          model: TaskComment, as: 'comments',
          include: [{ model: User, as: 'author', attributes: USER_ATTRS }],
        },
      ],
      order: [[{ model: TaskComment, as: 'comments' }, 'createdAt', 'ASC']],
    });
    if (!task) return res.status(404).json({ error: 'یافت نشد' });
    await markRead(task.id, req.user.id);
    res.json({ ok: true, task: attachId(task) });
  } catch (e) { logger.error(e); serverError(res, e); }
};

exports.create = async (req, res) => {
  try {
    const { title, customerId, category, body, assignedToId } = req.body;
    if (!title || !title.trim()) return res.status(400).json({ error: 'عنوان الزامی است' });
    if (!customerId) return res.status(400).json({ error: 'مشتری الزامی است' });
    if (category && !CATEGORIES.includes(category)) return res.status(400).json({ error: 'دسته نامعتبر' });

    const customer = await User.findByPk(customerId);
    if (!customer) return res.status(404).json({ error: 'مشتری یافت نشد' });

    let assignee = null;
    if (assignedToId) {
      assignee = await User.findByPk(assignedToId);
      if (!assignee || !['support', 'admin'].includes(assignee.role)) {
        return res.status(400).json({ error: 'کارشناس مقصد نامعتبر' });
      }
    }

    const task = await Task.create({
      title: title.trim(),
      customerId,
      category: category || 'general',
      status: 'open',
      body: body || null,
      createdById: req.user.id,
      assignedToId: assignee ? assignee.id : null,
      assignedById: assignee ? req.user.id : null,
      bodyEditedById: body ? req.user.id : null,
      bodyEditedAt:   body ? new Date()  : null,
    });

    await markRead(task.id, req.user.id);
    await audit({
      actorId: req.user.id, action: 'task.created',
      entity: 'task', entityId: task.id,
      details: { title: task.title, customerId, category: task.category, assignedToId: task.assignedToId },
      ip: req.ip,
    });
    broadcast(req, { taskId: task.id, kind: 'created' });

    if (assignee) {
      await sendAssignmentNotify(req, {
        assigneeId: assignee.id,
        kind: 'task',
        entityId: task.id,
        title: 'یادداشت داخلی به شما واگذار شد',
        body: task.title,
        link: '/dashboard?tab=internal_notes',
      });
    }

    const full = await Task.findByPk(task.id, {
      include: [
        { model: User, as: 'customer',     attributes: USER_ATTRS },
        { model: User, as: 'createdBy',    attributes: USER_ATTRS },
        { model: User, as: 'bodyEditedBy', attributes: USER_ATTRS },
        { model: User, as: 'assignedTo',   attributes: USER_ATTRS },
        { model: User, as: 'assignedBy',   attributes: USER_ATTRS },
      ],
    });
    res.json({ ok: true, task: attachId(full) });
  } catch (e) { logger.error(e); serverError(res, e); }
};

exports.update = async (req, res) => {
  try {
    const task = await Task.findByPk(req.params.id);
    if (!task) return res.status(404).json({ error: 'یافت نشد' });

    const { title, body, status, category, assignedToId } = req.body;
    const patch = {};
    const before = { title: task.title, status: task.status, category: task.category, body: task.body, assignedToId: task.assignedToId };
    let newAssignee = null;
    let assignmentChanged = false;

    if (title !== undefined) {
      if (!title.trim()) return res.status(400).json({ error: 'عنوان الزامی است' });
      patch.title = title.trim();
    }
    if (status !== undefined) {
      if (!STATUSES.includes(status)) return res.status(400).json({ error: 'وضعیت نامعتبر' });
      patch.status = status;
    }
    if (category !== undefined) {
      if (!CATEGORIES.includes(category)) return res.status(400).json({ error: 'دسته نامعتبر' });
      patch.category = category;
    }
    if (assignedToId !== undefined) {
      const target = assignedToId || null;
      if (target && target !== task.assignedToId) {
        const u = await User.findByPk(target);
        if (!u || !['support', 'admin'].includes(u.role)) {
          return res.status(400).json({ error: 'کارشناس مقصد نامعتبر' });
        }
        newAssignee = u;
      }
      if (target !== task.assignedToId) {
        patch.assignedToId = target;
        patch.assignedById = target ? req.user.id : null;
        assignmentChanged = true;
      }
    }
    const bodyChanged = body !== undefined && body !== task.body;
    if (bodyChanged) {
      patch.body = body;
      patch.bodyEditedById = req.user.id;
      patch.bodyEditedAt = new Date();
    }
    if (Object.keys(patch).length === 0) {
      return res.status(400).json({ error: 'تغییری ارسال نشده' });
    }

    const closingNow = before.status === 'open' && patch.status === 'closed';
    const wasAlreadyClosedOnce = !!task.closedAt;
    const previousAssignerId = task.assignedById;
    const firstClose = closingNow && !wasAlreadyClosedOnce;

    // Body history: snapshot OLD body before overwrite.
    if (bodyChanged) {
      await TaskBodyRevision.create({
        taskId: task.id,
        body: task.body,
        editedById: task.bodyEditedById,
        editedAt:   task.bodyEditedAt,
      });
    }

    let popupFires = false;
    if (firstClose) {
      patch.closedAt = new Date();
      // Race-safe: only one writer wins. Concurrent closers see affected=0
      // and skip the popup.
      const [affected] = await Task.update(patch, {
        where: { id: task.id, closedAt: null },
      });
      popupFires = affected > 0;
      await task.reload();
    } else {
      await task.update(patch);
      await task.reload();
    }
    await markRead(task.id, req.user.id);
    const after = { title: task.title, status: task.status, category: task.category, body: task.body, assignedToId: task.assignedToId };

    if (assignmentChanged && newAssignee) {
      await sendAssignmentNotify(req, {
        assigneeId: newAssignee.id,
        kind: 'task',
        entityId: task.id,
        title: 'یادداشت داخلی به شما واگذار شد',
        body: task.title,
        link: '/dashboard?tab=internal_notes',
      });
    }

    if (popupFires && previousAssignerId && previousAssignerId !== req.user.id) {
      await sendAssignmentNotify(req, {
        assigneeId: previousAssignerId,
        kind: 'task_done',
        entityId: task.id,
        title: 'یادداشت داخلی واگذارشده انجام شد',
        body: task.title,
        link: '/dashboard?tab=internal_notes',
      });
    }

    await audit({
      actorId: req.user.id, action: 'task.updated',
      entity: 'task', entityId: task.id,
      details: { before, after }, ip: req.ip,
    });
    broadcast(req, { taskId: task.id, kind: 'updated' });

    const full = await Task.findByPk(task.id, {
      include: [
        { model: User, as: 'customer',     attributes: USER_ATTRS },
        { model: User, as: 'createdBy',    attributes: USER_ATTRS },
        { model: User, as: 'bodyEditedBy', attributes: USER_ATTRS },
        { model: User, as: 'assignedTo',   attributes: USER_ATTRS },
        { model: User, as: 'assignedBy',   attributes: USER_ATTRS },
      ],
    });
    res.json({ ok: true, task: attachId(full) });
  } catch (e) { logger.error(e); serverError(res, e); }
};

exports.remove = async (req, res) => {
  try {
    const task = await Task.findByPk(req.params.id);
    if (!task) return res.status(404).json({ error: 'یافت نشد' });
    const snapshot = { title: task.title, customerId: task.customerId, category: task.category };
    await task.destroy();
    await audit({
      actorId: req.user.id, action: 'task.deleted',
      entity: 'task', entityId: req.params.id,
      details: snapshot, ip: req.ip,
    });
    broadcast(req, { taskId: req.params.id, kind: 'deleted' });
    res.json({ ok: true });
  } catch (e) { logger.error(e); serverError(res, e); }
};

exports.addComment = async (req, res) => {
  try {
    const task = await Task.findByPk(req.params.id);
    if (!task) return res.status(404).json({ error: 'یافت نشد' });
    const { body } = req.body;
    if (!body || !body.trim()) return res.status(400).json({ error: 'متن الزامی است' });

    const comment = await TaskComment.create({
      taskId: task.id, authorId: req.user.id, body: body.trim(),
    });
    // Bump task.updatedAt so unread logic catches it for everyone else.
    task.set('updatedAt', new Date());
    task.changed('updatedAt', true);
    await task.save({ silent: false });
    await markRead(task.id, req.user.id);

    await audit({
      actorId: req.user.id, action: 'task.comment.added',
      entity: 'task', entityId: task.id,
      details: { commentId: comment.id }, ip: req.ip,
    });
    broadcast(req, { taskId: task.id, kind: 'comment' });

    const full = await TaskComment.findByPk(comment.id, {
      include: [{ model: User, as: 'author', attributes: USER_ATTRS }],
    });
    res.json({ ok: true, comment: attachId(full) });
  } catch (e) { logger.error(e); serverError(res, e); }
};

exports.listBodyRevisions = async (req, res) => {
  try {
    const task = await Task.findByPk(req.params.id);
    if (!task) return res.status(404).json({ error: 'یافت نشد' });
    const revisions = await TaskBodyRevision.findAll({
      where: { taskId: task.id },
      include: [{ model: User, as: 'editedBy', attributes: USER_ATTRS }],
      order: [['createdAt', 'DESC']],
    });
    const out = revisions.map((r) => {
      const o = r.toJSON();
      o._id = o.id;
      if (o.editedBy) o.editedBy._id = o.editedBy.id;
      return o;
    });
    res.json({ ok: true, revisions: out });
  } catch (e) { logger.error(e); serverError(res, e); }
};
