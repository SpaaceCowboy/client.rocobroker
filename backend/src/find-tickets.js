// Usage:
//   node src/find-tickets.js <email-or-mobile>                # list tickets for a client
//   node src/find-tickets.js <email-or-mobile> <ticket-id>    # show full thread of one ticket
//   node src/find-tickets.js <email-or-mobile> --closed       # only closed/resolved
require('dotenv').config();
const { Op } = require('sequelize');
const { sequelize, User, Ticket, TicketReply } = require('./models');

const STATUS_FA = {
  open: 'باز', in_progress: 'در حال بررسی', escalated_tech: 'ارجاع فنی',
  resolved: 'حل‌شده', closed: 'بسته‌شده',
};

(async () => {
  const [, , q, arg2] = process.argv;
  if (!q) { console.error('usage: node src/find-tickets.js <email-or-mobile> [ticket-id|--closed]'); process.exit(1); }

  await sequelize.authenticate();

  const client = await User.findOne({
    where: { [Op.or]: [
      { email: { [Op.iLike]: `%${q}%` } },
      { mobile: { [Op.iLike]: `%${q}%` } },
    ] },
  });
  if (!client) { console.log('no user matches', q); await sequelize.close(); return; }
  console.log(`client: ${client.email || '(no email)'} / ${client.mobile} / id=${client.id}\n`);

  if (arg2 && arg2 !== '--closed') {
    const t = await Ticket.findOne({
      where: { id: arg2, clientId: client.id },
      include: [{ model: TicketReply, as: 'replies', separate: true, order: [['createdAt', 'ASC']] }],
    });
    if (!t) { console.log('ticket not found for this client'); await sequelize.close(); return; }
    console.log(`# ${t.subject}  [${STATUS_FA[t.status] || t.status}]  ${t.category}  ${t.createdAt.toISOString()}`);
    console.log(`\n--- client ---\n${t.body}`);
    for (const r of t.replies) {
      const tag = r.internal ? `${r.authorRole} (internal)` : r.authorRole;
      console.log(`\n--- ${tag} @ ${r.createdAt.toISOString()} ---\n${r.body}`);
    }
    await sequelize.close();
    return;
  }

  const where = { clientId: client.id };
  if (arg2 === '--closed') where.status = { [Op.in]: ['closed', 'resolved'] };
  const tickets = await Ticket.findAll({ where, order: [['createdAt', 'DESC']] });
  if (!tickets.length) { console.log('no tickets'); await sequelize.close(); return; }
  for (const t of tickets) {
    console.log(`${t.id}  [${STATUS_FA[t.status] || t.status}]  ${t.category}  ${t.createdAt.toISOString()}  ${t.subject}`);
  }
  console.log(`\n${tickets.length} ticket(s). Pass an id as 2nd arg to read the thread.`);
  await sequelize.close();
})().catch((e) => { console.error(e); process.exit(1); });
